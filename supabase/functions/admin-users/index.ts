// Edge Function: akun customer & staf, reset password.
// Deploy: supabase functions deploy admin-users
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY tersedia otomatis di Edge Functions.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// staf gudang sudah digabung ke admin
const STAFF_ROLES = ['admin', 'super_admin'];
const ALL_ROLES = ['customer', ...STAFF_ROLES];

function tempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = crypto.getRandomValues(new Uint8Array(8));
  const s = Array.from(a, (n) => chars[n % chars.length]).join('');
  return s.slice(0, 4) + '-' + s.slice(4);
}

function phoneToEmail(phone: string) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  return `${d}@hp.aplcargo.asia`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Metode tidak didukung' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });

  const { data: u } = await caller.auth.getUser();
  if (!u.user) return json({ error: 'Silakan login ulang' }, 401);
  const { data: me } = await service.from('profiles').select('role, active').eq('id', u.user.id).single();
  if (!me?.active || !['admin', 'super_admin'].includes(me.role)) return json({ error: 'Tidak punya akses' }, 403);
  const isSA = me.role === 'super_admin';

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Data tidak valid' }, 400); }

  try {
    switch (body.action) {
      case 'reset_password': {
        const id = String(body.user_id ?? '');
        const { data: target } = await service.from('profiles').select('role').eq('id', id).single();
        if (!target) return json({ error: 'Akun tidak ditemukan' }, 404);
        if (!isSA && target.role !== 'customer') return json({ error: 'Admin hanya bisa mereset password customer' }, 403);
        // customer: password kembali ke marking-nya; staf: password sementara acak
        let password = tempPassword();
        if (target.role === 'customer') {
          const { data: mk } = await service.from('markings').select('code').eq('customer_id', id).maybeSingle();
          if (!mk?.code) return json({ error: 'Customer ini belum punya marking. Isi marking dulu, password otomatis sama dengan marking.' }, 400);
          password = mk.code;
        }
        const { error } = await service.auth.admin.updateUserById(id, { password });
        if (error) throw error;
        return json({ password });
      }
      case 'create_customer': {
        // akun customer dibuat admin; password = marking (mis. APL/BUDI)
        const full_name = String(body.full_name ?? '').trim();
        const phone = String(body.phone ?? '').replace(/\D/g, '').replace(/^0/, '62');
        const code = 'APL/' + String(body.marking ?? '').toUpperCase().replace(/^APL\/?/, '').replace(/[^A-Z]/g, '');
        if (!full_name) return json({ error: 'Nama wajib diisi' }, 400);
        if (!/^62\d{8,13}$/.test(phone)) return json({ error: 'Nomor HP tidak valid' }, 400);
        if (!/^APL\/[A-Z]{3,6}$/.test(code)) return json({ error: 'Marking APL/ lalu 3–6 huruf' }, 400);
        const { data: taken } = await service.from('markings').select('code').eq('code', code).maybeSingle();
        if (taken) return json({ error: `Marking ${code} sudah dipakai` }, 400);
        const { data, error } = await service.auth.admin.createUser({
          email: phoneToEmail(phone), password: code, email_confirm: true,
          user_metadata: { full_name, phone, marking: code },
        });
        if (error) throw /already|registered|exists/i.test(error.message) ? new Error('Nomor HP ini sudah punya akun') : error;
        await service.from('markings').update({ approved_at: new Date().toISOString(), approved_by: u.user.id }).eq('code', code);
        return json({ user_id: data.user.id, phone, marking: code, password: code });
      }
      case 'set_customer_marking': {
        // customer tanpa marking (mis. dibuat lewat menu Pengguna): beri marking, password = marking
        const id = String(body.user_id ?? '');
        const code = 'APL/' + String(body.marking ?? '').toUpperCase().replace(/^APL\/?/, '').replace(/[^A-Z]/g, '');
        if (!/^APL\/[A-Z]{3,6}$/.test(code)) return json({ error: 'Marking APL/ lalu 3–6 huruf' }, 400);
        const { data: target } = await service.from('profiles').select('role').eq('id', id).single();
        if (!target) return json({ error: 'Akun tidak ditemukan' }, 404);
        if (target.role !== 'customer') return json({ error: 'Akun ini bukan customer' }, 400);
        const { data: own } = await service.from('markings').select('code').eq('customer_id', id).maybeSingle();
        if (own) return json({ error: `Customer ini sudah punya marking ${own.code}. Ganti lewat menu Customer & marking.` }, 400);
        const { data: taken } = await service.from('markings').select('code').eq('code', code).maybeSingle();
        if (taken) return json({ error: `Marking ${code} sudah dipakai` }, 400);
        const { error: e1 } = await service.from('markings').insert({ code, customer_id: id, approved_at: new Date().toISOString(), approved_by: u.user.id });
        if (e1) throw e1;
        const { error: e2 } = await service.auth.admin.updateUserById(id, { password: code });
        if (e2) throw e2;
        return json({ marking: code, password: code });
      }
      case 'create_staff': {
        if (!isSA) return json({ error: 'Hanya Super Admin' }, 403);
        const role = String(body.role ?? '');
        const full_name = String(body.full_name ?? '').trim();
        const phone = String(body.phone ?? '').trim();
        const email = String(body.email ?? '').trim().toLowerCase() || (phone ? phoneToEmail(phone) : '');
        if (!STAFF_ROLES.includes(role)) return json({ error: 'Peran tidak valid' }, 400);
        if (!full_name || !email) return json({ error: 'Nama dan email atau nomor HP wajib diisi' }, 400);
        const custom = String(body.password ?? '');
        if (custom && custom.length < 6) return json({ error: 'Password minimal 6 karakter' }, 400);
        const password = custom || tempPassword();
        const { data, error } = await service.auth.admin.createUser({
          email, password, email_confirm: true, user_metadata: { full_name, phone },
        });
        if (error) throw error;
        // trigger membuat profil sebagai customer; peran staf diset di sini dengan service role
        const { error: e2 } = await service.from('profiles').update({ role, phone: phone || null }).eq('id', data.user.id);
        if (e2) throw e2;
        return json({ user_id: data.user.id, email, password });
      }
      case 'set_password': {
        // Super Admin menentukan password akun admin / super admin
        if (!isSA) return json({ error: 'Hanya Super Admin' }, 403);
        const id = String(body.user_id ?? '');
        const password = String(body.password ?? '');
        if (password.length < 6) return json({ error: 'Password minimal 6 karakter' }, 400);
        const { data: target } = await service.from('profiles').select('role').eq('id', id).single();
        if (!target) return json({ error: 'Akun tidak ditemukan' }, 404);
        if (target.role === 'customer') return json({ error: 'Password customer selalu sama dengan marking' }, 400);
        const { error } = await service.auth.admin.updateUserById(id, { password });
        if (error) throw error;
        return json({ password });
      }
      case 'set_role': {
        if (!isSA) return json({ error: 'Hanya Super Admin' }, 403);
        const role = String(body.role ?? '');
        if (!ALL_ROLES.includes(role)) return json({ error: 'Peran tidak valid' }, 400);
        if (body.user_id === u.user.id) return json({ error: 'Tidak bisa mengubah peran sendiri' }, 400);
        const { error } = await service.from('profiles').update({ role }).eq('id', String(body.user_id));
        if (error) throw error;
        return json({ ok: true });
      }
      case 'set_active': {
        if (!isSA) return json({ error: 'Hanya Super Admin' }, 403);
        if (body.user_id === u.user.id) return json({ error: 'Tidak bisa menonaktifkan akun sendiri' }, 400);
        const active = Boolean(body.active);
        const { error } = await service.from('profiles').update({ active }).eq('id', String(body.user_id));
        if (error) throw error;
        await service.auth.admin.updateUserById(String(body.user_id), { ban_duration: active ? 'none' : '876000h' });
        return json({ ok: true });
      }
      case 'list_users': {
        if (!isSA) return json({ error: 'Hanya Super Admin' }, 403);
        const { data: list, error } = await service.auth.admin.listUsers({ perPage: 1000 });
        if (error) throw error;
        return json({ users: list.users.map((x) => ({ id: x.id, email: x.email, last_sign_in_at: x.last_sign_in_at })) });
      }
      default:
        return json({ error: 'Aksi tidak dikenal' }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Gagal' }, 400);
  }
});
