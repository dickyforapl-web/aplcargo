-- Izin tabel untuk pengguna login (project Supabase baru tidak memberikannya otomatis).
-- Aturan per baris (RLS) di migrasi awal tetap membatasi data mana yang bisa dilihat/diubah.
revoke execute on function public.handle_new_user(), public.guard_profile_update(), public.resi_before_write(), public.resi_after_write(), public.require_role(public.user_role[]) from authenticated, anon, public;
revoke execute on function public.my_role(), public.is_staff(), public.is_admin() from anon;

grant usage on schema public to authenticated;
grant select on public.profiles, public.markings, public.resi, public.resi_status_log, public.scan_events,
  public.unknown_packages, public.shipments, public.shipment_boxes, public.announcements, public.v_marking_summary to authenticated;
grant update (full_name, address, city, notify_received, notify_ready, notify_shipped) on public.profiles to authenticated;
grant insert, update, delete on public.resi to authenticated;
grant insert, update on public.announcements to authenticated;
grant usage on schema public to anon;
