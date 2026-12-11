-- Aturan konsolidasi marketplace: maksimal 25 resi per trip.
-- 1 trip = resi satu marking yang belum masuk kiriman (shipment_id kosong).
-- Resi ke-11 dst ditagih 10 RMB per resi; itu dihitung di aplikasi, tidak memblok input.
create or replace function public.resi_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare ok timestamptz; n int;
begin
  new.tracking_no := upper(regexp_replace(new.tracking_no, '\s', '', 'g'));
  new.updated_at := now();
  if current_setting('app.system_write', true) = '1' then return new; end if;
  if tg_op = 'INSERT' then
    -- customer hanya boleh membuat resi miliknya dengan status menunggu
    if not public.is_staff() then
      new.customer_id := auth.uid();
      select code, approved_at into new.marking_code, ok from public.markings where customer_id = auth.uid();
      if new.marking_code is null then raise exception 'Akun belum punya marking'; end if;
      if ok is null then raise exception 'Marking belum dikonfirmasi admin'; end if;
      select count(*) into n from public.resi where marking_code = new.marking_code and shipment_id is null;
      if n >= 25 then raise exception 'Maksimal 25 resi per trip. Trip ini sudah % resi.', n; end if;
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
