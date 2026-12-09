-- Foto hasil repack: diambil staf gudang, dilihat customer pemilik marking + staf/admin.
-- File disimpan di bucket privat "repack-photos" dengan path "<shipment_id>/<uuid>.jpg".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('repack-photos', 'repack-photos', false, 524288, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create table public.shipment_photos (
  id bigint generated always as identity primary key,
  shipment_id bigint not null references public.shipments (id) on delete cascade,
  path text not null unique,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index shipment_photos_ship_idx on public.shipment_photos (shipment_id, created_at);

-- Boleh lihat foto kiriman ini? (staf, atau customer pemilik marking)
create or replace function public.can_view_shipment(p_shipment_id bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.shipments s join public.markings m on m.code = s.marking_code
    where s.id = p_shipment_id and m.customer_id = auth.uid())
$$;

-- Maksimal 5 foto per kiriman, dan hanya sebelum dikirim
create or replace function public.shipment_photos_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.shipments where id = new.shipment_id and stage in ('proses', 'selesai')) then
    raise exception 'Foto hanya bisa ditambah sebelum kiriman ditandai dikirim';
  end if;
  if (select count(*) from public.shipment_photos where shipment_id = new.shipment_id) >= 5 then
    raise exception 'Maksimal 5 foto per kiriman';
  end if;
  if split_part(new.path, '/', 1) <> new.shipment_id::text then
    raise exception 'Lokasi file tidak sesuai kiriman';
  end if;
  new.created_by := auth.uid();
  return new;
end $$;
create trigger shipment_photos_guard before insert on public.shipment_photos
  for each row execute function public.shipment_photos_guard();

alter table public.shipment_photos enable row level security;
create policy "foto: baca" on public.shipment_photos for select using (public.can_view_shipment(shipment_id));
create policy "foto: staf tambah" on public.shipment_photos for insert with check (public.is_staff());
create policy "foto: staf hapus" on public.shipment_photos for delete using (public.is_staff());
grant select, insert, delete on public.shipment_photos to authenticated;

-- Aturan file di storage
create policy "repack-photos: baca" on storage.objects for select to authenticated
  using (bucket_id = 'repack-photos' and split_part(name, '/', 1) ~ '^[0-9]+$'
         and public.can_view_shipment(split_part(name, '/', 1)::bigint));
create policy "repack-photos: staf unggah" on storage.objects for insert to authenticated
  with check (bucket_id = 'repack-photos' and public.is_staff());
create policy "repack-photos: staf hapus" on storage.objects for delete to authenticated
  using (bucket_id = 'repack-photos' and public.is_staff());

revoke execute on function public.can_view_shipment(bigint), public.shipment_photos_guard() from public, anon;
grant execute on function public.can_view_shipment(bigint) to authenticated;
revoke execute on function public.shipment_photos_guard() from authenticated;

-- Hapus otomatis: tiap hari 03:00 WIB (20:00 UTC) panggil fungsi cleanup-photos,
-- yang menghapus foto kiriman yang sudah dikirim lebih dari 60 hari.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('hapus-foto-repack-lama', '0 20 * * *', $$
  select net.http_post(
    url := 'https://qapezwbrvtkqnzwklhxp.supabase.co/functions/v1/cleanup-photos',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb)
$$);
alter publication supabase_realtime add table public.shipment_photos;
