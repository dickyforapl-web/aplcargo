-- Admin bisa langsung mengisi jumlah koli yang tiba (tanpa scan satu per satu).
-- Kalau koli tiba melebihi jumlah seharusnya, jumlah seharusnya ikut naik.

create or replace function public.set_koli_in(p_resi_id bigint, p_in int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.resi; summ record;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into r from public.resi where id = p_resi_id for update;
  if not found then raise exception 'Resi tidak ditemukan'; end if;
  if r.status <> 'diterima' or r.shipment_id is not null then
    raise exception 'Koli tiba hanya bisa diubah untuk resi yang sudah di-scan dan belum masuk repack';
  end if;
  if p_in is null or p_in < 1 or p_in > 99 then raise exception 'Koli tiba harus 1 sampai 99'; end if;
  update public.resi set koli_in = p_in, koli = greatest(koli, p_in) where id = r.id returning * into r;
  select total, received into summ from public.v_marking_summary where code = r.marking_code;
  return jsonb_build_object('koli', r.koli, 'koli_in', r.koli_in, 'received', summ.received, 'total', summ.total);
end $$;

revoke all on function public.set_koli_in(bigint, int) from public, anon;
grant execute on function public.set_koli_in(bigint, int) to authenticated;

-- batalkan scan pertama tetap bisa walau koli tiba sudah diisi lebih dari 1,
-- selama tidak ada scan "koli tambahan" yang masih aktif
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
    if exists (select 1 from public.scan_events where resi_id = e.resi_id and note = 'koli' and cancelled_at is null) then
      raise exception 'Tidak bisa dibatalkan. Kalau sudah ada koli tambahan, batalkan koli tambahan dulu.';
    end if;
    update public.resi set status = 'menunggu', received_at = null, received_by = null, koli_in = 0
      where id = e.resi_id and status = 'diterima' and shipment_id is null;
    if not found then raise exception 'Resi sudah diproses lebih lanjut, tidak bisa dibatalkan'; end if;
  end if;
  update public.scan_events set cancelled_at = now() where id = p_scan_id;
end $$;
