/* เมนู "รายงานประจำเดือน" (ผู้จัดการ) — เล่มส่ง รฟม. ตามแบบเล่มตุลาคม 2569 · 4 ธ.ค. 2569
   เลือกเดือน → เลือกหัวข้อ (ทีละหัวข้อ หรือทั้งหมด) → สร้าง PDF
   ตัวเลข 2.2 และตาราง 3 คำนวณจากข้อมูลจริงทุกครั้ง (mrtareport.js)
   ข้อความ/ภาพ 1.1, 2.1, 2.3, 2.4, 4 และภาพปก เก็บใน monthly_reports (+ ไฟล์ภาพใน profiles/report/<ปี-เดือน>/)
   เดือนที่ยังไม่บันทึก: คัดลอกจากเดือนล่าสุดที่บันทึกไว้ (ตรวจแก้แล้วบันทึก) */
(function () {
  const SEED = {
    s11: { text: "1.1.1 รฟม. ได้มี fax เลขที่ ฝพธ51/1/38 ลงวันที่ 5 สิงหาคม 2569 แจ้งเส้นทางและความถี่ในการให้บริการ (แนบรูป)", imgs: [{ p: "@assets/img/report/p2-routes.jpg", cap: "ข้อมูลเส้นทางและความถี่ในการให้บริการ จำนวน 2 เส้นทาง", full: true }] },
    s21: { text: "บริษัทได้นำส่งแผนการทำงานตามหนังสือขอนำส่งแผนการทำงาน เลขที่ ST69/1007/002 ลงวันที่ 7 ตุลาคม 2569 (รายละเอียดตามรูปภาพ)", imgs: [{ p: "@assets/img/report/p3-timetable.jpg", cap: "ตารางเดินรถ เส้นทางสถานีศูนย์วัฒนธรรมฯ - สถานี รฟม. (วันจันทร์-ศุกร์ และวันเสาร์-อาทิตย์)", full: true }, { p: "@assets/img/report/p4-siriraj.jpg", cap: "ตารางเดินรถ เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช", full: true }] },
    s23: { text: "รายงานด้านคุณภาพของรถที่ให้บริการ รวมถึงอุปกรณ์ต่างๆ ที่รวมอยู่ในสัญญา เช่น กล้องบันทึกภาพ อุปกรณ์ตรวจนับผู้โดยสาร แท่นชาร์จพลังงานรถบัสไฟฟ้า", imgs: [] },
    s24: [
      { t: "อุปสรรคในการเดินรถ บริเวณ ก่อนถึงวงเวียนทางออกประตู 2", d: "เนื่องจาก บริเวณก่อนถึงวงเวียนทางออกประตู 2 ฝั่งซ้าย มีกิ่งไม้ยาวออกมาจากลำต้น ครอบคลุมพื้นที่บนถนน ทำให้ทัศนวิสัยในการเดินรถถูกบดบัง และเกิดการเกี่ยวบริเวณช่วงรถบัสในขณะขับผ่าน", f: "แจ้งหน่วยงานที่เกี่ยวข้องเพื่อดำเนินการตัดแต่งกิ่งไม้ และปรับปรุงพื้นที่ ซึ่งอยู่ในขั้นตอนรอดำเนินการ" },
      { t: "อุปสรรคในการเดินรถ จากเส้นทาง MRT อิสรภาพ – โรงพยาบาลศิริราช", d: "เนื่องจากเส้นทางการเดินรถ MRT อิสรภาพ – โรงพยาบาลศิริราช จุดกลับรถบริเวณลานจอดรถ MRT อิสรภาพ มีพื้นที่ค่อนข้างแคบเป็นอุปสรรคในการกลับรถบัสเป็นอย่างมาก", f: "พนักงานขับรถต้องใช้ความระมัดระวังอย่างมาก และบางครั้งต้องกลับรถตรงบริเวณ หน้าสถานี MRT อิสรภาพ แทน" },
      { t: "อุปสรรคเดินรถเส้นทาง MRT อิสรภาพ – โรงพยาบาลศิริราช", d: "บริเวณจุดจอดรถภายในโรงพยาบาลศิริราชมีการจราจรหนาแน่น ทำให้พื้นที่ในการจอดรถรับส่งผู้โดยสาร ขึ้น-ลง ค่อนข้างยาก", f: "มีการพูดคุยสอบถามและเช็คตารางเวลาการเดินรถของ รพ. ศิริราช เพื่อให้ช่วงเวลาเข้าจอดไม่ทับซ้อนกัน ทำให้เรามีพื้นที่ในการจอดรับ-ส่งผู้โดยสารขึ้น-ลงภายใน รพ.ศิริราช" },
      { t: "อุปสรรคในการเดินรถ บริเวณจุดจอดพระราม 9", d: "บริเวณหน้าเซ็นทรัลพระราม 9 เนื่องจากบริเวณจุดจอดมีพุ่มไม้ยื่นบดบังจุดจอดรับ-ส่ง ทำให้ไม่สามารถมองเห็นผู้โดยสารได้ชัดเจน และไม่สามารถขับรถเข้าเทียบจอดบริเวณจุดจอดได้", f: "มีการจอดรถเลยจุดจอดรับ-ส่ง จากเดิมเล็กน้อย เพื่อให้สามารถจอดรถเทียบช่องจอด สำหรับรับ-ส่งผู้โดยสารขึ้น-ลง ได้อย่างปลอดภัย" },
    ],
    note: "", cover: { imgs: [] },
  };
  const T22 = ["แยกรายคัน", "แยกตามจุดจอด", "แยกตามช่วงเวลา", "แยกตามเวลารอบรถ", "รายคัน STC-01", "รายคัน STC-02", "รายคัน STC-04", "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช แยกจุดจอด", "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช รายวัน"];
  const SECS = [
    ["cover", "ปก", "img1"], ["toc", "สารบัญ", "auto"], ["s11", "1.1 เส้นทางและตารางเดินรถ", "edit"], ["s21", "2.1 แผนการทำงาน", "edit"],
    ...T22.map((t, i) => [`t${i}`, `2.2.${i + 1} ${t}`, "auto"]),
    ["s23", "2.3 คุณภาพรถและอุปกรณ์", "edit"], ["s24", "2.4 ปัญหาอุปสรรค", "list"], ["s3", "3. ตารางการปฏิบัติงานของพนักงาน + 4. ข้อเสนอแนะ", "note"],
  ];
  let M = null, DATA = null, SRC = "", NOTABLE = false, SEL = new Set(SECS.map((s) => s[0]));
  const ym = (d) => iso(d).slice(0, 7), mLabel = (d) => `${MONTH[d.getMonth()]} ${d.getFullYear() + 543}`;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const noTable = (e) => /monthly_reports|does not exist|schema cache/i.test(errMsg(e)) && !/[ก-๙]/.test(errMsg(e));
  const lsKey = (d) => "mrta-mreport-" + ym(d);
  const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };

  const withDefaults = (D) => { ["s11", "s21"].forEach((k) => { if (D[k] && !D[k].imgs.length && !D[k].cleared) D[k].imgs = clone(SEED[k].imgs); }); return D; };
  async function loadMonth(d) { return withDefaults(await loadMonth0(d)); }
  async function loadMonth0(d) {
    NOTABLE = false; SRC = "";
    try {
      const row = (await q(sb.from("monthly_reports").select("data").eq("month", iso(d))))[0];
      if (row) return { ...clone(SEED), ...row.data };
      const prev = (await q(sb.from("monthly_reports").select("month,data").lt("month", iso(d)).order("month", { ascending: false }).limit(1)))[0];
      if (prev) { SRC = mLabel(dObj(prev.month)); const p = prev.data; return { ...clone(SEED), s11: p.s11 || SEED.s11, s21: p.s21 || SEED.s21, s23: p.s23 || SEED.s23, s24: p.s24 || SEED.s24, cover: p.cover || SEED.cover, note: "" }; }
    } catch (e) { if (!noTable(e)) throw e; NOTABLE = true; const l = lsGet(lsKey(d)); if (l) return { ...clone(SEED), ...l }; }
    SRC = SRC || "แบบเล่มตุลาคม 2569"; return clone(SEED);
  }
  async function saveMonth() {
    if (NOTABLE) { try { localStorage.setItem(lsKey(M), JSON.stringify(DATA)); } catch (e) {} toast("บันทึกไว้ในเครื่องนี้แล้ว (รอรัน SQL เพื่อเก็บถาวร)"); return; }
    try { await q(sb.from("monthly_reports").upsert({ month: iso(M), data: DATA, updated_at: new Date().toISOString() }, { onConflict: "month" })); SRC = ""; toast("บันทึกแล้ว"); }
    catch (e) { if (noTable(e)) { NOTABLE = true; return saveMonth(); } toast("บันทึกไม่สำเร็จ: " + errMsg(e)); }
  }
  async function signed(paths) {
    const o0 = {}; paths.filter((x) => x.startsWith("@")).forEach((x) => (o0[x] = x.slice(1))); paths = paths.filter((x) => !x.startsWith("@"));
    if (!paths.length) return o0;
    const { data } = await sb.storage.from("profiles").createSignedUrls(paths, 3600); const o = {};
    (data || []).forEach((x) => { if (x.signedUrl) o[x.path] = x.signedUrl; }); return { ...o0, ...o };
  }
  const status = (k) => {
    if (k === "toc" || k.startsWith("t")) return "สร้างจากข้อมูลระบบ";
    if (k === "cover") return DATA.cover.imgs.length ? "มีภาพปก" : "ไม่มีภาพ (ใช้ปกแบบตัวอักษร)";
    if (k === "s24") return `${DATA.s24.length} เรื่อง`;
    if (k === "s3") return `ตารางจากระบบ · ข้อเสนอแนะ${DATA.note ? " ✓" : " (ว่าง)"}`;
    const s = DATA[k]; return `${s.text ? "ข้อความ ✓" : "ไม่มีข้อความ"} · ภาพ ${s.imgs.length}`;
  };

  async function mreportPage() {
    if (!isMgr()) { location.hash = "#home"; return; }
    if (!M) { const t = dObj(today()); M = new Date(t.getFullYear(), t.getMonth() - 1, 1); }
    main().innerHTML = `<p class="sm" style="margin-top:12px"><span class="spin"></span> กำลังโหลด…</p>`;
    try { DATA = await loadMonth(M); } catch (e) { main().innerHTML = `<div class="empty" style="margin-top:14px"><b>โหลดไม่สำเร็จ</b>${esc(errMsg(e))}</div>`; return; }
    draw();
  }
  function draw() {
    const n = SEL.size;
    main().innerHTML = `<div class="mr-bar"><button class="btn sm" id="mrPrev" aria-label="เดือนก่อน">‹</button><b>${mLabel(M)}</b><button class="btn sm" id="mrNext" aria-label="เดือนถัดไป">›</button></div>
      ${NOTABLE ? `<p class="notice">ยังไม่ได้รัน SQL ไฟล์ <b>MRTA_SQL_รายงานประจำเดือน.sql</b> — ข้อความที่บันทึกจะเก็บไว้ในเครื่องนี้เท่านั้น</p>` : ""}
      ${SRC ? `<p class="notice">เดือนนี้ยังไม่ได้บันทึก — ข้อความและภาพคัดลอกจาก <b>${esc(SRC)}</b> ตรวจแก้แล้วกด “บันทึก” ในแต่ละหัวข้อ</p>` : ""}
      <div class="card mr-list"><div class="mr-h"><b>หัวข้อในเล่ม</b><label class="mr-all"><input type="checkbox" id="mrAll" ${n === SECS.length ? "checked" : ""}> เลือกทั้งหมด</label></div>
      ${SECS.map(([k, t, kind]) => `<div class="mr-row${k.startsWith("t") || k === "toc" ? " sub" : ""}"><label><input type="checkbox" data-k="${k}" ${SEL.has(k) ? "checked" : ""}><span><b>${esc(t)}</b><small>${esc(status(k))}</small></span></label>
        <div class="mr-act">${kind !== "auto" ? `<button class="btn sm" data-ed="${k}">แก้ไข</button>` : ""}<button class="btn sm" data-one="${k}" title="สร้าง PDF เฉพาะหัวข้อนี้">PDF</button></div></div>`).join("")}</div>
      <div class="mr-go"><button class="btn block pri" id="mrPdf" ${n ? "" : "disabled"}>📘 สร้าง PDF ${n === SECS.length ? "ทั้งเล่ม" : `(${n} หัวข้อที่เลือก)`}</button><button class="btn block" id="mrXls">📊 Excel ตาราง 2.2 + 3</button></div>
      <p class="sm" style="margin-top:6px">ตัวเลขผู้โดยสารนับเฉพาะคนขึ้นรถ จากการบันทึกของพนักงานขับรถทุกจุดจอด · สารบัญแสดงเฉพาะหัวข้อที่เลือก</p>`;
    $("mrPrev").onclick = () => { M = new Date(M.getFullYear(), M.getMonth() - 1, 1); mreportPage(); };
    $("mrNext").onclick = () => { M = new Date(M.getFullYear(), M.getMonth() + 1, 1); mreportPage(); };
    $("mrAll").onchange = (e) => { SEL = e.target.checked ? new Set(SECS.map((s) => s[0])) : new Set(); draw(); };
    main().querySelectorAll("[data-k]").forEach((c) => (c.onchange = () => { c.checked ? SEL.add(c.dataset.k) : SEL.delete(c.dataset.k); draw(); }));
    main().querySelectorAll("[data-ed]").forEach((b) => (b.onclick = () => editor(b.dataset.ed)));
    main().querySelectorAll("[data-one]").forEach((b) => (b.onclick = () => makeBook(new Set([b.dataset.one]), b)));
    $("mrPdf").onclick = (e) => makeBook(SEL, e.currentTarget);
    $("mrXls").onclick = async (e) => { const b = e.currentTarget, t = b.textContent; b.disabled = true; b.innerHTML = `<span class="spin"></span> กำลังรวบรวม…`;
      try { const X = window._mrtaBuild, R = await X.collect(M); X.makeXls(R, X.build(R, DATA.note)); } catch (er) { toast("สร้าง Excel ไม่สำเร็จ: " + errMsg(er)); } finally { b.disabled = false; b.textContent = t; } };
  }

  /* ---------- editors ---------- */
  async function editor(k) {
    const s = $("sheet"), title = SECS.find((x) => x[0] === k)[1], D = clone(k === "s24" ? DATA.s24 : k === "s3" ? { note: DATA.note } : DATA[k]);
    const render = async () => {
      let body = "";
      if (k === "s24") body = D.map((x, i) => `<div class="mr-it"><div class="mr-ih"><b>2.4.${i + 1}</b><button class="lnk" data-del="${i}">ลบเรื่องนี้</button></div>
          <div class="fld"><label>หัวข้อ</label><input data-f="t" data-i="${i}" value="${esc(x.t)}"></div><div class="fld"><label>รายละเอียด</label><textarea rows="3" data-f="d" data-i="${i}">${esc(x.d)}</textarea></div><div class="fld"><label>แนวทางแก้ไข</label><textarea rows="2" data-f="f" data-i="${i}">${esc(x.f)}</textarea></div></div>`).join("") + `<button class="btn block" id="mrAdd">+ เพิ่มเรื่อง</button>`;
      else if (k === "s3") body = `<div class="fld"><label>4. เรื่องอื่นๆ (ข้อเสนอแนะ)</label><textarea rows="6" id="mrNote" placeholder="ไม่มีให้เว้นว่าง">${esc(D.note)}</textarea></div><p class="sm">ตารางการปฏิบัติงาน (หัวข้อ 3) สร้างจากตารางงานในระบบ</p>`;
      else {
        const U = await signed(D.imgs.map((x) => x.p));
        body = `${k !== "cover" ? `<div class="fld"><label>ข้อความ</label><textarea rows="4" id="mrTx">${esc(D.text || "")}</textarea></div>` : ""}
          <div class="mr-imgs">${D.imgs.map((x, i) => `<div class="mr-img"><img src="${U[x.p] || ""}" alt=""><div>${k !== "cover" ? `<input data-cap="${i}" placeholder="คำบรรยายภาพ (ไม่บังคับ)" value="${esc(x.cap || "")}"><label class="sm"><input type="checkbox" data-half="${i}" ${x.half ? "checked" : ""}> ครึ่งหน้า (วางคู่กัน)</label><label class="sm"><input type="checkbox" data-full="${i}" ${x.full ? "checked" : ""}> ภาพใหญ่ (เกือบเต็มหน้า)</label>` : ""}
            <div class="mr-ib">${i ? `<button class="btn sm" data-up="${i}">↑</button>` : ""}<button class="btn sm" data-rm="${i}">นำออก</button></div></div></div>`).join("") || `<p class="sm">ยังไม่มีภาพ</p>`}</div>
          ${k === "cover" && D.imgs.length ? "" : `<label class="btn block" style="text-align:center">📷 เพิ่มภาพ<input type="file" accept="image/*" ${k === "cover" ? "" : "multiple"} id="mrFile" hidden></label>`}`;
      }
      s.innerHTML = `<div class="in"><div class="sh"><b>${esc(title)} · ${mLabel(M)}</b><button class="lnk" id="mrX">ปิด</button></div>${body}
        <button class="btn block pri" id="mrSave" style="margin-top:10px">💾 บันทึก</button></div>`;
      s.hidden = false;
      const pull = () => {
        if (k === "s24") s.querySelectorAll("[data-f]").forEach((el) => (D[+el.dataset.i][el.dataset.f] = el.value.trim()));
        else if (k === "s3") D.note = $("mrNote").value.trim();
        else { if ($("mrTx")) D.text = $("mrTx").value.trim(); s.querySelectorAll("[data-cap]").forEach((el) => (D.imgs[+el.dataset.cap].cap = el.value.trim())); s.querySelectorAll("[data-half]").forEach((el) => (D.imgs[+el.dataset.half].half = el.checked)); s.querySelectorAll("[data-full]").forEach((el) => (D.imgs[+el.dataset.full].full = el.checked)); }
      };
      $("mrX").onclick = () => (s.hidden = true);
      s.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { pull(); D.splice(+b.dataset.del, 1); render(); }));
      if ($("mrAdd")) $("mrAdd").onclick = () => { pull(); D.push({ t: "", d: "", f: "" }); render(); };
      s.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { pull(); D.imgs.splice(+b.dataset.rm, 1); if (!D.imgs.length) D.cleared = true; render(); }));
      s.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { pull(); const i = +b.dataset.up; [D.imgs[i - 1], D.imgs[i]] = [D.imgs[i], D.imgs[i - 1]]; render(); }));
      if ($("mrFile")) $("mrFile").onchange = async (e) => {
        pull(); const fs = [...e.target.files]; if (!fs.length) return; toast(`กำลังอัปโหลด ${fs.length} ภาพ…`);
        try { for (let i = 0; i < fs.length; i++) { const b = await shrink(fs[i], 2000, 0.88), p = `report/${ym(M)}/${k}/${Date.now()}-${i}.jpg`; const { error } = await sb.storage.from("profiles").upload(p, b, { contentType: "image/jpeg", upsert: false }); if (error) throw error; D.imgs.push({ p, cap: "", half: false }); D.cleared = false; } }
        catch (er) { toast("อัปโหลดไม่สำเร็จ: " + errMsg(er)); }
        render();
      };
      $("mrSave").onclick = async (e) => { pull(); const b = e.currentTarget; b.disabled = true;
        if (k === "s24") DATA.s24 = D.filter((x) => x.t || x.d || x.f); else if (k === "s3") DATA.note = D.note; else DATA[k] = D;
        await saveMonth(); s.hidden = true; draw(); };
    };
    render();
  }

  /* ---------- PDF ---------- */

  /* ธีมสีของเล่ม [สีหลัก, สีทอง] */
  const THEMES = Array.from({ length: 12 }, () => ["#13294b", "#c9a227"]); // ทุกเดือนใช้ธีมเดียว กรมท่า-ทอง (ผู้จัดการ 4 ธ.ค. 2569)
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), toHex = (a) => "#" + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const rgba = (h, a) => `rgba(${hx(h).join(",")},${a})`;
  const mix = (h, t) => toHex(hx(h).map((v) => v + (255 - v) * t)), dark = (h, t) => toHex(hx(h).map((v) => v * (1 - t)));
  function themed(html, m) {
    const [P, A] = THEMES[m.getMonth()];
    const map = { "#4a2c8c": P, "#5b3fa0": P, "#f07c1f": A, "#2b1760": dark(P, 0.35), "#2c2350": dark(P, 0.45), "#6d4bc4": mix(P, 0.22), "#8a6fd1": mix(P, 0.35), "#b9a7e6": mix(P, 0.6),
      "#d9cff5": mix(P, 0.78), "#f7b27a": mix(A, 0.35), "#f7f5fc": mix(P, 0.95), "#f5f2fb": mix(P, 0.95), "#efe9fb": mix(P, 0.93), "#f1eef8": mix(P, 0.92), "#efecf6": mix(P, 0.9),
      "#e3def0": mix(P, 0.85), "#d9d2ea": mix(P, 0.8), "#cfc8e3": mix(P, 0.75) };
    return html.replace(/#[0-9a-f]{6}\b/gi, (c) => map[c.toLowerCase()] || c);
  }

  /* หมายเหตุ: ห้ามใส่ letter-spacing / overflow-wrap กับข้อความไทย — html2canvas จะวาดทีละตัวอักษร สระ/วรรณยุกต์เพี้ยนบน iPad */
  /* annual-report look for the front pages (cover, contents, 1.1, 2.1, 2.3, 2.4) — manager 4 ธ.ค. 2569 */
  const BCSS = `<style>
    .bk,.cv,.cv2,.cv3,.tc,.arw,.arh,.arf{font-family:"Anuphan","IBM Plex Sans Thai",sans-serif;color:#1d1b2e}
    .bk{font-size:13.5px;line-height:1.85}
    .bk .op{margin:0 0 20px;padding-bottom:14px;border-bottom:1px solid #e3def0;position:relative}
    .bk .op .no{font-size:58px;font-weight:300;color:#f07c1f;line-height:1;letter-spacing:-1px}
    .bk .op h1{font-size:25px;font-weight:700;color:#4a2c8c;margin:6px 0 0;line-height:1.35}
    .bk .op::after{content:"";position:absolute;left:0;bottom:-2px;width:86px;height:3px;background:#4a2c8c}
    .bk h2{font-size:17px;font-weight:700;color:#4a2c8c;margin:10px 0 8px;padding-left:12px;border-left:4px solid #f07c1f;line-height:1.4}
    .bk p.tx{margin:0 0 12px;text-align:left;text-indent:40px}
    .bk .fig{margin:10px 0 18px}.bk .fig .ph{width:100%;background:#f5f2fb center/contain no-repeat;border:1px solid #e3def0;border-radius:6px}
    .bk .fig img{display:block;max-width:100%;max-height:430px;margin:0 auto;border:1px solid #e3def0;border-radius:6px}
    .bk .fc{font-size:11.5px;color:#6b6880;margin-top:6px;line-height:1.5}.bk .fc b{color:#4a2c8c;margin-right:6px}
    .bk .pair{display:flex;gap:16px;margin:10px 0 18px}.bk .pair .fig{flex:1;margin:0}.bk .pair img{max-height:250px}
    .bk .iss{background:#f7f5fc;border-left:4px solid #4a2c8c;border-radius:0 8px 8px 0;padding:12px 16px 10px;margin:0 0 14px}
    .bk .iss h3{font-size:14.5px;color:#4a2c8c;margin:0 0 4px;font-weight:700}.bk .iss p{margin:0 0 6px;text-align:left}
    .bk .iss .fx{font-size:11px;font-weight:700;color:#f07c1f;margin-top:4px}
    .arh{position:absolute;left:34px;right:34px;top:24px;display:flex;justify-content:space-between;align-items:center;font-size:10.5px;color:#6b6880;padding-bottom:8px;border-bottom:1px solid #e3def0}
    .arh b{color:#4a2c8c}.arh::after{content:"";position:absolute;left:0;bottom:-1px;width:60px;height:2px;background:#f07c1f}
    .arf{position:absolute;left:34px;right:34px;bottom:22px;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#6b6880}
    .arf .pn{background:#4a2c8c;color:#fff;font-weight:700;min-width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;padding:0 6px;font-size:11px}
    .pgno{position:absolute;right:34px;bottom:12px;font-size:10px;color:#555}
    .cv{position:absolute;inset:0;display:flex;flex-direction:column;background:#fff}
    .cv .hero{height:600px;position:relative;border-radius:0;background:linear-gradient(135deg,#2b1760 0%,#4a2c8c 55%,#6d4bc4 100%) center/cover no-repeat;overflow:hidden}
    .cv .hero .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(26,14,58,.05) 40%,rgba(26,14,58,.65) 100%)}
    .cv .hero .ring{position:absolute;border-radius:50%;border:2px solid rgba(255,255,255,.14)}
    .cv .hero .big{position:absolute;right:40px;bottom:-30px;font-size:260px;font-weight:700;color:rgba(255,255,255,.12);line-height:1}
    .cv .logos{position:absolute;left:40px;top:36px;background:#fff;border-radius:10px;padding:10px 16px;display:flex;gap:16px;align-items:center}
    .cv .logos img{height:46px}.cv .logos i{width:1px;height:40px;background:#e3def0}
    .cv .hero .tag{position:absolute;left:40px;bottom:34px;color:#fff;font-size:15px;letter-spacing:3px;font-weight:600}
    .cv .body{flex:1;padding:44px 48px 0;position:relative}
    .cv .kick{font-size:13px;letter-spacing:4px;color:#f07c1f;font-weight:700}
    .cv h1{font-size:54px;color:#4a2c8c;margin:4px 0 0;line-height:1.25;font-weight:700}
    .cv .mo{font-size:30px;color:#1d1b2e;font-weight:300;margin-top:2px}
    .cv .rule{width:90px;height:3px;background:#f07c1f;margin:22px 0 18px}
    .cv .pj{font-size:15.5px;color:#4b4760;line-height:1.7}.cv .pj b{color:#1d1b2e}
    .cv .foot{position:absolute;left:48px;right:48px;bottom:30px;display:flex;justify-content:space-between;font-size:11px;color:#6b6880;border-top:1px solid #e3def0;padding-top:10px}
    .cv .strip{position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#4a2c8c 0 70%,#f07c1f 70% 100%)}

    .cv2{position:absolute;inset:0;overflow:hidden;background:#fff}
    .cv2 .ph{position:absolute;left:0;right:0;top:0;bottom:62px;background:#dfe4ee center bottom/cover no-repeat}
    .cv2 .c1{position:absolute;width:920px;height:920px;border-radius:50%;left:170px;top:-380px;background:#4a2c8c;opacity:.96}
    .cv2 .c2{position:absolute;width:300px;height:300px;border-radius:50%;left:610px;top:-120px;background:#8a6fd1}
    .cv2 .lg{position:absolute;left:36px;top:34px;background:#fff;border-radius:10px;padding:8px 14px;display:flex;gap:12px;align-items:center}
    .cv2 .lg img{height:42px}.cv2 .lg i{width:1px;height:36px;background:#e3def0}
    .cv2 .tx{position:absolute;right:52px;top:170px;width:470px;text-align:right;color:#fff}
    .cv2 .tx .yr{font-size:40px;font-weight:300;line-height:1.2}.cv2 .tx h1{font-size:62px;font-weight:700;margin:0;line-height:1.15;color:#fff;letter-spacing:-.5px}
    .cv2 .tx .en{font-size:13px;letter-spacing:4px;color:#f7b27a;font-weight:600;margin-top:10px}.cv2 .tx p{font-size:15px;line-height:1.6;margin:14px 0 0;color:#efe9fb}
    .cv2 .ft{position:absolute;left:0;right:0;bottom:0;height:62px;background:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 36px;font-size:11.5px;color:#4a2c8c;font-weight:600}
    .cv2 .ft::after{content:"";position:absolute;left:0;bottom:0;width:38%;height:5px;background:#4a2c8c}
    .cv3{position:absolute;inset:0;overflow:hidden;background:#fff}
    .cv3 .blk{position:absolute;left:0;right:0;top:0;height:860px;background:#4a2c8c;overflow:hidden}
    .cv3 .p1{position:absolute;width:470px;height:470px;border-radius:50%;left:-170px;top:-170px;background:#ccc center/cover no-repeat}
    .cv3 .p2{position:absolute;width:640px;height:640px;border-radius:50%;left:360px;top:300px;background:#ccc 35% center/cover no-repeat}
    .cv3 .p3{position:absolute;width:260px;height:260px;border-radius:50%;left:640px;top:640px;background:#4a2c8c}
    .cv3 .tx{position:absolute;left:52px;top:390px;width:330px;color:#fff}
    .cv3 .tx h2{font-size:34px;font-weight:400;line-height:1.3;margin:0;color:#fff}.cv3 .tx p{font-size:13.5px;line-height:1.65;color:#efe9fb;margin:16px 0 0}
    .cv3 .url{position:absolute;right:40px;top:26px;font-size:11px;color:#efe9fb;letter-spacing:1px}
    .cv3 .bt{position:absolute;left:52px;right:44px;bottom:70px;display:flex;justify-content:space-between;align-items:center}
    .cv3 .bt span{font-size:14px;color:#4a2c8c;font-weight:600}.cv3 .bt img{height:64px}
    .cv3 .bar{position:absolute;left:0;bottom:0;width:30%;height:5px;background:#4a2c8c}

    .tab{position:absolute;left:0;top:0;width:100px;height:58px;overflow:hidden}.tab i{position:absolute;left:-34px;top:0;width:118px;height:58px;background:#4a2c8c;transform:skewX(-20deg)}
    .tab span{position:absolute;left:28px;top:11px;font-size:25px;font-weight:700;color:#f07c1f;font-family:"Anuphan",sans-serif}
    .rhd{position:absolute;right:34px;top:22px;font-size:10px;color:#8a879b;font-family:"Anuphan",sans-serif}
    .fco{position:absolute;left:34px;bottom:22px;font-size:9.5px;color:#8a879b;font-family:"Anuphan",sans-serif}
    .cor{position:absolute;right:0;bottom:0;width:330px;height:120px;overflow:hidden}
    .cor .a{position:absolute;right:-60px;bottom:-70px;width:470px;height:100px;background:#4a2c8c;transform:rotate(-13deg);transform-origin:100% 100%}
    .cor .b{position:absolute;right:-50px;bottom:24px;width:470px;height:10px;background:#f07c1f;transform:rotate(-13deg);transform-origin:100% 100%}
    .cor img{position:absolute;right:18px;bottom:8px;height:42px}
    .bk .op2{margin:4px 0 18px}.bk .op2 .k{display:inline-block;background:#f07c1f;color:#fff;font-size:11px;font-weight:700;padding:2px 10px;margin-bottom:8px}
    .bk .op2 h1{margin:0;font-size:31px;line-height:1.25;font-weight:700}.bk .op2 h1 span{display:block;color:#4a2c8c}.bk .op2 h1 em{display:block;font-style:normal;color:#f07c1f}
    .bk .op2 .ln{width:70px;height:4px;background:#4a2c8c;margin-top:12px}
    .cv4{position:absolute;inset:0;overflow:hidden;background:#4a2c8c;font-family:"Anuphan",sans-serif}
    .cv4 .ph{position:absolute;inset:0;background:#333 center/cover no-repeat}.cv4 .ov{position:absolute;inset:0}
    .cv4 .lg{position:absolute;left:50%;top:58px;transform:translateX(-50%);background:#fff;border-radius:12px;padding:10px 18px;display:flex;gap:14px;align-items:center}
    .cv4 .lg img{height:54px}.cv4 .lg i{width:1px;height:46px;background:#ddd}
    .cv4 .tx{position:absolute;left:58px;top:250px;width:560px;color:#fff}
    .cv4 .tx .k{font-size:13px;letter-spacing:5px;color:#f07c1f;font-weight:700}
    .cv4 .tx h1{margin:4px 0 0;font-size:70px;line-height:1.12;font-weight:700;color:#fff}.cv4 .tx h1 em{display:block;font-style:normal;color:#f07c1f}
    .cv4 .tx .mo{font-size:34px;font-weight:600;margin-top:8px;color:#fff}.cv4 .tx .tg{font-size:17px;font-weight:600;margin-top:16px;color:#fff}
    .cv4 .tx .pj{font-size:13px;line-height:1.65;margin-top:6px;color:#e8e8ee}
    .cv4 .co{position:absolute;right:0;bottom:0;width:794px;height:300px;overflow:hidden}
    .cv4 .co .w{position:absolute;right:-80px;bottom:92px;width:900px;height:10px;background:#fff;transform:rotate(-20deg);transform-origin:100% 100%}
    .cv4 .co .g{position:absolute;right:-80px;bottom:34px;width:900px;height:44px;background:#f07c1f;transform:rotate(-20deg);transform-origin:100% 100%}
    .cv4 .co .n{position:absolute;right:-80px;bottom:-140px;width:900px;height:160px;background:#4a2c8c;transform:rotate(-20deg);transform-origin:100% 100%}
    .cv4 .ft{position:absolute;left:58px;bottom:40px;font-size:12px;color:#fff;line-height:1.6}.cv4 .ft b{color:#f07c1f}
    .bc{position:absolute;inset:0;background:#4a2c8c;overflow:hidden;font-family:"Anuphan",sans-serif;color:#fff;text-align:center}
    .bc .lg{position:absolute;left:50%;top:380px;transform:translateX(-50%);background:#fff;border-radius:14px;padding:14px 24px;display:flex;gap:18px;align-items:center}.bc .lg img{height:80px}.bc .lg i{width:1px;height:66px;background:#ddd}
    .bc .nm{position:absolute;left:0;right:0;top:530px;font-size:22px;font-weight:700}.bc .sb{position:absolute;left:0;right:0;top:568px;font-size:14px;color:#f07c1f;letter-spacing:2px;font-weight:600}
    .bc .ds{position:absolute;left:0;right:0;top:610px;font-size:13px;color:#d8dbe6;line-height:1.7}
    .bc .co{position:absolute;left:0;top:0;width:794px;height:260px;overflow:hidden}
    .bc .co .g{position:absolute;left:-80px;top:40px;width:900px;height:22px;background:#f07c1f;transform:rotate(-14deg);transform-origin:0 0}
    .bc .co .w{position:absolute;left:-80px;top:76px;width:900px;height:6px;background:#fff;transform:rotate(-14deg);transform-origin:0 0}
    .tc2{position:absolute;inset:0;padding:78px 64px 0 64px;font-family:"Anuphan",sans-serif}
    .tc2 h1{margin:0;font-size:36px;font-weight:700;color:#4a2c8c;line-height:1.2}.tc2 h1 em{font-style:normal;color:#f07c1f;margin-left:10px}
    .tc2 .mo{font-size:13px;color:#8a879b;margin:4px 0 22px}
    .tc2 .tr2{display:flex;align-items:center;gap:12px;padding:5px 0;font-size:12.5px;color:#3c3a4d}.tc2 .tr2 .t{flex:1}.tc2 .tr2 .p{font-weight:700;color:#4a2c8c;min-width:28px;text-align:right}
    .tc2 .tr2 .b{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:24px;padding:0 4px;font-size:11.5px;font-weight:700}
    .tc2 .tr2.l1{padding-top:12px;font-size:15px;font-weight:700;color:#4a2c8c}.tc2 .tr2.l1 .b{background:#f07c1f;color:#fff}
    .tc2 .tr2.l2 .b{border:1.5px solid #f07c1f;color:#f07c1f;background:#fff}.tc2 .tr2.l2{padding-left:10px}
    .tc2 .tr2.l3{padding-left:56px;font-size:11.5px;color:#6b6880}.tc2 .tr2.l3 .p{font-weight:600}
    .cv5{position:absolute;inset:0;overflow:hidden;background:#13294b}.cv5 img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .cv5 .mb{position:absolute;left:21px;top:398px;width:332px;height:62px;clip-path:polygon(10% 0,100% 0,90% 100%,0 100%);background:linear-gradient(100deg,#c99a3c 0%,#f3d77f 38%,#f7e3a0 52%,#e2bd5e 78%,#c4923a 100%);display:flex;align-items:center;justify-content:center}
    .cv5 .mb span{font-family:"Anuphan",sans-serif;font-weight:700;font-size:31px;color:#13294b;padding-top:2px}
    .cor.sm{width:240px;height:70px}.cor.sm .a{bottom:-82px}.cor.sm .b{bottom:10px;height:7px}.cor.sm img{height:30px;bottom:4px;right:12px}
    .rpn .rp .lg{display:none}.rpn .rp .stamp{display:none}
    .rpn .rp .tt{text-align:left;color:#4a2c8c;font-size:14px;font-weight:700;border-left:4px solid #f07c1f;padding-left:9px;margin:0 0 8px}
    .rpn .rp table.mrt th,.rpn .rp table.duty th{background:#4a2c8c!important;color:#fff}.rpn .rp th.htot{background:#f07c1f!important;color:#4a2c8c}
    .rpn .rp table.mrt td,.rpn .rp table.mrt th{border-color:#9aa6bd}.rpn .rp td.gry,.rpn .rp .gry{background:#e9edf4}.rpn .rp td.hd1{color:#4a2c8c}
    .rpn .rp td.mband{background:#f07c1f;color:#4a2c8c}.rpn .rp tr.mtot td{background:#4a2c8c;color:#fff}
    .rpn .rp td.hd{background:#f7edcc}.rpn .rp td.gr{background:#eef2f8}.rpn .rp td.nt{background:#eceff4}.rpn .rp td.mpk{background:#f7edcc}.rpn .rp td.mhi{background:#dfe6f2}
    .rpn .rp table.mrt td[style]{background:#dfe6f2!important}.rpn .rp h2.rh{color:#4a2c8c;border-left:4px solid #f07c1f;padding-left:9px}
    .rpn .rp .dutyh img{display:none}
    .tc{position:absolute;inset:0;display:flex}
    .tc .side{width:270px;background:#efe9fb;color:#4a2c8c;padding:60px 30px;position:relative}.tc .side .cap{width:60px;height:4px;background:#f07c1f;margin-bottom:16px}
    .tc .side h1{position:absolute;left:30px;bottom:110px;font-size:58px;margin:0;line-height:1.1;color:#4a2c8c;font-weight:700}.tc .side .en{position:absolute;left:32px;bottom:86px;font-size:12px;letter-spacing:6px;color:#f07c1f;font-weight:600}
    .tc .side .mo{font-size:14px;color:#4a2c8c;line-height:1.6;font-weight:600}
    .tc .list{flex:1;padding:70px 44px 60px 36px}
    .tc .tcr{display:flex;align-items:baseline;gap:10px;padding:6px 0;border-bottom:1px solid #efecf6;font-size:13px;color:#4b4760}
    .tc .tcr .t{flex:1}.tc .tcr .p{font-weight:600;color:#4a2c8c;min-width:26px;text-align:right}
    .tc .tcr.l1{padding-top:14px;font-size:15px;color:#1d1b2e;font-weight:700;border-bottom:1px solid #d9d2ea}.tc .tcr.l1 .no{color:#f07c1f;font-size:22px;font-weight:300;min-width:34px}
    .tc .tcr.l2{padding-left:44px;color:#1d1b2e}.tc .tcr.l3{padding-left:64px;font-size:12px}
  </style>`;
  const dataURL = async (url) => { const r = await fetch(url); const b = await r.blob(); return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };

  /* image/text blocks → pages, measured in the browser so nothing is cut */
  function blocksOf(k, D, U, FIG) {
    const B = [], fig = (x, half) => { FIG.n++; return `<div class="fig"><img src="${U[x.p] || ""}" alt=""${x.full && !half ? ' style="max-height:620px"' : ""}>${`<div class="fc"><b>ภาพที่ ${FIG.n}</b>${esc(x.cap || "")}</div>`}</div>`; };
    if (D.text) B.push({ h: `<p class="tx">${esc(D.text).replace(/\n/g, "<br>")}</p>` });
    for (let i = 0; i < D.imgs.length; i++) {
      const x = D.imgs[i], y = D.imgs[i + 1];
      if (x.half && y && y.half) { B.push({ h: `<div class="pair">${fig(x, 1)}${fig(y, 1)}</div>` }); i++; }
      else B.push({ h: fig(x) });
    }
    return B;
  }
  async function paginate(blocks) {
    const H = 1123 - 84 - 110, box = document.createElement("div");
    box.style.cssText = "position:fixed;left:-30000px;top:0;width:726px;background:#fff"; box.innerHTML = BCSS + `<div class="bk" id="mrMeasure"></div>`; document.body.appendChild(box);
    const m = box.querySelector("#mrMeasure"), pages = []; let cur = [], used = 0;
    try {
      for (const b of blocks) {
        m.innerHTML = b.h; await Promise.all([...m.querySelectorAll("img")].map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
        const hgt = m.offsetHeight + 4;
        if (cur.length && (b.brk || used + hgt > H || (b.keep && used + hgt + 120 > H))) { pages.push(cur); cur = []; used = 0; }
        cur.push(b); used += hgt; if (b.mark) b.mark.page = pages.length;
      }
      if (cur.length) pages.push(cur);
    } finally { box.remove(); }
    return pages;
  }


  /* ---------- dashboard page before each data page (manager 4 ธ.ค. 2569) ---------- */
  const DCSS = `<style>
    .db{font-family:"Anuphan","IBM Plex Sans Thai",sans-serif;color:#1d1b2e}
    .db .hd .k{font-size:11px;letter-spacing:3px;color:#f07c1f;font-weight:700}.db .hd h2{font-size:21px;color:#4a2c8c;margin:2px 0 2px;font-weight:700;line-height:1.35}.db .hd p{margin:0 0 14px;color:#6b6880;font-size:12px}
    .db .kp{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px}
    .db .kt{background:#4a2c8c;border-radius:4px;padding:10px 12px;border:1.5px solid #f07c1f}.db .kt.o{background:#fff;border-color:#4a2c8c}.db .kt.o span,.db .kt.o small{color:#6b6880}.db .kt.o b{color:#4a2c8c}
    .db .kt span{display:block;font-size:11px;color:#d9cff5;line-height:1.35}.db .kt b{display:block;font-size:26px;color:#fff;font-weight:700;line-height:1.25}.db .kt small{font-size:10.5px;color:#f07c1f}
    .db .pn{overflow:hidden;border:1px solid #e3def0;border-radius:10px;padding:12px 14px 10px;margin-bottom:14px}.db .pn h4{margin:0 0 8px;font-size:13px;color:#4a2c8c}
    .db .lg{font-size:10px;color:#6b6880;margin-top:4px}.db .lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 4px 0 10px;vertical-align:-1px}
    .db .cc{display:flex;align-items:flex-end;gap:2px;height:170px;border-bottom:1px solid #cfc8e3;position:relative}
    .db .cc .c{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;position:relative}
    .db .cc .c i{display:block;width:78%;background:#4a2c8c;border-radius:2px 2px 0 0}.db .cc .c i.h{background:#f07c1f}.db .cc .c i.z{background:#b9a7e6}
    .db .cc .c em{font-style:normal;font-size:8.5px;color:#4b4760;margin-bottom:1px}
    .db .cx{display:flex;gap:2px}.db .cx span{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-align:center;font-size:8.5px;color:#6b6880;padding-top:2px}
    .db .hb{display:flex;align-items:center;gap:8px;margin:5px 0;font-size:11.5px}.db .hb .l{width:190px;flex-shrink:0;color:#1d1b2e;line-height:1.3}.db .hb .t{flex:1;background:#f1eef8;border-radius:4px;height:16px;position:relative}
    .db .hb .t i{display:block;height:100%;border-radius:4px;background:#4a2c8c}.db .hb .t i.o{background:#f07c1f}.db .hb .v{width:86px;text-align:right;font-weight:600;color:#4a2c8c}
    .db .sb{display:flex;height:26px;border-radius:6px;overflow:hidden;margin:4px 0 2px}.db .sb div{display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden}
    .db .d7{display:grid;grid-template-columns:repeat(7,1fr);gap:7px}
    .db .d7 .dt{border:1.5px solid #e3def0;border-radius:6px;padding:8px 6px 7px;text-align:center;background:#fff}
    .db .d7 .dt.we{background:#f7f5fc}.db .d7 .dt.top{background:#4a2c8c;border-color:#f07c1f}.db .d7 .dt.top span,.db .d7 .dt.top small{color:#d9cff5}.db .d7 .dt.top b{color:#fff}.db .d7 .dt.top u.up{color:#f07c1f}
    .db .d7 span{display:block;font-size:11px;color:#6b6880}.db .d7 b{display:block;font-size:25px;font-weight:700;color:#4a2c8c;line-height:1.2;margin-top:2px}.db .d7 small{display:block;font-size:9.5px;color:#8a879b}
    .db .d7 i{display:block;height:5px;background:#f1eef8;border-radius:3px;margin:6px 4px 4px;overflow:hidden}.db .d7 i em{display:block;height:100%;background:#f07c1f}
    .db .d7 u{display:block;text-decoration:none;font-size:11px;font-weight:700}.db .d7 u.up{color:#2b7a3d}.db .d7 u.dn{color:#b0263b}
    .db .two{display:grid;grid-template-columns:1fr 1fr;gap:14px}.db .two .hb .l{width:118px}.db .two .hb .v{width:78px}.db .kt b.s{font-size:16px;line-height:1.35;padding-top:4px}.db .note{font-size:10.5px;color:#6b6880;margin-top:6px}
  </style>`;
  const nv = (x) => (typeof x === "number" ? x : 0), f0 = (v) => (v || 0).toLocaleString("th-TH"), f1 = (v) => (Math.round(v * 10) / 10).toLocaleString("th-TH");
  const colOf = (pg, j) => pg.rows.map((r) => nv(r[j] && r[j].v));
  const PAL = ["#4a2c8c", "#f07c1f", "#8a6fd1", "#2f9e8f", "#c04f7a", "#6b6880"];
  function kpis(list) { return `<div class="kp">${list.map(([l, v, sub, o]) => `<div class="kt${o ? " o" : ""}"><span>${l}</span><b${/^[\d,.]+$/.test(String(v)) || String(v).length <= 9 ? "" : ' class="s"'}>${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>`).join("")}</div>`; }
  function cols(vals, labels, hol, h = 170) {
    const mx = Math.max(1, ...vals), top = vals.indexOf(Math.max(...vals));
    return `<div class="cc" style="height:${h}px">${vals.map((v, i) => `<div class="c">${i === top && v ? `<em>${f0(v)}</em>` : ""}<i class="${hol && hol[i] ? "h" : v ? "" : "z"}" style="height:${v ? Math.max(2, (v / mx) * (h - 16)) : 1}px"></i></div>`).join("")}</div><div class="cx">${labels.map((l) => `<span>${l}</span>`).join("")}</div>`;
  }
  /* กราฟเส้น (SVG) · ป้ายแกนนอนเอียง อยู่ในกรอบกราฟเสมอ */
  function lines(vals, labels, h = 240) {
    const W = 690, L = 44, R = 18, T = 16, B = 46, n = vals.length, mx = Math.max(1, ...vals) * 1.18, step = Math.pow(10, Math.floor(Math.log10(mx))) / 2, top = Math.ceil(mx / step) * step;
    const x = (i) => L + (n > 1 ? (i * (W - L - R)) / (n - 1) : (W - L - R) / 2), y = (v) => T + (h - T - B) * (1 - v / top);
    const pts = vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" "), iMax = vals.indexOf(Math.max(...vals)), iMin = vals.indexOf(Math.min(...vals.filter((v) => v > 0)));
    const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(top * f)}" y2="${y(top * f)}" stroke="#e3def0" stroke-width="1"/><text x="${L - 6}" y="${y(top * f) + 3}" font-size="9" fill="#8a879b" text-anchor="end">${f0(Math.round(top * f))}</text>`).join("");
    const lab = labels.map((t, i) => `<text transform="translate(${x(i) + 3},${h - B + 10}) rotate(-55)" font-size="8.6" fill="#6b6880" text-anchor="end">${esc(t)}</text>`).join("");
    const dot = (i, c) => `<circle cx="${x(i)}" cy="${y(vals[i])}" r="4.5" fill="${c}" stroke="#fff" stroke-width="1.5"/><text x="${x(i)}" y="${y(vals[i]) - 9}" font-size="10" font-weight="700" fill="${c}" text-anchor="middle">${f0(vals[i])}</text>`;
    return `<svg viewBox="0 0 ${W} ${h + 6}" width="100%" style="display:block;overflow:hidden">${grid}<polygon points="${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}" fill="#f7f5fc"/>
      <polyline points="${pts}" fill="none" stroke="#4a2c8c" stroke-width="2.2" stroke-linejoin="round"/>${vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="2.6" fill="#4a2c8c"/>`).join("")}${dot(iMax, "#f07c1f")}${iMin >= 0 && iMin !== iMax ? dot(iMin, "#4a2c8c") : ""}${lab}</svg>`;
  }
  function hbars(items, o) { const mx = Math.max(1, ...items.map((x) => x[1])), tot = items.reduce((t, x) => t + x[1], 0);
    return items.map(([l, v]) => `<div class="hb"><span class="l">${esc(l)}</span><span class="t"><i class="${o ? "o" : ""}" style="width:${(v / mx) * 100}%"></i></span><span class="v">${f0(v)}${tot ? ` · ${f1((v / tot) * 100)}%` : ""}</span></div>`).join(""); }
  function share(items) { const tot = items.reduce((t, x) => t + x[1], 0) || 1;
    return `<div class="sb">${items.map(([l, v], i) => (v ? `<div style="width:${(v / tot) * 100}%;background:${PAL[i % PAL.length]}">${(v / tot) * 100 > 9 ? `${esc(l)} ${f1((v / tot) * 100)}%` : ""}</div>` : "")).join("")}</div><div class="lg">${items.map(([l, v], i) => `<i style="background:${PAL[i % PAL.length]}"></i>${esc(l)} ${f0(v)}`).join("")}</div>`; }
  const legDays = `<div class="lg"><i style="background:#4a2c8c"></i>วันทำงาน<i style="background:#f07c1f"></i>วันหยุด/วันหยุดพิเศษ<i style="background:#b9a7e6"></i>ไม่มีผู้โดยสาร/ไม่วิ่ง</div>`;

  function dashboard(pg, R, no) {
    const days = R.days, dn = days.map((d) => dObj(d).getDate()), hol = days.map((d) => dObj(d).getDay() % 6 === 0 || !!(typeof HOLIDAYS !== "undefined" && HOLIDAYS[d]));
    const avg = (arr, sel) => { const xs = arr.filter((_, i) => sel(i)); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0; };
    const bestDay = (arr) => { const m = Math.max(...arr), i = arr.indexOf(m); return m ? `${dn[i]} ${MONTH[dObj(days[i]).getMonth()].slice(0, 3)}. · ${f0(m)} คน` : "–"; };
    const head = (sub) => `<div class="hd"><div class="k">DASHBOARD</div><h2>${esc(no)} ${esc(sub)}</h2><p>สรุปภาพรวมของข้อมูลในหน้าถัดไป · ${esc(R.label)} · ผู้โดยสารนับเฉพาะคนขึ้นรถ</p></div>`;
    let b = "";
    if (pg.key === "bus") {
      const T = colOf(pg, 7), cars = [3, 4, 5, 6].map((j) => [pg.cols[j][0], colOf(pg, j).reduce((a, c) => a + c, 0)]).filter((x) => x[1]);
      const tot = T.reduce((a, c) => a + c, 0);
      b = head("สรุปผู้ใช้บริการ แยกรายคัน") + kpis([["ผู้ใช้บริการทั้งเดือน", f0(tot), "คน"], ["เฉลี่ยต่อวัน", f0(Math.round(tot / days.length)), `${days.length} วัน`], ["เฉลี่ยวันทำงาน", f0(Math.round(avg(T, (i) => !hol[i]))), "คน/วัน"], ["วันที่มากที่สุด", bestDay(T).split(" · ")[0], bestDay(T).split(" · ")[1] || "", 1]])
        + `<div class="pn"><h4>ผู้ใช้บริการรายวัน (ทุกคัน)</h4>${cols(T, dn, hol)}${legDays}</div><div class="two"><div class="pn"><h4>สัดส่วนตามรถ</h4>${share(cars)}</div><div class="pn"><h4>ผู้ใช้บริการรายคัน</h4>${hbars(cars)}</div></div>`;
    } else if (pg.key === "stop") {
      const A = colOf(pg, 4).reduce((a, c) => a + c, 0), B = colOf(pg, 8).reduce((a, c) => a + c, 0);
      const st = (j0, j1, pre) => Array.from({ length: j1 - j0 + 1 }, (_, k) => [`${pre}${pg.cols[j0 + k][0]}`, colOf(pg, j0 + k).reduce((a, c) => a + c, 0)]);
      const sa = st(1, 3, ""), sbb = st(5, 7, ""), all = [...sa, ...sbb].sort((x, y) => y[1] - x[1]);
      b = head("สรุปผู้ใช้บริการ แยกตามจุดจอด") + kpis([["ผู้ใช้บริการทั้งเดือน", f0(A + B), "คน"], ["ศูนย์วัฒนธรรม → รฟม.", f0(A), `${f1(((A) / (A + B || 1)) * 100)}%`], ["รฟม. → ศูนย์วัฒนธรรม", f0(B), `${f1((B / (A + B || 1)) * 100)}%`, 1], ["จุดที่ขึ้นมากที่สุด", esc(all[0] ? all[0][0] : "–"), all[0] ? `${f0(all[0][1])} คน` : ""]])
        + `<div class="pn"><h4>สัดส่วนตามทิศทาง</h4>${share([["ศูนย์วัฒนธรรม → รฟม.", A], ["รฟม. → ศูนย์วัฒนธรรม", B]])}</div>
        <div class="two"><div class="pn"><h4>ทิศทาง ศูนย์วัฒนธรรม → รฟม.</h4>${hbars(sa)}</div><div class="pn"><h4>ทิศทาง รฟม. → ศูนย์วัฒนธรรม</h4>${hbars(sbb, 1)}</div></div>
        <div class="pn"><h4>ผู้ใช้บริการรายวัน (รวมสองทิศทาง)</h4>${cols(colOf(pg, 9), dn, hol, 150)}${legDays}</div>`;
    } else if (pg.key === "band") {
      const bs = [1, 2, 3].map((j) => [pg.cols[j][0], colOf(pg, j).reduce((a, c) => a + c, 0)]), tot = bs.reduce((a, x) => a + x[1], 0), pk = bs[0][1] + bs[1][1];
      b = head("สรุปผู้ใช้บริการ แยกตามช่วงเวลา") + kpis([["ผู้ใช้บริการทั้งเดือน", f0(tot), "คน"], ["ช่วงเร่งด่วน (เช้า+เย็น)", f0(pk), `${f1((pk / (tot || 1)) * 100)}%`, 1], ["เร่งด่วนเช้า", f0(bs[0][1]), "คน"], ["เร่งด่วนเย็น", f0(bs[1][1]), "คน"]])
        + `<div class="pn"><h4>สัดส่วนตามช่วงเวลา</h4>${share(bs.map(([l, v]) => [l.replace(/\s*\(.*\)/, ""), v]))}</div><div class="pn"><h4>ผู้ใช้บริการตามช่วงเวลา</h4>${hbars(bs)}</div>
        <div class="pn"><h4>ผู้ใช้บริการรายวัน</h4>${cols(colOf(pg, 4), dn, hol, 150)}${legDays}</div>`;
    } else if (pg.key === "time") {
      const t = pg.rows.map((r) => r[0].v), T = colOf(pg, 5), tot = T.reduce((a, c) => a + c, 0), mx = Math.max(...T), mn = Math.min(...T.filter((x) => x > 0));
      b = head("สรุปผู้ใช้บริการ แยกตามเวลารอบรถ") + kpis([["จำนวนรอบเวลาออก", f0(t.length), "เวลา"], ["ผู้ใช้บริการทั้งเดือน", f0(tot), "คน"], ["รอบที่คนขึ้นมากที่สุด", t[T.indexOf(mx)] || "–", `${f0(mx)} คน`, 1], ["รอบที่คนขึ้นน้อยที่สุด", t[T.indexOf(mn)] || "–", `${f0(mn)} คน`]])
        + `<div class="pn"><h4>ผู้ใช้บริการตามเวลาออก (รวมทุกคัน ทั้งเดือน)</h4>${lines(T, t, 260)}<div class="lg"><i style="background:#f07c1f;border-radius:50%"></i>รอบที่คนขึ้นมากที่สุด<i style="background:#4a2c8c;border-radius:50%"></i>รอบที่คนขึ้นน้อยที่สุด</div></div>
        <div class="pn"><h4>ผู้ใช้บริการรายคัน</h4>${hbars([1, 2, 3, 4].map((j) => [pg.cols[j][0], colOf(pg, j).reduce((a, c) => a + c, 0)]).filter((x) => x[1]))}</div>`;
    } else if (/^STC-0\d$/.test(pg.key)) {
      const T = colOf(pg, 5), Tr = colOf(pg, 6), tot = T.reduce((a, c) => a + c, 0), trips = Tr.reduce((a, c) => a + c, 0), runD = T.filter((_, i) => Tr[i] > 0).length;
      const st = [1, 2, 3, 4].map((j) => [pg.cols[j][0], colOf(pg, j).reduce((a, c) => a + c, 0)]);
      b = head(`สรุปผู้ใช้บริการ ${pg.key}`) + kpis([["ผู้ใช้บริการทั้งเดือน", f0(tot), "คน"], ["จำนวนเที่ยวทั้งเดือน", f0(trips), `${runD} วันที่วิ่ง`], ["เฉลี่ยต่อเที่ยว", f1(trips ? tot / trips : 0), "คน/เที่ยว", 1], ["เฉลี่ยต่อวันที่วิ่ง", f0(Math.round(runD ? tot / runD : 0)), "คน/วัน"]])
        + `<div class="pn"><h4>ผู้ใช้บริการรายวัน · ${esc(pg.key)}</h4>${cols(T, dn, hol)}${legDays}</div><div class="two"><div class="pn"><h4>ผู้ใช้บริการตามจุดจอด</h4>${hbars(st)}</div><div class="pn"><h4>จำนวนเที่ยวรายวัน</h4>${cols(Tr, dn, hol, 110)}</div></div>`;
    } else if (pg.key === "r2stop") {
      const n = pg.cols.length, iA = pg.cols.findIndex((c, j) => j > 0 && c[0] === "จำนวนคนขึ้น"), iB = n - 2;
      const A = colOf(pg, iA).reduce((a, c) => a + c, 0), B = colOf(pg, iB).reduce((a, c) => a + c, 0);
      const st = (j0, j1) => Array.from({ length: j1 - j0 }, (_, k) => [pg.cols[j0 + k][0], colOf(pg, j0 + k).reduce((a, c) => a + c, 0)]);
      const sa = st(1, iA), sbb = st(iA + 1, iB), all = [...sa, ...sbb].sort((x, y) => y[1] - x[1]);
      b = head("เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช แยกจุดจอด") + kpis([["ผู้ใช้บริการทั้งเดือน", f0(A + B), "คน"], ["รอบที่ 1 (รฟม.สนญ. → MRT)", f0(A), `${f1((A / (A + B || 1)) * 100)}%`], ["วงรอบ MRT – ศิริราช", f0(B), `${f1((B / (A + B || 1)) * 100)}%`, 1], ["จุดที่ขึ้นมากที่สุด", esc(all[0] ? all[0][0] : "–"), all[0] ? `${f0(all[0][1])} คน` : ""]])
        + `<div class="pn"><h4>สัดส่วนตามช่วงเส้นทาง</h4>${share([["รอบที่ 1", A], ["วงรอบ MRT – ศิริราช", B]])}</div><div class="two"><div class="pn"><h4>รอบที่ 1 · รฟม.สำนักงานใหญ่ → MRT อิสรภาพ</h4>${hbars(sa)}</div><div class="pn"><h4>วงรอบ MRT อิสรภาพ – รพ.ศิริราช</h4>${hbars(sbb, 1)}</div></div>`;
    } else if (pg.key === "r2day") {
      const n = pg.cols.length, T = colOf(pg, n - 3), Tr = colOf(pg, n - 2), tot = T.reduce((a, c) => a + c, 0), trips = Tr.reduce((a, c) => a + c, 0), runD = Tr.filter((x) => x > 0).length;
      b = head("เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช รายวัน") + kpis([["ผู้ใช้บริการทั้งเดือน", f0(tot), "คน"], ["จำนวนเที่ยวทั้งเดือน", f0(trips), `${runD} วันที่วิ่ง`], ["เฉลี่ยต่อเที่ยว", f1(trips ? tot / trips : 0), "คน/เที่ยว", 1], ["วันที่มากที่สุด", bestDay(T).split(" · ")[0], bestDay(T).split(" · ")[1] || ""]])
        + `<div class="pn"><h4>ผู้ใช้บริการรายวัน · STC-03</h4>${cols(T, dn, hol)}${legDays}</div><div class="pn"><h4>ผู้ใช้บริการตามจุดจอด (รวมทั้งเดือน)</h4>${hbars(Array.from({ length: n - 4 }, (_, k) => [pg.cols[k + 1][0], colOf(pg, k + 1).reduce((a, c) => a + c, 0)]).sort((x, y) => y[1] - x[1]))}</div>`;
    } else if (pg.duty) {
      const ppl = pg.people.map((p) => [p.name, p.row.filter((k) => k === "D").length]), D = pg.counts.D.reduce((a, c) => a + c, 0), X = pg.counts.X.reduce((a, c) => a + c, 0), Hh = pg.counts.H.reduce((a, c) => a + c, 0);
      b = head("สรุปการปฏิบัติงานของพนักงาน") + kpis([["พนักงานขับรถ", f0(pg.people.length), "คน"], ["วันทำงานรวม", f0(D), "คน-วัน"], ["วันหยุดประจำสัปดาห์", f0(X), "คน-วัน", 1], ["วันหยุดนักขัตฤกษ์", f0(Hh), "คน-วัน"]])
        + `<div class="pn"><h4>จำนวนวันทำงานรายคน</h4>${hbars(ppl)}</div><div class="pn"><h4>จำนวนพนักงานที่ปฏิบัติงานรายวัน</h4>${cols(pg.counts.D, dn, hol, 130)}${legDays}</div>`;
    }
    if (b && pg.sums && pg.sums.length >= 10) {
      const dw = pg.sums.slice(3, 10).map(([l, v]) => [l.replace(/^เฉลี่ยวัน/, ""), nv(v[v.length - 1])]);
      // ช่องตัวเลข 7 ช่อง (ผู้จัดการเลือก 14 ธ.ค. 2569): ตัวเลขเฉลี่ย + แถบเทียบ + ส่วนต่างจากค่าเฉลี่ยทั้งสัปดาห์
      const vs = dw.map((x) => x[1]), mx = Math.max(1, ...vs), mean = vs.reduce((a, c) => a + c, 0) / (vs.length || 1), top = vs.indexOf(Math.max(...vs));
      b += `<div class="pn"><h4>ผู้ใช้บริการเฉลี่ยต่อวัน ตามวันในสัปดาห์ (รวม)</h4><div class="d7">${dw.map(([l, v], i) => { const pc = mean ? Math.round(((v - mean) / mean) * 100) : 0, we = /เสาร์|อาทิตย์/.test(l);
        return `<div class="dt${i === top ? " top" : we ? " we" : ""}"><span>${esc(l)}</span><b>${f0(v)}</b><small>คน/วัน</small><i><em style="width:${(v / mx) * 100}%"></em></i><u class="${pc >= 0 ? "up" : "dn"}">${pc > 0 ? "+" : pc < 0 ? "−" : "±"}${Math.abs(pc)}%</u></div>`; }).join("")}</div>
        <div class="note">เทียบกับค่าเฉลี่ยทั้งสัปดาห์ ${f0(Math.round(mean))} คน/วัน · ช่องสีเข้ม = วันที่คนขึ้นมากที่สุด · พื้นอ่อน = เสาร์–อาทิตย์</div></div>`;
    }
    return b ? DCSS + `<div class="db">${b}</div>` : "";
  }

  async function makeBook(sel, btn) {
    if (!window.html2pdf) { toast("โหลดตัวสร้าง PDF ไม่ได้ ลองเปิดแอปใหม่"); return; }
    const txt = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังรวบรวมข้อมูล…`;
    try {
      const X = window._mrtaBuild, need22 = [...sel].some((k) => /^t\d$/.test(k)) || sel.has("s3");
      const R = need22 ? await X.collect(M) : { label: mLabel(M) }, P = need22 ? X.build(R, DATA.note) : [];
      const tables = P.filter((p) => !p.duty), duty = P.find((p) => p.duty);
      // images as data URLs (no cross-origin taint in the canvas)
      const paths = ["cover", "s11", "s21", "s23"].filter((k) => sel.has(k)).flatMap((k) => DATA[k].imgs.map((x) => x.p)), S = await signed(paths), U = {};
      await Promise.all(paths.map(async (p) => { if (S[p]) try { U[p] = await dataURL(S[p]); } catch (e) {} }));
      const L = mLabel(M), toc = [], items = [], stamp = X.stampOf(), FIG = { n: 0 };
      // หน้าตาราง 2.2 / 3 ใช้กรอบหน้าเดียวกับทั้งเล่ม (เลขหน้า · หัวกระดาษ · แถบมุม)
      const tpage = (h, land) => ({ html: `<div class="tab"><i></i><span>%%PG%%</span></div><div class="rhd">รายงานประจำเดือน ${esc(L)} · MRTA Shuttle Bus</div><div class="rpn">${h}</div><div class="fco">${esc(stamp)}</div><div class="cor sm"><i class="a"></i><i class="b"></i><img src="assets/img/report/st-logo.png" alt=""></div>`, land, ar: true, pad: land ? "58px 30px 64px" : "62px 34px 70px" });
      const opener = (t) => { const n = String(parseInt(t, 10)).padStart(2, "0"), x = t.replace(/^\d+\.\s*/, "");
        const [a, b] = /^การดำเนินงานประจำเดือน/.test(x) ? ["การดำเนินงาน", x.replace(/^การดำเนินงาน/, "")] : /^รายงานผล/.test(x) ? ["รายงาน", x.replace(/^รายงาน/, "")] : [x, ""];
        return `<div class="op2"><div class="k">หมวดที่ ${n}</div><h1><span>${esc(a)}</span>${b ? `<em>${esc(b)}</em>` : ""}</h1><div class="ln"></div></div>`; };
      const dashPage = (pg, no) => { const h = dashboard(pg, R, no); if (h) items.push({ html: `<div class="tab"><i></i><span>%%PG%%</span></div><div class="rhd">รายงานประจำเดือน ${esc(L)} · MRTA Shuttle Bus</div>${h}<div class="fco">บริษัท สมาร์ท เทอร์มินอล คอร์ปอเรชั่น จำกัด</div><div class="cor"><i class="a"></i><i class="b"></i><img src="assets/img/report/st-logo.png" alt=""></div>`, pad: "78px 34px 110px", ar: true }); };
      // flowing sections (1.1, 2.1) before tables; (2.3, 2.4) after tables
      const flow = async (parts) => {
        const blocks = [];
        parts.forEach(([k, heads]) => { heads.forEach(([lvl, t, mark], j) => blocks.push({ h: lvl === 1 ? opener(t) : `<h2>${esc(t)}</h2>`, keep: true, brk: j === 0, mark: mark ? (toc.push(mark), mark) : null }));
          if (k === "s24") DATA.s24.forEach((x, i) => { const mk = { t: `2.4.${i + 1} ${x.t}`, lvl: 3 }; toc.push(mk); blocks.push({ h: `<div class="iss"><h3>2.4.${i + 1} ${esc(x.t)}</h3><p>${esc(x.d)}</p><div class="fx">แนวทางแก้ไข</div><p>${esc(x.f)}</p></div>`, mark: mk }); });
          else blocks.push(...blocksOf(k, DATA[k], U, FIG)); });
        const pages = await paginate(blocks), base = items.length;
        blocks.forEach((b) => { if (b.mark) b.mark.idx = base + b.mark.page; });
        pages.forEach((pg) => items.push({ html: `<div class="tab"><i></i><span>%%PG%%</span></div><div class="rhd">รายงานประจำเดือน ${esc(L)} · MRTA Shuttle Bus</div><div class="bk">${pg.map((b) => b.h).join("")}</div><div class="fco">บริษัท สมาร์ท เทอร์มินอล คอร์ปอเรชั่น จำกัด</div><div class="cor"><i class="a"></i><i class="b"></i><img src="assets/img/report/st-logo.png" alt=""></div>`, pad: "84px 34px 110px", ar: true }));
      };
      const first = [];
      if (sel.has("s11")) first.push(["s11", [[1, `1. การดำเนินงานประจำเดือน ${L}`, { t: `1. การดำเนินงานประจำเดือน ${L}`, lvl: 1 }], [2, "1.1 เส้นทางและตารางเดินรถ", { t: "1.1 เส้นทางและตารางเดินรถ", lvl: 2 }]]]);
      if (sel.has("s21")) first.push(["s21", [[1, "2. รายงานผลการดำเนินงาน", { t: "2. รายงานผลการดำเนินงาน", lvl: 1 }], [2, "2.1 แผนการทำงาน", { t: "2.1 แผนการทำงาน", lvl: 2 }]]]);
      if (first.length) await flow(first);
      const tsel = tables.map((pg, i) => [pg, i]).filter(([, i]) => sel.has(`t${i}`));
      if (tsel.length) {
        if (!sel.has("s21")) toc.push({ t: "2. รายงานผลการดำเนินงาน", lvl: 1, idx: items.length });
        toc.push({ t: "2.2 รายงานสรุปปริมาณผู้ใช้บริการ", lvl: 2, idx: items.length });
        tsel.forEach(([pg, i]) => { const t = `2.2.${i + 1} ${pg.title.replace(/^2\.2 /, "")}`; toc.push({ t: `2.2.${i + 1} ${T22[i]}`, lvl: 3, idx: items.length }); dashPage(pg, `2.2.${i + 1}`); items.push(tpage(X.pageHTML({ ...pg, title: t }, stamp), pg.land)); });
      }
      const after = [];
      if (sel.has("s23")) after.push(["s23", [[2, "2.3 รายงานด้านคุณภาพของรถที่ให้บริการ และอุปกรณ์", { t: "2.3 รายงานด้านคุณภาพของรถที่ให้บริการ และอุปกรณ์", lvl: 2 }]]]);
      if (sel.has("s24")) after.push(["s24", [[2, "2.4 ปัญหาอุปสรรค", { t: "2.4 ปัญหาอุปสรรค", lvl: 2 }]]]);
      if (after.length) await flow(after);
      if (sel.has("s3") && duty) { toc.push({ t: "3. ตารางการปฏิบัติงานของพนักงาน", lvl: 1, idx: items.length }, { t: "4. เรื่องอื่นๆ (ข้อเสนอแนะ)", lvl: 1, idx: items.length }); dashPage(duty, "3."); items.push(tpage(X.pageHTML(duty, stamp), false)); }
      // front matter, page numbers
      const front = [];
      if (sel.has("cover")) { const c = DATA.cover.imgs[0], ph = (c && U[c.p]) || "assets/img/report/bus-front.jpg";
        // ปกจากภาพที่ผู้จัดการให้มา (4 ธ.ค. 2569) · แถบชื่อเดือนวาดทับให้ตรงกับเดือนของเล่ม
        front.push({ html: `<div class="cv5">${c && U[c.p] ? `<img src="${U[c.p]}" alt="">` : `<img src="assets/img/report/cover.jpg" alt=""><div class="mb"><span>${esc(L)}</span></div>`}</div>`, pad: "0", nono: true }); }
      const tocAt = sel.has("toc") ? front.length : -1; if (sel.has("toc")) front.push({ html: "", pad: "0", nono: true });
      const off = front.length, all = front.concat(items);
      if (tocAt >= 0) all[tocAt].html = `<div class="tc2"><h1>สารบัญ<em>CONTENTS</em></h1><div class="mo">รายงานประจำเดือน ${esc(L)}</div>${toc.map((x) => { const m = /^([\d.]+)\s+(.*)$/.exec(x.t), no = m ? (x.lvl === 1 ? m[1].replace(/\.$/, "").padStart(2, "0") : m[1]) : "", tt = m ? m[2] : x.t;
        return `<div class="tr2 l${x.lvl}">${x.lvl < 3 ? `<span class="b">${esc(no)}</span><span class="t">${esc(tt)}</span>` : `<span class="t">${esc(x.t)}</span>`}<span class="p">${x.idx + off + 1}</span></div>`; }).join("") || "–"}</div><div class="cor"><i class="a"></i><i class="b"></i><img src="assets/img/report/st-logo.png" alt=""></div>`;
      if (sel.has("cover")) all.push({ html: `<div class="bc"><div class="co"><i class="g"></i><i class="w"></i></div><div class="lg"><img src="assets/img/report/mrta-logo.png" alt=""><i></i><img src="assets/img/report/st-logo.png" alt=""></div>
        <div class="nm">บริษัท สมาร์ท เทอร์มินอล คอร์ปอเรชั่น จำกัด</div><div class="sb">SMART TERMINAL CORPORATION CO., LTD.</div><div class="ds">ผู้รับจ้างให้บริการเดินรถ MRTA Shuttle Bus<br>โครงการจัดระบบขนส่งมวลชนรอง เชื่อมต่อสถานีรถไฟฟ้า (Feeder)</div></div>`, pad: "0", nono: true });
      all.forEach((it, i) => { it.html = themed(BCSS, M) + themed(it.ar ? it.html.replace("%%PG%%", i + 1) : it.nono ? it.html : `${it.html}<div class="pgno">${i + 1}</div>`, M); });
      if (!all.length) { toast("ไม่มีหัวข้อที่เลือก"); return; }
      const one = sel.size === 1 ? SECS.find((x) => sel.has(x[0]))[1].split(" ")[0] : sel.size === SECS.length ? "ทั้งเล่ม" : "เลือกหัวข้อ";
      await X.renderPages(all, `MRTA_รายงานประจำเดือน_${ym(M)}_${one}.pdf`, `รายงานประจำเดือน ${L} (${one})`, btn);
    } catch (e) { toast("สร้าง PDF ไม่สำเร็จ: " + errMsg(e)); }
    finally { btn.disabled = false; btn.textContent = txt; }
  }
  window.mreportPage = mreportPage; window._mreport = { setMonth: (m) => { M = new Date(m.getFullYear(), m.getMonth(), 1); }, makeBook, paginate, blocksOf, setState: (m, d) => { M = m; DATA = d; } };
})();
