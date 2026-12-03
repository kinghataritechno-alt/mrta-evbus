/* เมนู "รายงานประจำเดือน" (ผู้จัดการ) — เล่มส่ง รฟม. ตามแบบเล่มตุลาคม 2569 · 4 ธ.ค. 2569
   เลือกเดือน → เลือกหัวข้อ (ทีละหัวข้อ หรือทั้งหมด) → สร้าง PDF
   ตัวเลข 2.2 และตาราง 3 คำนวณจากข้อมูลจริงทุกครั้ง (mrtareport.js)
   ข้อความ/ภาพ 1.1, 2.1, 2.3, 2.4, 4 และภาพปก เก็บใน monthly_reports (+ ไฟล์ภาพใน profiles/report/<ปี-เดือน>/)
   เดือนที่ยังไม่บันทึก: คัดลอกจากเดือนล่าสุดที่บันทึกไว้ (ตรวจแก้แล้วบันทึก) */
(function () {
  const SEED = {
    s11: { text: "1.1.1 รฟม. ได้มี fax เลขที่ ฝพธ51/1/38 ลงวันที่ 5 สิงหาคม 2569 แจ้งเส้นทางและความถี่ในการให้บริการ (แนบรูป)", imgs: [] },
    s21: { text: "บริษัทได้นำส่งแผนการทำงานตามหนังสือขอนำส่งแผนการทำงาน เลขที่ ST69/1007/002 ลงวันที่ 7 ตุลาคม 2569 (รายละเอียดตามรูปภาพ)", imgs: [] },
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

  async function loadMonth(d) {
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
    if (!paths.length) return {};
    const { data } = await sb.storage.from("profiles").createSignedUrls(paths, 3600); const o = {};
    (data || []).forEach((x) => { if (x.signedUrl) o[x.path] = x.signedUrl; }); return o;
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
          <div class="mr-imgs">${D.imgs.map((x, i) => `<div class="mr-img"><img src="${U[x.p] || ""}" alt=""><div>${k !== "cover" ? `<input data-cap="${i}" placeholder="คำบรรยายภาพ (ไม่บังคับ)" value="${esc(x.cap || "")}"><label class="sm"><input type="checkbox" data-half="${i}" ${x.half ? "checked" : ""}> ครึ่งหน้า (วางคู่กัน)</label>` : ""}
            <div class="mr-ib">${i ? `<button class="btn sm" data-up="${i}">↑</button>` : ""}<button class="btn sm" data-rm="${i}">นำออก</button></div></div></div>`).join("") || `<p class="sm">ยังไม่มีภาพ</p>`}</div>
          ${k === "cover" && D.imgs.length ? "" : `<label class="btn block" style="text-align:center">📷 เพิ่มภาพ<input type="file" accept="image/*" ${k === "cover" ? "" : "multiple"} id="mrFile" hidden></label>`}`;
      }
      s.innerHTML = `<div class="in"><div class="sh"><b>${esc(title)} · ${mLabel(M)}</b><button class="lnk" id="mrX">ปิด</button></div>${body}
        <button class="btn block pri" id="mrSave" style="margin-top:10px">💾 บันทึก</button></div>`;
      s.hidden = false;
      const pull = () => {
        if (k === "s24") s.querySelectorAll("[data-f]").forEach((el) => (D[+el.dataset.i][el.dataset.f] = el.value.trim()));
        else if (k === "s3") D.note = $("mrNote").value.trim();
        else { if ($("mrTx")) D.text = $("mrTx").value.trim(); s.querySelectorAll("[data-cap]").forEach((el) => (D.imgs[+el.dataset.cap].cap = el.value.trim())); s.querySelectorAll("[data-half]").forEach((el) => (D.imgs[+el.dataset.half].half = el.checked)); }
      };
      $("mrX").onclick = () => (s.hidden = true);
      s.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { pull(); D.splice(+b.dataset.del, 1); render(); }));
      if ($("mrAdd")) $("mrAdd").onclick = () => { pull(); D.push({ t: "", d: "", f: "" }); render(); };
      s.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { pull(); D.imgs.splice(+b.dataset.rm, 1); render(); }));
      s.querySelectorAll("[data-up]").forEach((b) => (b.onclick = () => { pull(); const i = +b.dataset.up; [D.imgs[i - 1], D.imgs[i]] = [D.imgs[i], D.imgs[i - 1]]; render(); }));
      if ($("mrFile")) $("mrFile").onchange = async (e) => {
        pull(); const fs = [...e.target.files]; if (!fs.length) return; toast(`กำลังอัปโหลด ${fs.length} ภาพ…`);
        try { for (let i = 0; i < fs.length; i++) { const b = await shrink(fs[i], 2000, 0.88), p = `report/${ym(M)}/${k}/${Date.now()}-${i}.jpg`; const { error } = await sb.storage.from("profiles").upload(p, b, { contentType: "image/jpeg", upsert: false }); if (error) throw error; D.imgs.push({ p, cap: "", half: false }); } }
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
  const BCSS = `<style>.bk{font-family:"IBM Plex Sans Thai",sans-serif;color:#000;font-size:13.5px;line-height:1.75}
    .bk h1{font-size:16px;margin:0 0 10px;font-weight:700}.bk h2{font-size:14.5px;margin:6px 0 6px 28px;font-weight:700}.bk h3{font-size:14px;margin:8px 0 4px 28px;font-weight:700}
    .bk p.tx{text-indent:56px;margin:0 0 10px}.bk .im{text-align:center;margin:8px 0 14px}.bk .im img{max-width:100%;max-height:430px;object-fit:contain}
    .bk .im .cp{font-weight:700;margin-bottom:6px}.bk .im .cp.long{font-weight:400;text-align:left;text-indent:56px}
    .bk .pair{display:flex;gap:16px;justify-content:center;margin:8px 0 14px}.bk .pair .im{flex:1;margin:0}.bk .pair img{max-height:260px}
    .bk .lb{font-weight:700;margin:6px 0 2px 28px}.bk .ind{text-indent:56px;margin:0 0 6px}
    .pgno{position:absolute;right:34px;bottom:12px;font-size:10px;color:#555}
    .cv{height:100%;box-sizing:border-box;border:3px solid #5b3fa0;border-radius:26px;display:flex;flex-direction:column;align-items:center;padding:54px 40px 40px;background:linear-gradient(180deg,#fff 70%,#efe9fb)}
    .cv .lg{height:96px}.cv .ln{width:420px;border-top:2px solid #5b3fa0;margin:34px 0 26px;position:relative}.cv h1{font-size:60px;color:#2c2350;margin:0;line-height:1.3}
    .cv .pj{font-size:21px;color:#2c2350;text-align:center;line-height:1.6;margin-top:6px}.cv .ph{margin:34px 0 0;max-width:100%;max-height:420px;object-fit:contain;border-radius:10px}
    .cv .mo{margin-top:auto;align-self:flex-start;font-size:22px;font-weight:700;color:#2c2350}.cv .mo span{border-bottom:2px dotted #2c2350;padding:0 40px 0 10px;font-weight:600}
    .tc h1{text-align:center;font-size:20px;margin:6px 0 24px}.tc table{width:100%;border-collapse:collapse;font-size:14px}.tc td{padding:7px 4px;border-bottom:1px dotted #888}.tc td.n{text-align:right;width:60px}.tc tr.l1 td{font-weight:700}.tc tr.l3 td:first-child{padding-left:44px}.tc tr.l2 td:first-child{padding-left:22px}</style>`;
  const dataURL = async (url) => { const r = await fetch(url); const b = await r.blob(); return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };

  /* image/text blocks → pages, measured in the browser so nothing is cut */
  function blocksOf(k, D, U) {
    const B = [], cap = (c) => (c ? `<div class="cp${c.length > 70 ? " long" : ""}">${esc(c)}</div>` : "");
    if (D.text) B.push({ h: `<p class="tx">${esc(D.text).replace(/\n/g, "<br>")}</p>` });
    for (let i = 0; i < D.imgs.length; i++) {
      const x = D.imgs[i], y = D.imgs[i + 1];
      if (x.half && y && y.half) { B.push({ h: `<div class="pair"><div class="im">${cap(x.cap)}<img src="${U[x.p] || ""}"></div><div class="im">${cap(y.cap)}<img src="${U[y.p] || ""}"></div></div>` }); i++; }
      else B.push({ h: `<div class="im">${cap(x.cap)}<img src="${U[x.p] || ""}"></div>` });
    }
    return B;
  }
  async function paginate(blocks) {
    const H = 1123 - 60 - 56, box = document.createElement("div");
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
      const L = mLabel(M), toc = [], items = [], stamp = X.stampOf();
      // flowing sections (1.1, 2.1) before tables; (2.3, 2.4) after tables
      const flow = async (parts) => {
        const blocks = [];
        parts.forEach(([k, heads]) => { heads.forEach(([lvl, t, mark], j) => blocks.push({ h: lvl === 1 ? `<h1>${esc(t)}</h1>` : `<h2>${esc(t)}</h2>`, keep: true, brk: j === 0, mark: mark ? (toc.push(mark), mark) : null }));
          if (k === "s24") DATA.s24.forEach((x, i) => { const mk = { t: `2.4.${i + 1} ${x.t}`, lvl: 3 }; toc.push(mk); blocks.push({ h: `<h3>2.4.${i + 1} ${esc(x.t)}</h3><p class="ind">${esc(x.d)}</p><div class="lb">แนวทางแก้ไข</div><p class="ind">${esc(x.f)}</p>`, mark: mk }); });
          else blocks.push(...blocksOf(k, DATA[k], U)); });
        const pages = await paginate(blocks), base = items.length;
        blocks.forEach((b) => { if (b.mark) b.mark.idx = base + b.mark.page; });
        pages.forEach((pg) => items.push({ html: `<div class="bk">${pg.map((b) => b.h).join("")}</div>`, pad: "60px 34px 56px" }));
      };
      const first = [];
      if (sel.has("s11")) first.push(["s11", [[1, `1. การดำเนินงานประจำเดือน ${L}`, { t: `1. การดำเนินงานประจำเดือน ${L}`, lvl: 1 }], [2, "1.1 เส้นทางและตารางเดินรถ", { t: "1.1 เส้นทางและตารางเดินรถ", lvl: 2 }]]]);
      if (sel.has("s21")) first.push(["s21", [[1, "2. รายงานผลการดำเนินงาน", { t: "2. รายงานผลการดำเนินงาน", lvl: 1 }], [2, "2.1 แผนการทำงาน", { t: "2.1 แผนการทำงาน", lvl: 2 }]]]);
      if (first.length) await flow(first);
      const tsel = tables.map((pg, i) => [pg, i]).filter(([, i]) => sel.has(`t${i}`));
      if (tsel.length) {
        if (!sel.has("s21")) toc.push({ t: "2. รายงานผลการดำเนินงาน", lvl: 1, idx: items.length });
        toc.push({ t: "2.2 รายงานสรุปปริมาณผู้ใช้บริการ", lvl: 2, idx: items.length });
        tsel.forEach(([pg, i]) => { const t = `2.2.${i + 1} ${pg.title.replace(/^2\.2 /, "")}`; toc.push({ t: `2.2.${i + 1} ${T22[i]}`, lvl: 3, idx: items.length }); items.push({ html: X.pageHTML({ ...pg, title: t }, stamp), land: pg.land }); });
      }
      const after = [];
      if (sel.has("s23")) after.push(["s23", [[2, "2.3 รายงานด้านคุณภาพของรถที่ให้บริการ และอุปกรณ์", { t: "2.3 รายงานด้านคุณภาพของรถที่ให้บริการ และอุปกรณ์", lvl: 2 }]]]);
      if (sel.has("s24")) after.push(["s24", [[2, "2.4 ปัญหาอุปสรรค", { t: "2.4 ปัญหาอุปสรรค", lvl: 2 }]]]);
      if (after.length) await flow(after);
      if (sel.has("s3") && duty) { toc.push({ t: "3. ตารางการปฏิบัติงานของพนักงาน", lvl: 1, idx: items.length }, { t: "4. เรื่องอื่นๆ (ข้อเสนอแนะ)", lvl: 1, idx: items.length }); items.push({ html: X.pageHTML(duty, stamp) }); }
      // front matter, page numbers
      const front = [];
      if (sel.has("cover")) { const c = DATA.cover.imgs[0]; front.push({ html: `${BCSS}<div class="cv"><img class="lg" src="assets/img/mrta-logo.png" alt=""><div class="ln"></div><h1>รายงานประจำเดือน</h1><div class="ln" style="margin:20px 0 14px"></div><div class="pj"><b>โครงการเช่ารถบัสไฟฟ้า พร้อมพนักงานขับรถ</b><br>โครงการจัดระบบขนส่งมวลชนรอง เชื่อมต่อสถานีรถไฟฟ้า (Feeder)</div>${c && U[c.p] ? `<img class="ph" src="${U[c.p]}" alt="">` : ""}<div class="mo">รายงานประจำเดือน : <span>${esc(L)}</span></div></div>`, pad: "26px", nono: true }); }
      const tocAt = sel.has("toc") ? front.length : -1; if (sel.has("toc")) front.push({ html: "", pad: "60px 60px 56px" });
      const off = front.length, all = front.concat(items);
      if (tocAt >= 0) all[tocAt].html = `${BCSS}<div class="tc"><h1>สารบัญ</h1><table><tbody>${toc.map((x) => `<tr class="l${x.lvl}"><td>${esc(x.t)}</td><td class="n">${x.idx + off + 1}</td></tr>`).join("") || `<tr><td>–</td><td></td></tr>`}</tbody></table></div>`;
      all.forEach((it, i) => { if (!it.nono) it.html = `${BCSS}${it.html}<div class="pgno">${i + 1}</div>`; });
      if (!all.length) { toast("ไม่มีหัวข้อที่เลือก"); return; }
      const one = sel.size === 1 ? SECS.find((x) => sel.has(x[0]))[1].split(" ")[0] : sel.size === SECS.length ? "ทั้งเล่ม" : "เลือกหัวข้อ";
      await X.renderPages(all, `MRTA_รายงานประจำเดือน_${ym(M)}_${one}.pdf`, `รายงานประจำเดือน ${L} (${one})`, btn);
    } catch (e) { toast("สร้าง PDF ไม่สำเร็จ: " + errMsg(e)); }
    finally { btn.disabled = false; btn.textContent = txt; }
  }
  window.mreportPage = mreportPage; window._mreport = { setMonth: (m) => { M = new Date(m.getFullYear(), m.getMonth(), 1); }, makeBook, paginate, blocksOf, setState: (m, d) => { M = m; DATA = d; } };
})();
