-- MRTA Shuttle EV · เมนู "รายงานประจำเดือน" (เล่มส่ง รฟม.) · 4 ธ.ค. 2569
-- รันใน Supabase SQL Editor ครั้งเดียว
-- เก็บข้อความที่ผู้จัดการพิมพ์ต่อเดือน (1.1, 2.1, 2.3, 2.4, 4) และรายการภาพแนบ (ไฟล์ภาพอยู่ใน bucket profiles/report/<ปี-เดือน>/...)
-- ตัวเลขผู้โดยสาร (2.2) และตารางปฏิบัติงาน (3) ไม่เก็บที่นี่ — คำนวณจากข้อมูลจริงทุกครั้งที่สร้างเล่ม
-- เห็น/แก้ได้เฉพาะผู้จัดการและแอดมิน

create table if not exists public.monthly_reports (
  month date primary key check (extract(day from month) = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.monthly_reports enable row level security;
drop policy if exists mr_read on public.monthly_reports;
create policy mr_read on public.monthly_reports for select to authenticated using (app.is_manager());
drop policy if exists mr_insert on public.monthly_reports;
create policy mr_insert on public.monthly_reports for insert to authenticated with check (app.is_manager());
drop policy if exists mr_update on public.monthly_reports;
create policy mr_update on public.monthly_reports for update to authenticated using (app.is_manager()) with check (app.is_manager());
revoke all on public.monthly_reports from anon;
grant select, insert, update on public.monthly_reports to authenticated;

-- ตรวจ: ควรได้ 1 แถว
select to_regclass('public.monthly_reports') as table_ready;
