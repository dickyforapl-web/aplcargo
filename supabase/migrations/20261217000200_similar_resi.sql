-- Saran nomor resi yang mirip saat scan tidak ditemukan.
-- Menangani salah baca kamera/OCR (O↔0, I/L↔1, S↔5, B↔8, Z↔2), digit hilang/lebih, dan beda 1–3 karakter.

create extension if not exists fuzzystrmatch with schema extensions;

create or replace function public.tn_norm(t text) returns text
language sql immutable set search_path = public as $$
  select translate(regexp_replace(upper(coalesce(t, '')), '[^A-Z0-9]', '', 'g'), 'OQILSBZ', '0011582')
$$;

create or replace function public.similar_resi(p_no text)
returns table (resi_id bigint, tracking_no text, marking_code text, customer text, item text, score int)
language plpgsql stable security definer set search_path = public, extensions as $$
declare q text := public.tn_norm(p_no);
begin
  perform public.require_role(array['warehouse', 'admin', 'super_admin']::public.user_role[]);
  if length(q) < 5 then return; end if;
  return query
  select r.id, r.tracking_no, r.marking_code, p.full_name, r.item_name, s.score
  from public.resi r
  left join public.profiles p on p.id = r.customer_id
  cross join lateral (select public.tn_norm(r.tracking_no) n) x
  cross join lateral (select case
      when x.n = q then 0
      when length(q) >= 6 and length(x.n) >= 6 and (strpos(x.n, q) > 0 or strpos(q, x.n) > 0) then 1
      when length(q) >= 8 and right(x.n, 6) = right(q, 6) then 2
      else 2 + levenshtein(left(x.n, 255), left(q, 255))
    end as score) s
  where r.status = 'menunggu' and r.shipment_id is null
    and s.score <= case when length(q) >= 10 then 5 else 4 end
  order by s.score, r.created_at desc
  limit 5;
end $$;

revoke all on function public.similar_resi(text) from public, anon;
grant execute on function public.similar_resi(text) to authenticated;
