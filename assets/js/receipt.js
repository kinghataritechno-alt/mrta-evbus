/* อ่านใบเสร็จค่าชาร์จไฟฟ้า กฟน. (MEA Receipt/Tax Invoice) แล้วเติมช่องที่ยังว่างให้ — ทำงานในเครื่อง ไม่ส่งรูปออกไปที่อื่น
   รูป: Tesseract.js (ภาษาอังกฤษ/ตัวเลข · ข้อมูลภาษาอยู่ใน assets/ocr) ลองหมุน 0/270/90/180 องศา เพราะใบเสร็จสแกนมักแนวนอน
   PDF: อ่านตัวหนังสือในไฟล์ด้วย pdf.js · ถ้าเป็น PDF สแกน (ไม่มีตัวหนังสือ) จะแปลงหน้าแรกเป็นรูปแล้วอ่านแบบรูป
   กันตัวเลขผิด: ยอดเงินคำนวณจาก kWh × 7.0093 แล้วต้องพบยอดนั้นบนใบเสร็จจริงจึงเติมให้ · คนขับต้องตรวจก่อนบันทึกเสมอ */
(function () {
  const TJS = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", PDFW = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const RATE = 7.0093;
  const TMON = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
  const load = (src) => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`) && (window.Tesseract || window.pdfjsLib)) return ok();
    const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("load")); document.head.appendChild(s); });
  let W = null;
  async function worker() {
    if (W) return W; await load(TJS);
    W = await Tesseract.createWorker("eng", 1, { langPath: new URL("assets/ocr", location.href).href, gzip: false });
    return W;
  }
  const r2 = (x) => Math.round(x * 100 + 1e-9) / 100;
  const dig = (x) => x.toFixed(2).replace(".", "");

  /* text → fields (only values the text supports) */
  function parse(raw) {
    const t = String(raw || "").replace(/[£€]/g, "E");
    const flat = t.replace(/(\d)[ ](?=\d)/g, "$1"), bare = flat.replace(/[.,]/g, "");
    const o = { score: 0 };
    const no = flat.match(/0069\d{8}/); if (no) { o.no = no[0]; o.score++; }
    const pr = t.match(/(\d{5})\s*[EF]\s?V\s?(\d{7,10})/i);
    if (pr) { o.plate = pr[1]; o.score++; if (pr[2].length === 8) o.ref = "EV" + pr[2]; }
    else { const p2 = t.match(/(?:ประจุ|ilsz|ประ)\D{0,6}(\d{5})/); if (p2) o.plate = p2[1]; }
    const k4 = (t.match(/\d{1,3}\.\d{4}/g) || []).map(Number).filter((x) => Math.abs(x - RATE) > 1e-6 && x > 0);
    if (k4.length) { o.kwh = k4[0]; o.score++; }
    if (o.kwh) {
      const sub = r2(o.kwh * RATE), vat = r2(sub * 0.07), tot = r2(sub + vat);
      // the computed amount must also be printed on the receipt (as 427.88 / 42788) before the money fields are filled
      if (bare.includes(dig(sub)) || bare.includes(dig(tot))) { o.sub = sub; o.vat = vat; o.tot = tot; o.score++; o.money = "kwh"; }
    }
    if (!o.sub) { // no kWh read: accept a printed before-VAT / VAT / total triple that adds up
      const am = [...new Set((t.match(/\d{1,3}(?:,\d{3})*\.\d{2}(?!\d)/g) || []).map((x) => +x.replace(/,/g, "")))];
      for (const a of am) { const v = r2(a * 0.07); if (am.includes(v) && am.includes(r2(a + v))) { o.sub = a; o.vat = v; o.tot = r2(a + v); o.score++; o.money = "triple"; break; } }
    }
    const tm = t.match(/\b([01]\d|2[0-3]):[0-5]\d:[0-5]\d\b/); if (tm) o.time = tm[0];
    // receipt date: full Thai date (PDF text) / dd/mm/25xx / day + Buddhist year only (photo OCR cannot read Thai month names)
    const pad = (n) => String(n).padStart(2, "0"), ok = (d, m) => d >= 1 && d <= 31 && m >= 1 && m <= 12;
    let dm = t.match(new RegExp(`(\\d{1,2})\\s*(${TMON.join("|")})\\s*(25\\d\\d)`));
    if (dm) { const mo = TMON.indexOf(dm[2]) + 1; if (ok(+dm[1], mo)) o.date = `${+dm[3] - 543}-${pad(mo)}-${pad(dm[1])}`; }
    if (!o.date && (dm = t.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](25\d\d)\b/)) && ok(+dm[1], +dm[2])) o.date = `${+dm[3] - 543}-${pad(dm[2])}-${pad(dm[1])}`;
    if (!o.date && (dm = t.match(/\b(\d{1,2})\s+[^\d\s]{2,14}\s+(25\d\d)\b/)) && +dm[1] >= 1 && +dm[1] <= 31) { o.day = +dm[1]; o.year = +dm[2] - 543; }
    return o;
  }
  window.parseReceipt = parse;

  async function canvasOf(src, deg) {
    const img = src instanceof HTMLCanvasElement ? src : await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(src); });
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, sc = Math.min(1, 2200 / Math.max(w, h));
    const c = document.createElement("canvas"), sw = deg % 180 ? h * sc : w * sc, sh = deg % 180 ? w * sc : h * sc;
    c.width = sw; c.height = sh; const x = c.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, sw, sh); x.translate(sw / 2, sh / 2); x.rotate((deg * Math.PI) / 180); x.drawImage(img, (-w * sc) / 2, (-h * sc) / 2, w * sc, h * sc);
    return c;
  }
  async function ocr(src, step) {
    const w = await worker(); let best = { score: -1 };
    for (const [i, deg] of [0, 270, 90, 180].entries()) {
      step && step(`กำลังอ่านใบเสร็จ… (มุม ${deg}°)`);
      const { data } = await w.recognize(await canvasOf(src, deg));
      const o = parse(data.text); if (o.score > best.score) best = o;
      if (best.score >= 4 || (best.score >= 3 && i >= 1)) break; // 4 = no. + plate + kWh + amount found
    }
    return best;
  }
  async function pdfText(file, step) {
    await load(PDFJS); pdfjsLib.GlobalWorkerOptions.workerSrc = PDFW;
    const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, pg = await doc.getPage(1);
    const tc = await pg.getTextContent(), text = tc.items.map((i) => i.str).join(" ");
    const o = parse(text); if (o.score >= 2) return o;
    step && step("PDF เป็นภาพสแกน · กำลังอ่านจากภาพ…");
    const vp = pg.getViewport({ scale: 2 }), c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
    await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    return ocr(c, step);
  }
  /* receipt file → JPEG data URL no larger than maxPx on the long side (for the PDF report's receipt pages) · PDF = page 1 */
  /* make a receipt print like a scan (accounting, 24 พ.ย. 2569): paper → white, print → darker, then sharpen text edges.
     Only the copy placed in the PDF changes; the stored file stays as it was. */
  function printClean(ctx, W, H) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const im = ctx.getImageData(0, 0, W, H), d = im.data, n = W * H, hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) hist[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++;
    const pct = (p) => { let a = 0; const t = n * p; for (let v = 0; v < 256; v++) { a += hist[v]; if (a >= t) return v; } return 255; };
    const bp = Math.min(pct(0.01), 90), wp = Math.max(pct(0.5) - 6, bp + 60); // paper = the median tone (receipts are mostly paper)
    const lut = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) lut[v] = Math.round(Math.pow(Math.min(1, Math.max(0, (v - bp) / (wp - bp))), 1.15) * 255);
    for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
    // unsharp mask, radius 1 (3×3 box blur), amount 0.7
    const src = new Uint8ClampedArray(d), A = 0.7;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) { const k = o + c, r = W * 4;
        const blur = (src[k - r - 4] + src[k - r] + src[k - r + 4] + src[k - 4] + src[k] + src[k + 4] + src[k + r - 4] + src[k + r] + src[k + r + 4]) / 9;
        d[k] = src[k] + A * (src[k] - blur); } }
    ctx.putImageData(im, 0, 0);
  }
  window.receiptImage = async function (blob, isPdf, maxPx) {
    let src;
    if (isPdf) { await load(PDFJS); pdfjsLib.GlobalWorkerOptions.workerSrc = PDFW;
      const doc = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise, pg = await doc.getPage(1), vp = pg.getViewport({ scale: 3.5 });
      src = document.createElement("canvas"); src.width = vp.width; src.height = vp.height; await pg.render({ canvasContext: src.getContext("2d"), viewport: vp }).promise; }
    else src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("img")); i.src = URL.createObjectURL(blob); });
    const w0 = src.naturalWidth || src.width, h0 = src.naturalHeight || src.height;
    // 1) look at a small copy: paper area (trim the white border) and where the orange MEA logo is
    const SM = 360, ss = SM / Math.max(w0, h0), sw = Math.max(1, Math.round(w0 * ss)), sh = Math.max(1, Math.round(h0 * ss));
    const t = document.createElement("canvas"); t.width = sw; t.height = sh; const tx = t.getContext("2d"); tx.drawImage(src, 0, 0, sw, sh);
    const px = tx.getImageData(0, 0, sw, sh).data, col = new Float32Array(sw), row = new Float32Array(sh), ink = new Uint8Array(sw * sh); let ox = 0, oy = 0, on = 0;
    for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) { const k = (yy * sw + xx) * 4, r = px[k], g = px[k + 1], b = px[k + 2];
      if ((r + g + b) / 3 < 160) { ink[yy * sw + xx] = 1; col[xx]++; row[yy]++; }
      if (r > 170 && g > 70 && g < 190 && b < 130 && r - b > 80) { ox += xx; oy += yy; on++; } }
    // paper area = columns/rows that hold some ink but are not scanner edges, shadows or a phone viewer's dark bars (> 45 % ink)
    const span = (a, n) => { let lo = -1, hi = -1; for (let q = 0; q < a.length; q++) { const f = a[q] / n; if (f > 0.004 && f < 0.45) { if (lo < 0) lo = q; hi = q; } } return [lo, hi]; };
    const [x0, x1] = span(col, sh), [y0, y1] = span(row, sw);
    let cx = 0, cy = 0, cw = w0, ch = h0;
    if (x1 > x0 && y1 > y0) { const m = 6; cx = Math.max(0, (x0 - m) / ss); cy = Math.max(0, (y0 - m) / ss); cw = Math.min(w0, (x1 + m) / ss) - cx; ch = Math.min(h0, (y1 + m) / ss) - cy; }
    // 2) MEA receipts are landscape with the logo and header at the top: turn photos taken sideways or upside down
    //    orange logo if the photo is in colour, otherwise the heavier (header) side of the print
    const X0 = Math.max(0, x0), X1 = x1 > x0 ? x1 : sw - 1, Y0 = Math.max(0, y0), Y1 = y1 > y0 ? y1 : sh - 1, mx = (X0 + X1) / 2, my = (Y0 + Y1) / 2;
    let L = 0, R = 0, T = 0, B = 0;
    for (let yy = Y0; yy <= Y1; yy++) for (let xx = X0; xx <= X1; xx++) if (ink[yy * sw + xx]) { if (xx < mx) L++; else R++; if (yy < my) T++; else B++; }
    let rot = 0; const tall = ch > cw * 1.05;
    if (on > 25) { const lx = (ox / on - cx * ss) / (cw * ss), ly = (oy / on - cy * ss) / (ch * ss);
      if (tall) rot = lx > 0.5 ? -90 : 90; else if (lx > 0.5 && ly > 0.5) rot = 180; }
    else if (tall) rot = R >= L ? -90 : 90;
    else if (B > T * 1.6) rot = 180;
    const sc = Math.min(1, maxPx / Math.max(cw, ch)), dw = Math.round(cw * sc), dh = Math.round(ch * sc);
    const c = document.createElement("canvas"); const side = rot === 90 || rot === -90; c.width = side ? dh : dw; c.height = side ? dw : dh;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate((rot * Math.PI) / 180); x.drawImage(src, cx, cy, cw, ch, -dw / 2, -dh / 2, dw, dh);
    if (src.src) URL.revokeObjectURL(src.src);
    try { printClean(x, c.width, c.height); } catch (e) { /* keep the plain image */ }
    return { url: c.toDataURL("image/jpeg", 0.93), w: c.width, h: c.height };
  };
  window.readReceipt = (blob, isPdf, step) => (isPdf ? pdfText(blob, step) : ocr(blob, step));

  /* fill the charge form (ids cNo cRef cK cSub cVat cTot) — only empty fields; mismatches are reported, never overwritten */
  let seq = 0;
  window.ocrFill = async function (blob, isPdf, vehicle, noteId, root, ctx) {
    root = root || document; const byId = (id) => root.querySelector("#" + id);
    const my = ++seq, note = () => byId(noteId);
    const say = (h, cls) => { const n = note(); if (n) { n.className = "ocrnote " + (cls || ""); n.innerHTML = h; n.hidden = false; } };
    if (root && root.dataset) delete root.dataset.ocrWarn;
    say(`<span class="spin"></span>กำลังอ่านใบเสร็จ… (ครั้งแรกโหลดตัวอ่านประมาณ 5 MB)`);
    let o;
    try { o = await window.readReceipt(blob, isPdf, (m) => my === seq && say(`<span class="spin"></span>${m}`)); }
    catch (e) { if (my === seq) say(/load/.test(e.message) ? "อ่านใบเสร็จอัตโนมัติไม่ได้ (ต้องต่ออินเทอร์เน็ต) · กรอกเองได้ตามปกติ" : "อ่านใบเสร็จอัตโนมัติไม่สำเร็จ · กรอกเองได้ตามปกติ", "warn"); return; }
    if (my !== seq) return;
    const F = [["cNo", o.no, "เลขที่ใบเสร็จ"], ["cRef", o.ref, "เลขอ้างอิง"], ["cK", o.kwh != null ? o.kwh.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") : null, "kWh"], ["cSub", o.sub?.toFixed(2), "ค่าไฟก่อน VAT"], ["cVat", o.vat?.toFixed(2), "VAT"], ["cTot", o.tot?.toFixed(2), "รวมทั้งสิ้น"]];
    const got = [], diff = [];
    F.forEach(([id, v, l]) => { const el = byId(id); if (!el || v == null) return;
      if (!el.value.trim()) { el.value = v; el.classList.add("ocr"); el.addEventListener("input", () => el.classList.remove("ocr"), { once: true }); got.push(l); }
      else if (parseFloat(el.value) !== parseFloat(v) && el.value.trim() !== v) diff.push(`${l}: ช่องนี้ ${esc(el.value)} · ใบเสร็จ ${esc(v)}`); });
    if (typeof chkCharge === "function") chkCharge(root === document ? undefined : root);
    const miss = F.filter(([id, v]) => v == null && !byId(id)?.value.trim()).map(([, , l]) => l);
    let h = got.length ? `🔍 ระบบอ่านจากใบเสร็จแล้ว: <b>${got.join(", ")}</b> (ช่องสีฟ้า) · <b>ตรวจให้ตรงกับใบเสร็จก่อนบันทึก</b>` : "🔍 อ่านค่าจากใบเสร็จไม่ได้ · กรอกเอง";
    if (miss.length && got.length) h += `<br>ยังต้องกรอกเอง: ${miss.join(", ")}`;
    // the record is saved with the receipt's date (and end time) — shown here, applied on save
    const wh = window.receiptWhen(o, ctx), th = (d) => (typeof bk === "function" ? bk(d) : d), hm = (x) => (x ? new Date(x).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Bangkok" }) : "");
    let chk = null;
    if (root && root.dataset) { delete root.dataset.rcDate; delete root.dataset.rcTime; }
    if (wh && wh.bad) chk = { ok: false, msg: `วันที่บนใบเสร็จ${wh.date ? ` <b>${th(wh.date)}</b>` : ""} ไม่สมเหตุสมผลกับการชาร์จนี้ · ตรวจว่าแนบใบเสร็จถูกใบหรือไม่` };
    else if (wh) {
      if (root && root.dataset) { root.dataset.rcDate = wh.date; if (wh.time) root.dataset.rcTime = wh.time; }
      const was = ctx && ctx.date ? `${th(ctx.date)}${ctx.end ? " " + hm(ctx.end) + " น." : ""}` : "", same = ctx && ctx.date === wh.date;
      chk = { ok: true, msg: `📅 บันทึกตามใบเสร็จ: <b>${th(wh.date)}${wh.time ? ` เวลา ${wh.time} น.` : ""}</b>${was && !same ? ` (เดิม ${was})` : ""}` };
      const dt = byId("eDt"), ee = byId("eE"), es = byId("eS"); // edit sheet: show the receipt's date/time in the fields
      if (dt) dt.value = wh.date; if (ee && wh.time) { ee.value = wh.time; if (es && es.value && es.value >= wh.time && dt) es.value = ""; }
    }
    if (chk) h += `<br>${chk.ok ? "" : "⚠️ "}${chk.msg}`; else if (o.time) h += `<br>เวลาบนใบเสร็จ ${o.time} น.`;
    if (diff.length) h += `<br>⚠️ ไม่ตรงกับที่กรอกไว้ — ${diff.join(" · ")}`;
    let cls = got.length ? "ok" : "warn"; let warn = chk && !chk.ok;
    if (warn) cls = "bad";
    if (vehicle && o.plate && vehicle.plate && o.plate !== String(vehicle.plate).replace(/\D/g, "")) {
      const ov = (typeof VEH !== "undefined" ? VEH : []).find((v) => String(v.plate).replace(/\D/g, "") === o.plate);
      warn = true;
      h = `⛔ ใบเสร็จนี้เป็นของรถทะเบียน <b>${o.plate}</b>${ov ? ` (${ov.code})` : ""} ไม่ใช่ ${vehicle.code} (${esc(vehicle.plate)}) · ตรวจว่าแนบใบเสร็จถูกใบหรือไม่<br>` + h; cls = "bad";
    }
    if (warn && root && root.dataset) root.dataset.ocrWarn = "1";
    say(h, cls);
  };
  /* receipt date/time vs charge: date = charge day (time inside start−30 min … end+90 min) · next day is accepted as the issue date */
  /* receipt date/time → the date and time the record is saved with (the receipt is the source of truth)
     PDF text gives the full date · photo OCR gives day + Buddhist year only → month = the one nearest the recorded charge date */
  window.receiptWhen = function (o, ctx) {
    if (!(o.date || o.day)) return null;
    let d = o.date;
    if (!d) { const base = ctx && ctx.date ? new Date(ctx.date + "T12:00:00+07:00") : new Date(), cands = [];
      const now = Date.now() + 7 * 36e5; // a receipt can't be dated in the future
      for (let k = -2; k <= 1; k++) { const x = new Date(Date.UTC(o.year, base.getUTCMonth() + k, o.day)); if (x.getUTCDate() === o.day && x.getUTCFullYear() === o.year && x.getTime() <= now) cands.push(x); }
      cands.sort((a, b) => Math.abs(a - base) - Math.abs(b - base)); if (!cands.length || Math.abs(cands[0] - base) > 20 * 864e5) return { bad: true }; d = cands[0].toISOString().slice(0, 10); }
    const todayISO = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    if (d > todayISO || (ctx && ctx.date && Math.abs(new Date(d) - new Date(ctx.date)) > 31 * 864e5)) return { bad: true, date: d };
    return { date: d, time: o.time ? o.time.slice(0, 5) : null };
  };
})();
