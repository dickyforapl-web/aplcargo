-- Satu resi bisa berisi beberapa koli (kardus) dengan nomor resi yang sama.
-- resi.koli    = jumlah koli seharusnya (diisi customer sebelum tiba, atau admin saat scan)
-- resi.koli_in = jumlah koli yang sudah di-scan masuk gudang
-- Resi "diterima sebagian" = status diterima tapi koli_in < koli. Repack ditahan sampai lengkap.

alter table public.resi add column if not exists koli_in int not null default 0 check (koli_in between 0 and 99);
update public.resi set koli_in = koli where status <> 'menunggu' and koli_in = 0;

-- ringkasan marking: resi sebagian dihitung belum lengkap (waiting), bukan diterima
create or replace view public.v_marking_summary with (security_invoker = true) as
select
  m.code,
  m.customer_id,
  p.full_name,
  p.phone,
  p.city,
  count(r.id) filter (where r.shipment_id is null) as total,
  count(r.id) filter (where r.shipment_id is null and (r.status = 'bermasalah' or (r.status = 'diterima' and r.koli_in >= r.koli))) as received,
  count(r.id) filter (where r.shipment_id is null and (r.status = 'menunggu' or (r.status = 'diterima' and r.koli_in < r.koli))) as waiting,
  count(r.id) filter (where r.shipment_id is null and r.status = 'bermasalah') as problem,
  max(r.received_at) filter (where r.shipment_id is null) as last_scan,
  exists (select 1 from public.shipments s where s.marking_code = m.code and s.stage = 'proses') as packing,
  count(r.id) filter (where r.shipment_id is null and r.status = 'diterima' and r.koli_in < r.koli) as partial
from public.markings m
join public.profiles p on p.id = m.customer_id
left join public.resi r on r.marking_code = m.code
group by m.code, m.customer_id, p.full_name, p.phone, p.city;

create or replace function public.koli_json(r public.resi, s_id bigint, res text, extra jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare summ record; who text;
begin
  select full_name into who from public.profiles where id = r.customer_id;
  select total, received into summ from public.v_marking_summary where code = r.marking_code;
  return jsonb_build_object('result', res, 'scan_id', s_id, 'resi_id', r.id, 'tracking_no', r.tracking_no, 'marking', r.marking_code,
    'customer', who, 'item', r.item_name, 'koli', r.koli, 'koli_in', r.koli_in,
    'can_add', r.shipment_id is null and r.status = 'diterima',
    'received', summ.received, 'total', summ.total) || extra;
end $$;

create or replace function public.scan_package(p_tracking text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t text := upper(regexp_replace(coalesce(p_tracking, ''), '\s', '', 'g'));
  r public.resi; prev public.scan_events; s_id bigint;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  if t = '' then raise exception 'Nomor resi kosong'; end if;
  select * into r from public.resi where tracking_no = t;
  if found then
    if r.status = 'menunggu' then
      update public.resi set status = 'diterima', received_at = now(), received_by = auth.uid(), koli_in = 1
        where id = r.id returning * into r;
      insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by)
        values (t, 'ok', r.id, r.marking_code, auth.uid()) returning id into s_id;
      return public.koli_json(r, s_id, 'ok');
    end if;
    -- resi sudah pernah di-scan: bisa jadi koli berikutnya, admin yang memutuskan
    select * into prev from public.scan_events where resi_id = r.id and result = 'ok' and cancelled_at is null order by scanned_at desc limit 1;
    insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by)
      values (t, 'dup', r.id, r.marking_code, auth.uid()) returning id into s_id;
    return public.koli_json(r, s_id, 'dup', jsonb_build_object('first_at', coalesce(prev.scanned_at, r.received_at)));
  end if;
  if exists (select 1 from public.unknown_packages where tracking_no = t and resolved_at is null) then
    insert into public.scan_events (tracking_no, result, scanned_by, note) values (t, 'dup', auth.uid(), 'sudah tercatat tak dikenal')
      returning id into s_id;
    return jsonb_build_object('result', 'dup', 'scan_id', s_id, 'tracking_no', t, 'marking', null, 'unknown', true);
  end if;
  insert into public.scan_events (tracking_no, result, scanned_by) values (t, 'unk', auth.uid()) returning id into s_id;
  return jsonb_build_object('result', 'unk', 'scan_id', s_id, 'tracking_no', t);
end $$;

-- admin menambah 1 koli untuk resi yang sudah diterima
create or replace function public.add_koli(p_resi_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.resi; s_id bigint;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into r from public.resi where id = p_resi_id for update;
  if not found then raise exception 'Resi tidak ditemukan'; end if;
  if r.status <> 'diterima' or r.shipment_id is not null then raise exception 'Resi ini sudah masuk repack, koli tidak bisa ditambah'; end if;
  if r.koli_in >= 99 then raise exception 'Maksimal 99 koli'; end if;
  update public.resi set koli_in = koli_in + 1, koli = greatest(koli, koli_in + 1) where id = r.id returning * into r;
  insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by, note)
    values (r.tracking_no, 'ok', r.id, r.marking_code, auth.uid(), 'koli') returning id into s_id;
  return public.koli_json(r, s_id, 'ok', jsonb_build_object('added', true));
end $$;

-- admin mengubah jumlah koli seharusnya (misalnya dari label "1/3")
create or replace function public.set_koli(p_resi_id bigint, p_total int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.resi;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into r from public.resi where id = p_resi_id for update;
  if not found then raise exception 'Resi tidak ditemukan'; end if;
  if r.shipment_id is not null then raise exception 'Resi ini sudah masuk repack'; end if;
  if p_total is null or p_total < greatest(r.koli_in, 1) or p_total > 99 then
    raise exception 'Jumlah koli minimal % (sudah di-scan)', greatest(r.koli_in, 1);
  end if;
  update public.resi set koli = p_total where id = r.id returning * into r;
  return jsonb_build_object('koli', r.koli, 'koli_in', r.koli_in);
end $$;

create or replace function public.cancel_scan(p_scan_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare e public.scan_events;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into e from public.scan_events where id = p_scan_id and cancelled_at is null;
  if not found then raise exception 'Scan tidak ditemukan'; end if;
  if e.result = 'ok' and e.note = 'koli' then
    update public.resi set koli_in = koli_in - 1
      where id = e.resi_id and status = 'diterima' and shipment_id is null and koli_in > 1;
    if not found then raise exception 'Resi sudah diproses lebih lanjut, tidak bisa dibatalkan'; end if;
  elsif e.result = 'ok' then
    update public.resi set status = 'menunggu', received_at = null, received_by = null, koli_in = 0
      where id = e.resi_id and status = 'diterima' and shipment_id is null and koli_in <= 1;
    if not found then raise exception 'Tidak bisa dibatalkan. Kalau sudah ada koli tambahan, batalkan koli tambahan dulu.'; end if;
  end if;
  update public.scan_events set cancelled_at = now() where id = p_scan_id;
end $$;

-- repack ditahan kalau masih ada resi yang belum tiba atau kolinya belum lengkap
create or replace function public.start_repack(p_marking text, p_force boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare s_id bigint; n int; waiting int; partial int;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select id into s_id from public.shipments where marking_code = p_marking and stage = 'proses';
  if found then return s_id; end if;
  select count(*) filter (where status = 'menunggu'), count(*) filter (where status = 'diterima' and koli_in < koli)
    into waiting, partial from public.resi where marking_code = p_marking and shipment_id is null;
  if waiting + partial > 0 and not p_force then
    raise exception 'Masih ada % resi yang belum tiba dan % resi yang kolinya belum lengkap', waiting, partial;
  end if;
  select coalesce(max(seq), 0) + 1 into n from public.shipments where marking_code = p_marking;
  insert into public.shipments (marking_code, seq, started_by) values (p_marking, n, auth.uid()) returning id into s_id;
  -- resi yang kolinya belum lengkap tidak ikut, menunggu trip berikutnya
  update public.resi set shipment_id = s_id
    where marking_code = p_marking and shipment_id is null
      and (status = 'bermasalah' or (status = 'diterima' and koli_in >= koli));
  if not found then raise exception 'Belum ada resi yang lengkap di marking ini'; end if;
  return s_id;
end $$;

-- paket tak dikenal yang dicocokkan: semua kolinya dianggap sudah masuk
create or replace function public.resi_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare u public.unknown_packages;
begin
  if tg_op = 'INSERT' then
    insert into public.resi_status_log (resi_id, to_status, by_user) values (new.id, new.status, auth.uid());
    select * into u from public.unknown_packages where tracking_no = new.tracking_no and resolved_at is null;
    if found and new.status = 'menunggu' then
      perform set_config('app.system_write', '1', true);
      update public.resi set status = 'diterima', received_at = u.recorded_at, received_by = u.recorded_by,
        koli = greatest(new.koli, u.koli), koli_in = u.koli where id = new.id;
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

create or replace function public.match_unknown(p_unknown_id bigint, p_marking text) returns bigint
language plpgsql security definer set search_path = public as $$
declare u public.unknown_packages; cust uuid; new_id bigint;
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  select * into u from public.unknown_packages where id = p_unknown_id and resolved_at is null;
  if not found then raise exception 'Paket sudah dicocokkan'; end if;
  select customer_id into cust from public.markings where code = upper(p_marking);
  if cust is null then raise exception 'Marking tidak ditemukan'; end if;
  insert into public.resi (tracking_no, marking_code, customer_id, courier, koli, koli_in, status, received_at, received_by, item_name)
  values (u.tracking_no, upper(p_marking), cust, u.courier, u.koli, u.koli, 'diterima', u.recorded_at, u.recorded_by, 'Dicocokkan admin')
  returning id into new_id;
  update public.unknown_packages set resolved_resi_id = new_id, resolved_marking = upper(p_marking), resolved_how = 'admin',
    resolved_by = auth.uid(), resolved_at = now() where id = u.id;
  return new_id;
end $$;

-- customer tidak boleh mengubah koli_in; jumlah koli seharusnya boleh diubah selama resi masih menunggu
create or replace function public.resi_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare ok timestamptz; n int;
begin
  new.tracking_no := upper(regexp_replace(new.tracking_no, '\s', '', 'g'));
  new.updated_at := now();
  if current_setting('app.system_write', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    if not public.is_staff() then
      new.customer_id := auth.uid();
      select code, approved_at into new.marking_code, ok from public.markings where customer_id = auth.uid();
      if new.marking_code is null then raise exception 'Akun belum punya marking'; end if;
      if ok is null then raise exception 'Marking belum dikonfirmasi admin'; end if;
      select count(*) into n from public.resi where marking_code = new.marking_code and shipment_id is null;
      if n >= 25 then raise exception 'Maksimal 25 resi per trip. Trip ini sudah % resi.', n; end if;
      new.status := 'menunggu';
      new.received_at := null; new.shipment_id := null; new.problem_note := null; new.koli_in := 0;
    end if;
  elsif not public.is_staff() then
    if old.status <> 'menunggu' then raise exception 'Resi sudah diterima gudang, hubungi admin'; end if;
    new.status := old.status; new.marking_code := old.marking_code; new.customer_id := old.customer_id;
    new.received_at := old.received_at; new.shipment_id := old.shipment_id; new.problem_note := old.problem_note;
    new.koli_in := old.koli_in;
  end if;
  return new;
end $$;

grant execute on function public.add_koli(bigint), public.set_koli(bigint, int) to authenticated;
grant select on public.v_marking_summary to authenticated;
revoke all on function public.koli_json(public.resi, bigint, text, jsonb) from public, anon, authenticated;
