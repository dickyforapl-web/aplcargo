// Edge Function: hapus foto repack dari kiriman yang sudah dikirim lebih dari 60 hari.
// Dipanggil tiap hari oleh pg_cron (lihat migrasi 20261209000200_repack_photos.sql).
// Tanpa JWT: fungsi ini hanya bisa menghapus foto yang memang sudah lewat masa simpan.
import { createClient } from 'npm:@supabase/supabase-js@2';

const KEEP_DAYS = 60;

Deno.serve(async () => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const before = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString();
  const { data: ships, error } = await db.from('shipments').select('id').eq('stage', 'dikirim').lt('shipped_at', before);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const ids = (ships || []).map((s) => s.id);
  if (!ids.length) return Response.json({ removed: 0 });
  const { data: photos } = await db.from('shipment_photos').select('id, path').in('shipment_id', ids).limit(1000);
  if (!photos?.length) return Response.json({ removed: 0 });
  const { error: e2 } = await db.storage.from('repack-photos').remove(photos.map((p) => p.path));
  if (e2) return Response.json({ error: e2.message }, { status: 500 });
  await db.from('shipment_photos').delete().in('id', photos.map((p) => p.id));
  return Response.json({ removed: photos.length });
});
