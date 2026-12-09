-- APL Cargo LSMS — skema awal
-- Jalankan sekali di Supabase: SQL Editor → New query → tempel seluruh isi file → Run.

-- ============================================================
-- 1. Tipe
-- ============================================================
create type public.user_role as enum ('customer', 'warehouse', 'admin', 'super_admin');
create type public.resi_status as enum ('menunggu', 'diterima', 'bermasalah', 'repacked', 'dikirim');
create type public.shipment_stage as enum ('proses', 'selesai', 'dikirim');
create type public.ship_route as enum ('laut', 'udara');

-- ============================================================
-- 2. Tabel
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text not null default '',
  phone text unique,
  address text,
  city text,
  notify_received boolean not null default true,
  notify_ready boolean not null default true,
  notify_shipped boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.markings (
  code text primary key check (code ~ '^APL/[A-Z0-9]{2,8}$'),
  customer_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.shipments (
  id bigint generated always as identity primary key,
  marking_code text not null references public.markings (code) on update cascade on delete cascade,
  seq int not null,
  stage public.shipment_stage not null default 'proses',
  route public.ship_route,
  note text,
  started_by uuid references public.profiles (id),
  started_at timestamptz not null default now(),
  packed_by uuid references public.profiles (id),
  packed_at timestamptz,
  shipped_by uuid references public.profiles (id),
  shipped_at timestamptz,
  unique (marking_code, seq)
);

create table public.shipment_boxes (
  id bigint generated always as identity primary key,
  shipment_id bigint not null references public.shipments (id) on delete cascade,
  idx int not null,
  length_cm numeric(6, 1) not null check (length_cm > 0),
  width_cm numeric(6, 1) not null check (width_cm > 0),
  height_cm numeric(6, 1) not null check (height_cm > 0),
  weight_kg numeric(7, 2) not null check (weight_kg > 0),
  unique (shipment_id, idx)
);

create table public.resi (
  id bigint generated always as identity primary key,
  tracking_no text not null unique check (tracking_no ~ '^[A-Z0-9-]{6,30}$'),
  marking_code text not null references public.markings (code) on update cascade on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  item_name text,
  marketplace text,
  courier text,
  koli int not null default 1 check (koli between 1 and 99),
  status public.resi_status not null default 'menunggu',
  problem_note text,
  received_at timestamptz,
  received_by uuid references public.profiles (id),
  shipment_id bigint references public.shipments (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resi_marking_idx on public.resi (marking_code, status);
create index resi_customer_idx on public.resi (customer_id, created_at desc);

create table public.resi_status_log (
  id bigint generated always as identity primary key,
  resi_id bigint not null references public.resi (id) on delete cascade,
  from_status public.resi_status,
  to_status public.resi_status not null,
  note text,
  by_user uuid references public.profiles (id),
  at timestamptz not null default now()
);
create index resi_status_log_resi_idx on public.resi_status_log (resi_id, at);

create table public.scan_events (
  id bigint generated always as identity primary key,
  tracking_no text not null,
  result text not null check (result in ('ok', 'dup', 'unk')),
  resi_id bigint references public.resi (id) on delete set null,
  marking_code text,
  note text,
  scanned_by uuid references public.profiles (id),
  scanned_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index scan_events_at_idx on public.scan_events (scanned_at desc);

create table public.unknown_packages (
  id bigint generated always as identity primary key,
  tracking_no text not null unique,
  courier text,
  koli int not null default 1,
  label_marking text,
  rack text,
  note text,
  recorded_by uuid references public.profiles (id),
  recorded_at timestamptz not null default now(),
  resolved_resi_id bigint references public.resi (id) on delete set null,
  resolved_marking text,
  resolved_how text check (resolved_how in ('auto', 'admin')),
  resolved_by uuid references public.profiles (id),
  resolved_at timestamptz
);

create table public.announcements (
  id bigint generated always as identity primary key,
  body text not null check (length(trim(body)) > 0),
  show_until date not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

-- ============================================================
-- 3. Fungsi bantu peran
-- ============================================================
create or replace function public.my_role() returns public.user_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('warehouse', 'admin', 'super_admin'), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('admin', 'super_admin'), false)
$$;

create or replace function public.require_role(roles public.user_role[]) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() is null or not (public.my_role() = any (roles)) then
    raise exception 'Tidak punya akses' using errcode = '42501';
  end if;
end $$;

-- ============================================================
-- 4. Pendaftaran: profil + marking dibuat otomatis dari data daftar
-- ============================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m text := upper(trim(coalesce(new.raw_user_meta_data ->> 'marking', '')));
begin
  insert into public.profiles (id, role, full_name, phone, address, city)
  values (
    new.id,
    'customer', -- peran lain hanya diberi Super Admin lewat fungsi admin-users
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    nullif(new.raw_user_meta_data ->> 'address', ''),
    nullif(new.raw_user_meta_data ->> 'city', '')
  );
  if m <> '' then
    insert into public.markings (code, customer_id) values (m, new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cek ketersediaan marking saat daftar (boleh dipanggil sebelum login)
create or replace function public.marking_available(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select upper(trim(p_code)) ~ '^APL/[A-Z0-9]{2,8}$'
     and not exists (select 1 from public.markings where code = upper(trim(p_code)))
$$;

-- Customer tidak boleh mengubah peran / status aktif dirinya sendiri
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and public.my_role() is distinct from 'super_admin'
     and (new.role is distinct from old.role or new.active is distinct from old.active) then
    raise exception 'Peran dan status akun hanya bisa diubah Super Admin' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ============================================================
-- 5. Resi: log status, updated_at, cocok otomatis dengan paket tak dikenal
-- ============================================================
create or replace function public.resi_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.tracking_no := upper(regexp_replace(new.tracking_no, '\s', '', 'g'));
  new.updated_at := now();
  if current_setting('app.system_write', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    -- customer hanya boleh membuat resi miliknya dengan status menunggu
    if not public.is_staff() then
      new.customer_id := auth.uid();
      select code into new.marking_code from public.markings where customer_id = auth.uid();
      if new.marking_code is null then raise exception 'Akun belum punya marking'; end if;
      new.status := 'menunggu';
      new.received_at := null; new.shipment_id := null; new.problem_note := null;
    end if;
  elsif not public.is_staff() then
    -- customer hanya boleh mengubah data dasar selama resi masih menunggu
    if old.status <> 'menunggu' then raise exception 'Resi sudah diterima gudang, hubungi admin'; end if;
    new.status := old.status; new.marking_code := old.marking_code; new.customer_id := old.customer_id;
    new.received_at := old.received_at; new.shipment_id := old.shipment_id; new.problem_note := old.problem_note;
  end if;
  return new;
end $$;
create trigger resi_before_write before insert or update on public.resi
  for each row execute function public.resi_before_write();

create or replace function public.resi_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare u public.unknown_packages;
begin
  if tg_op = 'INSERT' then
    insert into public.resi_status_log (resi_id, to_status, by_user) values (new.id, new.status, auth.uid());
    -- paket sudah lebih dulu tiba di gudang sebagai "tak dikenal"
    select * into u from public.unknown_packages where tracking_no = new.tracking_no and resolved_at is null;
    if found and new.status = 'menunggu' then
      perform set_config('app.system_write', '1', true);
      update public.resi set status = 'diterima', received_at = u.recorded_at, received_by = u.recorded_by,
        koli = greatest(new.koli, u.koli) where id = new.id;
      update public.unknown_packages set resolved_resi_id = new.id, resolved_marking = new.marking_code,
        resolved_how = 'auto', resolved_at = now() where id = u.id;
      perform set_config('app.system_write', '0', true);
    end if;
  elsif new.status is distinct from old.status then
    insert into public.resi_status_log (resi_id, from_status, to_status, note, by_user)
    values (new.id, old.status, new.status, new.problem_note, auth.uid());
  end if;
  return null;
end $$;
create trigger resi_after_write after insert or update on public.resi
  for each row execute function public.resi_after_write();

-- ============================================================
-- 6. Rekap per marking (resi yang belum masuk kiriman)
-- ============================================================
create or replace view public.v_marking_summary with (security_invoker = true) as
select
  m.code,
  m.customer_id,
  p.full_name,
  p.phone,
  p.city,
  count(r.id) filter (where r.shipment_id is null) as total,
  count(r.id) filter (where r.shipment_id is null and r.status in ('diterima', 'bermasalah')) as received,
  count(r.id) filter (where r.shipment_id is null and r.status = 'menunggu') as waiting,
  count(r.id) filter (where r.shipment_id is null and r.status = 'bermasalah') as problem,
  max(r.received_at) filter (where r.shipment_id is null) as last_scan,
  exists (select 1 from public.shipments s where s.marking_code = m.code and s.stage = 'proses') as packing
from public.markings m
join public.profiles p on p.id = m.customer_id
left join public.resi r on r.marking_code = m.code
group by m.code, m.customer_id, p.full_name, p.phone, p.city;

-- ============================================================
-- 7. Fungsi gudang
-- ============================================================
create or replace function public.scan_package(p_tracking text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t text := upper(regexp_replace(coalesce(p_tracking, ''), '\s', '', 'g'));
  r public.resi; prev public.scan_events; s_id bigint; summ record; who text;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  if t = '' then raise exception 'Nomor resi kosong'; end if;
  select * into r from public.resi where tracking_no = t;
  if found then
    select full_name into who from public.profiles where id = r.customer_id;
    if r.status = 'menunggu' then
      update public.resi set status = 'diterima', received_at = now(), received_by = auth.uid() where id = r.id;
      insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by)
        values (t, 'ok', r.id, r.marking_code, auth.uid()) returning id into s_id;
      select total, received into summ from public.v_marking_summary where code = r.marking_code;
      return jsonb_build_object('result', 'ok', 'scan_id', s_id, 'tracking_no', t, 'marking', r.marking_code,
        'customer', who, 'item', r.item_name, 'koli', r.koli, 'received', summ.received, 'total', summ.total);
    end if;
    select * into prev from public.scan_events where resi_id = r.id and result = 'ok' and cancelled_at is null order by scanned_at limit 1;
    insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by)
      values (t, 'dup', r.id, r.marking_code, auth.uid()) returning id into s_id;
    select total, received into summ from public.v_marking_summary where code = r.marking_code;
    return jsonb_build_object('result', 'dup', 'scan_id', s_id, 'tracking_no', t, 'marking', r.marking_code,
      'customer', who, 'item', r.item_name, 'first_at', coalesce(prev.scanned_at, r.received_at),
      'received', summ.received, 'total', summ.total);
  end if;
  if exists (select 1 from public.unknown_packages where tracking_no = t and resolved_at is null) then
    insert into public.scan_events (tracking_no, result, scanned_by, note) values (t, 'dup', auth.uid(), 'sudah tercatat tak dikenal')
      returning id into s_id;
    return jsonb_build_object('result', 'dup', 'scan_id', s_id, 'tracking_no', t, 'marking', null, 'unknown', true);
  end if;
  insert into public.scan_events (tracking_no, result, scanned_by) values (t, 'unk', auth.uid()) returning id into s_id;
  return jsonb_build_object('result', 'unk', 'scan_id', s_id, 'tracking_no', t);
end $$;

create or replace function public.cancel_scan(p_scan_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare e public.scan_events;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into e from public.scan_events where id = p_scan_id and cancelled_at is null;
  if not found then raise exception 'Scan tidak ditemukan'; end if;
  if e.result = 'ok' then
    update public.resi set status = 'menunggu', received_at = null, received_by = null
      where id = e.resi_id and status = 'diterima' and shipment_id is null;
    if not found then raise exception 'Resi sudah diproses lebih lanjut, tidak bisa dibatalkan'; end if;
  end if;
  update public.scan_events set cancelled_at = now() where id = p_scan_id;
end $$;

create or replace function public.record_unknown(p_tracking text, p_courier text, p_koli int, p_label text, p_rack text, p_note text)
returns bigint
language plpgsql security definer set search_path = public as $$
declare t text := upper(regexp_replace(coalesce(p_tracking, ''), '\s', '', 'g')); new_id bigint;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  if t = '' then raise exception 'Nomor resi kosong'; end if;
  if exists (select 1 from public.resi where tracking_no = t) then
    raise exception 'Resi ini sudah diinput customer. Scan ulang dari menu Scan.';
  end if;
  insert into public.unknown_packages (tracking_no, courier, koli, label_marking, rack, note, recorded_by)
  values (t, nullif(trim(p_courier), ''), greatest(coalesce(p_koli, 1), 1), nullif(trim(p_label), ''), nullif(trim(p_rack), ''), nullif(trim(p_note), ''), auth.uid())
  on conflict (tracking_no) do update set rack = excluded.rack, note = excluded.note
  returning id into new_id;
  return new_id;
end $$;

create or replace function public.start_repack(p_marking text, p_force boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare s_id bigint; n int; waiting int;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select id into s_id from public.shipments where marking_code = p_marking and stage = 'proses';
  if found then return s_id; end if;
  select count(*) into waiting from public.resi where marking_code = p_marking and shipment_id is null and status = 'menunggu';
  if waiting > 0 and not p_force then raise exception 'Masih ada % resi yang belum tiba', waiting; end if;
  select coalesce(max(seq), 0) + 1 into n from public.shipments where marking_code = p_marking;
  insert into public.shipments (marking_code, seq, started_by) values (p_marking, n, auth.uid()) returning id into s_id;
  update public.resi set shipment_id = s_id
    where marking_code = p_marking and shipment_id is null and status in ('diterima', 'bermasalah');
  if not found then raise exception 'Belum ada resi yang diterima di marking ini'; end if;
  return s_id;
end $$;

-- p_boxes: [{"l": 60, "w": 40, "h": 40, "kg": 14.2}, ...]
create or replace function public.save_repack(p_shipment_id bigint, p_boxes jsonb, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare b jsonb; i int := 0;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  if jsonb_array_length(coalesce(p_boxes, '[]'::jsonb)) = 0 then raise exception 'Isi minimal 1 kardus'; end if;
  if not exists (select 1 from public.shipments where id = p_shipment_id and stage in ('proses', 'selesai')) then
    raise exception 'Kiriman sudah dikirim, data kardus tidak bisa diubah';
  end if;
  delete from public.shipment_boxes where shipment_id = p_shipment_id;
  for b in select * from jsonb_array_elements(p_boxes) loop
    i := i + 1;
    insert into public.shipment_boxes (shipment_id, idx, length_cm, width_cm, height_cm, weight_kg)
    values (p_shipment_id, i, (b ->> 'l')::numeric, (b ->> 'w')::numeric, (b ->> 'h')::numeric, (b ->> 'kg')::numeric);
  end loop;
  update public.shipments set stage = 'selesai', packed_by = auth.uid(), packed_at = now(), note = nullif(trim(p_note), '')
    where id = p_shipment_id;
  update public.resi set status = 'repacked' where shipment_id = p_shipment_id and status <> 'repacked';
end $$;

-- ============================================================
-- 8. Fungsi admin
-- ============================================================
create or replace function public.match_unknown(p_unknown_id bigint, p_marking text) returns bigint
language plpgsql security definer set search_path = public as $$
declare u public.unknown_packages; cust uuid; new_id bigint;
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  select * into u from public.unknown_packages where id = p_unknown_id and resolved_at is null;
  if not found then raise exception 'Paket sudah dicocokkan'; end if;
  select customer_id into cust from public.markings where code = upper(p_marking);
  if cust is null then raise exception 'Marking tidak ditemukan'; end if;
  insert into public.resi (tracking_no, marking_code, customer_id, courier, koli, status, received_at, received_by, item_name)
  values (u.tracking_no, upper(p_marking), cust, u.courier, u.koli, 'diterima', u.recorded_at, u.recorded_by, 'Dicocokkan admin')
  returning id into new_id;
  update public.unknown_packages set resolved_resi_id = new_id, resolved_marking = upper(p_marking), resolved_how = 'admin',
    resolved_by = auth.uid(), resolved_at = now() where id = u.id;
  return new_id;
end $$;

create or replace function public.flag_problem(p_resi_id bigint, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  if coalesce(trim(p_note), '') = '' then raise exception 'Catatan untuk customer wajib diisi'; end if;
  update public.resi set status = 'bermasalah', problem_note = trim(p_note) where id = p_resi_id and status in ('menunggu', 'diterima', 'bermasalah');
  if not found then raise exception 'Status resi tidak bisa diubah'; end if;
end $$;

create or replace function public.resolve_problem(p_resi_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  update public.resi set status = case when received_at is null then 'menunggu' else 'diterima' end::public.resi_status, problem_note = null
    where id = p_resi_id and status = 'bermasalah';
end $$;

create or replace function public.set_route(p_shipment_id bigint, p_route public.ship_route) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  update public.shipments set route = p_route where id = p_shipment_id and stage <> 'dikirim';
end $$;

create or replace function public.mark_shipped(p_shipment_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  update public.shipments set stage = 'dikirim', shipped_by = auth.uid(), shipped_at = now()
    where id = p_shipment_id and stage = 'selesai' and route is not null;
  if not found then raise exception 'Pilih jalur kirim dan pastikan repack sudah selesai'; end if;
  update public.resi set status = 'dikirim' where shipment_id = p_shipment_id;
end $$;

create or replace function public.change_marking(p_old text, p_new text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  if not public.marking_available(p_new) then raise exception 'Marking tidak valid atau sudah dipakai'; end if;
  update public.markings set code = upper(trim(p_new)) where code = p_old;
end $$;

-- ============================================================
-- 9. Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.markings enable row level security;
alter table public.resi enable row level security;
alter table public.resi_status_log enable row level security;
alter table public.scan_events enable row level security;
alter table public.unknown_packages enable row level security;
alter table public.shipments enable row level security;
alter table public.shipment_boxes enable row level security;
alter table public.announcements enable row level security;

create policy "profil: baca milik sendiri atau staf" on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy "profil: ubah milik sendiri" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profil: super admin ubah semua" on public.profiles for update using (public.my_role() = 'super_admin');

create policy "marking: baca milik sendiri atau staf" on public.markings for select using (customer_id = auth.uid() or public.is_staff());

create policy "resi: baca milik sendiri atau staf" on public.resi for select using (customer_id = auth.uid() or public.is_staff());
create policy "resi: customer tambah" on public.resi for insert with check (customer_id = auth.uid() or public.is_admin());
create policy "resi: customer ubah selama menunggu" on public.resi for update using (customer_id = auth.uid() and status = 'menunggu');
create policy "resi: admin ubah" on public.resi for update using (public.is_admin());
create policy "resi: customer hapus selama menunggu" on public.resi for delete using (customer_id = auth.uid() and status = 'menunggu');
create policy "resi: admin hapus" on public.resi for delete using (public.is_admin());

create policy "log: baca" on public.resi_status_log for select
  using (public.is_staff() or exists (select 1 from public.resi r where r.id = resi_id and r.customer_id = auth.uid()));

create policy "scan: staf baca" on public.scan_events for select using (public.is_staff());
create policy "tak dikenal: staf baca" on public.unknown_packages for select using (public.is_staff());

create policy "kiriman: baca" on public.shipments for select
  using (public.is_staff() or exists (select 1 from public.markings m where m.code = marking_code and m.customer_id = auth.uid()));
create policy "kardus: baca" on public.shipment_boxes for select
  using (public.is_staff() or exists (select 1 from public.shipments s join public.markings m on m.code = s.marking_code
    where s.id = shipment_id and m.customer_id = auth.uid()));

create policy "info: semua user login baca" on public.announcements for select using (auth.uid() is not null);
create policy "info: admin tulis" on public.announcements for insert with check (public.is_admin());
create policy "info: admin ubah" on public.announcements for update using (public.is_admin());

-- Fungsi hanya untuk user login (kecuali cek marking saat daftar)
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function public.marking_available(text), public.my_role(), public.is_staff(), public.is_admin() to anon;

-- ============================================================
-- 10. Realtime: customer & admin melihat perubahan status langsung
-- ============================================================
alter publication supabase_realtime add table public.resi, public.scan_events, public.unknown_packages, public.shipments;
