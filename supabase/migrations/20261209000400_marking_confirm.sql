-- Marking: 3–6 huruf (APL/ABC sampai APL/ABCDEF) dan harus dikonfirmasi admin
-- sebelum customer bisa menginput resi.

alter table public.markings drop constraint markings_code_check;
alter table public.markings add constraint markings_code_check check (code ~ '^APL/[A-Z]{3,6}$');

alter table public.markings
  add column approved_at timestamptz,
  add column approved_by uuid references public.profiles (id) on delete set null;

create or replace function public.marking_available(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select upper(trim(p_code)) ~ '^APL/[A-Z]{3,6}$'
     and not exists (select 1 from public.markings where code = upper(trim(p_code)))
$$;

create or replace function public.resi_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare ok timestamptz;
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

create or replace function public.approve_marking(p_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_role(array['admin', 'super_admin']::public.user_role[]);
  update public.markings set approved_at = now(), approved_by = auth.uid()
   where code = upper(trim(p_code)) and approved_at is null;
  if not found then raise exception 'Marking tidak ditemukan atau sudah dikonfirmasi'; end if;
end $$;

revoke execute on function public.approve_marking(text) from public, anon;
grant execute on function public.approve_marking(text) to authenticated;
