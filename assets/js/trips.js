/* Smart Shuttle Bus EV — trip check-in (สแตนด์บายรับออก) for every trip + monthly trip report.
   Each trip: driver takes a photo → app stamps date/time, vehicle, trip and origin on it → saved to trip_logs + Storage
   → share to the LINE group (photo via share sheet, text copied to clipboard). */
const ORIGIN = { C: "สถานีศูนย์วัฒนธรรมฯ", R: "สถานี รฟม.", HQ: "รฟม. สำนักงานใหญ่", MRT: "MRT อิสรภาพ" };
const TRIP_PAT = {
  // รหัสคิว = อักษรต้นทาง + เวลาเที่ยวแรก (ใช้ตั้งแต่ 31 ต.ค. 2569): ว = ออกศูนย์วัฒนธรรมฯ · ร = ออกสถานี รฟม. · ศ = ศิริราช · ส นำหน้า = เสาร์–อาทิตย์/นักขัตฤกษ์
  "ร730": "07:30R 08:00C 09:00R 09:40C 10:20R 13:00C 13:30R 14:00C 15:00R 15:40C 16:20R 17:00C 17:30R 18:10C 19:00R 19:20C", // จ.–ศ. STC-01 (เดิม RED กลุ่มสีแดง)
  "ว730": "07:30C 08:00R 08:40C 09:40R 10:20C 11:00R 11:30C 12:00R 12:30C 13:00R 15:00C 16:00R 16:30C 17:00R 17:30C 18:10R 19:00C", // จ.–ศ. STC-02 (เดิม YEL กลุ่มสีเหลือง)
  "ว715": "07:15C 08:00R 10:20R 11:00C 11:30R 12:00C 12:30R 13:30C 14:00R 15:00C 17:05R 18:10C 19:20R", // จ.–ศ. STC-04 (เดิม GRN กลุ่มสีเขียว)
  // ตั้งแต่ 3 พ.ย. 2569 (ผู้จัดการสั่ง 2 พ.ย.): STC-02 เว้น 08:40/09:40 เพื่อนำรถไปชาร์จ · STC-04 รับ 08:40/09:40 แทน และตัด 08:00 กับ 10:20 ออก
  // รหัสเดิม ว730/ว715 เก็บไว้สำหรับวันก่อนหน้า (ประวัติไม่เปลี่ยน)
  "ว730-2": "07:30C 08:00R 10:20C 11:00R 11:30C 12:00R 12:30C 13:00R 15:00C 16:00R 16:30C 17:00R 17:30C 18:10R 19:00C", // จ.–ศ. STC-02 15 เที่ยว (พักชาร์จ 08:20–10:20)
  "ว715-2": "07:15C 08:40C 09:40R 11:00C 11:30R 12:00C 12:30R 13:30C 14:00R 15:00C 17:05R 18:10C 19:20R", // จ.–ศ. STC-04 13 เที่ยว (หลัง 07:15 กลับศูนย์ฯ รถเปล่าเพื่อออก 08:40)
  "สว730": "07:30C 08:00R 09:30C 10:00R 11:30C 12:00R 13:30C 14:00R 15:30C 16:00R 17:30C 18:10R", // ส.–อา./นักขัตฤกษ์ สายหลักคันที่ 1 (เดิม SA)
  "สร730": "07:30R 08:30C 09:00R 10:30C 11:00R 12:30C 13:00R 14:30C 15:00R 16:30C 17:00R 18:30C", // ส.–อา./นักขัตฤกษ์ สายหลักคันที่ 2 (เดิม SB)
  "ศ830": "08:30HQ 11:00MRT 13:00MRT", // จ.–ศ. STC-03 ศิริราช 3 เที่ยว (เดิม R2)
  "สศ830": "08:30HQ 11:00MRT 13:00MRT 18:30R", // ส.–อา./นักขัตฤกษ์ STC-03 ศิริราช 3 เที่ยว + 18:30 สถานี รฟม. → ศูนย์ฯ (เพิ่ม 31 ต.ค. 2569)
};
const isSirirajQ = (qc) => /^ส?ศ/.test(qc || ""); // ศ830, สศ830 and adjusted copies (ศ830-2 …) // คิวของรถสายศิริราช (STC-03)
const isSirirajTrip = (t) => !!t && (t.origin === ORIGIN.HQ || t.origin === ORIGIN.MRT); // เที่ยวนี้วิ่งเส้นศิริราชหรือไม่ (ดูจากต้นทาง)
const tripsOf = (qc) => (TRIP_PAT[qc] || "").split(" ").filter(Boolean).map((s, i) => ({ no: i + 1, time: s.slice(0, 5), origin: ORIGIN[s.slice(5)] }));
const LATE_MIN = 5; // บันทึกหลังเวลาออกเกินกี่นาทีถือว่าช้า
const minsOf = (hm) => { const [h, m] = String(hm).slice(0, 5).split(":").map(Number); return h * 60 + m; };
const bkkHM = (ts) => tHM(ts);
const tl = (p) => q(p).catch((e) => { if (/trip_logs|relation|schema cache/i.test(errMsg(e))) throw new Error("ระบบรายงานรอบเดินรถยังไม่เปิดใช้ในฐานข้อมูล (รอรัน SQL trip_logs)"); throw e; });
let TRIP = { date: null, vid: null, blob: null, url: null, trip: null };
// month queries exceed the API's 1,000-row page → read every page (stable order by id) so monthly totals are complete
async function qAll(build) { const out = []; for (let i = 0; i < 100000; i += 1000) { const { data, error } = await build().order("id").range(i, i + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) break; } return out; }
const tlAll = (build) => qAll(build).catch((e) => tl(Promise.resolve({ data: null, error: e })));

async function tripPage() {
  if (!TRIP.date) TRIP.date = ME.date;
  const vs = isMgr() || role() === "CUSTOMER" ? VEH : myVehicles();
  if (!vs.length) { main().innerHTML = `<div class="empty"><b>วันนี้ยังไม่มีรถที่ได้รับมอบหมาย</b>บันทึกรอบเดินรถได้เมื่อมีรถในตารางงานของวันนี้</div>`; return; }
  if (!TRIP.vid || !vs.some((v) => v.id === TRIP.vid)) TRIP.vid = vs[0].id;
  const v = vById(TRIP.vid);
  const [qrow, logs, stops] = await Promise.all([
    q(sb.from("vehicle_queue").select("*").eq("work_date", TRIP.date).eq("vehicle_id", TRIP.vid)),
    tl(sb.from("trip_logs").select("*").eq("work_date", TRIP.date).eq("vehicle_id", TRIP.vid).order("scheduled_time")),
    q(sb.from("trip_stops").select("trip_log_id,board,alight").eq("work_date", TRIP.date).eq("vehicle_id", TRIP.vid)).catch(() => []),
  ]);
  const pax = (l) => { const r = stops.filter((x) => x.trip_log_id === l.id); return r.length ? { b: r.reduce((s, x) => s + x.board, 0), a: r.reduce((s, x) => s + x.alight, 0) } : null; };
  const paxDay = stops.reduce((s, x) => s + x.board, 0);
  const qq = qrow[0], plan = qq ? tripsOf(qq.queue_code) : [];
  const logOf = (t) => logs.find((l) => String(l.scheduled_time).slice(0, 5) === t.time && l.origin === t.origin);
  const done = (t) => { const l = logOf(t); return l && (l.photo_path || l.status === "cancelled") ? l : null; }; // reported = photo taken (or cancelled)
  const now = TRIP.date === today() ? minsOf(nowHM()) : TRIP.date < today() ? 9999 : -1;
  const nextIdx = plan.findIndex((t) => !done(t) && minsOf(t.time) >= now - 30);
  const nDone = plan.filter(done).length;
  const extra = logs.filter((l) => !plan.some((t) => t.time === String(l.scheduled_time).slice(0, 5) && t.origin === l.origin));
  main().innerHTML = `${isMgr() || role() === "CUSTOMER" ? `<div class="grid"><div class="fld"><label for="tDate">วันที่</label><input type="date" id="tDate" value="${TRIP.date}"></div></div>` : ""}
   ${busPicker(vs, TRIP.vid, "data-tv")}
   <section class="sum"><div class="tile"><small>ตามแผน</small><b class="num">${plan.length || "–"}</b><span>เที่ยว</span></div><div class="tile"><small>รายงานแล้ว</small><b class="num">${nDone}</b><span>${isSirirajQ(qq?.queue_code) ? "รอบ" : "เที่ยว"}</span></div><div class="tile ${plan.length - nDone > 0 && now === 9999 ? "alert" : ""}"><small>ยังไม่รายงาน</small><b class="num">${Math.max(0, plan.length - nDone)}</b><span>${isSirirajQ(qq?.queue_code) ? "รอบ" : "เที่ยว"}</span></div></section>
   ${qq ? `<p class="sm" style="margin:8px 0 0">${v.code} · คิว ${esc(qq.queue_code)} · ${ROUTE[v.route_code] || ""} · ${bk(TRIP.date)}${paxDay ? ` · ผู้โดยสารขึ้นวันนี้ <b>${paxDay}</b> คน` : ""}</p>` : `<div class="empty" style="margin-top:12px"><b>${v.code} ไม่มีคิววันนี้</b>รถจอดหรือยังไม่ได้จัดตาราง</div>`}
   <div class="list" style="margin-top:8px">${plan.map((t, i) => { const l = done(t), late = l && minsOf(bkkHM(l.taken_at)) > minsOf(t.time) + LATE_MIN;
     return `<button class="day trip ${i === nextIdx ? "today" : ""}" data-trip="${i}" style="text-align:left;cursor:pointer;border-left:4px solid ${l ? (late ? "#ffb347" : "#3fa725") : i === nextIdx ? "#1fc2ff" : "transparent"}">
       <div class="d"><b class="num">${t.time}</b><small>เที่ยว ${t.no}</small></div>
       <div class="sm">${esc(t.origin)}${!l && logOf(t) && pax(logOf(t)) ? `<em class="sub2">ยังไม่ถ่ายรูปรับออก · ขึ้น ${pax(logOf(t)).b} ลง ${pax(logOf(t)).a}</em>` : ""}${l ? `<em class="sub2">${l.status === "cancelled" ? "ยกเลิก" : `รายงาน ${bkkHM(l.taken_at)} น.${late ? " · ช้า" : ""}${pax(l) ? ` · ขึ้น ${pax(l).b} ลง ${pax(l).a}` : ""}`}</em>` : i === nextIdx ? `<em class="sub2">เที่ยวถัดไป · แตะเพื่อถ่ายรูปรายงาน</em>` : ""}</div></button>`; }).join("")}
   ${extra.map((l) => `<div class="day"><div class="d"><b class="num">${String(l.scheduled_time).slice(0, 5)}</b><small>เพิ่ม</small></div><div class="sm">${esc(l.origin)}<em class="sub2">รายงาน ${bkkHM(l.taken_at)} น. ${esc(l.note || "")}</em></div></div>`).join("")}</div>
   ${logs.some(isSirirajTrip) ? `<button class="btn block pri" id="tDayLine" style="margin-top:14px">📋 สรุปรายงานประจำวัน เส้นทางศิริราช · ส่ง LINE</button>` : ""}
   ${isMgr() || role() === "CUSTOMER" ? `<a class="btn block" href="#tripreport" style="margin-top:14px">รายงานรอบเดินรถประจำเดือน</a>` : ""}`;
  if (isMgr() || role() === "CUSTOMER") { const g = document.querySelector("#main .grid"); if (g) g.insertAdjacentHTML("afterend", `<button class="btn pri block" id="tDay" style="margin-top:10px">📄 รายงานการเดินรถและผู้โดยสารประจำวัน (PDF) · ดู / แชร์</button>`); if ($("tDay")) $("tDay").onclick = () => dayTripPdf(TRIP.date); }
  main().querySelectorAll("[data-tv]").forEach((b) => (b.onclick = () => { TRIP.vid = b.dataset.tv; tripPage(); }));
  if ($("tDate")) $("tDate").onchange = (e) => { if (e.target.value) { TRIP.date = e.target.value; tripPage(); } };
  main().querySelectorAll("[data-trip]").forEach((b) => (b.onclick = () => tripSheet(v, qq, plan[+b.dataset.trip], done(plan[+b.dataset.trip]) || null)));
  if ($("tDayLine")) $("tDayLine").onclick = (e) => dayLine(v, logs, e.currentTarget);
}

/* สรุปรายงานประจำวันของรถ 1 คัน (ข้อความส่งกลุ่ม LINE) — ตามแบบที่พนักงานขับรถใช้ (ตัวอย่าง STC-03 13/12/69) · 14 ธ.ค. 2569
   ใช้ข้อมูลจริง: เที่ยวที่บันทึก + จุดขึ้น/ลงที่บันทึก (ไม่มีการจับคู่ว่าใครขึ้นจุดไหนลงจุดไหน จึงแสดงยอดขึ้น/ลงแยกจุด) */
async function dayLine(v, logs, btn) {
  const t0 = btn.textContent; btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังสรุป…`;
  try {
    const [st, sh, ws] = await Promise.all([
      q(sb.from("trip_stops").select("trip_log_id,seq,stop,board,alight").eq("work_date", TRIP.date).eq("vehicle_id", v.id).order("seq")).catch(() => []),
      q(sb.from("work_shifts").select("employee_id,clock_out").eq("work_date", TRIP.date).eq("vehicle_id", v.id)).catch(() => []),
      q(sb.from("work_schedules").select("employee_id,status,vehicle_id").eq("work_date", TRIP.date).eq("vehicle_id", v.id).eq("status", "work")).catch(() => []),
    ]);
    const d = dObj(TRIP.date), dd = `${d.getDate()}/${d.getMonth() + 1}/${String((d.getFullYear() + 543) % 100).padStart(2, "0")}`;
    const L = logs.filter(isSirirajTrip).sort((a, b) => String(a.scheduled_time).localeCompare(String(b.scheduled_time)));
    // เฉพาะเส้นทางศิริราช (ผู้จัดการ 14 ธ.ค. 2569) — เที่ยวสายศูนย์วัฒนธรรม-รฟม. ของรถคันเดียวกันไม่นำมารวม
    const route = "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช";
    const out = [`📆 ${dd}`, "", `📋 สรุปการเดินรถ${route}`, `🚌 ${v.code}${VPLATE[v.code] ? " ทะเบียน " + VPLATE[v.code] : ""}`];
    let tot = 0, run = 0;
    L.forEach((l) => {
      const hm = String(l.scheduled_time || "").slice(0, 5).replace(":", "."), rows = st.filter((x) => x.trip_log_id === l.id);
      out.push("", `${hm} น.`);
      if (l.status === "cancelled") { out.push(`งดเดินรถ${l.note ? " · " + l.note : ""}`); return; }
      run++;
      out.push(`รอบรับ ออก ${l.origin}`);
      const up = rows.filter((x) => x.board > 0), dn = rows.filter((x) => x.alight > 0), n = up.reduce((a, x) => a + x.board, 0); tot += n;
      if (!rows.length) out.push("ยังไม่ได้บันทึกจำนวนผู้โดยสาร");
      else if (!n) out.push("ไม่มีผู้โดยสาร");
      else {
        out.push(`มีผู้โดยสารขึ้น ${n} คน`);
        const agg = (xs, k) => { const m = new Map(); xs.forEach((x) => m.set(x.stop, (m.get(x.stop) || 0) + x[k])); return [...m]; };
        agg(up, "board").forEach(([n2, c]) => out.push(`• ขึ้นจาก ${n2} ${c} คน`));
        agg(dn, "alight").forEach(([n2, c]) => out.push(`• ลงที่ ${n2} ${c} คน`));
      }
    });
    out.push("", `รวมผู้โดยสารขึ้นทั้งวัน ${tot} คน · ${run} เที่ยว`);
    const off = sh.map((x) => x.clock_out).filter(Boolean).sort().pop();
    if (off) out.push(`${bkkHM(off).replace(":", ".")} น. จึงเดินทางกลับลานจอดรถ รฟม.`);
    const ids = ws.map((w) => w.employee_id), nm = ids.length ? await q(sb.from("employees").select("id,full_name").in("id", ids)).catch(() => []) : [];
    const who = ids.map((id) => (nm.find((x) => x.id === id) || {}).full_name || (ME.employee?.id === id ? ME.employee.name : "")).filter(Boolean);
    if (who.length) out.push(`พนักงานขับรถ ${who.join(", ")}`);
    const text = out.join("\n");
    const s = $("sheet");
    s.innerHTML = `<div class="in"><div class="sh"><b>สรุปรายงานประจำวัน · ${v.code}</b><button class="lnk" id="shX">ปิด</button></div>
      <pre class="sm" style="white-space:pre-wrap;background:rgba(255,255,255,.06);border-radius:10px;padding:10px;margin:0 0 10px;font-family:inherit">${esc(text)}</pre>
      <div style="display:grid;gap:8px">${lineBtn(text)}<button class="btn block" id="dCopy">คัดลอกข้อความ</button></div>
      <p class="sm" style="margin:10px 0 0">ข้อความสร้างจากเที่ยวและจำนวนผู้โดยสารที่บันทึกในแอป — ถ้าเที่ยวไหนยังไม่บันทึกผู้โดยสาร ให้บันทึกก่อนแล้วกดสรุปใหม่</p></div>`;
    s.hidden = false; $("shX").onclick = () => (s.hidden = true); $("dCopy").onclick = () => copyText(text);
  } catch (e) { toast("สรุปไม่สำเร็จ: " + errMsg(e)); }
  finally { btn.disabled = false; btn.textContent = t0; }
}

function lineText(v, qq, t, note) {
  const isR2 = isSirirajTrip(t);
  // same layout the LINE group already uses: bus / สแตนด์บายรับออก / รอบ 09.40 น. <pick-up point> 📍
  const place = t.origin === ORIGIN.C ? P_CC : t.origin === ORIGIN.R ? P_LOT : t.origin;
  const head = isR2 ? `${v.code}\nสแตนด์บายรับออก เที่ยวที่ ${t.no}\nเวลา ${t.time.replace(":", ".")} น. ${t.origin} 📍\n${ROUTE.R2}` : `${v.code}\nสแตนด์บายรับออก\nรอบ ${t.time.replace(":", ".")} น. ${place} 📍`;
  return head + (note ? `\n${note}` : "");
}

function tripSheet(v, qq, t, existing) {
  const s = $("sheet"); TRIP.blob = null; TRIP.trip = t;
  const canEdit = isMgr() || (role() === "DRIVER" && TRIP.date === today());
  s.innerHTML = `<div class="in"><div class="sh"><b>${v.code} · เที่ยว ${t.no} · ${t.time} น.</b><button class="lnk" id="shX">ปิด</button></div>
    <p class="sm" style="margin:0 0 10px">สแตนด์บายรับออก ${esc(t.origin)}</p>
    ${existing ? `<p class="notice ok" style="margin:0 0 10px">รายงานแล้ว ${bkkHM(existing.taken_at)} น.${existing.photo_path ? ` · <a href="#" id="tOld">ดูรูป</a>` : ""} · ถ่ายใหม่จะแทนที่ของเดิม</p>` : ""}
    ${canEdit ? `<label class="btn block pri" style="min-height:54px">📷 ถ่ายรูปรถ ณ จุดรับออก<input type="file" id="tCam" accept="image/*" capture="environment" hidden></label>
    <img id="tPrev" alt="" style="display:none;width:100%;border-radius:12px;margin-top:10px">
    <div class="fld" style="margin-top:10px"><label for="tNote">หมายเหตุ (ถ้ามี)</label><input id="tNote" placeholder="เช่น รถติด ออกช้า 5 นาที" value="${esc(existing?.note || "")}"></div>
    <div style="display:grid;gap:8px;margin-top:10px"><button class="btn block pri" id="tSave" disabled>บันทึกและส่งกลุ่ม LINE</button>
    <button class="btn block" id="tPax">👥 บันทึกผู้โดยสารขึ้น-ลงเที่ยวนี้</button>
    ${isMgr() ? `<button class="btn block" id="tCancel">บันทึกว่ายกเลิกเที่ยวนี้</button>` : ""}</div>` : `<p class="sm">บันทึกย้อนหลังได้เฉพาะผู้จัดการ</p>`}</div>`;
  s.hidden = false;
  $("shX").onclick = () => (s.hidden = true);
  if ($("tOld")) $("tOld").onclick = async (e) => { e.preventDefault(); const [u] = await signed([existing.photo_path]); if (u) { $("vImg").src = u; $("viewer").hidden = false; } };
  if (!canEdit) return;
  $("tCam").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const shot = new Date();
    TRIP.blob = await stampPhoto(f, [`${shot.getDate()} ${MS[shot.getMonth()]} ${shot.getFullYear() + 543} ${shot.toTimeString().slice(0, 8)}`, `${v.code} · ${"รอบ " + t.time + " น."}`, t.origin]);
    if (!TRIP.blob) return; // reason already shown
    if (TRIP.url) URL.revokeObjectURL(TRIP.url);
    TRIP.url = URL.createObjectURL(TRIP.blob); $("tPrev").src = TRIP.url; $("tPrev").style.display = "block"; $("tSave").disabled = false;
  };
  $("tSave").onclick = () => saveTrip(v, qq, t, "standby");
  $("tPax").onclick = () => openStops(v, qq, t);
  if ($("tCancel")) $("tCancel").onclick = () => saveTrip(v, qq, t, "cancelled");
}

/* draw photo + yellow timestamp block (bottom-right), like the camera-stamp photos used in the LINE group */
async function stampPhoto(file, lines, max = 1600) {
  const d = await decodeImage(file, max);
  if (!d) return rawPhoto(file); // cannot stamp: keep the original photo; the record still has the time it was taken
  const c = document.createElement("canvas"); c.width = d.w; c.height = d.h;
  const g = c.getContext("2d"); g.drawImage(d.src, 0, 0, d.w, d.h); if (d.url) URL.revokeObjectURL(d.url); if (d.src.close) d.src.close();
  const fs = Math.round(c.width * 0.04), lh = fs * 1.25, pad = Math.round(fs * 0.7);
  g.font = `700 ${fs}px "IBM Plex Sans Thai", sans-serif`; g.textAlign = "right"; g.textBaseline = "bottom";
  g.lineJoin = "round"; g.lineWidth = Math.max(3, fs * 0.16); g.strokeStyle = "rgba(0,0,0,.85)"; g.fillStyle = "#ffd60a";
  lines.forEach((t, i) => { const y = c.height - pad - (lines.length - 1 - i) * lh; g.strokeText(t, c.width - pad, y); g.fillText(t, c.width - pad, y); });
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.82));
}

async function saveTrip(v, qq, t, status) {
  const btn = status === "cancelled" ? $("tCancel") : $("tSave"); btn.disabled = true; const label = btn.textContent; btn.innerHTML = `<span class="spin"></span> กำลังบันทึก…`;
  try {
    const note = ($("tNote")?.value || "").trim() || null;
    const path = TRIP.blob ? await upload(v.id, "trip", TRIP.blob, t.no) : null;
    const emp = isMgr() ? (await q(sb.from("work_schedules").select("employee_id").eq("work_date", TRIP.date).eq("vehicle_id", v.id).eq("status", "work")))[0]?.employee_id || null : ME.employee?.id;
    const row = { work_date: TRIP.date, vehicle_id: v.id, employee_id: emp, route_code: isSirirajTrip(t) ? "R2" : "R1", queue_code: qq.queue_code, trip_no: t.no, scheduled_time: t.time, origin: t.origin, status, note, taken_at: new Date().toISOString() };
    if (path) row.photo_path = path;
    await q(sb.from("trip_logs").upsert(row, { onConflict: "vehicle_id,work_date,scheduled_time,origin" }));
    $("sheet").hidden = true;
    if (status === "standby") shareTrip(v, qq, t, note); else toast("บันทึกยกเลิกเที่ยวแล้ว");
    tripPage();
  } catch (e) { toast("บันทึกไม่สำเร็จ: " + errMsg(e)); btn.disabled = false; btn.textContent = label; }
}

function shareTrip(v, qq, t, note) {
  const text = lineText(v, qq, t, note), file = TRIP.blob ? new File([TRIP.blob], `${v.code}_${TRIP.date}_${t.time.replace(":", "")}.${TRIP.blob.type === "image/heic" ? "heic" : "jpg"}`, { type: TRIP.blob.type || "image/jpeg" }) : null;
  const s = $("sheet");
  s.innerHTML = `<div class="in"><div class="sh"><b>บันทึกแล้ว · ส่งกลุ่ม LINE</b><button class="lnk" id="shX">ปิด</button></div>
    <pre class="sm" style="white-space:pre-wrap;background:rgba(255,255,255,.06);border-radius:10px;padding:10px;margin:0 0 10px;font-family:inherit">${esc(text)}</pre>
    <div style="display:grid;gap:8px">${file ? `<button class="btn block pri" id="tShare">① ส่งรูปเข้ากลุ่ม LINE</button>` : ""}${lineBtn(text, file ? "② ส่งข้อความเข้ากลุ่ม LINE" : "📤 ส่งข้อความเข้ากลุ่ม LINE")}<button class="btn block" id="tCopy">คัดลอกข้อความ</button><button class="btn block" id="tGoPax">👥 เริ่มบันทึกผู้โดยสารเที่ยวนี้ →</button></div>
    <p class="sm" style="margin:10px 0 0">① เลือก LINE → เลือกกลุ่ม → ส่งรูป แล้วกลับมากด ② เพื่อส่งข้อความ (หรือกดค้างช่องพิมพ์ใน LINE แล้ววาง ข้อความคัดลอกไว้ให้แล้ว)</p></div>`;
  s.hidden = false;
  $("shX").onclick = () => (s.hidden = true);
  $("tCopy").onclick = () => copyText(text);
  $("tGoPax").onclick = () => openStops(v, qq, t);
  if ($("tShare")) $("tShare").onclick = () => sharePhoto(file, text);

}

/* ---------- monthly trip report (calendar month) ---------- */
let trMonth = null;
async function tripReport() {
  if (!(isMgr() || role() === "CUSTOMER")) return tripPage();
  if (!trMonth) { const t = dObj(today()); trMonth = new Date(t.getFullYear(), t.getMonth(), 1); }
  const a = iso(trMonth), b = iso(new Date(trMonth.getFullYear(), trMonth.getMonth() + 1, 0));
  const [qs, logs] = await Promise.all([
    q(sb.from("vehicle_queue").select("work_date,vehicle_id,queue_code").gte("work_date", a).lte("work_date", b)),
    tlAll(() => sb.from("trip_logs").select("*").gte("work_date", a).lte("work_date", b)),
  ]);
  const days = []; for (let t = dObj(a); iso(t) <= b; t.setDate(t.getDate() + 1)) days.push(iso(t));
  const cars = ["STC-01", "STC-02", "STC-03", "STC-04"], idOf = (c) => VEH.find((v) => v.code === c)?.id;
  const cell = (d, c) => {
    const qq = qs.find((x) => x.work_date === d && x.vehicle_id === idOf(c)); if (!qq) return null;
    const plan = tripsOf(qq.queue_code), L = logs.filter((l) => l.work_date === d && l.vehicle_id === idOf(c));
    const ok = plan.filter((t) => L.some((l) => l.status === "standby" && l.photo_path && String(l.scheduled_time).slice(0, 5) === t.time && l.origin === t.origin));
    const late = ok.filter((t) => { const l = L.find((x) => x.photo_path && String(x.scheduled_time).slice(0, 5) === t.time && x.origin === t.origin); return minsOf(bkkHM(l.taken_at)) > minsOf(t.time) + LATE_MIN; });
    const can = L.filter((l) => l.status === "cancelled").length;
    const tdy = today(); if (d > tdy) return { future: true, plan: 0, full: plan.length, ok: 0, late: 0, can: 0, r2: isSirirajQ(qq.queue_code) };
    const due = d < tdy ? plan.length : Math.max(ok.length + can, plan.filter((t) => minsOf(t.time) + 15 <= minsOf(nowHM())).length); // today: only trips already due
    return { plan: due, full: plan.length, ok: ok.length, late: late.length, can, r2: isSirirajQ(qq.queue_code) };
  };
  const G = days.map((d) => cars.map((c) => cell(d, c)));
  const sumC = cars.map((c, j) => G.reduce((s, r) => { const x = r[j]; if (x && !x.future) { s.plan += x.plan; s.ok += x.ok; s.late += x.late; s.can += x.can; s.days++; } return s; }, { plan: 0, ok: 0, late: 0, can: 0, days: 0 }));
  const pct = (o, p) => (p ? Math.round((o / p) * 100) : 0);
  const label = `${MONTH[trMonth.getMonth()]} ${trMonth.getFullYear() + 543}`;
  const P = await paxStats(a, b);
  const paxHTML = !P ? `<p class="notice" style="margin-top:12px">ระบบบันทึกผู้โดยสารยังไม่เปิดใช้ (รอรัน SQL trip_stops)</p>` : !P.n ? `<div class="empty" style="margin-top:12px"><b>ยังไม่มีข้อมูลผู้โดยสารเดือนนี้</b>คนขับบันทึกได้ที่หน้ารายงานรอบเดินรถ → บันทึกผู้โดยสาร</div>` :
    `<h2>ผู้โดยสาร <small>รวม ${P.total.toLocaleString("th-TH")} คน</small></h2>
     <section class="sum">${cars.map((c) => `<div class="tile"><small>${c}</small><b class="num">${(P.byCar[c] || 0).toLocaleString("th-TH")}</b><span>คน</span></div>`).join("")}</section>
     <section class="sum"><div class="tile"><small>เช้า 07:15–08:40</small><b class="num">${P.bySlot.am}</b><span>คน</span></div><div class="tile"><small>กลางวัน 09:00–16:30</small><b class="num">${P.bySlot.off}</b><span>คน</span></div><div class="tile"><small>เย็น 17:00–19:20</small><b class="num">${P.bySlot.pm}</b><span>คน</span></div></section>
     <section class="card" style="margin-top:10px;overflow-x:auto"><table class="t"><thead><tr><th>จุดขึ้นรถ</th><th class="r">คน</th></tr></thead><tbody>${stopOrder(P.byStop).map(([k, n]) => { const [d, st] = k.split("|"); return `<tr><td>${{ CC: "เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม.", LOT: "เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม", R2: "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช" }[d]} · ${esc(st)}</td><td class="r num">${n}</td></tr>`; }).join("")}</tbody></table></section>`;
  // daily grid: fixed columns so the bus headers sit exactly over their numbers (date | STC-01 | STC-02 | STC-03 | STC-04)
  const nowD = today(), carHead = cars.map((c) => `<th class="c"><i class="tr-dot" style="background:${VHEX[c]}"></i>${c}<small>${VPLATE[c] || ""}</small></th>`).join("");
  const cellHTML = (x, d) => { if (!x) return `<td class="c"><span class="tr-off">จอด</span></td>`;
    if (x.future) return `<td class="c"><span class="tr-off">แผน ${x.full}</span></td>`;
    const st = x.ok >= x.plan ? "ok" : d === nowD ? "now" : x.ok ? "part" : "none";
    return `<td class="c"><b class="tr-n ${st}">${x.ok}<span>/${x.plan}</span></b>${x.late || x.can ? `<small class="tr-sub">${x.late ? `<em class="late">ช้า ${x.late}</em>` : ""}${x.can ? `<em>ยกเลิก ${x.can}</em>` : ""}</small>` : ""}</td>`; };
  const rowCls = (d) => (dObj(d).getDay() % 6 === 0 ? "we" : "") + (d === nowD ? " today" : "");
  const tbl = `<table class="t trm"><colgroup><col class="tr-dc">${cars.map(() => "<col>").join("")}</colgroup><thead><tr><th>วันที่</th>${carHead}</tr></thead><tbody>${days.map((d, i) => `<tr class="${rowCls(d)}"><td class="tr-d"><b class="num">${dObj(d).getDate()}</b> ${DOW[dObj(d).getDay()]}</td>${G[i].map((x) => cellHTML(x, d)).join("")}</tr>`).join("")}
    <tr class="tr-tot"><td><b>รวม</b></td>${sumC.map((x) => `<td class="c"><b class="num">${x.ok}/${x.plan}</b><small class="tr-sub">${pct(x.ok, x.plan)}%${x.late ? ` · <em class="late">ช้า ${x.late}</em>` : ""}</small></td>`).join("")}</tr></tbody></table>`;
  const paxTbl = P && P.n ? `<h2>ผู้โดยสารรายวัน <small>คนขึ้น</small></h2><section class="card" style="overflow-x:auto"><table class="t trm"><colgroup><col class="tr-dc">${cars.map(() => "<col>").join("")}<col style="width:72px"></colgroup><thead><tr><th>วันที่</th>${carHead}<th class="c">รวม</th></tr></thead><tbody>${days.map((d) => { const v = cars.map((c) => P.byDay[d]?.[c]), t = v.reduce((a2, x) => a2 + (x || 0), 0);
      return `<tr class="${rowCls(d)}"><td class="tr-d"><b class="num">${dObj(d).getDate()}</b> ${DOW[dObj(d).getDay()]}</td>${v.map((x) => `<td class="c num">${x != null ? x.toLocaleString("th-TH") : `<span class="tr-off">–</span>`}</td>`).join("")}<td class="c num"><b>${t ? t.toLocaleString("th-TH") : "–"}</b></td></tr>`; }).join("")}
    <tr class="tr-tot"><td><b>รวม</b></td>${cars.map((c) => `<td class="c num"><b>${(P.byCar[c] || 0).toLocaleString("th-TH")}</b></td>`).join("")}<td class="c num"><b>${P.total.toLocaleString("th-TH")}</b></td></tr></tbody></table></section>` : "";
  main().innerHTML = `<div class="wk"><button id="trPrev" aria-label="เดือนก่อน">‹</button><div>${label}<small>รายงานรอบเดินรถ · 1 – ${days.length} ${MS[trMonth.getMonth()]}</small></div><button id="trNext" aria-label="เดือนถัดไป">›</button></div>
   <section class="sum s4">${cars.map((c, j) => `<div class="tile"><small>${c}</small><b class="num">${pct(sumC[j].ok, sumC[j].plan)}%</b><span>${sumC[j].ok}/${sumC[j].plan} เที่ยว</span></div>`).join("")}</section>
   <div class="rp-pick"><label for="trKind" class="sr">เลือกรายงาน</label><select id="trKind">
      <option value="pdf">📄 รายงานรอบเดินรถประจำเดือน (PDF)</option><option value="xls">📊 รายงานรอบเดินรถประจำเดือน (Excel)</option>
      ${isMgr() ? `<option value="mbPdf">📘 เล่มรายงานประจำเดือน (PDF มีสารบัญ)</option><option value="mbXls">📗 เล่มรายงานประจำเดือน (Excel)</option><option value="mr">🏛️ รายงานประจำเดือนส่ง รฟม. (ตามแบบเล่ม)</option>` : ""}
    </select><button class="btn pri" id="trGo">สร้าง</button></div>
   <h2>รายวัน <small>รายงานแล้ว/ตามแผน</small></h2><section class="card" style="overflow-x:auto">${tbl}</section>
   <p class="sm">นับเฉพาะเที่ยวที่ถ่ายรูปรายงาน "สแตนด์บายรับออก" · ช้า = บันทึกหลังเวลาออกเกิน ${LATE_MIN} นาที · STC-03 เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช 3 เที่ยว/วัน (08:30 · 11:00 · 13:00)</p>${paxTbl}${paxHTML}`;
  $("trPrev").onclick = () => { trMonth.setMonth(trMonth.getMonth() - 1); tripReport(); };
  $("trNext").onclick = () => { trMonth.setMonth(trMonth.getMonth() + 1); tripReport(); };
  $("trGo").onclick = (e) => {
    const k = $("trKind").value, btn = e.currentTarget;
    if (k === "pdf") tripPdf(label, days, cars, G, sumC, logs, P);
    else if (k === "xls") tripExcel(label, a, b, days, cars, qs, logs, G, sumC, P);
    else if (k === "mbPdf") window.monthBookPdf(new Date(trMonth), btn);
    else if (k === "mbXls") window.monthBookXls(new Date(trMonth), btn);
    else if (k === "mr") { if (window._mreport) window._mreport.setMonth(new Date(trMonth)); location.hash = "#mreport"; }
  };
}

/* ---------- Excel: monthly trips + passengers (6 sheets, built in the browser — no outside service) ---------- */
async function tripExcel(label, a, b, days, cars, qs, logs, G, sumC, P) {
  const btn = $("trXls"), txt = btn.textContent;
  if (!window.xlsxBlob) { toast("โหลดตัวสร้าง Excel ไม่ได้ ลองเปิดแอพใหม่"); return; }
  btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังสร้าง Excel…`;
  try {
    const [stops, emps] = await Promise.all([qAll(() => sb.from("trip_stops").select("trip_log_id,vehicle_id,work_date,stop,board,alight").gte("work_date", a).lte("work_date", b)).catch(() => []), q(sb.from("employees").select("id,full_name")).catch(() => [])]);
    const nm = (id) => (emps.find((e) => e.id === id) || {}).full_name || "";
    const H = (t) => ({ v: t, s: "h" }), I = (v) => ({ v, s: "i" }), BI = (v) => ({ v, s: "bi" }), B = (v) => ({ v, s: "b" }), PC = (o, p) => ({ v: p ? o / p : 0, s: "p" });
    const title = (t) => [[{ v: t, s: "t" }], [`MRTA Shuttle Bus · ${label} · ข้อมูลจากระบบ ณ ${bk(today())} ${nowHM()} น.`], []];
    const ORI = (o) => (o === ORIGIN.C ? "ศูนย์วัฒนธรรมฯ" : o === ORIGIN.R ? "สถานี รฟม." : o === ORIGIN.HQ ? "รฟม. สำนักงานใหญ่" : o === ORIGIN.MRT ? "MRT อิสรภาพ" : o || "");
    const paxOf = {}; stops.forEach((x) => { paxOf[x.trip_log_id] = (paxOf[x.trip_log_id] || 0) + (x.board || 0); });
    const dDate = (d) => `${dObj(d).getDate()}/${dObj(d).getMonth() + 1}/${dObj(d).getFullYear() + 543}`;
    // 1) summary
    const tot = sumC.reduce((s2, x) => ({ days: s2.days + x.days, plan: s2.plan + x.plan, ok: s2.ok + x.ok, late: s2.late + x.late, can: s2.can + x.can }), { days: 0, plan: 0, ok: 0, late: 0, can: 0 });
    const s1 = title(`รายงานรอบเดินรถและผู้โดยสาร ประจำเดือน ${label}`).concat([[H("รถ"), H("ทะเบียน"), H("วันให้บริการ"), H("เที่ยวตามแผน"), H("รายงานแล้ว"), H("ร้อยละ"), H("ช้า"), H("ยกเลิก"), H("ไม่รายงาน"), H("ผู้โดยสารขึ้น (คน)")]],
      cars.map((c, j) => { const x = sumC[j]; return [B(c), VPLATE[c] || "", I(x.days), I(x.plan), I(x.ok), PC(x.ok, x.plan), I(x.late), I(x.can), I(Math.max(0, x.plan - x.ok - x.can)), I((P && P.byCar[c]) || 0)]; }),
      [[B("รวม"), "", BI(tot.days), BI(tot.plan), BI(tot.ok), { v: tot.plan ? tot.ok / tot.plan : 0, s: "bp" }, BI(tot.late), BI(tot.can), BI(Math.max(0, tot.plan - tot.ok - tot.can)), BI((P && P.total) || 0)], [],
       [`ช้า = รายงานหลังเวลาออกตามตารางเกิน ${LATE_MIN} นาที · ผู้โดยสารนับเฉพาะคนขึ้นรถ · STC-03 เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช 3 เที่ยว/วัน`]]);
    // 2) daily trips
    const s2 = title(`รายวัน: เที่ยวที่รายงานแล้ว / ตามแผน · ${label}`).concat([[H("วันที่"), H("วัน"), ...cars.flatMap((c) => [H(`${c} รายงาน`), H(`${c} แผน`), H(`${c} ช้า`)]), H("รวม รายงาน"), H("รวม แผน")]],
      days.map((d, i) => { const r = G[i]; return [dDate(d), DOWL[dObj(d).getDay()], ...r.flatMap((x) => (!x ? ["จอด", "", ""] : x.future ? ["", `แผน ${x.full}`, ""] : [I(x.ok), I(x.plan), I(x.late)])), BI(r.reduce((s3, x) => s3 + (x ? x.ok : 0), 0)), BI(r.reduce((s3, x) => s3 + (x ? x.plan : 0), 0))]; }),
      [[B("รวม"), "", ...sumC.flatMap((x) => [BI(x.ok), BI(x.plan), BI(x.late)]), BI(tot.ok), BI(tot.plan)]]);
    // 3) daily passengers
    const s3 = title(`รายวัน: ผู้โดยสารขึ้น (คน) · ${label}`).concat([[H("วันที่"), H("วัน"), ...cars.map(H), H("เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม."), H("เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม"), H("เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช"), H("รวม")]],
      days.map((d) => { const v = cars.map((c) => (P && P.byDay[d]?.[c]) || 0), dd = (P && P.byDayDir[d]) || {}, all = v.reduce((x, y) => x + y, 0); return [dDate(d), DOWL[dObj(d).getDay()], ...v.map(I), I(dd.CC), I(dd.LOT), I(dd.R2), BI(all)]; }),
      [[B("รวม"), "", ...cars.map((c) => BI((P && P.byCar[c]) || 0)), ...["CC", "LOT", "R2"].map((k) => BI(P ? Object.values(P.byDayDir).reduce((t, x) => t + (x[k] || 0), 0) : 0)), BI((P && P.total) || 0)]]);
    // 4) every planned trip
    const now = minsOf(nowHM()), rows4 = [];
    days.forEach((d) => cars.forEach((c) => { const vid = VEH.find((v) => v.code === c)?.id, qq = qs.find((x) => x.work_date === d && x.vehicle_id === vid); if (!qq) return;
      tripsOf(qq.queue_code).forEach((t) => { const l = logs.find((x) => x.work_date === d && x.vehicle_id === vid && String(x.scheduled_time).slice(0, 5) === t.time && x.origin === t.origin);
        let st = "รอเวลา", late = "";
        if (l && l.status === "cancelled") st = "ยกเลิก";
        else if (l && l.photo_path) { const m = minsOf(bkkHM(l.taken_at)) - minsOf(t.time); st = m > LATE_MIN ? "ช้า" : "ตรงเวลา"; late = m > LATE_MIN ? m : ""; }
        else if (d < today() || (d === today() && minsOf(t.time) + 15 <= now)) st = "ไม่รายงาน";
        rows4.push([dDate(d), c, qq.queue_code, t.time, ORI(t.origin), st, l && l.photo_path ? bkkHM(l.taken_at) : "", late === "" ? "" : I(late), l ? I(paxOf[l.id] || 0) : "", l ? nm(l.employee_id) : ""]); }); }));
    const s4 = title(`รายเที่ยว · ${label}`).concat([[H("วันที่"), H("รถ"), H("คิว"), H("เวลาออก"), H("ต้นทาง"), H("ผลรายงาน"), H("เวลารายงาน"), H("ช้า (นาที)"), H("ผู้โดยสารขึ้น"), H("พนักงานขับรถ")]], rows4);
    // 5) by stop · 6) by departure time
    const s5 = title(`ผู้โดยสารแยกจุดขึ้นรถ · ${label}`).concat([[H("ทิศทาง"), H("จุดขึ้นรถ"), H("คน")]], P ? stopOrder(P.byStop).map(([k, n]) => { const [dr, st] = k.split("|"); return [{ CC: "เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม.", LOT: "เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม", R2: "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช" }[dr], st, I(n)]; }) : [],
      [[B("รวม"), "", BI(P ? Object.values(P.byStop).reduce((x, y) => x + y, 0) : 0)]]);
    const R1 = ["STC-01", "STC-02", "STC-04"], times = P ? Object.keys(P.byTime).sort() : [];
    const s6 = title(`ผู้โดยสารแยกตามเวลาออก (เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม. และ เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม) · ${label}`).concat([[H("เวลาออก"), ...R1.map(H), H("รวม")]], times.map((t) => [t, ...R1.map((c) => I(P.byTime[t][c] || 0)), BI(R1.reduce((x, c) => x + (P.byTime[t][c] || 0), 0))]),
      [[], [B("ช่วงเวลา"), "", "", "", B("คน")], ["Peak เช้า 07:15–08:40", "", "", "", I(P ? P.bySlot.am : 0)], ["Off-Peak 09:00–16:30", "", "", "", I(P ? P.bySlot.off : 0)], ["Peak เย็น 17:00–19:20", "", "", "", I(P ? P.bySlot.pm : 0)]]);
    const blob = window.xlsxBlob([
      { name: "สรุป", rows: s1, cols: [12, 11, 12, 12, 12, 10, 8, 9, 11, 16], freeze: 4 },
      { name: "รายวัน-เที่ยว", rows: s2, cols: [12, 6, ...cars.flatMap(() => [10, 9, 8]), 11, 10], freeze: 4 },
      { name: "รายวัน-ผู้โดยสาร", rows: s3, cols: [12, 6, 10, 10, 10, 10, 34, 34, 34, 10], freeze: 4 },
      { name: "รายเที่ยว", rows: s4, cols: [12, 9, 9, 9, 18, 11, 11, 10, 12, 26], freeze: 4 },
      { name: "จุดขึ้นรถ", rows: s5, cols: [16, 34, 10], freeze: 4 },
      { name: "เวลาออก", rows: s6, cols: [22, 10, 10, 10, 10], freeze: 4 },
    ]);
    pdfReady(blob, `MRTA_trips_passengers_${a.slice(0, 7)}.xlsx`, `Excel รายงานเดินรถและผู้โดยสาร ${label}`);
  } catch (e) { toast("สร้าง Excel ไม่สำเร็จ: " + errMsg(e)); }
  finally { btn.disabled = false; btn.textContent = txt; }
}

async function tripPdf(label, days, cars, G, sumC, logs, P) {
  const W = 794, H = 1123, pct = (o, p) => (p ? ((o / p) * 100).toFixed(1) : "0.0");
  const head = `<header class="dh"><img src="assets/img/mrta-logo-en.png" alt="MRTA" class="dm"><div class="dt"><h1>รายงานรอบเดินรถประจำเดือน ${label}</h1><p>MRTA Shuttle Bus · สแตนด์บายรับออกพร้อมรูปถ่ายประทับเวลา</p></div><div class="dco"><img src="assets/img/st-logo-banner.png?v=2" alt="SMART TERMINAL CORPORATION"></div></header>`;
  const foot = (p, n) => `<footer class="df"><span>ข้อมูลจากระบบ ณ ${bk(today())} ${nowHM()} น. · เที่ยวตามแผนจากคิวรถประจำวัน</span><span>หน้า ${p}/${n}</span></footer>`;
  const cards = cars.map((c, j) => `<div class="dcard" style="--c:${VHEX[c]}"><b>${c}</b><span>ทะเบียน ${VPLATE[c]}</span><strong>${pct(sumC[j].ok, sumC[j].plan)}%</strong><span>${sumC[j].ok}/${sumC[j].plan} เที่ยว · ${sumC[j].days} วัน</span></div>`).join("");
  const tot = sumC.reduce((s, x) => ({ ok: s.ok + x.ok, plan: s.plan + x.plan, late: s.late + x.late, can: s.can + x.can }), { ok: 0, plan: 0, late: 0, can: 0 });
  const rows = days.map((d, i) => `<tr class="${dObj(d).getDay() % 6 === 0 ? "we" : ""}"><td class="c">${dObj(d).getDate()}</td><td>${DOWL[dObj(d).getDay()]}</td>${G[i].map((x) => `<td class="cc">${!x ? `<span class="pk">จอด</span>` : x.future ? `<span class="pk">แผน ${x.full}</span>` : `<b>${x.ok}</b>/${x.plan}${x.late ? ` · ช้า ${x.late}` : ""}${x.can ? ` · ยกเลิก ${x.can}` : ""}`}</td>`).join("")}</tr>`).join("");
  const p1 = `${head}<div class="dcards">${cards}</div>
    <h2>สรุปทั้งเดือน</h2><table class="dst"><thead><tr><th>รถ</th><th class="r">วันให้บริการ</th><th class="r">ตามแผน</th><th class="r">รายงานแล้ว</th><th class="r">ร้อยละ</th><th class="r">ช้า</th><th class="r">ยกเลิก</th><th class="r">ไม่รายงาน</th></tr></thead><tbody>
    ${cars.map((c, j) => { const x = sumC[j]; return `<tr><td>${c}</td><td class="r">${x.days}</td><td class="r">${x.plan}</td><td class="r">${x.ok}</td><td class="r">${pct(x.ok, x.plan)}</td><td class="r">${x.late}</td><td class="r">${x.can}</td><td class="r">${Math.max(0, x.plan - x.ok - x.can)}</td></tr>`; }).join("")}
    <tr><td><b>รวม</b></td><td></td><td class="r"><b>${tot.plan}</b></td><td class="r"><b>${tot.ok}</b></td><td class="r"><b>${pct(tot.ok, tot.plan)}</b></td><td class="r"><b>${tot.late}</b></td><td class="r"><b>${tot.can}</b></td><td class="r"><b>${Math.max(0, tot.plan - tot.ok - tot.can)}</b></td></tr></tbody></table>
    <h2>รายวัน (รายงานแล้ว/ตามแผน)</h2><table class="dtb sm xs"><thead><tr><th>วันที่</th><th>วัน</th>${cars.map((c) => `<th class="cc"><i style="background:${VHEX[c]}"></i>${c}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
    <p class="dnote">ช้า = บันทึกหลังเวลาออกตามตารางเกิน ${LATE_MIN} นาที · STC-03 เส้น MRT อิสรภาพ – รพ.ศิริราช 3 เที่ยว/วัน (08:30 · 11:00 · 13:00) · รูปถ่ายทุกเที่ยวเก็บในระบบ ดูได้ที่เมนูรอบเดินรถ</p>
    ${P && P.n ? "" : dSign(["ผู้จัดทำ", "ผู้ตรวจสอบ", "ผู้อนุมัติ"])}${foot(1, P && P.n ? 3 : 1)}`;
  let p2 = "", p3 = "";
  if (P && P.n) {
    const times = Object.keys(P.byTime).sort();
    const dayRows = days.map((d) => `<tr class="${dObj(d).getDay() % 6 === 0 ? "we" : ""}"><td class="c">${dObj(d).getDate()}</td><td>${DOWL[dObj(d).getDay()]}</td>${cars.map((c) => `<td class="r">${P.byDay[d]?.[c] ?? "–"}</td>`).join("")}<td class="r"><b>${cars.reduce((s, c) => s + (P.byDay[d]?.[c] || 0), 0) || "–"}</b></td></tr>`).join("");
    const DIRS = [["CC", "เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม."], ["LOT", "เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม"], ["R2", "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช"]];
    const SC = ["STC-01", "STC-02", "STC-03", "STC-04"], f0 = (v) => (v ? v.toLocaleString("th-TH") : "–");
    const stopDetail = DIRS.map(([dk, dn]) => {
      const rows = stopOrder(P.byStop).filter(([k]) => k.startsWith(dk + "|")); if (!rows.length) return "";
      const tot = rows.reduce((t, [, n]) => t + n, 0), sum = (f) => rows.reduce((t, [k]) => t + (f(P.byStopCar[k] || {}) || 0), 0);
      return `<h3 class="sdh">${dn}</h3><table class="dst sdt"><colgroup><col style="width:30%">${SC.map(() => "<col>").join("")}<col><col><col><col></colgroup>
        <thead><tr><th>จุดขึ้นรถ</th>${SC.map((c) => `<th class="r">${c}</th>`).join("")}<th class="r">วันทำการ</th><th class="r">วันหยุด</th><th class="r">รวม</th><th class="r">สัดส่วน</th></tr></thead>
        <tbody>${rows.map(([k, n]) => { const z = P.byStopCar[k] || {}; return `<tr><td>${esc(k.split("|")[1])}</td>${SC.map((c) => `<td class="r">${f0(z[c])}</td>`).join("")}<td class="r">${f0(z.wd)}</td><td class="r">${f0(z.hol)}</td><td class="r"><b>${f0(n)}</b></td><td class="r">${tot ? ((n / tot) * 100).toFixed(1) : "0.0"}%</td></tr>`; }).join("")}
        <tr class="sdtot"><td><b>รวมเส้นทาง</b></td>${SC.map((c) => `<td class="r"><b>${f0(sum((z) => z[c]))}</b></td>`).join("")}<td class="r"><b>${f0(sum((z) => z.wd))}</b></td><td class="r"><b>${f0(sum((z) => z.hol))}</b></td><td class="r"><b>${f0(tot)}</b></td><td class="r"><b>100%</b></td></tr></tbody></table>`;
    }).join("") + `<table class="dst sdt" style="margin-top:8px"><colgroup><col style="width:30%"><col></colgroup><tbody><tr class="sdtot"><td><b>รวมทุกเส้นทาง</b></td><td class="r"><b>${P.total.toLocaleString("th-TH")} คน</b></td></tr></tbody></table>`;
    const timeRows = times.map((t) => `<tr><td>${t}</td>${["STC-01", "STC-02", "STC-04"].map((c) => `<td class="r">${P.byTime[t][c] || 0}</td>`).join("")}<td class="r"><b>${Object.values(P.byTime[t]).reduce((x, y) => x + y, 0)}</b></td></tr>`).join("");
    p2 = `${head}<div class="dcards">${cars.map((c) => `<div class="dcard" style="--c:${VHEX[c]}"><b>${c}</b><span>ผู้โดยสารขึ้น</span><strong>${(P.byCar[c] || 0).toLocaleString("th-TH")}</strong><span>คน/เดือน</span></div>`).join("")}</div>
      <div style="display:flex;gap:14px;margin-top:8px"><div style="flex:1.1"><h2>รายวัน (คนขึ้น)</h2><table class="dtb sm xs"><thead><tr><th>วันที่</th><th>วัน</th>${cars.map((c) => `<th class="r">${c}</th>`).join("")}<th class="r">รวม</th></tr></thead><tbody>${dayRows}<tr><td></td><td><b>รวม</b></td>${cars.map((c) => `<td class="r"><b>${(P.byCar[c] || 0).toLocaleString("th-TH")}</b></td>`).join("")}<td class="r"><b>${P.total.toLocaleString("th-TH")}</b></td></tr></tbody></table></div>
      <div style="flex:1"><h2>ช่วงเวลา</h2><p class="dnote" style="margin:0 0 4px">เส้นทางสถานีศูนย์วัฒนธรรม – สถานี รฟม. ทั้งไปและกลับ</p><table class="dst"><tbody><tr><td>Peak เช้า 07:15–08:40</td><td class="r">${P.bySlot.am}</td></tr><tr><td>Off-Peak 09:00–16:30</td><td class="r">${P.bySlot.off}</td></tr><tr><td>Peak เย็น 17:00–19:20</td><td class="r">${P.bySlot.pm}</td></tr></tbody></table>
      <h2>แยกตามเวลาออก</h2><table class="dtb sm xs"><thead><tr><th>เวลา</th><th class="r">STC-01</th><th class="r">STC-02</th><th class="r">STC-04</th><th class="r">รวม</th></tr></thead><tbody>${timeRows}</tbody></table></div></div>
      <p class="dnote">ข้อมูลจากการบันทึกของพนักงานขับรถทุกจุดจอดในแอพ (แทนแบบฟอร์มกระดาษ) · ทุกตารางคำนวณจากข้อมูลชุดเดียวกัน ยอดรวมจึงตรงกันทุกตาราง · แยกจุดขึ้นรถอย่างละเอียดอยู่หน้าถัดไป</p>${foot(2, 3)}`;
    p3 = `${head}<h2 style="margin-top:4px">แยกจุดขึ้นรถ (คนขึ้น) · ${label}</h2>${stopDetail}
      <p class="dnote">นับคนขึ้นรถที่แต่ละจุดจอดตามที่พนักงานขับรถบันทึกในแอป · วันหยุด = เสาร์–อาทิตย์และวันหยุดนักขัตฤกษ์ · สัดส่วน = ร้อยละของผู้โดยสารในเส้นทางนั้น</p>${dSign(["ผู้จัดทำ", "ผู้ตรวจสอบ", "ผู้อนุมัติ"])}${foot(3, 3)}`;
  }
  const pg = (x) => `<section class="dpg trc" style="width:${W}px;height:${H}px;margin:0;box-shadow:none">${x}</section>`;
  const html = `<div class="doc" style="width:${W}px"><style>.trc h3.sdh{font-size:12.5px;margin:12px 0 3px;color:#0b2a6b}.trc table.sdt{table-layout:fixed}.trc .sdt td,.trc .sdt th{padding:4px 5px}.trc .sdt tr.sdtot td{background:#eef3ff;border-top:1.5px solid #0b2a6b}</style>${pg(p1)}${p2 ? pg(p2) : ""}${p3 ? pg(p3) : ""}</div>`;
  const fname = `MRTA_รายงานรอบเดินรถ_${trMonth.getFullYear() + 543}-${String(trMonth.getMonth() + 1).padStart(2, "0")}.pdf`;
  if (!window.html2pdf) { toast("โหลดตัวสร้าง PDF ไม่ได้"); return; }
  toast("กำลังสร้าง PDF…");
  const stage = document.createElement("div"); stage.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;background:#fff`; stage.innerHTML = html; document.body.appendChild(stage);
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    const blob = await html2pdf().set({ margin: 0, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#fff", windowWidth: Math.max(W, window.innerWidth), scrollX: 0, scrollY: 0 }, jsPDF: { unit: "px", format: [W, H], orientation: "portrait", hotfixes: ["px_scaling"] }, pagebreak: { mode: [] } }).from(stage.firstElementChild).outputPdf("blob");
    pdfReady(blob, fname, `รายงานรอบเดินรถประจำเดือน ${label}`);
  } catch (e) { toast("สร้าง PDF ไม่สำเร็จ: " + errMsg(e)); }
  finally { stage.remove(); }
}

/* ---------- passengers per stop (replaces the paper "ตารางการเก็บข้อมูลผู้ใช้บริการ") ---------- */
const P_CC = "อาคารจอดรถศูนย์วัฒนธรรมฯ", P_LOT = "ลานจอดรถ สถานี รฟม.", P_B2 = "อาคาร 2 รฟม.", P_B1 = "อาคาร 1 รฟม.";
const R2_STOPS = {
  1: ["รฟม. สำนักงานใหญ่", "รพ.ศิริราช", "ตรงข้าม The Most อิสรภาพ", "ตรงข้าม dBura อิสรภาพ", "MRT อิสรภาพ"],
  2: ["MRT อิสรภาพ", "ตรงข้ามวัดอรุณราชวราราม", "ตรงข้าม รพ.ศิริราช", "ซอยอรุณอมรินทร์ 53 (ลุมพินีคอนโด)", "หอพักเจ้าพระยา (ศิริราช)", "รพ.ศิริราช (วงเวียน)", "ตรงข้าม The Most อิสรภาพ", "ตรงข้าม dBura อิสรภาพ", "MRT อิสรภาพ"],
  3: ["MRT อิสรภาพ", "ตรงข้ามวัดอรุณราชวราราม", "ตรงข้าม รพ.ศิริราช", "ซอยอรุณอมรินทร์ 53 (ลุมพินีคอนโด)", "หอพักเจ้าพระยา (ศิริราช)", "รพ.ศิริราช (วงเวียน)", "ตรงข้าม The Most อิสรภาพ", "ตรงข้าม dBura อิสรภาพ", "MRT อิสรภาพ"],
};
// ศูนย์ฯ → อาคาร 2 → อาคาร 1 → ลานจอด รฟม. · ลานจอด รฟม. → อาคาร 2 → อาคาร 1 → ศูนย์ฯ (ตามแบบฟอร์มเดิม)
const stopsOf = (qc, t) => isSirirajTrip(t) ? R2_STOPS[t.no] || [] : t.origin === ORIGIN.C ? [P_CC, P_B2, P_B1, P_LOT] : [P_LOT, P_B2, P_B1, P_CC];
const SKEY = "mrta-trip-stops", QKEY = "mrta-stop-queue";
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
let ST = null; // { logId, vid, code, date, qc, no, time, origin, rows:[{seq,stop,arrived_at,departed_at,board,alight}] }

async function ensureLog(v, qq, t) {
  const ex = await tl(sb.from("trip_logs").select("id").eq("work_date", TRIP.date).eq("vehicle_id", v.id).eq("scheduled_time", t.time).eq("origin", t.origin));
  if (ex[0]) return ex[0].id;
  const emp = isMgr() ? (await q(sb.from("work_schedules").select("employee_id").eq("work_date", TRIP.date).eq("vehicle_id", v.id).eq("status", "work")))[0]?.employee_id || null : ME.employee?.id;
  const row = { work_date: TRIP.date, vehicle_id: v.id, employee_id: emp, route_code: isSirirajTrip(t) ? "R2" : "R1", queue_code: qq.queue_code, trip_no: t.no, scheduled_time: t.time, origin: t.origin, status: "standby", note: "บันทึกผู้โดยสาร (ยังไม่ถ่ายรูปรับออก)" };
  const r = await q(sb.from("trip_logs").insert(row).select("id").single());
  return r.id;
}
async function openStops(v, qq, t) {
  try {
    const logId = await ensureLog(v, qq, t);
    const got = await q(sb.from("trip_stops").select("*").eq("trip_log_id", logId).order("seq"));
    const rows = stopsOf(qq.queue_code, t).map((stop, i) => { const g = got.find((x) => x.seq === i + 1); return { seq: i + 1, stop, arrived_at: g?.arrived_at || null, departed_at: g?.departed_at || null, board: g?.board || 0, alight: g?.alight || 0 }; });
    ST = { logId, vid: v.id, code: v.code, date: TRIP.date, qc: qq.queue_code, no: t.no, time: t.time, origin: t.origin, rows };
    lsSet(SKEY, ST); $("sheet").hidden = true; location.hash = "#tripstops";
  } catch (e) { toast(/trip_stops/.test(errMsg(e)) ? "ระบบบันทึกผู้โดยสารยังไม่เปิดใช้ (รอรัน SQL trip_stops)" : "เปิดไม่ได้: " + errMsg(e)); }
}
async function flushStops() {
  if (flushStops.busy) return 0;
  const qd = lsGet(QKEY) || []; if (!qd.length) return 0;
  flushStops.busy = true; const sent = [];
  try { for (const r of qd) { const { error } = await sb.from("trip_stops").upsert(r, { onConflict: "trip_log_id,seq" }); if (!error) sent.push(r); } }
  finally {
    flushStops.busy = false;
    // re-read: rows queued while we were sending must survive; drop only what was sent and not changed since
    const now = (lsGet(QKEY) || []).filter((x) => !sent.some((y) => y.trip_log_id === x.trip_log_id && y.seq === x.seq && y.updated_at === x.updated_at));
    lsSet(QKEY, now.length ? now : null);
  }
  return sent.length;
}
window.addEventListener("online", () => flushStops().then((n) => n && toast(`ส่งข้อมูลผู้โดยสารที่ค้าง ${n} จุดแล้ว`)));
async function saveStop(r) {
  const row = { trip_log_id: ST.logId, work_date: ST.date, vehicle_id: ST.vid, seq: r.seq, stop: r.stop, arrived_at: r.arrived_at, departed_at: r.departed_at, board: r.board, alight: r.alight, updated_at: new Date().toISOString() };
  lsSet(SKEY, ST);
  const { error } = await sb.from("trip_stops").upsert(row, { onConflict: "trip_log_id,seq" });
  if (error) { const qd = (lsGet(QKEY) || []).filter((x) => !(x.trip_log_id === row.trip_log_id && x.seq === row.seq)); qd.push(row); lsSet(QKEY, qd); toast("ไม่มีสัญญาณ บันทึกไว้ในเครื่องแล้ว จะส่งให้อัตโนมัติ"); }
}
/* passengers on board: everyone who boarded minus everyone who alighted at earlier stops.
   Rules: nobody alights at the first stop · alight ≤ on board · nobody boards at the last stop · everyone alights at the last stop */
const onBefore = (R, i) => R.slice(0, i).reduce((s, r) => s + r.board - r.alight, 0);
function paxCheck(R) {
  for (let i = 0; i < R.length; i++) {
    const before = onBefore(R, i);
    if (R[i].alight > before) return `${i + 1}. ${R[i].stop}: คนลง ${R[i].alight} คน แต่บนรถมีแค่ ${before} คน`;
  }
  return null;
}
async function tripStops() {
  if (!ST) ST = lsGet(SKEY);
  if (!ST) { location.hash = "#trip"; return; }
  flushStops();
  const R = ST.rows, cur = R.findIndex((r) => !r.departed_at);
  const tb = R.reduce((s, r) => s + r.board, 0), ta = R.reduce((s, r) => s + r.alight, 0), onboard = tb - ta, bad = paxCheck(R);
  const hm = (ts) => (ts ? tHM(ts) : "–");
  main().innerHTML = `<section class="card"><div class="row1"><b>${ST.code} · เที่ยว ${ST.no} · ${ST.time} น.</b><span class="pill ${cur < 0 ? "ok" : "warn"}">${cur < 0 ? "จบเที่ยว" : "กำลังวิ่ง"}</span></div>
     <p class="sm" style="margin:4px 0 0">ออกจาก${esc(ST.origin)} · ${bk(ST.date)}</p></section>
   <section class="sum"><div class="tile"><small>ขึ้นรวม</small><b class="num">${tb}</b><span>คน</span></div><div class="tile"><small>ลงรวม</small><b class="num">${ta}</b><span>คน</span></div><div class="tile ${onboard < 0 || bad ? "alert" : ""}"><small>บนรถตอนนี้</small><b class="num" id="sOn">${onboard}</b><span>คน</span></div></section>
   ${bad ? `<p class="err" style="margin-top:10px">⚠️ ตัวเลขไม่สัมพันธ์กัน — ${esc(bad)} · แตะจุดนั้นเพื่อแก้ไข</p>` : cur < 0 && onboard !== 0 ? `<p class="err" style="margin-top:10px">⚠️ จบเที่ยวแล้วแต่ยังเหลือคนบนรถ ${onboard} คน · ตรวจจำนวนคนลงที่จุดสุดท้าย</p>` : cur < 0 && tb ? `<p class="okbox" style="margin-top:10px">✓ ขึ้น ${tb} = ลง ${ta} คน ตัวเลขสัมพันธ์กันครบ</p>` : ""}
   <p class="notice" style="margin-top:10px">บันทึกเฉพาะตอนรถจอดสนิทแล้วเท่านั้น ห้ามใช้โทรศัพท์ขณะขับ · ช่วงทดลองกรอกตอนจบรอบได้</p>
   <button class="btn block" id="sSum" style="margin-top:8px;min-height:50px">📝 บันทึกท้ายรอบ (กรอกทุกจุดในหน้าเดียว)</button>
   <div class="list" style="margin-top:10px">${R.map((r, i) => i === cur ? stopCard(r, i, i === R.length - 1) : `<button class="day" data-st="${i}" style="text-align:left;cursor:pointer;opacity:${i > cur && cur >= 0 ? ".55" : "1"};border-left:4px solid ${r.departed_at ? "#3fa725" : "transparent"}">
       <div class="d"><b class="num">${i + 1}</b><small>${hm(r.arrived_at)}</small></div><div class="sm">${esc(r.stop)}${r.arrived_at ? `<em class="sub2">จอด ${hm(r.arrived_at)} · ออก ${hm(r.departed_at)} · ขึ้น ${r.board} ลง ${r.alight}</em>` : ""}</div></button>`).join("")}</div>
   <div style="display:grid;gap:8px;margin-top:12px">${cur < 0 ? `<a class="btn block pri" href="#trip">✓ จบเที่ยว กลับไปรายการเที่ยว</a>` : `<a class="btn block" href="#trip">กลับไปรายการเที่ยว (บันทึกไว้แล้ว)</a>`}</div>`;
  main().querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => editStop(+b.dataset.st)));
  $("sSum").onclick = stopSummary;
  bindStopCard(cur);
}
function stopCard(r, i, last) {
  const before = onBefore(ST.rows, i);
  const ctr = (k, l) => `<div style="flex:1"><small class="sm">${l}</small><div style="display:flex;align-items:center;gap:6px;margin-top:4px"><button class="btn" data-dec="${k}" style="min-width:52px;min-height:52px;font-size:1.4rem">−</button><b class="num" id="c_${k}" style="font-size:1.8rem;min-width:44px;text-align:center">${r[k]}</b><button class="btn pri" data-inc="${k}" style="min-width:52px;min-height:52px;font-size:1.4rem">+</button></div></div>`;
  return `<section class="card" style="border-color:#1fc2ff"><div class="row1"><b>${i + 1}. ${esc(r.stop)}</b><span class="sm">${r.arrived_at ? "จอด " + tHM(r.arrived_at) + " น." : "ยังไม่ถึง"}</span></div>
    ${r.arrived_at ? `<p class="sm" style="margin:8px 0 0">บนรถก่อนถึงจุดนี้ <b class="num">${before}</b> คน${i === 0 ? "" : ` · ลงได้ไม่เกิน <b class="num">${before}</b> คน`} · หลังออกจากจุดนี้ <b class="num" id="sAfter">${before - r.alight + r.board}</b> คน</p>
      ${last ? `<p class="notice" style="margin-top:8px">ปลายทาง: ระบบตั้งคนลงเท่ากับคนบนรถทั้งหมด (${before} คน) ให้อัตโนมัติ ปรับลดได้ถ้ามีคนยังไม่ลง</p>` : ""}
      <div style="display:flex;gap:12px;margin-top:10px">${i === 0 ? "" : ctr("alight", "ลง")}${last ? "" : ctr("board", "ขึ้น")}</div>
      <button class="btn block pri" id="sGo" style="margin-top:12px;min-height:54px">${last ? "ถึงปลายทาง · จบเที่ยว" : "ออกจากจุดนี้ →"}</button>`
    : `<button class="btn block pri" id="sArr" style="margin-top:10px;min-height:54px">ถึงจุดนี้แล้ว (ลงเวลาจอด)</button>`}</section>`;
}
function bindStopCard(cur) {
  if (cur < 0) return;
  const r = ST.rows[cur], last = cur === ST.rows.length - 1;
  const before = onBefore(ST.rows, cur);
  const upd = () => { ["board", "alight"].forEach((k) => { if ($("c_" + k)) $("c_" + k).textContent = r[k]; }); if ($("sAfter")) $("sAfter").textContent = before - r.alight + r.board;
    if ($("sOn")) $("sOn").textContent = onBefore(ST.rows, ST.rows.length); lsSet(SKEY, ST); };
  if ($("sArr")) $("sArr").onclick = async () => { r.arrived_at = new Date().toISOString(); if (last) { r.alight = before; r.board = 0; } if (cur === 0) r.alight = 0; await saveStop(r); tripStops(); };
  main().querySelectorAll("[data-inc]").forEach((b) => (b.onclick = () => { const k = b.dataset.inc;
    if (k === "alight" && r.alight >= before) { toast(`บนรถมีแค่ ${before} คน ลงเกินไม่ได้`); if (navigator.vibrate) navigator.vibrate(80); return; }
    if (k === "board" && before - r.alight + r.board >= 80) { toast("เกินความจุรถ ตรวจจำนวนอีกครั้ง"); return; }
    r[k] = Math.min(200, r[k] + 1); upd(); }));
  main().querySelectorAll("[data-dec]").forEach((b) => (b.onclick = () => { const k = b.dataset.dec; r[k] = Math.max(0, r[k] - 1); upd(); }));
  if ($("sGo")) $("sGo").onclick = async () => {
    if (r.alight > before) { toast(`คนลงเกินคนบนรถ (${before} คน) แก้ก่อนออก`); return; }
    const left = before - r.alight + r.board;
    if (last && left !== 0 && !confirmLeft(left)) return;
    r.departed_at = new Date().toISOString(); await saveStop(r); if (last) toast(left ? `จบเที่ยว · ยังเหลือบนรถ ${left} คน` : "จบเที่ยวแล้ว ขึ้น-ลงครบ"); tripStops(); };
}
/* end-of-round entry (allowed during the trial): every stop on one screen, numbers forced to be consistent */
function stopSummary() {
  const R = ST.rows.map((r) => ({ ...r })), n = R.length, s = $("sheet");
  R[0].alight = 0; R[n - 1].board = 0;
  const fix = () => { R[n - 1].alight = Math.max(0, onBefore(R, n - 1)); }; // everyone still on board alights at the last stop
  const draw = () => {
    fix();
    const bad = paxCheck(R), tb = R.reduce((x, r) => x + r.board, 0), ta = R.reduce((x, r) => x + r.alight, 0), ok = !bad && tb === ta;
    const ctl = (i, k, dis) => dis ? `<b class="num fixv">${R[i][k]}${i === n - 1 && k === "alight" ? " (ทุกคน)" : ""}</b>` : `<span class="pmc"><button data-m="${i}|${k}" aria-label="ลด">−</button><input data-v="${i}|${k}" inputmode="numeric" value="${R[i][k]}"><button data-p="${i}|${k}" aria-label="เพิ่ม">+</button></span>`;
    s.innerHTML = `<div class="in"><div class="sh"><b>บันทึกท้ายรอบ · ${ST.code} ${ST.time} น.</b><button class="lnk" id="shX">ปิด</button></div>
      <p class="sm" style="margin:0">กรอกจำนวนคนขึ้น-ลงของทุกจุด ระบบคำนวณคนบนรถให้ · จุดแรกไม่มีคนลง · จุดสุดท้ายทุกคนลง</p>
      <div class="sumlist">${R.map((r, i) => { const before = onBefore(R, i), over = r.alight > before; return `<div class="sumrow ${over ? "bad" : ""}">
        <div class="sn"><b>${i + 1}.</b> ${esc(r.stop)}<span class="on">บนรถ <b class="num">${before - r.alight + r.board}</b></span></div>
        ${over ? `<div class="sm" style="color:var(--bad)">ลงเกิน · บนรถมีแค่ ${before} คน</div>` : ""}
        <div class="sc"><span>ลง</span>${ctl(i, "alight", i === 0 || i === n - 1)}<span>ขึ้น</span>${ctl(i, "board", i === n - 1)}</div></div>`; }).join("")}</div>
      <div class="${ok ? "okbox" : "err"}" style="margin:0">${ok ? `✓ ขึ้นรวม ${tb} = ลงรวม ${ta} คน ตัวเลขสัมพันธ์กัน` : bad ? `⚠️ ${esc(bad)}` : `⚠️ ขึ้นรวม ${tb} ≠ ลงรวม ${ta}`}</div>
      <button class="btn pri block" id="sumOk" ${ok ? "" : "disabled"}>บันทึกทั้งรอบ</button></div>`;
    s.hidden = false; $("shX").onclick = () => (s.hidden = true);
    const set = (key, v) => { const [i, k] = key.split("|"); let x = Math.max(0, Math.min(200, v | 0)); if (k === "alight" && x > onBefore(R, +i)) { x = onBefore(R, +i); toast(`บนรถมีแค่ ${x} คน ลงได้ไม่เกินนี้`); } R[+i][k] = x; setTimeout(draw, 0); }; // redraw after the input has finished its blur
    s.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { const [i, k] = b.dataset.p.split("|"); if (k === "alight" && R[+i].alight >= onBefore(R, +i)) { toast(`บนรถมีแค่ ${onBefore(R, +i)} คน`); return; } set(b.dataset.p, R[+i][k] + 1); }));
    s.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => { const [i, k] = b.dataset.m.split("|"); set(b.dataset.m, R[+i][k] - 1); }));
    s.querySelectorAll("[data-v]").forEach((inp) => (inp.onchange = () => set(inp.dataset.v, +inp.value.replace(/\D/g, "") || 0)));
    $("sumOk").onclick = async () => {
      fix(); if (paxCheck(R)) return;
      const b = $("sumOk"); b.disabled = true; b.innerHTML = `<span class="spin"></span> กำลังบันทึก…`;
      const now = new Date().toISOString();
      for (let i = 0; i < n; i++) { const r = ST.rows[i]; r.board = R[i].board; r.alight = R[i].alight; r.arrived_at = r.arrived_at || now; r.departed_at = r.departed_at || now; await saveStop(r); }
      s.hidden = true; toast("บันทึกผู้โดยสารทั้งรอบแล้ว"); tripStops();
    };
  };
  draw();
}
function confirmLeft(left) {
  const b = $("sGo"); if (b.dataset.sure) return true;
  b.dataset.sure = "1"; b.textContent = `ยังเหลือบนรถ ${left} คน · แตะอีกครั้งเพื่อยืนยันจบเที่ยว`; b.classList.add("danger"); return false;
}
function editStop(i) {
  const r = ST.rows[i], s = $("sheet");
  s.innerHTML = `<div class="in"><div class="sh"><b>แก้ไข ${i + 1}. ${esc(r.stop)}</b><button class="lnk" id="shX">ปิด</button></div>
    <p class="sm" style="margin:0 0 8px">บนรถก่อนถึงจุดนี้ ${onBefore(ST.rows, i)} คน · คนลงต้องไม่เกินจำนวนนี้</p>
    <div class="grid"><div class="fld"><label for="eB">ขึ้น (คน)</label><input id="eB" type="number" inputmode="numeric" min="0" max="200" value="${r.board}"></div><div class="fld"><label for="eA">ลง (คน)</label><input id="eA" type="number" inputmode="numeric" min="0" max="200" value="${r.alight}"></div></div>
    <button class="btn block pri" id="eOk" style="margin-top:10px">บันทึก</button></div>`;
  s.hidden = false; $("shX").onclick = () => (s.hidden = true);
  if (i === 0) $("eA").disabled = true; if (i === ST.rows.length - 1) $("eB").disabled = true;
  $("eOk").onclick = async () => {
    const nb = i === ST.rows.length - 1 ? 0 : Math.max(0, Math.min(200, +$("eB").value || 0)), na = i === 0 ? 0 : Math.max(0, Math.min(200, +$("eA").value || 0));
    const R2 = ST.rows.map((x, j) => (j === i ? { ...x, board: nb, alight: na } : x)), bad = paxCheck(R2);
    if (bad) { toast("แก้แล้วตัวเลขไม่สัมพันธ์: " + bad); return; }
    r.board = nb; r.alight = na; if (!r.arrived_at) r.arrived_at = new Date().toISOString(); s.hidden = true; await saveStop(r); tripStops(); };
}
window.tripStops = tripStops;

/* ---------- daily trip + passenger report: one A4 page, every bus that ran ---------- */
async function dayTripPdf(d) {
  const btn = $("tDay"), label = btn ? btn.textContent : "";
  if (!window.html2pdf) { toast("โหลดตัวสร้าง PDF ไม่ได้ ตรวจสอบอินเทอร์เน็ต"); return; }
  if (btn) { btn.disabled = true; btn.innerHTML = `<span class="spin"></span> กำลังสร้างรายงาน…`; }
  let stage = null;
  try {
    const [qv, logs, stops, ws, cl, emps] = await Promise.all([
      q(sb.from("vehicle_queue").select("*").eq("work_date", d)),
      tl(sb.from("trip_logs").select("*").eq("work_date", d)),
      q(sb.from("trip_stops").select("*").eq("work_date", d)).catch(() => []),
      isMgr() ? q(sb.from("work_schedules").select("employee_id,vehicle_id,status").eq("work_date", d)) : Promise.resolve([]),
      isMgr() ? q(sb.from("cover_claims").select("vehicle_id,relief_employee_id,status").eq("work_date", d).in("status", ["pending", "approved"])) : Promise.resolve([]),
      isMgr() ? q(sb.from("employees").select("id,full_name")) : Promise.resolve([]),
    ]);
    const nm = (id) => (emps.find((e) => e.id === id) || {}).full_name || "–";
    const driverOf = (vid) => { const c = cl.find((x) => x.vehicle_id === vid); if (c) return nm(c.relief_employee_id) + " (ขับแทน)"; const w = ws.find((x) => x.vehicle_id === vid && x.status === "work"); return w ? nm(w.employee_id) : isMgr() ? "ยังไม่จัด" : "–"; };
    const cars = VEH.filter((v) => qv.some((x) => x.vehicle_id === v.id));
    const now = d === today() ? minsOf(nowHM()) : d < today() ? 9999 : -1;
    const sumOf = (rs) => ({ b: rs.reduce((x, r) => x + r.board, 0), a: rs.reduce((x, r) => x + r.alight, 0) });
    const C = cars.map((v) => {
      const qq = qv.find((x) => x.vehicle_id === v.id), plan = tripsOf(qq.queue_code);
      const T = plan.map((t) => { const l = logs.find((x) => x.vehicle_id === v.id && String(x.scheduled_time).slice(0, 5) === t.time && x.origin === t.origin);
        const st = l ? stops.filter((x) => x.trip_log_id === l.id) : [], px = st.length ? sumOf(st) : null;
        const ok = l && (l.photo_path || l.status === "cancelled"), late = ok && l.status !== "cancelled" && minsOf(tHM(l.taken_at)) > minsOf(t.time) + LATE_MIN;
        return { t, l, px, st: l && l.status === "cancelled" ? "can" : ok ? (late ? "late" : "ok") : minsOf(t.time) + 15 <= now ? "miss" : "wait" }; });
      const px = sumOf(stops.filter((x) => x.vehicle_id === v.id));
      return { v, qq, T, px, ok: T.filter((x) => x.st === "ok" || x.st === "late").length, late: T.filter((x) => x.st === "late").length, can: T.filter((x) => x.st === "can").length, miss: T.filter((x) => x.st === "miss").length };
    });
    const tot = C.reduce((s2, c) => ({ plan: s2.plan + c.T.length, ok: s2.ok + c.ok, late: s2.late + c.late, can: s2.can + c.can, miss: s2.miss + c.miss, b: s2.b + c.px.b, a: s2.a + c.px.a }), { plan: 0, ok: 0, late: 0, can: 0, miss: 0, b: 0, a: 0 });
    const pct = (o, p) => (p ? Math.round((o / p) * 100) : 0);
    // passengers by stop / direction and by time slot (same trip_stops rows → totals match)
    const byStop = {}, slot = { am: 0, off: 0, pm: 0 };
    stops.forEach((x) => { const l = logs.find((y) => y.id === x.trip_log_id); if (!l) return; const dir = isSirirajTrip(l) ? "R2" : l.origin === ORIGIN.C ? "CC" : "LOT", k = dir + "|" + (dir === "R2" ? "MRT อิสรภาพ – รพ.ศิริราช (ทุกจุด)" : x.stop);
      byStop[k] = byStop[k] || { b: 0, a: 0 }; byStop[k].b += x.board; byStop[k].a += x.alight; if (dir !== "R2") slot[SLOT(String(l.scheduled_time).slice(0, 5))] += x.board; });
    const stopRows = Object.entries(byStop).filter(([, n]) => n.b || n.a).sort((x, y) => { const a = STOP_ORD.indexOf(x[0]), b = STOP_ORD.indexOf(y[0]); return (a < 0 ? 99 : a) - (b < 0 ? 99 : b); })
      .map(([k, n]) => { const [dr, st] = k.split("|"); return `<tr><td>${{ CC: "เส้นทางสถานีศูนย์วัฒนธรรม - สถานี รฟม.", LOT: "เส้นทางสถานี รฟม. - สถานีศูนย์วัฒนธรรม", R2: "เส้นทาง MRT อิสรภาพ - โรงพยาบาลศิริราช" }[dr]}</td><td>${esc(st)}</td><td class="r">${n.b}</td><td class="r">${n.a}</td></tr>`; }).join("");
    const ORI = (o) => (o === ORIGIN.C ? "สถานีศูนย์วัฒนธรรมฯ" : o === ORIGIN.R ? "สถานี รฟม." : o === ORIGIN.HQ ? "รฟม. สำนักงานใหญ่" : "MRT อิสรภาพ");
    const cellOf = (x) => { if (!x) return `<td></td>`; const lab = { ok: "✓", late: "✓ ช้า", can: "ยกเลิก", miss: "✗ ไม่รายงาน", wait: "รอเวลา" }[x.st], col = { ok: "#2f9e44", late: "#e67700", can: "#6b7896", miss: "#c92a2a", wait: "#8a94ad" }[x.st];
      return `<td class="${x.st === "miss" ? "ms" : ""}"><b>${x.t.time}</b> <span class="n">${ORI(x.t.origin)}</span><br><span style="color:${col};font-weight:700">${lab}</span>${x.l && x.l.photo_path && x.st !== "can" ? ` <span class="n">${tHM(x.l.taken_at)}</span>` : ""}${x.px ? ` · <b>ขึ้น ${x.px.b}</b> ลง ${x.px.a}` : x.st === "ok" || x.st === "late" ? ` · <span style="color:#e67700">ไม่บันทึกผู้โดยสาร</span>` : ""}</td>`; };
    const rowsN = Math.max(0, ...C.map((c) => c.T.length));
    const matrix = Array.from({ length: rowsN }, (_, i) => `<tr><td class="c">${i + 1}</td>${C.map((c) => cellOf(c.T[i])).join("")}</tr>`).join("");
    const page = `${dHead("รายงานการเดินรถและผู้โดยสารประจำวัน", `MRTA Shuttle Bus · ${bkLong(d)}`)}
      <div class="dcards">${[["เที่ยวตามแผน", tot.plan, `${cars.length} คัน`], ["รายงานแล้ว", `${tot.ok}`, `${pct(tot.ok, tot.plan)}% · ช้า ${tot.late}`], ["ไม่รายงาน / ยกเลิก", `${tot.miss} / ${tot.can}`, "เที่ยว"], ["ผู้โดยสารขึ้น", tot.b.toLocaleString("th-TH"), `คน · ลง ${tot.a}`]].map(([a, b, u], i) => `<div class="dcard" style="--c:${["#0b2a6b", "#2f9e44", "#c92a2a", "#1a64ff"][i]}"><span>${a}</span><strong>${b}</strong><span>${u}</span></div>`).join("")}</div>
      <table class="dst" style="margin-top:8px"><thead><tr><th>รถ</th><th>คิว</th><th>พนักงานขับรถ</th><th class="r">แผน</th><th class="r">รายงาน</th><th class="r">ช้า</th><th class="r">ยกเลิก</th><th class="r">ไม่รายงาน</th><th class="r">ขึ้น</th><th class="r">ลง</th></tr></thead><tbody>
      ${C.map((c) => `<tr><td><i style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${VHEX[c.v.code]};margin-right:4px"></i><b>${c.v.code}</b></td><td>${esc(c.qq.queue_code)}</td><td>${esc(driverOf(c.v.id))}</td><td class="r">${c.T.length}</td><td class="r">${c.ok}</td><td class="r">${c.late}</td><td class="r">${c.can}</td><td class="r" style="${c.miss ? "color:#c92a2a;font-weight:700" : ""}">${c.miss}</td><td class="r"><b>${c.px.b}</b></td><td class="r">${c.px.a}</td></tr>`).join("")}
      <tr><td colspan="3"><b>รวม</b></td><td class="r"><b>${tot.plan}</b></td><td class="r"><b>${tot.ok}</b></td><td class="r"><b>${tot.late}</b></td><td class="r"><b>${tot.can}</b></td><td class="r"><b>${tot.miss}</b></td><td class="r"><b>${tot.b}</b></td><td class="r"><b>${tot.a}</b></td></tr></tbody></table>
      <h2>รายเที่ยว (เวลาออก · ต้นทาง · ผลรายงาน · ผู้โดยสาร)</h2>
      <table class="dtm"><thead><tr><th class="c">#</th>${C.map((c) => `<th style="border-top:4px solid ${VHEX[c.v.code]}">${c.v.code} <span>${c.v.code === "STC-03" ? "ศิริราช (รอบ)" : esc(c.qq.queue_code)}</span></th>`).join("")}</tr></thead><tbody>${matrix || `<tr><td colspan="5">ไม่มีคิวรถของวันนี้</td></tr>`}</tbody></table>
      <div style="display:flex;gap:14px;margin-top:6px"><div style="flex:1.6"><h2>ผู้โดยสารแยกจุดจอด</h2><table class="dst"><thead><tr><th>ทิศทาง</th><th>จุดจอด</th><th class="r">ขึ้น</th><th class="r">ลง</th></tr></thead><tbody>${stopRows || `<tr><td colspan="4" class="n">ยังไม่มีการบันทึกผู้โดยสาร</td></tr>`}</tbody></table></div>
      <div style="flex:1"><h2>ช่วงเวลา</h2><p class="dnote" style="margin:0 0 4px">เส้นทางสถานีศูนย์วัฒนธรรม – สถานี รฟม. ทั้งไปและกลับ</p><table class="dst"><tbody><tr><td>Peak เช้า 07:15–08:40</td><td class="r">${slot.am}</td></tr><tr><td>Off-Peak 09:00–16:30</td><td class="r">${slot.off}</td></tr><tr><td>Peak เย็น 17:00–19:20</td><td class="r">${slot.pm}</td></tr></tbody></table></div></div>
      <p class="dnote">✓ รายงานพร้อมรูปถ่ายรับออก · ช้า = รายงานหลังเวลาออกเกิน ${LATE_MIN} นาที · ✗ ไม่รายงาน = เลยเวลาออก 15 นาทีแล้วยังไม่มีรูป · ผู้โดยสารจากการบันทึกทุกจุดจอดในแอพ · ตัวเลขทุกตารางมาจากข้อมูลชุดเดียวกัน</p>
      ${dSign(["ผู้จัดทำ", "หัวหน้างาน / ผู้ตรวจสอบ", "ผู้จัดการโครงการ"])}
      <footer class="df"><span>MRTA Shuttle Bus · ข้อมูลจากระบบ ณ ${bk(today())} ${nowHM()} น.</span><span>หน้า 1/1</span></footer>`;
    const W = 794, H = 1123, fname = `MRTA_รายงานการเดินรถและผู้โดยสาร_${d}.pdf`;
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    stage = document.createElement("div"); stage.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;background:#fff`;
    stage.innerHTML = `<div class="doc"><section class="dpg dtr" style="width:${W}px;height:${H}px;margin:0;box-shadow:none">${page}</section></div>`;
    document.body.appendChild(stage);
    const blob = await html2pdf().set({ margin: 0, image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", windowWidth: Math.max(W, window.innerWidth), scrollX: 0, scrollY: 0 },
      jsPDF: { unit: "px", format: [W, H], orientation: "portrait", hotfixes: ["px_scaling"] }, pagebreak: { mode: [] } }).from(stage.firstElementChild).outputPdf("blob");
    pdfReady(blob, fname, `รายงานการเดินรถและผู้โดยสาร ${bk(d)}`);
  } catch (e) { if (!(e && e.message === STALE)) toast("สร้างรายงานไม่สำเร็จ: " + errMsg(e)); }
  finally { if (stage) stage.remove(); if ($("tDay")) { $("tDay").disabled = false; $("tDay").textContent = label; } }
}

/* ---------- live trip chart (home): y = time, x = trip number, one line per bus; tap a line → that bus's trip page ---------- */
async function liveTrips() {
  const el = $("liveChart"); if (!el) return;
  clearInterval(liveTrips.t); liveTrips.t = setInterval(() => { if (!$("liveChart") || !location.hash.match(/^(#home)?$/)) return clearInterval(liveTrips.t); if (!document.hidden) liveTrips(); }, 60000);
  const d = today(), seq = route.seq;
  const [qv, logs] = await Promise.all([q(sb.from("vehicle_queue").select("vehicle_id,queue_code").eq("work_date", d)), tl(sb.from("trip_logs").select("vehicle_id,scheduled_time,origin,status,photo_path,taken_at").eq("work_date", d))]).catch((e) => { if (e && e.message !== STALE) el.innerHTML = `<p class="sm">${esc(errMsg(e))}</p>`; return [null, null]; });
  if (!qv || seq !== route.seq || !$("liveChart")) return;
  const cars = VEH.filter((v) => qv.some((x) => x.vehicle_id === v.id)).map((v) => {
    const qq = qv.find((x) => x.vehicle_id === v.id), plan = tripsOf(qq.queue_code);
    const pts = plan.map((t) => { const l = logs.find((x) => x.vehicle_id === v.id && String(x.scheduled_time).slice(0, 5) === t.time && x.origin === t.origin && (x.photo_path || x.status === "cancelled"));
      return { t, l, y: l ? (l.status === "cancelled" ? minsOf(t.time) : minsOf(tHM(l.taken_at))) : null }; });
    return { v, qq, plan, pts, done: pts.filter((p) => p.l).length };
  });
  if (!cars.length) { el.innerHTML = `<div class="empty">ยังไม่มีคิวรถของวันนี้</div>`; return; }
  const now = minsOf(nowHM()), W = Math.max(300, el.clientWidth || 600), H = W < 520 ? 300 : 340, L = 44, R = 14, T = 12, B = 30;
  const xN = Math.max(...cars.map((c) => c.plan.length)), y0 = 7 * 60, y1 = 20 * 60;
  const X = (n) => L + ((n - 1) / Math.max(1, xN - 1)) * (W - L - R), Y = (m) => T + (1 - (Math.min(Math.max(m, y0), y1) - y0) / (y1 - y0)) * (H - T - B);
  const col = (c) => SCOL[c.v.code] || "var(--s0)";
  let g = "";
  for (let h = 7; h <= 20; h++) g += `<line x1="${L}" x2="${W - R}" y1="${Y(h * 60)}" y2="${Y(h * 60)}" stroke="var(--grid)" stroke-width="1"/><text x="${L - 6}" y="${Y(h * 60) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${String(h).padStart(2, "0")}:00</text>`;
  for (let n = 1; n <= xN; n++) if (xN <= 12 || n % 2 === 1 || n === xN) g += `<text x="${X(n)}" y="${H - B + 16}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${n}</text>`;
  g += `<text x="${(L + W - R) / 2}" y="${H - 2}" text-anchor="middle" font-size="10.5" fill="var(--muted)">เที่ยวที่</text>`;
  if (now >= y0 && now <= y1) g += `<line x1="${L}" x2="${W - R}" y1="${Y(now)}" y2="${Y(now)}" stroke="var(--blue)" stroke-dasharray="4 4" stroke-width="1.4"/><text x="${W - R}" y="${Y(now) - 5}" text-anchor="end" font-size="11" font-weight="600" fill="var(--blue)">ตอนนี้ ${nowHM()}</text>`;
  const lines = cars.map((c) => {
    const pl = c.plan.map((t, i) => `${i ? "L" : "M"}${X(i + 1).toFixed(1)},${Y(minsOf(t.time)).toFixed(1)}`).join(" ");
    const act = c.pts.filter((p) => p.l), al = act.map((p, i) => `${i ? "L" : "M"}${X(p.t.no).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
    const miss = c.pts.filter((p) => !p.l && minsOf(p.t.time) + 15 <= now);
    return `<g class="lv" data-lv="${c.v.id}" style="cursor:pointer"><path d="${pl}" fill="none" stroke="${col(c)}" stroke-width="1.4" stroke-dasharray="3 4" opacity=".55"/>
      ${al ? `<path d="${al}" fill="none" stroke="${col(c)}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : ""}
      ${act.map((p) => `<circle cx="${X(p.t.no)}" cy="${Y(p.y)}" r="3.6" fill="${col(c)}"><title>${c.v.code} เที่ยว ${p.t.no} · ออก ${p.t.time} ${p.t.origin} · ${p.l.status === "cancelled" ? "ยกเลิก" : "รายงาน " + tHM(p.l.taken_at) + " น."}</title></circle>`).join("")}
      ${miss.map((p) => `<circle cx="${X(p.t.no)}" cy="${Y(minsOf(p.t.time))}" r="4" fill="var(--bg)" stroke="var(--bad)" stroke-width="2"><title>${c.v.code} เที่ยว ${p.t.no} ${p.t.time} · ยังไม่รายงาน</title></circle>`).join("")}
      <path d="${pl}" fill="none" stroke="transparent" stroke-width="16"/>${al ? `<path d="${al}" fill="none" stroke="transparent" stroke-width="16"/>` : ""}</g>`;
  }).join("");
  el.innerHTML = `<div class="lv-legend">${cars.map((c) => { const missN = c.pts.filter((p) => !p.l && minsOf(p.t.time) + 15 <= now).length, nxt = c.pts.find((p) => !p.l && minsOf(p.t.time) + 15 > now);
      return `<button class="lv-chip" data-lv="${c.v.id}" style="--c:${col(c)}"><i></i><b>${c.v.code}</b><span class="num">${c.done}/${c.plan.length}</span>${missN ? `<em class="bad">ขาด ${missN}</em>` : ""}${nxt ? `<small>ถัดไป ${nxt.t.time}</small>` : `<small>ครบวัน</small>`}</button>`; }).join("")}</div>
    <div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="กราฟการเดินรถวันนี้">${g}${lines}</svg></div>
    <p class="sm" style="margin:6px 0 0">เส้นทึบ = เวลาที่รายงานจริง · เส้นประ = ตามตาราง · <span style="color:var(--bad)">○</span> = เลยเวลาแล้วยังไม่รายงาน · แตะเส้นหรือชื่อรถเพื่อเปิดตารางเดินรถของคันนั้น</p>`;
  if ($("lvAt")) $("lvAt").textContent = `อัปเดต ${nowHM()} น. · รีเฟรชเองทุก 1 นาที`;
  el.querySelectorAll("[data-lv]").forEach((b) => (b.onclick = () => { TRIP.vid = b.dataset.lv; TRIP.date = today(); location.hash = "#trip"; }));
  window.onresize = () => { if ($("liveChart") && Math.abs(($("liveChart").clientWidth || 0) - W) > 40) liveTrips(); };
}
window.liveTrips = liveTrips;

/* passenger statistics for the monthly report */
const SLOT = (hm) => { const m = minsOf(hm); return m <= minsOf("08:40") ? "am" : m >= minsOf("17:00") ? "pm" : "off"; };
async function paxStats(a, b) {
  const [S, L] = await Promise.all([qAll(() => sb.from("trip_stops").select("*").gte("work_date", a).lte("work_date", b)).catch(() => null), tlAll(() => sb.from("trip_logs").select("id,vehicle_id,work_date,scheduled_time,origin,queue_code").gte("work_date", a).lte("work_date", b))]);
  if (!S) return null;
  const LG = Object.fromEntries(L.map((l) => [l.id, l])), code = (id) => vcode(id);
  const byStopCar = {}, byDayDir = {}, byDay = {}, byStop = {}, bySlot = { am: 0, off: 0, pm: 0 }, byTime = {}, byCar = {};
  S.forEach((s) => {
    const l = LG[s.trip_log_id]; if (!l) return; const c = code(s.vehicle_id), t = String(l.scheduled_time).slice(0, 5), dir = isSirirajTrip(l) ? "R2" : l.origin === ORIGIN.C ? "CC" : "LOT";
    byDay[s.work_date] = byDay[s.work_date] || {}; byDayDir[s.work_date] = byDayDir[s.work_date] || {}; byDayDir[s.work_date][dir] = (byDayDir[s.work_date][dir] || 0) + s.board; byDay[s.work_date][c] = (byDay[s.work_date][c] || 0) + s.board;
    const k = dir + "|" + s.stop; byStop[k] = (byStop[k] || 0) + s.board; const ty = dObj(s.work_date).getDay() % 6 === 0 || (typeof HOLIDAYS !== "undefined" && HOLIDAYS[s.work_date]) ? "hol" : "wd"; const z = (byStopCar[k] = byStopCar[k] || { wd: 0, hol: 0 }); z[c] = (z[c] || 0) + s.board; z[ty] += s.board;
    if (dir !== "R2") { bySlot[SLOT(t)] += s.board; byTime[t] = byTime[t] || {}; byTime[t][c] = (byTime[t][c] || 0) + s.board; }
    byCar[c] = (byCar[c] || 0) + s.board;
  });
  return { byDay, byDayDir, byStop, byStopCar, bySlot, byTime, byCar, total: Object.values(byCar).reduce((x, y) => x + y, 0), n: S.length };
}
const STOP_ORD = ["CC|" + P_CC, "CC|" + P_B2, "CC|" + P_B1, "LOT|" + P_LOT, "LOT|" + P_B2, "LOT|" + P_B1, ...[...new Set([...R2_STOPS[1], ...R2_STOPS[2]])].map((x) => "R2|" + x)];
const stopOrder = (o) => Object.entries(o).filter(([, n]) => n > 0).sort((x, y) => { const a = STOP_ORD.indexOf(x[0]), b = STOP_ORD.indexOf(y[0]); return (a < 0 ? 99 : a) - (b < 0 ? 99 : b); });
window.paxStats = paxStats;

/* ---------- clock in / clock out (เวลาเข้า-ออกงาน + เลขไมล์ + แบต) on the driver home ---------- */
let SHIFT = null;
async function shiftCard() {
  if (role() !== "DRIVER" || !ME.employee) return "";
  const st = ME.schedule?.status; if (st === "off" || st === "holiday" || st === "leave") return "";
  const r = await q(sb.from("work_shifts").select("*").eq("work_date", ME.date).eq("employee_id", ME.employee.id)).catch(() => null);
  if (r === null) return "";
  SHIFT = r[0] || null;
  const t = (x) => (x ? tHM(x) : "");
  if (!SHIFT?.clock_in) return `<button class="btn block pri" id="shIn" style="margin-top:12px;min-height:54px">🕒 ลงเวลาเข้างาน · เลขไมล์ · แบตเตอรี่</button>`;
  if (!SHIFT.clock_out) return `<section class="card" style="margin-top:12px"><div class="row1"><b>เข้างาน ${t(SHIFT.clock_in)} น.</b><span class="pill ok">กำลังทำงาน</span></div><p class="sm" style="margin:4px 0 8px">ไมล์เริ่ม ${SHIFT.odo_start ?? "–"} · แบต ${SHIFT.soc_start ?? "–"}%</p><button class="btn block" id="shOut">ลงเวลาออกงาน · ไมล์กลับ · แบตกลับ</button></section>`;
  const km = SHIFT.odo_end != null && SHIFT.odo_start != null ? SHIFT.odo_end - SHIFT.odo_start : null;
  return `<p class="notice ok" style="margin-top:12px">วันนี้ เข้า ${t(SHIFT.clock_in)} · ออก ${t(SHIFT.clock_out)} น.${km != null ? ` · ${km} กม.` : ""} · <a href="#pdf" id="shCert">ใบรับรองเวลา</a></p>`;
}
function bindShift() {
  if ($("shIn")) $("shIn").onclick = () => shiftForm("in");
  if ($("shOut")) $("shOut").onclick = () => shiftForm("out");
  if ($("shCert")) $("shCert").onclick = () => { window.pdfDocWant = "cert"; };
}
async function shiftForm(kind) {
  const vs = myVehicles(), vid = vs[0]?.id || null;
  let pre = { odo: "", soc: "" };
  if (kind === "in" && vid) { const ins = await q(sb.from("inspections").select("soc,odometer,inspected_at").eq("vehicle_id", vid).gte("inspected_at", ME.date + "T00:00:00+07:00").order("inspected_at", { ascending: false }).limit(1)).catch(() => []); if (ins[0]) pre = { odo: ins[0].odometer ?? "", soc: ins[0].soc ?? "" }; }
  const s = $("sheet");
  s.innerHTML = `<div class="in"><div class="sh"><b>${kind === "in" ? "ลงเวลาเข้างาน" : "ลงเวลาออกงาน"} · ${nowHM()} น.</b><button class="lnk" id="shX">ปิด</button></div>
    <p class="sm" style="margin:0 0 8px">${vs[0] ? vs[0].code + " · " : ""}${bk(ME.date)} · เวลาบันทึกตามเวลาที่กด</p>
    <div class="grid"><div class="fld"><label for="fOdo">เลขไมล์${kind === "in" ? "เริ่ม" : "กลับ"} (กม.)</label><input id="fOdo" type="number" inputmode="decimal" value="${pre.odo}"></div>
    <div class="fld"><label for="fSoc">แบตเตอรี่${kind === "in" ? "เริ่ม" : "กลับ"} (%)</label><input id="fSoc" type="number" inputmode="numeric" min="0" max="100" value="${pre.soc}"></div></div>
    ${kind === "out" ? `<div class="fld" style="margin-top:8px"><label for="fNote">หมายเหตุ (ถ้ามี)</label><input id="fNote" placeholder="เช่น ลิฟท์ยกวีลแชร์มีเสียง"></div>` : ""}
    <button class="btn block pri" id="fOk" style="margin-top:10px;min-height:52px">บันทึก</button></div>`;
  s.hidden = false; $("shX").onclick = () => (s.hidden = true);
  $("fOk").onclick = async () => {
    const odo = $("fOdo").value === "" ? null : Number($("fOdo").value), soc = $("fSoc").value === "" ? null : Number($("fSoc").value);
    if (soc != null && (soc < 0 || soc > 100)) { toast("แบตเตอรี่ต้องอยู่ระหว่าง 0–100%"); return; }
    if (kind === "out" && odo != null && SHIFT?.odo_start != null && odo < SHIFT.odo_start) { toast("เลขไมล์กลับน้อยกว่าเลขไมล์เริ่ม ตรวจสอบอีกครั้ง"); return; }
    const row = kind === "in" ? { work_date: ME.date, employee_id: ME.employee.id, vehicle_id: vid, clock_in: new Date().toISOString(), odo_start: odo, soc_start: soc }
      : { work_date: ME.date, employee_id: ME.employee.id, vehicle_id: SHIFT?.vehicle_id || vid, clock_in: SHIFT?.clock_in || null, odo_start: SHIFT?.odo_start ?? null, soc_start: SHIFT?.soc_start ?? null, clock_out: new Date().toISOString(), odo_end: odo, soc_end: soc, note: ($("fNote")?.value || "").trim() || null };
    row.updated_at = new Date().toISOString();
    try { await q(sb.from("work_shifts").upsert(row, { onConflict: "work_date,employee_id" })); s.hidden = true; toast(kind === "in" ? "ลงเวลาเข้างานแล้ว" : "ลงเวลาออกงานแล้ว"); home(); }
    catch (e) { toast("บันทึกไม่สำเร็จ: " + errMsg(e)); }
  };
}
window.shiftCard = shiftCard; window.bindShift = bindShift;

window.tripPage = tripPage;
window.tripReport = tripReport;

/* ===== queues adjusted by the manager (queue_patterns in the database) =====
   Built-in TRIP_PAT stays the reference; codes made on "ปรับตารางเดินรถ" (e.g. ว730-3) are loaded at start. */
const ORIGIN_K = Object.fromEntries(Object.entries(ORIGIN).map(([k, v]) => [v, k]));
async function loadQueuePatterns() {
  try {
    const rows = await q(sb.from("queue_patterns").select("queue_code,trip_no,dep_time,origin").order("queue_code").order("trip_no"));
    const by = {}; rows.forEach((r) => (by[r.queue_code] = by[r.queue_code] || []).push(String(r.dep_time).slice(0, 5) + (ORIGIN_K[r.origin] || "C")));
    Object.entries(by).forEach(([c, l]) => { if (!TRIP_PAT[c]) TRIP_PAT[c] = l.join(" "); });
  } catch (e) { /* offline or table missing: built-in queues still work */ }
}
window.loadQueuePatterns = loadQueuePatterns;

/* ===== ปรับตารางเดินรถตามช่วงวันที่ (manager) =====
   bus + date range + which current queue(s) to replace + trips (from a base queue: cut / add / change time) → set_queue_range */
let QA = { mode: "day", day: null, vid: null, a: null, b: null, base: null, trips: null, rep: null };
/* ---------- วิ่ง / จอด รายวัน (ผู้จัดการ 31 ธ.ค. 2569) · RPC set_bus_day ---------- */
const qaModeBar = () => `<div class="swseg" style="margin-top:12px"><button id="qmDay" class="${QA.mode !== "range" ? "on" : ""}">วิ่ง / จอด รายวัน</button><button id="qmRange" class="${QA.mode === "range" ? "on" : ""}">ปรับเวลา/เที่ยว ตามช่วงวันที่</button></div>`;
const bindQaMode = () => { $("qmDay").onclick = () => { QA.mode = "day"; queuePage(); }; $("qmRange").onclick = () => { QA.mode = "range"; queuePage(); }; };
async function busDayPage() {
  if (!QA.day || QA.day < today()) QA.day = today();
  const d = QA.day, x = dObj(d), hol = x.getDay() % 6 === 0 || !!(typeof HOLIDAYS !== "undefined" && HOLIDAYS[d]);
  const [vq, ws, emps, logs] = await Promise.all([
    q(sb.from("vehicle_queue").select("vehicle_id,queue_code,first_time,first_origin,planned_trips").eq("work_date", d)),
    q(sb.from("work_schedules").select("employee_id,status,vehicle_id,queue_code").eq("work_date", d)),
    q(sb.from("employees").select("id,full_name,kind,code").in("kind", ["regular", "relief", "spare"]).order("code")),
    tl(sb.from("trip_logs").select("vehicle_id").eq("work_date", d)).catch(() => []),
  ]);
  const nm = (id) => (emps.find((e) => e.id === id) || {}).full_name || "";
  const cards = VEH.map((v) => {
    const r = vq.find((z) => z.vehicle_id === v.id), w = ws.find((z) => z.vehicle_id === v.id && z.status === "work"), nl = logs.filter((l) => l.vehicle_id === v.id).length;
    const dup = r && vq.some((z) => z.vehicle_id !== v.id && z.queue_code === r.queue_code);
    return `<section class="card bd-c ${r ? "run" : "park"}" style="--c:${COLOR[v.code] || "#1a64ff"}"><div class="row1"><b>${v.code}</b><span class="bd-st">${r ? "วิ่ง" : "จอด"}</span></div>
      <p class="sm" style="margin:4px 0 0">${r ? `คิว <b>${esc(r.queue_code)}</b> · ${r.planned_trips || "?"} เที่ยว · รอบแรก ${String(r.first_time || "").slice(0, 5)} ${esc(r.first_origin || "")}${dup ? ` <span class="bd-w">คิวซ้ำ</span>` : ""}` : "ไม่มีรอบวิ่ง"}</p>
      <p class="sm" style="margin:2px 0 8px">คนขับ: ${w ? esc(nm(w.employee_id)) : r ? `<span class="bd-w">ยังไม่มีคนขับ</span>` : "–"}${nl ? ` · บันทึกแล้ว ${nl} รอบ` : ""}</p>
      <div class="bd-act">${r ? `<button class="btn sm" data-run="${v.id}">เปลี่ยนคิว</button><button class="btn sm" data-park="${v.id}" ${nl ? "disabled title=\"มีการบันทึกรอบแล้ว\"" : ""}>จอด</button>` : `<button class="btn sm pri" data-run="${v.id}">ให้วิ่ง</button>`}</div></section>`;
  }).join("");
  main().innerHTML = `${qaModeBar()}<div class="wk"><button id="bdPrev" aria-label="วันก่อน" ${d <= today() ? "disabled" : ""}>‹</button><div>${bkLong ? bkLong(d) : bk(d)}<small>${hol ? "วันหยุด · ปกติใช้คิว สว/สร/สศ" : "วันทำการ"} · เลือกได้ตั้งแต่วันนี้</small></div><button id="bdNext" aria-label="วันถัดไป">›</button></div>
    <div class="fld"><label for="bdDate">วันที่</label><input type="date" id="bdDate" min="${today()}" value="${d}"></div>
    <div class="bd-grid">${cards}</div>
    <p class="sm" style="margin-top:10px">จอด = ลบคิวของรถวันนั้น คนขับที่จัดไว้กับรถคันนั้นเป็น "สำรอง" · ให้วิ่ง/เปลี่ยนคิว = คนขับของรถคันนั้นใช้คิวใหม่ ถ้ายังไม่มีคนขับเลือกจากคนที่ว่างได้ · ระบบแสดงผลให้ตรวจก่อนบันทึกทุกครั้ง</p>`;
  bindQaMode();
  const go = (n) => { const t = dObj(QA.day); t.setDate(t.getDate() + n); QA.day = iso(t) < today() ? today() : iso(t); busDayPage(); };
  $("bdPrev").onclick = () => go(-1); $("bdNext").onclick = () => go(1);
  $("bdDate").onchange = (e) => { if (e.target.value) { QA.day = e.target.value; busDayPage(); } };
  const free = emps.filter((e) => { const w = ws.find((z) => z.employee_id === e.id); return !w || w.status === "standby"; });
  main().querySelectorAll("[data-park]").forEach((b) => (b.onclick = () => busDaySheet(b.dataset.park, null, null)));
  main().querySelectorAll("[data-run]").forEach((b) => (b.onclick = () => {
    const v = VEH.find((z) => z.id === b.dataset.run), r = vq.find((z) => z.vehicle_id === v.id), hasDrv = ws.some((z) => z.vehicle_id === v.id && z.status === "work");
    const codes = Object.keys(TRIP_PAT).sort((p, q2) => (hol ? -1 : 1) * ((/^ส/.test(p) ? 1 : 0) - (/^ส/.test(q2) ? 1 : 0)) || p.localeCompare(q2, "th"));
    const s = $("sheet");
    s.innerHTML = `<div class="in"><div class="sh"><b>${v.code} · ${bk(d)} · ${r ? "เปลี่ยนคิว" : "ให้วิ่ง"}</b><button class="lnk" id="shX">ปิด</button></div>
      <div class="fld"><label for="bdQ">คิว</label><select id="bdQ">${codes.map((c, i, A) => `<option ${(r ? r.queue_code === c : c === (A.find((k) => !vq.some((z) => z.queue_code === k)) || A[0])) ? "selected" : ""} value="${esc(c)}">${esc(c)} · ${tripsOf(c).length} เที่ยว · ${tripsOf(c)[0] ? tripsOf(c)[0].time + " " + esc(tripsOf(c)[0].origin) : ""}${vq.some((z) => z.queue_code === c && z.vehicle_id !== v.id) ? " (มีคันอื่นใช้แล้ว)" : ""}</option>`).join("")}</select></div>
      ${hasDrv ? "" : `<div class="fld"><label for="bdD">คนขับ (คนที่ว่างวันนั้น)</label><select id="bdD"><option value="">– ยังไม่กำหนด –</option>${free.map((e) => `<option value="${e.id}">${esc(e.full_name)}</option>`).join("")}</select></div>`}
      <button class="btn pri block" id="bdChk" style="margin-top:10px">ตรวจก่อนบันทึก</button></div>`;
    s.hidden = false; $("shX").onclick = () => (s.hidden = true);
    $("bdChk").onclick = () => busDaySheet(v.id, $("bdQ").value, $("bdD") ? $("bdD").value || null : null);
  }));
}
async function busDaySheet(vid, queue, driver) {
  const v = VEH.find((z) => z.id === vid), s = $("sheet"), args = { p_date: QA.day, p_vehicle: vid, p_queue: queue, p_driver: driver };
  s.innerHTML = `<div class="in"><p class="sm"><span class="spin"></span> กำลังตรวจ…</p></div>`; s.hidden = false;
  try {
    const { data: r, error } = await sb.rpc("set_bus_day", { ...args, p_dry: true }); if (error) throw error;
    const lines = r.action === "park"
      ? [`<b>${r.bus}</b> จอด${r.from ? ` (เลิกใช้คิว ${esc(r.from)})` : ""}`, r.driver ? `${esc(r.driver)} → สำรอง` : "ไม่มีคนขับที่ต้องย้าย"]
      : [`<b>${r.bus}</b> วิ่งคิว <b>${esc(r.to)}</b>${r.from && r.from !== r.to ? ` (เดิม ${esc(r.from)})` : r.from ? "" : " (เดิมจอด)"}`, `${r.trips} เที่ยว · รอบแรก ${r.first} ${esc(r.origin || "")}`, r.driver ? `คนขับ: ${esc(r.driver)}` : "ยังไม่มีคนขับ"];
    s.innerHTML = `<div class="in"><div class="sh"><b>ยืนยัน · ${bk(QA.day)}</b><button class="lnk" id="shX">ปิด</button></div>
      <div class="bd-sum">${lines.map((l) => `<p>${l}</p>`).join("")}</div>
      ${(r.warn || []).map((w) => `<p class="notice" style="margin-top:8px">⚠️ ${esc(w)}</p>`).join("")}
      <p class="err" id="bdErr" hidden></p><button class="btn pri block" id="bdOk" style="margin-top:10px">บันทึก</button></div>`;
    $("shX").onclick = () => (s.hidden = true);
    $("bdOk").onclick = async (e) => { e.currentTarget.disabled = true;
      const { error: er } = await sb.rpc("set_bus_day", { ...args, p_dry: false });
      if (er) { $("bdErr").textContent = errMsg(er); $("bdErr").hidden = false; e.currentTarget.disabled = false; return; }
      s.hidden = true; toast("บันทึกแล้ว"); busDayPage(); };
  } catch (e) { s.innerHTML = `<div class="in"><div class="sh"><b>${v ? v.code : ""}</b><button class="lnk" id="shX">ปิด</button></div><p class="err">${esc(errMsg(e))}</p></div>`; $("shX").onclick = () => (s.hidden = true); }
}

async function queuePage() {
  if (QA.mode !== "range") return busDayPage();
  if (!QA.vid) { const v = VEH.find((x) => x.code === "STC-02") || VEH[0]; QA.vid = v && v.id; }
  if (!QA.a || QA.a < today()) QA.a = today();
  if (!QA.b || QA.b < QA.a) { const x = dObj(QA.a); x.setDate(x.getDate() + 6); QA.b = iso(x); }
  const rows = await q(sb.from("vehicle_queue").select("work_date,queue_code").eq("vehicle_id", QA.vid).gte("work_date", QA.a).lte("work_date", QA.b).order("work_date"));
  const cnt = {}; rows.forEach((r) => (cnt[r.queue_code] = cnt[r.queue_code] || []).push(r.work_date));
  const codes = Object.keys(cnt).sort((x, y) => cnt[y].length - cnt[x].length);
  if (!QA.rep || !QA.rep.every((c) => cnt[c])) QA.rep = codes.slice(0, 1);
  if (!QA.base || !TRIP_PAT[QA.base]) { QA.base = QA.rep[0] || Object.keys(TRIP_PAT)[0]; QA.trips = null; }
  if (!QA.trips) QA.trips = tripsOf(QA.base).map((t) => ({ t: t.time, o: ORIGIN_K[t.origin] || "C" }));
  const nDays = (QA.rep || []).reduce((s, c) => s + (cnt[c] ? cnt[c].length : 0), 0);
  const daysTxt = (l) => l.length > 6 ? `${bk(l[0])} – ${bk(l[l.length - 1])}` : l.map((d) => `${DOW[dObj(d).getDay()]} ${dObj(d).getDate()}`).join(", ");
  const baseL = tripsOf(QA.base).map((t) => t.time), cur = QA.trips.map((x) => x.t), cut = baseL.filter((t) => !cur.includes(t)), add = cur.filter((t) => !baseL.includes(t));
  const OPT = [["C", "ศูนย์วัฒนธรรมฯ"], ["R", "สถานี รฟม."], ["HQ", "รฟม. สนญ."], ["MRT", "MRT อิสรภาพ"]];
  main().innerHTML = `${qaModeBar()}<p class="sm" style="margin:12px 0 0">เปลี่ยนคิวของรถ หรือ ตัด/เพิ่ม/เปลี่ยนเวลาเที่ยว ตามช่วงวันที่ · มีผลกับรายงานรอบเดินรถ, Manager Agent และหน้าคนขับ · วันที่ผ่านมาแล้วไม่เปลี่ยน</p>
   <h2>1. รถ และช่วงวันที่</h2>
   <div class="qa-bus">${VEH.map((v) => `<button data-v="${v.id}" class="${v.id === QA.vid ? "on" : ""}" style="--c:${COLOR[v.code] || "#1a64ff"}">${v.code}</button>`).join("")}</div>
   <div class="grid" style="margin-top:8px"><div class="fld"><label for="qaA">วันเริ่มต้น</label><input id="qaA" type="date" min="${today()}" value="${QA.a}"></div><div class="fld"><label for="qaB">วันสุดท้าย</label><input id="qaB" type="date" min="${QA.a}" value="${QA.b}"></div></div>
   <h2>2. คิวเดิมที่จะเปลี่ยน <small class="sm">(ในช่วงนี้รถใช้คิวต่อไปนี้)</small></h2>
   ${codes.length ? `<div class="list">${codes.map((c) => `<label class="qa-q"><input type="checkbox" data-rep="${esc(c)}" ${QA.rep.includes(c) ? "checked" : ""}><span><b>${esc(c)}</b> · ${tripsOf(c).length || "?"} เที่ยว<br><small>${cnt[c].length} วัน: ${daysTxt(cnt[c])}</small></span></label>`).join("")}</div>
     <p class="sm" style="margin:6px 0 0">วันที่ใช้คิวอื่น (เช่น เสาร์–อาทิตย์) หรือรถจอด จะไม่ถูกเปลี่ยน</p>` : `<div class="empty"><b>ไม่มีคิวของรถคันนี้ในช่วงนี้</b>รถจอดหรือยังไม่ได้จัดตาราง</div>`}
   <h2>3. เที่ยวที่จะวิ่ง</h2>
   <div class="fld"><label for="qaBase">เริ่มจากคิว</label><select id="qaBase">${Object.keys(TRIP_PAT).map((c) => `<option ${c === QA.base ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div>
   <div class="qa-trips">${QA.trips.map((x, i) => `<div class="qa-t"><span class="num">${i + 1}</span><input type="time" data-t="${i}" value="${x.t}"><select data-o="${i}">${OPT.map(([k, l]) => `<option value="${k}" ${x.o === k ? "selected" : ""}>${l}</option>`).join("")}</select><button class="lnk" data-x="${i}" aria-label="ตัดเที่ยวนี้">✕ ตัด</button></div>`).join("")}</div>
   <button class="btn block" id="qaAdd" style="margin-top:6px">+ เพิ่มเที่ยว</button>
   <p class="notice" style="margin-top:10px">${QA.trips.length} เที่ยว · รอบแรก ${QA.trips[0] ? QA.trips[0].t : "–"}${cut.length ? ` · <b>ตัด</b> ${cut.join(", ")}` : ""}${add.length ? ` · <b>เพิ่ม/เปลี่ยนเป็น</b> ${add.join(", ")}` : ""}${!cut.length && !add.length ? ` · เหมือนคิว ${esc(QA.base)}` : ""}</p>
   <p class="err" id="qaErr" hidden></p>
   <button class="btn pri block" id="qaGo" ${nDays ? "" : "disabled"}>ตรวจก่อนบันทึก (${nDays} วัน)</button>`;
  const re = () => queuePage(); bindQaMode();
  main().querySelectorAll("[data-v]").forEach((b) => (b.onclick = () => { QA.vid = b.dataset.v; QA.rep = null; QA.base = null; re(); }));
  $("qaA").onchange = (e) => { QA.a = e.target.value || today(); re(); };
  $("qaB").onchange = (e) => { QA.b = e.target.value; re(); };
  main().querySelectorAll("[data-rep]").forEach((c) => (c.onchange = () => { QA.rep = [...main().querySelectorAll("[data-rep]:checked")].map((x) => x.dataset.rep); re(); }));
  $("qaBase").onchange = (e) => { QA.base = e.target.value; QA.trips = null; re(); };
  const sort = () => QA.trips.sort((x, y) => x.t.localeCompare(y.t));
  main().querySelectorAll("[data-t]").forEach((el) => (el.onchange = () => { if (el.value) { QA.trips[+el.dataset.t].t = el.value; sort(); } re(); }));
  main().querySelectorAll("[data-o]").forEach((el) => (el.onchange = () => { QA.trips[+el.dataset.o].o = el.value; re(); }));
  main().querySelectorAll("[data-x]").forEach((el) => (el.onclick = () => { QA.trips.splice(+el.dataset.x, 1); re(); }));
  $("qaAdd").onclick = () => { const last = QA.trips[QA.trips.length - 1]; QA.trips.push({ t: last ? String(Math.min(23, +last.t.slice(0, 2) + 1)).padStart(2, "0") + ":00" : "07:30", o: last && last.o === "C" ? "R" : "C" }); sort(); re(); };
  $("qaGo").onclick = () => queueConfirm();
}
async function queueConfirm() {
  const err = $("qaErr"), b = $("qaGo"); err.hidden = true;
  const ts = QA.trips.map((x) => x.t); if (!ts.length) { err.textContent = "ต้องมีอย่างน้อย 1 เที่ยว"; err.hidden = false; return; }
  if (new Set(ts).size !== ts.length) { err.textContent = "มีเวลาออกซ้ำกัน"; err.hidden = false; return; }
  const args = { p_vehicle: QA.vid, p_from: QA.a, p_to: QA.b, p_replace: QA.rep, p_base: QA.base, p_trips: QA.trips };
  b.disabled = true; b.innerHTML = `<span class="spin"></span>กำลังตรวจ…`;
  let r; try { r = await q(sb.rpc("set_queue_range", { ...args, p_dry: true })); }
  catch (e) { const m = errMsg(e); err.textContent = /set_queue_range|function/.test(m) && !/[ก-๙]/.test(m) ? "ระบบปรับตารางเดินรถยังไม่เปิดใช้ (รอรัน SQL)" : m; err.hidden = false; b.disabled = false; b.textContent = "ตรวจก่อนบันทึก"; return; }
  b.disabled = false; b.textContent = "ตรวจก่อนบันทึก";
  const v = vById(QA.vid), s = $("sheet"), D = r.days || [], K = r.skipped || [];
  s.innerHTML = `<div class="in"><div class="sh"><b>ปรับตารางเดินรถ ${v ? v.code : ""}</b><button class="lnk" id="shX">ปิด</button></div>
    <p style="margin:0">คิวใหม่ <b>${esc(r.code)}</b>${r.is_new ? ` <span class="pill">สร้างใหม่</span>` : " (มีอยู่แล้ว)"} · ${r.trips} เที่ยว · รอบแรก ${r.first}</p>
    <p class="sm">${tripsOf(r.code).length ? "" : QA.trips.map((x) => x.t).join(" · ")}</p>
    <h2 style="margin-top:6px">เปลี่ยน ${D.length} วัน</h2><p class="sm" style="margin:0">${D.map((d) => `${DOW[dObj(d.date).getDay()]} ${bk(d.date)} (${esc(d.from)})`).join(" · ") || "–"}</p>
    ${K.length ? `<h2 style="margin-top:8px">ไม่เปลี่ยน ${K.length} วัน</h2><p class="sm" style="margin:0">${K.map((d) => `${DOW[dObj(d.date).getDay()]} ${bk(d.date)} ${d.code ? `(${esc(d.code)})` : "(รถจอด)"}`).join(" · ")}</p>` : ""}
    <p class="sm" style="margin-top:8px">ตารางงานของคนขับรถคันนี้ในวันดังกล่าวจะใช้คิวใหม่ด้วย</p>
    <p class="err" id="qaE2" hidden></p><button class="btn pri block" id="qaOk" ${D.length ? "" : "disabled"}>ยืนยันปรับตาราง ${D.length} วัน</button><button class="btn block" id="qaCx">ยกเลิก</button></div>`;
  s.hidden = false; $("shX").onclick = $("qaCx").onclick = () => (s.hidden = true);
  $("qaOk").onclick = async () => { const ok = $("qaOk"); ok.disabled = true; ok.innerHTML = `<span class="spin"></span>กำลังบันทึก…`;
    try { const x = await q(sb.rpc("set_queue_range", { ...args, p_dry: false })); if (x && x.code) TRIP_PAT[x.code] = TRIP_PAT[x.code] || QA.trips.map((t) => t.t + t.o).join(" ");
      s.hidden = true; toast(`ปรับตารางแล้ว · ${v ? v.code : ""} ใช้คิว ${x.code} ${D.length} วัน`); QA.rep = null; QA.base = null; queuePage(); }
    catch (e) { ok.disabled = false; ok.textContent = "ยืนยันปรับตาราง"; $("qaE2").textContent = errMsg(e); $("qaE2").hidden = false; } };
}
window.queuePage = queuePage;
