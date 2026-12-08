/* รายงานประจำเดือนส่ง รฟม. (ตามแบบเล่มตุลาคม 2569 หน้า 5–14 และ 19) — 3 ธ.ค. 2569
   2.2 ผู้โดยสาร (คนขึ้น) สายหลัก: แยกรายคัน · แยกจุดจอด · แยกช่วงเวลา · แยกเวลารอบรถ · รายคัน STC-01/02/04
       สายศิริราช STC-03: แยกจุดจอดตามทิศทาง · รายวันรายจุด (แนวนอน)
   3  ตารางการปฏิบัติงานของพนักงาน (D / หยุด / H นักขัตฤกษ์) · 4 ข้อเสนอแนะ (พิมพ์ก่อนสร้าง)
   PDF (A4, แนวตั้ง + แนวนอนสำหรับ STC-03 รายวัน) และ Excel จากข้อมูลชุดเดียวกัน */
(function () {
  const MAINC = ["STC-01", "STC-02", "STC-03", "STC-04"];
  const S_CC = "อาคารจอดรถศูนย์วัฒนธรรมฯ", S_LOT = "ลานจอดรถ สถานี รฟม.", S_B2 = "อาคาร 2 รฟม.", S_B1 = "อาคาร 1 รฟม.";
  const R2A = ["รฟม. สำนักงานใหญ่", "รพ.ศิริราช", "ตรงข้าม The Most อิสรภาพ", "ตรงข้าม dBura อิสรภาพ", "MRT อิสรภาพ"];
  const R2B = ["MRT อิสรภาพ", "ตรงข้ามวัดอรุณราชวราราม", "ตรงข้าม รพ.ศิริราช", "ซอยอรุณอมรินทร์ 53 (ลุมพินีคอนโด)", "หอพักเจ้าพระยา (ศิริราช)", "รพ.ศิริราช (วงเวียน)", "ตรงข้าม The Most อิสรภาพ", "ตรงข้าม dBura อิสรภาพ"];
  const R2ALL = [...new Set([...R2A, ...R2B])];
  /* หัวคอลัมน์: ตัดบรรทัดตามคำ ไม่ตัดกลางชื่อสถานี */
  const HBR = {
    "รฟม. สำนักงานใหญ่": "รฟม.|สำนักงานใหญ่", "รพ.ศิริราช": "รพ.|ศิริราช", "ตรงข้าม The Most อิสรภาพ": "ตรงข้าม|The Most|อิสรภาพ", "ตรงข้าม dBura อิสรภาพ": "ตรงข้าม|dBura|อิสรภาพ",
    "MRT อิสรภาพ": "MRT|อิสรภาพ", "ตรงข้ามวัดอรุณราชวราราม": "ตรงข้าม|วัดอรุณ|ราชวราราม", "ตรงข้าม รพ.ศิริราช": "ตรงข้าม|รพ.ศิริราช",
    "ซอยอรุณอมรินทร์ 53 (ลุมพินีคอนโด)": "ซอยอรุณ|อมรินทร์ 53|(ลุมพินี|คอนโด)", "หอพักเจ้าพระยา (ศิริราช)": "หอพัก|เจ้าพระยา|(ศิริราช)", "รพ.ศิริราช (วงเวียน)": "รพ.ศิริราช|(วงเวียน)",
    "ศูนย์วัฒนธรรม": "ศูนย์|วัฒนธรรม", "ลานจอดรถ รฟม.": "ลานจอดรถ|รฟม.", "สถานี รฟม.": "สถานี|รฟม.", "จำนวนคนขึ้น": "จำนวน|คนขึ้น", "จำนวนคนต่อวัน": "จำนวนคน|ต่อวัน",
    "จำนวนเที่ยวต่อวัน": "จำนวนเที่ยว|ต่อวัน", "ผู้ใช้บริการรวม": "ผู้ใช้บริการ|รวม", "วันทำงาน-วันหยุด": "วันทำงาน-|วันหยุด",
  };
  const hb = (t) => (HBR[t] || String(t).replace(/ \(/, "|(")).split("|").map((x) => `<nobr>${esc(x)}</nobr>`).join("<br>");
  const DOWF = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
  const hol = (d) => (typeof HOLIDAYS !== "undefined" && HOLIDAYS[d]) || "";
  const isWE = (d) => dObj(d).getDay() % 6 === 0;
  const dayType = (d) => (hol(d) && !isWE(d) ? "วันหยุดพิเศษ" : isWE(d) ? "วันหยุด" : "วันทำงาน");
  const offDay = (d) => isWE(d) || !!hol(d);
  const dmy = (d) => { const t = dObj(d); return `${t.getDate()}/${t.getMonth() + 1}/${t.getFullYear()}`; };
  const slot = (hm) => { const m = minsOf(hm); return m <= minsOf("08:40") ? "am" : m >= minsOf("17:00") ? "pm" : "off"; };
  const short = (s) => String(s).replace(/ รฟม\.$/, "").replace("อาคารจอดรถศูนย์วัฒนธรรมฯ", "ศูนย์วัฒนธรรม").replace("ลานจอดรถ สถานี รฟม.", "สถานี รฟม.");

  async function pageBy(build, keys) {
    const out = []; for (let i = 0; i < 100000; i += 1000) { let x = build(); keys.forEach((k) => (x = x.order(k))); const { data, error } = await x.range(i, i + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) break; }
    return out;
  }

  async function collect(month) {
    const a = iso(month), b = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
    const days = []; for (let t = dObj(a); iso(t) <= b; t.setDate(t.getDate() + 1)) days.push(iso(t));
    const [logs, stops, ws, emps] = await Promise.all([
      tlAll(() => sb.from("trip_logs").select("id,vehicle_id,work_date,scheduled_time,origin,queue_code,status,photo_path").gte("work_date", a).lte("work_date", b)),
      qAll(() => sb.from("trip_stops").select("trip_log_id,work_date,stop,board").gte("work_date", a).lte("work_date", b)),
      pageBy(() => sb.from("work_schedules").select("work_date,employee_id,status,vehicle_id").gte("work_date", a).lte("work_date", b), ["work_date", "employee_id"]),
      q(sb.from("employees").select("id,full_name,kind,code").order("code")),
    ]);
    const pax = {}; stops.forEach((s) => { const p = (pax[s.trip_log_id] = pax[s.trip_log_id] || { n: 0, st: {} }); p.n += s.board || 0; p.st[s.stop] = (p.st[s.stop] || 0) + (s.board || 0); });
    const ran = logs.filter((l) => l.status !== "cancelled" && (l.photo_path || (pax[l.id] && pax[l.id].n > 0))).map((l) => ({ ...l, c: vcode(l.vehicle_id), t: String(l.scheduled_time || "").slice(0, 5), r2: isSirirajTrip(l), p: pax[l.id] || { n: 0, st: {} } }));
    const name = (id) => (emps.find((e) => e.id === id) || {}).full_name || "";
    const driversOf = (c) => { const n = {}; ws.forEach((w) => { if (w.status === "work" && vcode(w.vehicle_id) === c) n[w.employee_id] = (n[w.employee_id] || 0) + 1; }); return Object.entries(n).sort((x, y) => y[1] - x[1]).map(([id]) => name(id)).filter(Boolean); };
    return { a, b, days, ran, ws, emps, name, driversOf, label: `${MONTH[month.getMonth()]} ${month.getFullYear() + 543}`, labelCE: `${MONTH[month.getMonth()]} ${month.getFullYear()}` };
  }

  /* summary rows under each daily table (like the sample): averages per day, weekday/holiday, per weekday name, max */
  function sums(days, M, ncol) {
    const r = (v) => Math.round(v);
    const avgOf = (sel) => { const ds = days.map((d, i) => [d, i]).filter(([d]) => sel(d)); return Array.from({ length: ncol }, (_, j) => (ds.length ? r(ds.reduce((s, [, i]) => s + (M[i][j] || 0), 0) / ds.length) : 0)); };
    const out = [["เฉลี่ยต่อวัน (ทั้งเดือน)", avgOf(() => true)], ["เฉลี่ยวันทำการ (จันทร์–ศุกร์)", avgOf((d) => !offDay(d))], ["เฉลี่ยวันหยุด (เสาร์–อาทิตย์)", avgOf(offDay)]];
    const dw = [1, 2, 3, 4, 5, 6, 0].map((k) => [`เฉลี่ยวัน${DOWF[k]}`, avgOf((d) => dObj(d).getDay() === k)]);
    const mx = Array.from({ length: ncol }, (_, j) => Math.max(0, ...dw.map((x) => x[1][j])));
    dw.forEach((x) => (x.hi = x[1].map((v, j) => v > 0 && v === mx[j])));
    return out.concat(dw, [["มากที่สุดต่อวัน", Array.from({ length: ncol }, (_, j) => Math.max(0, ...M.map((row) => row[j] || 0)))]]);
  }

  /* ---------- build every table once (used by PDF and Excel) ---------- */
  function build(R, note) {
    const { days, ran } = R, P = [];
    const main = ran.filter((l) => !l.r2), sir = ran.filter((l) => l.r2);
    const mainCars = MAINC.filter((c) => c !== "STC-03" || main.some((l) => l.c === c));
    const hasC = (c) => main.some((l) => l.c === c);
    const drvMain = [...new Set(["STC-01", "STC-02", "STC-04"].flatMap((c) => R.driversOf(c)))].join(", ");
    const plates = ["STC-01", "STC-02", "STC-04"].map((c) => VPLATE[c]).join(", ");
    const T22 = "รายงานสรุปปริมาณผู้ใช้บริการ รถบัสไฟฟ้า เส้นทาง ลานจอดรถ รฟม. - อาคารจอดรถศูนย์วัฒนธรรม";
    const dayCells = (d) => [{ v: dmy(d), c: "c" }, { v: dayType(d), c: offDay(d) ? "c hd" : "c" }, { v: DOWF[dObj(d).getDay()], c: "c" }];
    const sumOf = (M, j) => M.reduce((s, r) => s + (r[j] || 0), 0);

    // 1) by bus
    { const M = days.map((d) => { const v = MAINC.map((c) => main.filter((l) => l.work_date === d && l.c === c).reduce((s, l) => s + l.p.n, 0)); return [...v, v.reduce((x, y) => x + y, 0)]; });
      const dash = (j) => MAINC[j] === "STC-03" && !hasC("STC-03");
      P.push({ key: "bus", title: `2.2 ${T22} แยกรายคัน`, info: [`ประจำเดือน ${R.label}`, drvMain, `ทะเบียนรถ ${plates}`],
        cols: [["วันที่", 74], ["วันทำงาน-วันหยุด", 74], ["วัน", 66], ...MAINC.map((c) => [c, 0, "car"]), ["รวม", 0, "tot"]],
        rows: days.map((d, i) => [...dayCells(d), ...M[i].map((v, j) => ({ v: j < 4 && dash(j) ? "-" : v, c: "r" + (j === 4 ? " b" : "") }))]),
        total: ["รวม", "", "", ...MAINC.map((_, j) => (dash(j) ? "-" : sumOf(M, j))), sumOf(M, 4)],
        sums: sums(days, M, 5).map(([t, v, hi]) => [t, v.map((x, j) => (j < 4 && dash(j) ? "-" : x)), hi]), sumSpan: 3 }); }

    // 2) by stop and direction
    { const fromCC = (l) => l.origin === ORIGIN.C;
      const M = days.map((d) => { const L = main.filter((l) => l.work_date === d), A = L.filter(fromCC), B = L.filter((l) => !fromCC(l)), g = (X, s) => X.reduce((t, l) => t + (l.p.st[s] || 0), 0);
        const a = [g(A, S_CC), g(A, S_B2), g(A, S_B1)], b = [g(B, S_LOT), g(B, S_B2), g(B, S_B1)], sa = a.reduce((x, y) => x + y, 0), sb2 = b.reduce((x, y) => x + y, 0);
        return [...a, sa, ...b, sb2, sa + sb2]; });
      P.push({ key: "stop", title: `${T22} แยกตามจุดจอด`, info: [`ประจำเดือน ${R.label}`, drvMain, `ทะเบียนรถ ${plates}`], band: "แยกจุดจอด",
        groups: [["", 1], ["ศูนย์วัฒนธรรม - รฟม.", 4, "#bcd7f2"], ["รฟม. - ศูนย์วัฒนธรรม", 4, "#f6c48e"], ["", 1]],
        cols: [["วันที่", 120], ["ศูนย์วัฒนธรรม"], ["อาคาร 2"], ["อาคาร 1"], ["จำนวนคนขึ้น", 0, "grn"], ["ลานจอดรถ รฟม."], ["อาคาร 2"], ["อาคาร 1"], ["จำนวนคนขึ้น", 0, "grn"], ["ผู้ใช้บริการรวม", 0, "tot"]],
        rows: days.map((d, i) => [{ v: dmy(d), c: "c" }, ...M[i].map((v, j) => ({ v, c: "r" + (j === 3 || j === 7 ? " gr" : j === 8 ? " b" : "") }))]),
        total: ["รวม", ...Array.from({ length: 9 }, (_, j) => sumOf(M, j))], sums: sums(days, M, 9), sumSpan: 1 }); }

    // 3) by time band (rush hours)
    { const rng = { am: [], pm: [], off: [] }; main.forEach((l) => rng[slot(l.t)].push(l.t));
      const lab = (k) => { const x = [...new Set(rng[k])].sort(); return x.length ? `(${x[0].replace(":", ".")}-${x[x.length - 1].replace(":", ".")})` : ""; };
      const M = days.map((d) => { const L = main.filter((l) => l.work_date === d), g = (k) => L.filter((l) => slot(l.t) === k).reduce((s, l) => s + l.p.n, 0), v = [g("am"), g("pm"), g("off")]; return [...v, v[0] + v[1] + v[2]]; });
      P.push({ key: "band", title: `${T22} แยกตามช่วงเวลา`, info: [`ประจำเดือน ${R.label}`, drvMain, `ทะเบียนรถ ${plates}`], band: "แยกตามช่วงเวลา",
        groups: [["", 1], ["ช่วงเวลาเร่งด่วน", 2, "#d6cdee"], ["นอกช่วงเวลาเร่งด่วน", 1, "#ffe08a"], ["", 1]],
        cols: [["วันที่", 150], [`ช่วงเวลาเร่งด่วนเช้า ${lab("am")}`, 0, "blu"], [`ช่วงเวลาเร่งด่วนเย็น ${lab("pm")}`, 0, "pnk"], [`นอกเวลาเร่งด่วน ${lab("off")}`, 0, "yel"], ["รวม", 0, "tot"]],
        rows: days.map((d, i) => [{ v: dmy(d), c: "c" }, ...M[i].map((v, j) => ({ v, c: "r" + (j === 3 ? " b" : "") }))]),
        total: ["รวม", ...Array.from({ length: 4 }, (_, j) => sumOf(M, j))], sums: sums(days, M, 4), sumSpan: 1 }); }

    // 4) by departure time
    { const times = [...new Set(main.map((l) => l.t))].filter(Boolean).sort((x, y) => minsOf(x) - minsOf(y));
      const M = times.map((t) => { const v = MAINC.map((c) => main.filter((l) => l.t === t && l.c === c).reduce((s, l) => s + l.p.n, 0)); return [...v, v.reduce((x, y) => x + y, 0)]; });
      const D = days.map((d) => { const v = MAINC.map((c) => main.filter((l) => l.work_date === d && l.c === c).reduce((s, l) => s + l.p.n, 0)); return [...v, v.reduce((x, y) => x + y, 0)]; });
      const dash = (j) => MAINC[j] === "STC-03" && !hasC("STC-03");
      P.push({ key: "time", title: `${T22} แยกตามเวลารอบรถ`, info: [`ประจำเดือน ${R.label}`, drvMain, `ทะเบียนรถ ${plates}`], band: "แยกตามเวลา",
        cols: [["เวลา", 150], ...MAINC.map((c) => [c, 0, "car"]), ["รวม", 0, "tot"]],
        rows: times.map((t, i) => [{ v: t.replace(":", "."), c: "c" }, ...M[i].map((v, j) => ({ v: j < 4 && dash(j) ? "-" : v, c: "r" + (j === 4 ? " b" : "") }))]),
        total: ["รวม", ...MAINC.map((_, j) => (dash(j) ? "-" : sumOf(M, j))), sumOf(M, 4)],
        sums: sums(days, D, 5).map(([t, v, hi]) => [t, v.map((x, j) => (j < 4 && dash(j) ? "-" : x)), hi]), sumSpan: 1, tight: times.length > 30 }); }

    // 5) per bus STC-01/02/04 (stops summed over both directions)
    const ORD = { "STC-01": [S_LOT, S_B2, S_B1, S_CC], "STC-02": [S_CC, S_B2, S_B1, S_LOT], "STC-04": [S_LOT, S_B2, S_B1, S_CC] };
    ["STC-01", "STC-02", "STC-04"].forEach((c) => {
      const L0 = main.filter((l) => l.c === c), st = ORD[c];
      const M = days.map((d) => { const L = L0.filter((l) => l.work_date === d), v = st.map((s) => L.reduce((t, l) => t + (l.p.st[s] || 0), 0)); return [...v, v.reduce((x, y) => x + y, 0), L.length]; });
      const tp = sumOf(M, 4), tt = sumOf(M, 5);
      P.push({ key: c, title: `${T22} ${c}`, info: [`ประจำเดือน ${R.label}`, R.driversOf(c).join(", ") || "–", `${c} ทะเบียนรถ ${VPLATE[c]}`],
        cols: [["วันที่", 84], ...st.map((s) => [short(s)]), ["จำนวนคนต่อวัน"], ["จำนวนเที่ยวต่อวัน"], ["หมายเหตุ", 72]],
        rows: days.map((d, i) => [{ v: dmy(d), c: "c" }, ...M[i].map((v) => ({ v, c: "c" })), { v: offDay(d) ? (hol(d) && !isWE(d) ? "วันหยุดพิเศษ" : `วัน${DOWF[dObj(d).getDay()]}`) : "", c: offDay(d) ? "c nt" : "c" }]),
        total: ["สรุป", ...Array.from({ length: 6 }, (_, j) => sumOf(M, j)), ""], tail: [["หมายเหตุ", 5], [`จำนวนคนต่อเดือน ${tp.toLocaleString("th-TH")} คน`, 1], [`จำนวนเที่ยวต่อเดือน ${tt.toLocaleString("th-TH")} เที่ยว`, 1], ["", 1]], tall: true });
    });

    // 6) Siriraj by stop and direction (portrait)
    const drv3 = R.driversOf("STC-03").join(", ") || "–", info3 = [`ประจำเดือน ${R.label}`, drv3, `STC-03 ทะเบียนรถ ${VPLATE["STC-03"]}`];
    { const A = (l) => l.origin === ORIGIN.HQ;
      const M = days.map((d) => { const L = sir.filter((l) => l.work_date === d), LA = L.filter(A), LB = L.filter((l) => !A(l)), g = (X, s) => X.reduce((t, l) => t + (l.p.st[s] || 0), 0);
        const a = R2A.map((s) => g(LA, s)), b = R2B.map((s) => g(LB, s)), sa = a.reduce((x, y) => x + y, 0), sb2 = b.reduce((x, y) => x + y, 0); return [...a, sa, ...b, sb2, sa + sb2]; });
      P.push({ key: "r2stop", land: true, title: "รายงานสรุปปริมาณผู้ใช้บริการ รถบัสไฟฟ้า เส้นทาง รฟม. - MRT อิสรภาพ - รพ.ศิริราช", info: info3, band: "แยกจุดจอด", small: true,
        groups: [["", 1], ["รฟม.สำนักงานใหญ่ - MRT อิสรภาพ (รอบที่ 1)", R2A.length + 1, "#bcd7f2"], ["MRT อิสรภาพ - รพ.ศิริราช - MRT อิสรภาพ", R2B.length + 1, "#f6c48e"], ["", 1]],
        cols: [["วันที่", 62], ...R2A.map((s) => [s]), ["จำนวนคนขึ้น", 0, "grn"], ...R2B.map((s) => [s]), ["จำนวนคนขึ้น", 0, "grn"], ["รวม", 0, "tot"]],
        rows: days.map((d, i) => [{ v: dmy(d), c: "c" }, ...M[i].map((v, j) => ({ v, c: "c" + (j === R2A.length || j === R2A.length + R2B.length + 1 ? " gr" : "") }))]),
        total: ["Total", ...Array.from({ length: R2A.length + R2B.length + 3 }, (_, j) => sumOf(M, j))] }); }

    // 7) Siriraj daily per stop (landscape)
    { const M = days.map((d) => { const L = sir.filter((l) => l.work_date === d), v = R2ALL.map((s) => L.reduce((t, l) => t + (l.p.st[s] || 0), 0)); return [...v, v.reduce((x, y) => x + y, 0), L.length]; });
      const n = R2ALL.length, tp = sumOf(M, n), tt = sumOf(M, n + 1);
      P.push({ key: "r2day", land: true, title: "รายงานปริมาณผู้ใช้บริการเส้นทางการเดินรถ รฟม.สำนักงานใหญ่ - MRT อิสรภาพ - รพ.ศิริราช", info: info3, small: true,
        cols: [["วันที่", 66], ...R2ALL.map((s) => [s]), ["จำนวนคนต่อวัน", 70], ["จำนวนเที่ยวต่อวัน", 70], ["หมายเหตุ", 70]],
        rows: days.map((d, i) => [{ v: dmy(d), c: "c" }, ...M[i].map((v) => ({ v, c: "c" })), { v: offDay(d) ? (hol(d) && !isWE(d) ? "วันหยุดพิเศษ" : `วัน${DOWF[dObj(d).getDay()]}`) : "", c: offDay(d) ? "c nt" : "c" }]),
        total: ["สรุป", ...Array.from({ length: n + 2 }, (_, j) => sumOf(M, j)), ""], tail: [["หมายเหตุ", n + 1], [`จำนวนคนต่อเดือน ${tp.toLocaleString("th-TH")} คน`, 1], [`จำนวนเที่ยวต่อเดือน ${tt.toLocaleString("th-TH")} เที่ยว`, 1], ["", 1]] }); }

    // 8) staff duty table (section 3) + suggestions (section 4)
    { const people = R.emps.filter((e) => ["regular", "relief", "spare"].includes(e.kind) && R.ws.some((w) => w.employee_id === e.id));
      const cell = (e, d) => { const w = R.ws.find((x) => x.employee_id === e.id && x.work_date === d); if (!w) return ""; return w.status === "work" ? "D" : w.status === "holiday" ? "H" : w.status === "leave" ? "L" : w.status === "standby" ? "S" : hol(d) && !isWE(d) ? "H" : "X"; };
      const G = people.map((e) => days.map((d) => cell(e, d)));
      const bus = (e) => { const n = {}; R.ws.forEach((w) => { if (w.employee_id === e.id && w.status === "work" && w.vehicle_id) { const c = vcode(w.vehicle_id); n[c] = (n[c] || 0) + 1; } }); const k = Object.entries(n).sort((x, y) => y[1] - x[1]); return k.length ? k[0][0] : "–"; };
      const cnt = (k) => days.map((_, i) => G.filter((r) => r[i] === k).length);
      P.push({ key: "duty", duty: true, title: "3. ตารางการปฏิบัติงานของพนักงาน", period: `ระหว่างวันที่ 1 - ${days.length} ${R.label}`,
        people: people.map((e, i) => ({ no: i + 1, name: e.full_name, pos: e.kind === "regular" ? "พนักงานขับรถ" : "พนักงานขับรถ (สำรอง)", bus: e.kind === "regular" ? bus(e) : "", row: G[i] })),
        days, counts: { D: cnt("D"), X: cnt("X"), H: cnt("H"), L: cnt("L"), S: cnt("S") }, hols: days.filter((d) => hol(d)).map((d) => `${dObj(d).getDate()} ${MONTH[dObj(d).getMonth()]} ${hol(d)}`), note }); }
    return P;
  }

  /* ---------- PDF ---------- */
  const v0 = (x) => (typeof x === "number" ? x.toLocaleString("th-TH") : esc(x ?? ""));
  function tableHTML(pg) {
    const n = pg.cols.length, infoSpan = Math.max(2, Math.ceil(n * 0.4)), left = n - infoSpan;
    const TW = pg.land ? 1063 : 726, fixed = pg.cols.reduce((t, c) => t + (c[1] || 0), 0), nf = pg.cols.filter((c) => !c[1]).length, rest = nf ? (TW - fixed) / nf : 0;
    const cw = pg.cols.map((c) => `<col style="width:${(c[1] || rest).toFixed(1)}px">`).join("");
    const cls = { car: "hcar", tot: "htot", grn: "hgrn", blu: "hblu", pnk: "hpnk", yel: "hyel" };
    const info = pg.info.map((t, i) => `<tr>${i === 0 ? `<td colspan="${left}" rowspan="${pg.info.length}" class="mblank"></td>` : ""}<td colspan="${infoSpan}" class="c${i === pg.info.length - 1 ? " gry" : ""}">${esc(t)}</td></tr>`).join("");
    const grp = pg.groups ? `<tr>${pg.groups.map(([t, s, col]) => `<td colspan="${s}" class="c" style="${col ? `background:${col};font-weight:600` : "border-bottom:0"}">${esc(t)}</td>`).join("")}</tr>` : "";
    const head = `<tr>${pg.cols.map((c) => `<th class="${cls[c[2]] || ""}">${hb(c[0])}</th>`).join("")}</tr>`;
    const body = pg.rows.map((r) => `<tr>${r.map((x) => `<td class="${x.c || ""}">${v0(x.v)}</td>`).join("")}</tr>`).join("");
    const tot = `<tr class="mtot">${pg.total.map((x, j) => `<td class="${j ? "c" : "c"}">${v0(x)}</td>`).join("")}</tr>`;
    const tail = pg.tail ? `<tr>${pg.tail.map(([t, s]) => `<td colspan="${s}" class="c">${esc(t)}</td>`).join("")}</tr>` : "";
    const sm = pg.sums ? `<tr class="mgap"><td colspan="${n}"></td></tr>` + pg.sums.map(([t, v, hi], i) => `<tr class="msm${i === 3 || i === 10 ? " msep" : ""}"><td colspan="${pg.sumSpan}">${esc(t)}</td>${v.map((x, j) => `<td class="c${j === v.length - 1 ? " mpk" : ""}${hi && hi[j] ? " mhi" : ""}">${v0(x)}</td>`).join("")}</tr>`).join("") : "";
    return `<table class="mrt${pg.small ? " mr9" : ""}${pg.tall ? " tall" : ""}${pg.tight ? " tight" : ""}"><colgroup>${cw}</colgroup><tbody><tr><td colspan="${n}" class="c gry hd1">ข้อมูลจำนวนผู้ขึ้นรถบริการ/วัน/จุด</td></tr>${info}${pg.band ? `<tr><td colspan="${n}" class="c mband">${esc(pg.band)}</td></tr>` : ""}${grp}${head}${body}${tot}${tail}${sm}</tbody></table>`;
  }
  function dutyHTML(pg) {
    const dn = pg.days.map((d) => dObj(d).getDate()), dw = pg.days.map((d) => DOWF[dObj(d).getDay()]);
    const cc = (k) => (k === "X" ? ' class="x"' : k === "H" ? ' class="h"' : k === "L" ? ' class="l"' : k === "S" ? ' class="s"' : "");
    const rows = pg.people.map((p) => `<tr><td class="c">${p.no}</td><td>${esc(p.name)}</td><td>${p.pos}</td><td class="c">${p.bus}</td>${p.row.map((k) => `<td${cc(k)}>${k === "X" ? "" : k}</td>`).join("")}</tr>`).join("");
    const leg = [["D", "เวลาทำงาน 07:00 - 20:00 น.", "", pg.counts.D], ["X", "วันหยุดประจำสัปดาห์", "x", pg.counts.X], ["H", "วันหยุดนักขัตฤกษ์", "h", pg.counts.H]]
      .concat(pg.counts.L.some(Boolean) ? [["L", "ลา", "l", pg.counts.L]] : [], pg.counts.S.some(Boolean) ? [["S", "สำรอง/สแตนด์บาย", "s", pg.counts.S]] : []);
    const tot = pg.days.map((_, i) => leg.reduce((s, x) => s + x[3][i], 0));
    const legRows = leg.map(([k, t, c, v]) => `<tr><td colspan="2" class="c ${c}">${k === "X" ? "" : k}</td><td colspan="2">${t}</td>${v.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("") + `<tr><td colspan="2"></td><td colspan="2">รวม</td>${tot.map((x) => `<td>${x}</td>`).join("")}</tr>`;
    return `<h2 class="rh">3. ตารางการปฏิบัติงานของพนักงาน</h2>
      <div class="dutyh"><img src="assets/img/st-logo-full.png" alt=""><div><b>ตารางปฏิบัติงาน บริษัท สมาร์ท เทอร์มินอล คอร์ปอเรชั่น จำกัด</b><br>${esc(pg.period)}<br>งานเช่ารถบัสไฟฟ้าพร้อมพนักงานขับรถ โครงการจัดระบบขนส่งมวลชนรอง เชื่อมต่อสถานีรถไฟฟ้า (Feeder)</div></div>
      <table class="duty"><colgroup><col style="width:22px"><col style="width:118px"><col style="width:96px"><col style="width:40px">${pg.days.map(() => "<col>").join("")}</colgroup>
        <thead><tr><th rowspan="2">ลำดับ</th><th rowspan="2">ชื่อ-นามสกุล</th><th rowspan="2">ตำแหน่ง</th><th rowspan="2">หมายเลขรถ</th>${dn.map((x) => `<th>${x}</th>`).join("")}</tr><tr>${dw.map((x) => `<th class="dw"><div class="vt"><span>${x}</span></div></th>`).join("")}</tr></thead>
        <tbody>${rows}<tr class="mgap"><td colspan="${4 + pg.days.length}"></td></tr>${legRows}</tbody></table>
      ${pg.hols.length ? `<p class="dutyn"><u>หมายเหตุ</u> วันหยุดนักขัตฤกษ์ ${pg.hols.length} วัน<br>${pg.hols.map((x, i) => `${i + 1}. ${esc(x)}`).join("<br>")}</p>` : ""}
      <div class="dutys"><div>ลงชื่อ.................................................ผู้จัดทำรายงาน<br>(นายกิติ ค้าเกษตร)</div><div>ลงชื่อ.................................................ผู้อนุมัติ<br>(นางจริยา เพชรวรานนท์)</div></div>
      <h2 class="rh" style="margin-top:34px">4. เรื่องอื่นๆ (ข้อเสนอแนะ)</h2><p class="sug">${pg.note ? esc(pg.note).replace(/\n/g, "<br>") : "–"}</p>`;
  }
  const CSS = `<style>
    .rp{font-family:"Anuphan","IBM Plex Sans Thai",sans-serif;color:#000}
    .rp .lg{display:flex;justify-content:space-between;align-items:flex-start;height:58px}.rp .lg img{height:54px}
    .rp .tt{text-align:center;font-weight:600;font-size:12.5px;margin:2px 0 6px}
    .rp table.mrt{width:auto;border-collapse:collapse;table-layout:fixed;font-size:10px;line-height:1.15}
    .rp table.mrt td,.rp table.mrt th{border:1px solid #333;padding:2px 3px;height:15px}
    .rp table.mmrt.tall td{height:21px}.rp table.mmrt.tight td{height:12px;padding:1px 3px}
    .rp table.mrt.mr9{font-size:8.6px}.rp table.mrt.mr9 th{font-size:8.2px}
    .rp table.mrt th{background:#e4e4f2;font-weight:600;text-align:center;vertical-align:middle;white-space:normal}
    .rp th.hcar{background:#fff2cc}.rp th.htot{background:#fbe0cc}.rp th.hgrn{background:#d6ead2}.rp th.hblu{background:#cfe2f3}.rp th.hpnk{background:#f4cccc}.rp th.hyel{background:#ffe599}
    .rp td.c{text-align:center}.rp td.r{text-align:center}.rp td.b{font-weight:600}.rp td.gr{background:#e2f0d9}
    .rp td.hd{background:#f4cccc}.rp td.nt{background:#e6e6e6}.rp td.gry,.rp .gry{background:#d9d9d9}.rp td.hd1{font-weight:600;font-size:11px}
    .rp td.mband{background:#ead1dc;font-weight:600}.rp td.mblank{border-bottom:1px solid #333}
    .rp tr.mtot td{background:#ea9999;font-weight:600}.rp tr.mgap td{border-left:0;border-right:0;height:10px}
    .rp tr.msm td{height:16px}.rp tr.msm td:first-child{text-align:left;white-space:normal}.rp tr.msm.msep td{border-top:1.5px solid #333}
    .rp td.mpk{background:#f4cccc}.rp td.mhi{background:#cfdfe3}
    .rp .stamp{position:absolute;left:34px;bottom:12px;font-size:8.5px;color:#777}
    .rp h2.rh{font-size:15px;margin:8px 0 10px;color:#000}
    .rp .dutyh{display:flex;align-items:center;gap:12px;font-size:10.5px;text-align:center;margin-bottom:6px}.rp .dutyh img{height:60px}.rp .dutyh div{flex:1}
    .rp table.duty{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.8px;line-height:1.1}
    .rp table.duty td,.rp table.duty th{border:1px solid #444;padding:2px 1px;text-align:center;height:14px}.rp table.duty td:nth-child(2),.rp table.duty td:nth-child(3){text-align:left;padding-left:3px}
    .rp table.duty th{background:#e4e4f2;font-weight:600}.rp table.duty th.dw{font-weight:400;padding:0;height:50px}.rp .vt{position:relative;width:100%;height:50px}.rp .vt span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-90deg);white-space:nowrap}
    .rp .duty td.x{background:#e03131}.rp .duty td.h{background:#ffeb3b;font-weight:700;color:#c00}.rp .duty td.l{background:#ffd8a8}.rp .duty td.s{background:#d0ebff}
    .rp .dutyn{font-size:10px;margin:8px 0 0}.rp .dutys{display:flex;justify-content:space-around;text-align:center;font-size:10.5px;margin-top:30px;line-height:1.9}
    .rp .sug{font-size:13px;text-indent:40px;line-height:1.7}
  </style>`;
  function pageHTML(pg, stamp) {
    if (pg.duty) return `<div class="rp">${dutyHTML(pg)}<div class="stamp">${stamp}</div></div>`;
    return `<div class="rp"><div class="lg"><img src="assets/img/st-logo-full.png" alt="SMART TERMINAL"><span></span></div><div class="tt">${esc(pg.title)}</div>${tableHTML(pg)}<div class="stamp">${stamp}</div></div>`;
  }

  /* render a list of pages {html, land} to one PDF (portrait/landscape mixed) */
  async function renderPages(items, fname, label, btn) {
    let stage;
    try {
      if (btn) btn.innerHTML = `<span class="spin"></span> กำลังสร้าง PDF…`;
      stage = document.createElement("div"); stage.style.cssText = "position:fixed;left:-20000px;top:0;width:1123px;background:#fff";
      stage.innerHTML = items.map((it) => { const w = it.land ? 1123 : 794, h = it.land ? 794 : 1123; return `<div class="doc" style="width:${w}px">${CSS}<section class="dpg" style="width:${w}px;height:${h}px;margin:0;box-shadow:none;border-radius:0;border:0;padding:${it.pad || `22px ${it.land ? 30 : 34}px 30px`};position:relative;overflow:hidden">${it.html}</section></div>`; }).join("");
      document.body.appendChild(stage);
      if (document.fonts) { try { await Promise.all(["300", "400", "600", "700"].map((w) => document.fonts.load(`${w} 16px Anuphan`, "ไทย"))); } catch (e) {} await document.fonts.ready; }
      await Promise.all([...stage.querySelectorAll("img")].map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
      const els = [...stage.querySelectorAll(":scope > .doc")]; let wk = null;
      items.forEach((it, i) => {
        const w = it.land ? 1123 : 794, h = it.land ? 794 : 1123, ori = it.land ? "landscape" : "portrait";
        const opt = { margin: 0, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", windowWidth: Math.max(w, window.innerWidth), scrollX: 0, scrollY: 0 }, jsPDF: { unit: "px", format: [w, h], orientation: ori, hotfixes: ["px_scaling"] }, pagebreak: { mode: [] } };
        wk = i === 0 ? html2pdf().set(opt).from(els[i]).toPdf() : wk.set(opt).get("pdf").then((pdf) => pdf.addPage([w, h], ori)).from(els[i]).toContainer().toCanvas().toPdf();
      });
      const blob = await wk.outputPdf("blob");
      pdfReady(blob, fname, label);
    } finally { if (stage) stage.remove(); }
  }
  const stampOf = () => `ข้อมูลจากระบบ MRTA Shuttle ณ ${bk(today())} ${nowHM()} น. · ผู้โดยสารนับเฉพาะคนขึ้นรถ`;
  async function makePdf(R, P, btn) {
    const stamp = stampOf();
    await renderPages(P.map((pg) => ({ html: pageHTML(pg, stamp), land: pg.land })), `MRTA_รายงานรฟม_${R.a.slice(0, 7)}.pdf`, `รายงานประจำเดือนส่ง รฟม. ${R.label}`, btn);
  }

  function makeXls(R, P) {
    const sheets = P.map((pg, k) => {
      const H = (t) => ({ v: t, s: "h" }), num = (x) => (typeof x === "number" ? { v: x, s: "i" } : x ?? "");
      if (pg.duty) {
        const rows = [[{ v: pg.title, s: "t" }], [pg.period], [], [H("ลำดับ"), H("ชื่อ-นามสกุล"), H("ตำแหน่ง"), H("หมายเลขรถ"), ...pg.days.map((d) => H(`${dObj(d).getDate()} ${DOWF[dObj(d).getDay()]}`))]];
        pg.people.forEach((p) => rows.push([p.no, p.name, p.pos, p.bus, ...p.row.map((x) => (x === "X" ? "หยุด" : x))]));
        rows.push([], ["", "D = เวลาทำงาน 07:00 - 20:00 น.", "", "", ...pg.counts.D], ["", "หยุด = วันหยุดประจำสัปดาห์", "", "", ...pg.counts.X], ["", "H = วันหยุดนักขัตฤกษ์", "", "", ...pg.counts.H]);
        if (pg.counts.L.some(Boolean)) rows.push(["", "L = ลา", "", "", ...pg.counts.L]);
        if (pg.counts.S.some(Boolean)) rows.push(["", "S = สำรอง", "", "", ...pg.counts.S]);
        rows.push([], [{ v: "4. เรื่องอื่นๆ (ข้อเสนอแนะ)", s: "b" }], [pg.note || "–"]);
        return { name: "3 ตารางปฏิบัติงาน", rows, cols: [6, 24, 20, 10, ...pg.days.map(() => 5)], freeze: 4 };
      }
      const rows = [[{ v: pg.title, s: "t" }], ...pg.info.map((t) => [t]), []];
      if (pg.groups) rows.push(pg.groups.flatMap(([t, s]) => [{ v: t, s: "b" }, ...Array(s - 1).fill("")]));
      rows.push(pg.cols.map((c) => H(c[0])));
      pg.rows.forEach((r) => rows.push(r.map((x) => num(x.v))));
      rows.push(pg.total.map((x) => (typeof x === "number" ? { v: x, s: "bi" } : { v: x, s: "b" })));
      if (pg.tail) rows.push(pg.tail.flatMap(([t, s]) => [t, ...Array(s - 1).fill("")]));
      if (pg.sums) { rows.push([]); pg.sums.forEach(([t, v]) => rows.push([t, ...Array(pg.sumSpan - 1).fill(""), ...v.map(num)])); }
      const nm = { bus: "แยกรายคัน", stop: "แยกจุดจอด", band: "แยกช่วงเวลา", time: "แยกเวลารอบรถ", r2stop: "STC-03 แยกจุดจอด", r2day: "STC-03 รายวัน" }[pg.key] || pg.key;
      return { name: `${k + 1} ${nm}`, rows, cols: pg.cols.map((c, j) => (j === 0 ? 34 : 13)), freeze: rows.findIndex((r) => r[0] && r[0].s === "h") + 1 };
    });
    pdfReady(window.xlsxBlob(sheets), `MRTA_รายงานรฟม_${R.a.slice(0, 7)}.xlsx`, `Excel รายงานส่ง รฟม. ${R.label}`);
  }

  /* entry: sheet asks for suggestions (section 4), then makes PDF or Excel */
  function mrtaReport(month) {
    const s = $("sheet"), key = "mrta-sug-" + iso(month).slice(0, 7);
    let saved = ""; try { saved = localStorage.getItem(key) || ""; } catch (e) {}
    s.innerHTML = `<div class="in"><div class="sh"><b>รายงานส่ง รฟม. · ${MONTH[month.getMonth()]} ${month.getFullYear() + 543}</b><button class="lnk" id="mrX">ปิด</button></div>
      <p class="sm" style="margin:0 0 8px">ตามแบบเล่มรายงานประจำเดือน: 2.2 ผู้โดยสาร (แยกรายคัน · จุดจอด · ช่วงเวลา · เวลารอบรถ · STC-01/02/04 · STC-03 เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช) และ 3 ตารางการปฏิบัติงานของพนักงาน</p>
      <div class="fld"><label for="mrSug">4. เรื่องอื่นๆ (ข้อเสนอแนะ) — ไม่บังคับ</label><textarea id="mrSug" rows="4" placeholder="เช่น อยากให้เพิ่มการประชาสัมพันธ์ภายในรถ…">${esc(saved)}</textarea></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn block pri" id="mrPdf">📄 สร้าง PDF</button><button class="btn block" id="mrXls">📊 Excel</button></div></div>`;
    s.hidden = false; $("mrX").onclick = () => (s.hidden = true);
    const go = async (kind, btn) => {
      const note = $("mrSug").value.trim(); try { localStorage.setItem(key, note); } catch (e) {}
      if (kind === "pdf" && !window.html2pdf) { toast("โหลดตัวสร้าง PDF ไม่ได้ ลองเปิดแอปใหม่"); return; }
      const txt = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังรวบรวมข้อมูล…`;
      try { const R = await collect(month), P = build(R, note); if (kind === "pdf") await makePdf(R, P, btn); else makeXls(R, P); s.hidden = true; }
      catch (e) { toast("สร้างรายงานไม่สำเร็จ: " + errMsg(e)); }
      finally { btn.disabled = false; btn.textContent = txt; }
    };
    $("mrPdf").onclick = (e) => go("pdf", e.currentTarget); $("mrXls").onclick = (e) => go("xls", e.currentTarget);
  }
  window.mrtaReport = mrtaReport; window._mrtaBuild = { collect, build, pageHTML, CSS, renderPages, makeXls, stampOf, dutyHTML };
})();
