-- Fungsi server (Edge Functions) memakai service_role; project baru tidak memberinya izin tabel otomatis.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
