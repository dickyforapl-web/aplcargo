-- Admin/gudang menandai resi sudah diterima tanpa scan (barang dipilah manual per marking)
create or replace function public.receive_resi(p_resi_id bigint, p_in int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.resi; n int;
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  select * into r from public.resi where id = p_resi_id for update;
  if not found then raise exception 'Resi tidak ditemukan'; end if;
  if r.status <> 'menunggu' or r.shipment_id is not null then raise exception 'Resi ini sudah diterima atau sudah diproses'; end if;
  n := coalesce(p_in, greatest(r.koli, 1));
  if n < 1 or n > 99 then raise exception 'Jumlah koli 1 sampai 99'; end if;
  update public.resi set status = 'diterima', received_at = now(), received_by = auth.uid(), koli_in = n, koli = greatest(koli, n)
    where id = r.id returning * into r;
  insert into public.scan_events (tracking_no, result, resi_id, marking_code, scanned_by, note)
    values (r.tracking_no, 'ok', r.id, r.marking_code, auth.uid(), 'manual');
  return jsonb_build_object('koli', r.koli, 'koli_in', r.koli_in);
end $$;

-- membatalkan "sudah diterima" kalau salah tekan
create or replace function public.unreceive_resi(p_resi_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  update public.resi set status = 'menunggu', received_at = null, received_by = null, koli_in = 0
    where id = p_resi_id and status = 'diterima' and shipment_id is null;
  if not found then raise exception 'Resi sudah masuk repack, tidak bisa dibatalkan'; end if;
  update public.scan_events set cancelled_at = now() where resi_id = p_resi_id and result = 'ok' and cancelled_at is null;
end $$;

revoke all on function public.receive_resi(bigint, int), public.unreceive_resi(bigint) from public, anon;
grant execute on function public.receive_resi(bigint, int), public.unreceive_resi(bigint) to authenticated;
