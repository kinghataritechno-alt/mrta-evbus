/* รายงานประจำเดือน (เล่ม) — manager 3 ธ.ค. 2569
   สารบัญ: 1 สรุปการเดินรถประจำเดือน (ผู้โดยสารขาขึ้น) แยกคัน · ช่วงเวลา · วันทำการ/วันหยุด · สายเดินรถ (+ รายวัน)
           2 การมาปฏิบัติงานรายคน (สรุปรายคน)
   PDF (standard header dHead) + Excel. Counts boardings only (trip_stops.board), joined to trip_logs for bus/time/line. */
(function () {
  const CARS = ["STC-01", "STC-02", "STC-03", "STC-04"];
  /* สายเดินรถ (ผู้จัดการ 3 ธ.ค. 2569): แยกสายหลักเป็น 2 ทิศทางตามต้นทางของเที่ยว */
  const LN = [["c2r", "เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม.", "ออกจากสถานีศูนย์วัฒนธรรมฯ"], ["r2c", "เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม", "ออกจากสถานี รฟม."], ["r2", "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช", "STC-03"]];
  /* ชื่อเส้นทางตัดบรรทัดตามชื่อสถานี (ไม่ตัดกลางชื่อ) */
  const LBR = { c2r: "เส้นทาง<br><nobr>สถานีศูนย์วัฒนธรรม -</nobr><br><nobr>สถานี รฟม.</nobr>", r2c: "เส้นทาง<br><nobr>สถานี รฟม. -</nobr><br><nobr>สถานีศูนย์วัฒนธรรม</nobr>", r2: "เส้นทาง<br><nobr>MRT อิสรภาพ -</nobr><br><nobr>โรงพยาบาลศิริราช</nobr>" };
  const LK = LN.map((x) => x[0]), z3 = () => Object.fromEntries(LK.map((k) => [k, 0]));
  const BANDS = [["am", "เช้า 07:00–09:59"], ["mid", "กลางวัน 10:00–15:59"], ["pm", "เย็น 16:00 เป็นต้นไป"]];
  const band = (hm) => { const m = minsOf(hm); return m < 600 ? "am" : m < 960 ? "mid" : "pm"; };
  const isHol = (d) => dObj(d).getDay() % 6 === 0 || !!(typeof HOLIDAYS !== "undefined" && HOLIDAYS[d]);
  const n0 = (v) => (v || 0).toLocaleString("th-TH");
  const avg = (a, b) => (b ? (a / b).toLocaleString("th-TH", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : "–");
  const hrs = (min) => (min ? `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}` : "–");
  const bkHM = (ts) => (ts ? bkkHM(ts) : "");

  /* paging without an id column (work_shifts is keyed by work_date + employee_id) */
  async function pageBy(build, keys) {
    const out = []; for (let i = 0; i < 100000; i += 1000) { let x = build(); keys.forEach((k) => (x = x.order(k))); const { data, error } = await x.range(i, i + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) break; }
    return out;
  }
  async function load(a, b) {
    const [logs, stops, ws, sh, emps] = await Promise.all([
      tlAll(() => sb.from("trip_logs").select("id,vehicle_id,work_date,scheduled_time,origin,queue_code,status,photo_path,employee_id").gte("work_date", a).lte("work_date", b)),
      qAll(() => sb.from("trip_stops").select("trip_log_id,work_date,board").gte("work_date", a).lte("work_date", b)).catch(() => []),
      qAll(() => sb.from("work_schedules").select("work_date,employee_id,status,vehicle_id,first_time,note").gte("work_date", a).lte("work_date", b)),
      pageBy(() => sb.from("work_shifts").select("work_date,employee_id,vehicle_id,clock_in,clock_out,odo_start,odo_end").gte("work_date", a).lte("work_date", b), ["work_date", "employee_id"]),
      q(sb.from("employees").select("id,full_name,kind,code").order("code")),
    ]);
    return { logs, stops, ws, sh, emps };
  }

  /* section 1: boardings by bus, time band, weekday/holiday, line */
  function sec1(D, days) {
    const pax = {}; D.stops.forEach((s) => { pax[s.trip_log_id] = (pax[s.trip_log_id] || 0) + (s.board || 0); });
    const Z = () => ({ pax: 0, trips: 0, days: new Set() });
    const byCar = {}, byBand = {}, byType = { wd: Z(), hol: Z() }, byLine = Object.fromEntries(LK.map((k) => [k, Z()])), cross = {}, daily = {};
    CARS.forEach((c) => (byCar[c] = { ...Z(), band: { am: 0, mid: 0, pm: 0 }, wd: 0, hol: 0 }));
    BANDS.forEach(([k]) => (byBand[k] = { ...z3(), wd: 0, hol: 0, trips: 0 }));
    D.logs.forEach((l) => {
      if (l.status === "cancelled") return;
      const p = pax[l.id] || 0, c = vcode(l.vehicle_id), t = String(l.scheduled_time || "").slice(0, 5), bd = band(t || "12:00");
      const ln = isSirirajTrip(l) || c === "STC-03" ? "r2" : l.origin === ORIGIN.C ? "c2r" : "r2c", ty = isHol(l.work_date) ? "hol" : "wd";
      const ran = !!l.photo_path || p > 0; if (!ran) return;
      if (byCar[c]) { const x = byCar[c]; x.pax += p; x.trips++; x.days.add(l.work_date); x.band[bd] += p; x[ty] += p; }
      const B = byBand[bd]; B[ln] += p; B[ty] += p; B.trips++;
      [byType[ty], byLine[ln]].forEach((x) => { x.pax += p; x.trips++; x.days.add(l.work_date); });
      const k = `${ln}|${ty}`; cross[k] = (cross[k] || 0) + p;
      daily[l.work_date] = daily[l.work_date] || z3(); daily[l.work_date][ln] += p;
    });
    const total = LK.reduce((t, k) => t + byLine[k].pax, 0), trips = LK.reduce((t, k) => t + byLine[k].trips, 0);
    return { byCar, byBand, byType, byLine, cross, daily, total, trips, wdDays: days.filter((d) => !isHol(d)).length, holDays: days.filter(isHol).length };
  }

  /* section 2: attendance per person */
  function sec2(D, days) {
    const tdy = today(), people = D.emps.filter((e) => ["regular", "relief", "spare"].includes(e.kind));
    return people.map((e) => {
      const S = D.ws.filter((w) => w.employee_id === e.id), H = D.sh.filter((h) => h.employee_id === e.id);
      const work = S.filter((w) => w.status === "work"), past = work.filter((w) => w.work_date <= tdy);
      const shOf = (d) => H.find((h) => h.work_date === d && h.clock_in);
      const came = new Set(H.filter((h) => h.clock_in).map((h) => h.work_date));
      const miss = past.filter((w) => w.work_date < tdy && !came.has(w.work_date)).length;
      const late = past.filter((w) => { const h = shOf(w.work_date); return h && w.first_time && minsOf(bkHM(h.clock_in)) > minsOf(String(w.first_time).slice(0, 5)); }).length;
      let min = 0, km = 0; H.forEach((h) => { if (h.clock_in && h.clock_out) min += (new Date(h.clock_out) - new Date(h.clock_in)) / 6e4; if (h.odo_start != null && h.odo_end != null && h.odo_end >= h.odo_start) km += h.odo_end - h.odo_start; });
      return { e, plan: work.length, due: past.length, came: came.size, miss, late,
        off: S.filter((w) => w.status === "off" || w.status === "holiday").length, leave: S.filter((w) => w.status === "leave").length, standby: S.filter((w) => w.status === "standby").length,
        cover: work.filter((w) => /แทน|สลับ/.test(w.note || "")).length, min, km, noOut: H.filter((h) => h.clock_in && !h.clock_out && h.work_date < tdy).length };
    });
  }

  async function monthBook(month, btn) {
    const a = iso(month), b = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    const label = `${MONTH[month.getMonth()]} ${month.getFullYear() + 543}`;
    const days = []; for (let t = dObj(a); iso(t) <= b; t.setDate(t.getDate() + 1)) days.push(iso(t));
    const txt = btn && btn.textContent; if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังรวบรวมข้อมูล…`; }
    try {
      const D = await load(a, b), A = sec1(D, days), P = sec2(D, days);
      return { a, b, label, days, A, P };
    } finally { if (btn) { btn.disabled = false; btn.textContent = txt; } }
  }

  function pdfPages(R) {
    const { label, days, A, P } = R, W = 794, H = 1123, N = 4;
    const head = () => dHead(`รายงานประจำเดือน ${label}`, "MRTA Shuttle Bus · SMART TERMINAL");
    const foot = (p) => `<footer class="df"><span>ข้อมูลจากระบบ ณ ${bk(today())} ${nowHM()} น. · ผู้โดยสารนับเฉพาะคนขึ้นรถ</span><span>หน้า ${p}/${N}</span></footer>`;
    const bsum = (x) => LK.reduce((t, k) => t + (x[k] || 0), 0), lh = LN.map(([k]) => `<th class="c lnh">${LBR[k]}</th>`).join("");
    const toc = `${head()}<h2 style="margin-top:28px">สารบัญ</h2>
      <table class="dst toc"><tbody>
        <tr><td><b>1. สรุปการเดินรถประจำเดือน</b></td><td class="r"><b>2</b></td></tr>
        <tr><td style="padding-left:22px">1.1 แยกตามรถแต่ละคัน</td><td class="r">2</td></tr>
        <tr><td style="padding-left:22px">1.2 แยกตามช่วงเวลา</td><td class="r">2</td></tr>
        <tr><td style="padding-left:22px">1.3 แยกวันทำการ / วันหยุด</td><td class="r">2</td></tr>
        <tr><td style="padding-left:22px">1.4 แยกตามสายเดินรถ</td><td class="r">2</td></tr>
        <tr><td style="padding-left:22px">1.5 ผู้โดยสารรายวัน</td><td class="r">3</td></tr>
        <tr><td><b>2. รายงานการมาปฏิบัติงานรายคน ประจำเดือน</b></td><td class="r"><b>4</b></td></tr></tbody></table>
      <div class="dcards" style="margin-top:26px"><div class="dcard" style="--c:#0b2a6b"><b>ผู้โดยสารขึ้นรวม</b><strong>${n0(A.total)}</strong><span>คน · ${days.length} วัน</span></div>
${LN.map(([k, t], i) => `<div class="dcard" style="--c:${["#2f9e5b", "#d49b10", "#7c5cd6"][i]}"><b>${LBR[k]}</b><strong>${n0(A.byLine[k].pax)}</strong><span>คน · ${n0(A.byLine[k].trips)} เที่ยว</span></div>`).join("")}</div>
      <p class="dnote" style="margin-top:8px">พนักงานขับรถ ${P.length} คน</p>
      <p class="dnote" style="margin-top:18px">วันทำการ ${A.wdDays} วัน · วันหยุด (เสาร์–อาทิตย์และวันหยุดนักขัตฤกษ์) ${A.holDays} วัน · ช่วงเวลานับจากเวลาออกตามตารางของแต่ละเที่ยว · เที่ยวที่ยกเลิกไม่นับ</p>${foot(1)}`;
    const carRows = CARS.map((c) => { const x = A.byCar[c]; return `<tr><td><i class="dd" style="background:${VHEX[c]}"></i>${c} <small>${VPLATE[c] || ""}</small></td><td class="r">${x.days.size}</td><td class="r">${n0(x.trips)}</td><td class="r">${n0(x.band.am)}</td><td class="r">${n0(x.band.mid)}</td><td class="r">${n0(x.band.pm)}</td><td class="r">${n0(x.wd)}</td><td class="r">${n0(x.hol)}</td><td class="r"><b>${n0(x.pax)}</b></td><td class="r">${avg(x.pax, x.days.size)}</td></tr>`; }).join("");
    const bandRows = BANDS.map(([k, t]) => { const x = A.byBand[k]; return `<tr><td>${t}</td>${LK.map((k) => `<td class="r">${n0(x[k])}</td>`).join("")}<td class="r">${n0(x.wd)}</td><td class="r">${n0(x.hol)}</td><td class="r"><b>${n0(bsum(x))}</b></td><td class="r">${A.total ? ((bsum(x) / A.total) * 100).toFixed(1) : "0.0"}%</td></tr>`; }).join("");
    const ty = (k, t, nd) => { const x = A.byType[k]; return `<tr><td>${t}</td><td class="r">${nd}</td>${LK.map((l) => `<td class="r">${n0(A.cross[l + "|" + k])}</td>`).join("")}<td class="r"><b>${n0(x.pax)}</b></td><td class="r">${avg(x.pax, nd)}</td><td class="r">${avg(x.pax, x.trips)}</td></tr>`; };
    const ln = ([k, t, sub]) => { const x = A.byLine[k]; return `<tr><td>${LBR[k].replace(/<br>/, k === "r2" ? " " : "").replace(/<br>/, " ")}<br><small>${sub}</small></td><td class="r">${x.days.size}</td><td class="r">${n0(x.trips)}</td><td class="r"><b>${n0(x.pax)}</b></td><td class="r">${avg(x.pax, x.days.size)}</td><td class="r">${avg(x.pax, x.trips)}</td></tr>`; };
    const p2 = `${head()}<h2>1. สรุปการเดินรถประจำเดือน</h2>
      <h3>1.1 แยกตามรถแต่ละคัน (คนขึ้น)</h3><table class="dst"><thead><tr><th>รถ</th><th class="r">วันวิ่ง</th><th class="r">เที่ยว</th><th class="r">เช้า</th><th class="r">กลางวัน</th><th class="r">เย็น</th><th class="r">วันทำการ</th><th class="r">วันหยุด</th><th class="r">รวม</th><th class="r">เฉลี่ย/วัน</th></tr></thead><tbody>${carRows}
        <tr><td><b>รวม</b></td><td></td><td class="r"><b>${n0(A.trips)}</b></td>${["am", "mid", "pm"].map((k) => `<td class="r"><b>${n0(bsum(A.byBand[k]))}</b></td>`).join("")}<td class="r"><b>${n0(A.byType.wd.pax)}</b></td><td class="r"><b>${n0(A.byType.hol.pax)}</b></td><td class="r"><b>${n0(A.total)}</b></td><td></td></tr></tbody></table>
      <h3>1.2 แยกตามช่วงเวลา (คนขึ้น)</h3><table class="dst"><thead><tr><th>ช่วงเวลาออก</th>${lh}<th class="r">วันทำการ</th><th class="r">วันหยุด</th><th class="r">รวม</th><th class="r">สัดส่วน</th></tr></thead><tbody>${bandRows}</tbody></table>
      <h3>1.3 แยกวันทำการ / วันหยุด</h3><table class="dst"><thead><tr><th>ประเภทวัน</th><th class="r">จำนวนวัน</th>${lh}<th class="r">รวม (คน)</th><th class="r">เฉลี่ย/วัน</th><th class="r">เฉลี่ย/เที่ยว</th></tr></thead><tbody>${ty("wd", "วันทำการ (จันทร์–ศุกร์)", A.wdDays)}${ty("hol", "วันหยุด (เสาร์–อาทิตย์ · นักขัตฤกษ์)", A.holDays)}</tbody></table>
      <h3>1.4 แยกตามสายเดินรถ</h3><table class="dst"><thead><tr><th>สายเดินรถ</th><th class="r">วันวิ่ง</th><th class="r">เที่ยว</th><th class="r">รวม (คน)</th><th class="r">เฉลี่ย/วัน</th><th class="r">เฉลี่ย/เที่ยว</th></tr></thead><tbody>${LN.map(ln).join("")}</tbody></table>
      <p class="dnote">เช้า 07:00–09:59 · กลางวัน 10:00–15:59 · เย็น 16:00 เป็นต้นไป (ตามเวลาออกตามตาราง) · เที่ยว = เที่ยวที่วิ่งจริง (ถ่ายรูปรายงานหรือมีผู้โดยสาร)</p>${foot(2)}`;
    const dRows = days.map((d) => { const x = A.daily[d] || {}, h = isHol(d); return `<tr class="${h ? "we" : ""}"><td class="c">${dObj(d).getDate()}</td><td>${DOWL[dObj(d).getDay()]}${typeof HOLIDAYS !== "undefined" && HOLIDAYS[d] ? ` <small>${esc(HOLIDAYS[d])}</small>` : ""}</td><td>${h ? "วันหยุด" : "วันทำการ"}</td>${LK.map((k) => `<td class="r">${n0(x[k])}</td>`).join("")}<td class="r"><b>${n0(bsum(x))}</b></td></tr>`; }).join("");
    const p3 = `${head()}<h3>1.5 ผู้โดยสารรายวัน (คนขึ้น)</h3><table class="dtb sm xs"><thead><tr><th>วันที่</th><th>วัน</th><th>ประเภท</th>${lh}<th class="r">รวม</th></tr></thead><tbody>${dRows}
      <tr><td></td><td><b>รวม</b></td><td></td>${LK.map((k) => `<td class="r"><b>${n0(A.byLine[k].pax)}</b></td>`).join("")}<td class="r"><b>${n0(A.total)}</b></td></tr></tbody></table>${foot(3)}`;
    const kind = { regular: "ประจำ", relief: "ขับแทน", spare: "สแปร์" };
    const pRows = P.map((x) => `<tr><td>${esc(x.e.full_name)}<br><small>${kind[x.e.kind] || ""}</small></td><td class="r">${x.plan}</td><td class="r">${x.came}</td><td class="r">${x.miss || "–"}</td><td class="r">${x.late || "–"}</td><td class="r">${x.off}</td><td class="r">${x.leave || "–"}</td><td class="r">${x.standby || "–"}</td><td class="r">${x.cover || "–"}</td><td class="r">${hrs(x.min)}</td><td class="r">${x.km ? n0(x.km) : "–"}</td></tr>`).join("");
    const p4 = `${head()}<h2>2. รายงานการมาปฏิบัติงานรายคน ประจำเดือน ${label}</h2>
      <table class="dst att"><thead><tr><th>ชื่อ–สกุล</th><th class="r">วันทำงาน<br>ตามตาราง</th><th class="r">ลงเวลา<br>เข้างาน</th><th class="r">ไม่ลง<br>เวลา</th><th class="r">เข้างานหลัง<br>รอบแรก</th><th class="r">วันหยุด</th><th class="r">ลา</th><th class="r">สำรอง</th><th class="r">ขับแทน/<br>สลับ</th><th class="r">ชั่วโมง<br>งาน</th><th class="r">กม.</th></tr></thead><tbody>${pRows}</tbody></table>
      <p class="dnote">วันทำงานตามตาราง = วันที่จัดให้ขับรถ (รวมวันขับแทน) · ลงเวลาเข้างาน = วันที่กดลงเวลาเข้างานในแอป · ไม่ลงเวลา = วันทำงานที่ผ่านมาแล้วแต่ไม่มีการลงเวลาเข้างาน · เข้างานหลังรอบแรก = ลงเวลาเข้างานหลังเวลาออกรอบแรกของคิวรถวันนั้น · ชั่วโมงงานนับเฉพาะวันที่ลงเวลาทั้งเข้าและออก${P.some((x) => x.noOut) ? ` · ไม่ลงเวลาออก: ${P.filter((x) => x.noOut).map((x) => `${esc(x.e.full_name.split(" ")[0])} ${x.noOut} วัน`).join(", ")}` : ""}</p>
      ${dSign(["ผู้จัดทำ", "ผู้ตรวจสอบ", "ผู้อนุมัติ"])}${foot(4)}`;
    const css = `<style>.mb h3{font-size:12.5px;margin:12px 0 3px;color:#0b2a6b}.mb .toc td{font-size:14px;padding:7px 6px;border-bottom:1px dotted #9aa8c8}.mb .dst th{white-space:normal;vertical-align:bottom;font-size:11px}.mb .dst td{vertical-align:top}.mb i.dd{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}.mb small{color:#5a6a90}.mb .att td:first-child{white-space:nowrap}.doc .mb .dst td.r,.doc .mb .dst th.r,.doc .mb .dtb td.r,.doc .mb .dtb th.r{text-align:center}.mb th.lnh{text-align:center;line-height:1.25;font-size:10.5px}.mb .dcard b{line-height:1.25}</style>`;
    return css + [toc, p2, p3, p4].map((x) => `<section class="dpg mb" style="width:${W}px;height:${H}px;margin:0;box-shadow:none">${x}</section>`).join("");
  }

  async function bookPdf(month, btn) {
    if (!window.html2pdf) { toast("โหลดตัวสร้าง PDF ไม่ได้ ลองเปิดแอปใหม่"); return; }
    let stage;
    try {
      const R = await monthBook(month, btn); const txt = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังสร้าง PDF…`;
      stage = document.createElement("div"); stage.style.cssText = "position:fixed;left:-20000px;top:0;width:794px;background:#fff";
      stage.innerHTML = `<div class="doc" style="width:794px">${pdfPages(R)}</div>`; document.body.appendChild(stage);
      if (document.fonts?.ready) await document.fonts.ready;
      const blob = await html2pdf().set({ margin: 0, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#fff", windowWidth: Math.max(794, window.innerWidth), scrollX: 0, scrollY: 0 }, jsPDF: { unit: "px", format: [794, 1123], orientation: "portrait", hotfixes: ["px_scaling"] }, pagebreak: { mode: [] } }).from(stage.firstElementChild).outputPdf("blob");
      btn.disabled = false; btn.textContent = txt;
      pdfReady(blob, `MRTA_รายงานประจำเดือน_${R.a.slice(0, 7)}.pdf`, `รายงานประจำเดือน ${R.label}`);
    } catch (e) { toast("สร้างรายงานไม่สำเร็จ: " + errMsg(e)); if (btn) btn.disabled = false; }
    finally { if (stage) stage.remove(); }
  }

  async function bookXls(month, btn) {
    if (!window.xlsxBlob) { toast("โหลดตัวสร้าง Excel ไม่ได้ ลองเปิดแอปใหม่"); return; }
    try {
      const { a, label, days, A, P } = await monthBook(month, btn);
      const bsum = (x) => LK.reduce((t, k) => t + (x[k] || 0), 0), LH = () => LN.map(([, t]) => ({ v: t, s: "h" }));
      const H = (t) => ({ v: t, s: "h" }), I = (v) => ({ v: v || 0, s: "i" }), BI = (v) => ({ v: v || 0, s: "bi" }), B = (v) => ({ v, s: "b" }), Dv = (v) => ({ v: Math.round(v * 10) / 10, s: "d" });
      const title = (t) => [[{ v: t, s: "t" }], [`MRTA Shuttle Bus · ${label} · ข้อมูลจากระบบ ณ ${bk(today())} ${nowHM()} น. · ผู้โดยสารนับเฉพาะคนขึ้น`], []];
      const s0 = title(`รายงานประจำเดือน ${label} · สารบัญ`).concat([[B("1. สรุปการเดินรถประจำเดือน")], ["   1.1 แยกตามรถแต่ละคัน — แผ่น \"1.1 รายคัน\""], ["   1.2 แยกตามช่วงเวลา — แผ่น \"1.2 ช่วงเวลา\""], ["   1.3 แยกวันทำการ/วันหยุด — แผ่น \"1.3 ประเภทวัน\""], ["   1.4 แยกตามสายเดินรถ — แผ่น \"1.4 สายเดินรถ\""], ["   1.5 ผู้โดยสารรายวัน — แผ่น \"1.5 รายวัน\""], [B("2. รายงานการมาปฏิบัติงานรายคน — แผ่น \"2 การมาปฏิบัติงาน\"")]]);
      const s1 = title(`1.1 แยกตามรถแต่ละคัน · ${label}`).concat([[H("รถ"), H("ทะเบียน"), H("วันวิ่ง"), H("เที่ยว"), H("เช้า"), H("กลางวัน"), H("เย็น"), H("วันทำการ"), H("วันหยุด"), H("รวม (คน)"), H("เฉลี่ย/วัน")]],
        CARS.map((c) => { const x = A.byCar[c]; return [B(c), VPLATE[c] || "", I(x.days.size), I(x.trips), I(x.band.am), I(x.band.mid), I(x.band.pm), I(x.wd), I(x.hol), BI(x.pax), Dv(x.days.size ? x.pax / x.days.size : 0)]; }),
        [[B("รวม"), "", "", BI(A.trips), ...["am", "mid", "pm"].map((k) => BI(bsum(A.byBand[k]))), BI(A.byType.wd.pax), BI(A.byType.hol.pax), BI(A.total), ""]]);
      const s2 = title(`1.2 แยกตามช่วงเวลา · ${label}`).concat([[H("ช่วงเวลาออก"), ...LH(), H("วันทำการ"), H("วันหยุด"), H("รวม (คน)"), H("สัดส่วน")]],
        BANDS.map(([k, t]) => { const x = A.byBand[k]; return [t, ...LK.map((k) => I(x[k])), I(x.wd), I(x.hol), BI(bsum(x)), { v: A.total ? bsum(x) / A.total : 0, s: "p" }]; }));
      const s3 = title(`1.3 แยกวันทำการ / วันหยุด · ${label}`).concat([[H("ประเภทวัน"), H("จำนวนวัน"), ...LH(), H("รวม (คน)"), H("เฉลี่ย/วัน"), H("เฉลี่ย/เที่ยว")]],
        [["wd", "วันทำการ (จันทร์–ศุกร์)", A.wdDays], ["hol", "วันหยุด (เสาร์–อาทิตย์ · นักขัตฤกษ์)", A.holDays]].map(([k, t, nd]) => { const x = A.byType[k]; return [t, I(nd), ...LK.map((l) => I(A.cross[l + "|" + k])), BI(x.pax), Dv(nd ? x.pax / nd : 0), Dv(x.trips ? x.pax / x.trips : 0)]; }));
      const s4 = title(`1.4 แยกตามสายเดินรถ · ${label}`).concat([[H("สายเดินรถ"), H("วันวิ่ง"), H("เที่ยว"), H("รวม (คน)"), H("เฉลี่ย/วัน"), H("เฉลี่ย/เที่ยว")]],
        LN.map(([k, t]) => { const x = A.byLine[k]; return [t, I(x.days.size), I(x.trips), BI(x.pax), Dv(x.days.size ? x.pax / x.days.size : 0), Dv(x.trips ? x.pax / x.trips : 0)]; }));
      const dd = (d) => `${dObj(d).getDate()}/${dObj(d).getMonth() + 1}/${dObj(d).getFullYear() + 543}`;
      const s5 = title(`1.5 ผู้โดยสารรายวัน · ${label}`).concat([[H("วันที่"), H("วัน"), H("ประเภท"), ...LH(), H("รวม")]],
        days.map((d) => { const x = A.daily[d] || {}; return [dd(d), DOWL[dObj(d).getDay()], isHol(d) ? `วันหยุด${typeof HOLIDAYS !== "undefined" && HOLIDAYS[d] ? " · " + HOLIDAYS[d] : ""}` : "วันทำการ", ...LK.map((k) => I(x[k])), BI(bsum(x))]; }),
        [[B("รวม"), "", "", ...LK.map((k) => BI(A.byLine[k].pax)), BI(A.total)]]);
      const kind = { regular: "ประจำ", relief: "ขับแทน", spare: "สแปร์" };
      const s6 = title(`2 การมาปฏิบัติงานรายคน · ${label}`).concat([[H("ชื่อ–สกุล"), H("ประเภท"), H("วันทำงานตามตาราง"), H("ลงเวลาเข้างาน"), H("ไม่ลงเวลา"), H("เข้างานหลังรอบแรก"), H("วันหยุด"), H("ลา"), H("สำรอง"), H("ขับแทน/สลับ"), H("ชั่วโมงงาน"), H("กม."), H("ไม่ลงเวลาออก")]],
        P.map((x) => [x.e.full_name, kind[x.e.kind] || "", I(x.plan), I(x.came), I(x.miss), I(x.late), I(x.off), I(x.leave), I(x.standby), I(x.cover), hrs(x.min), I(x.km), I(x.noOut)]));
      const blob = window.xlsxBlob([
        { name: "สารบัญ", rows: s0, cols: [60] },
        { name: "1.1 รายคัน", rows: s1, cols: [10, 10, 9, 9, 9, 10, 9, 11, 10, 11, 11], freeze: 4 },
        { name: "1.2 ช่วงเวลา", rows: s2, cols: [24, 34, 34, 34, 11, 11, 11, 10], freeze: 4 },
        { name: "1.3 ประเภทวัน", rows: s3, cols: [34, 11, 34, 34, 34, 11, 11, 11], freeze: 4 },
        { name: "1.4 สายเดินรถ", rows: s4, cols: [40, 10, 10, 11, 11, 11], freeze: 4 },
        { name: "1.5 รายวัน", rows: s5, cols: [12, 6, 30, 34, 34, 34, 11], freeze: 4 },
        { name: "2 การมาปฏิบัติงาน", rows: s6, cols: [26, 9, 12, 12, 10, 14, 9, 7, 8, 11, 11, 9, 12], freeze: 4 },
      ]);
      pdfReady(blob, `MRTA_รายงานประจำเดือน_${a.slice(0, 7)}.xlsx`, `Excel รายงานประจำเดือน ${label}`);
    } catch (e) { toast("สร้าง Excel ไม่สำเร็จ: " + errMsg(e)); }
  }
  window.monthBookPdf = bookPdf; window.monthBookXls = bookXls; window.monthBookData = monthBook;
})();
