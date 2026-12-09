import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(url && key);
/** "Ingat saya" mati: sesi disimpan di sessionStorage, hilang saat browser ditutup. */
export const REMEMBER_KEY = 'apl-remember';
const store = () => {
  try { return localStorage.getItem(REMEMBER_KEY) === '0' ? sessionStorage : localStorage; } catch { return sessionStorage; }
};
const authStorage = {
  getItem: (k: string) => store().getItem(k),
  setItem: (k: string, v: string) => store().setItem(k, v),
  removeItem: (k: string) => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch { /* abaikan */ } },
};

export const supabase = createClient(url || 'https://belum-diisi.supabase.co', key || 'belum-diisi', {
  auth: { persistSession: true, autoRefreshToken: true, storage: authStorage },
});

/** Pesan error Supabase/Postgres jadi kalimat yang bisa dibaca orang. */
export function errText(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return 'Nomor HP/email atau password salah.';
  if (/User already registered/i.test(m)) return 'Nomor HP ini sudah terdaftar. Silakan masuk.';
  if (/duplicate key.*markings/i.test(m)) return 'Marking sudah dipakai. Pilih marking lain.';
  if (/duplicate key.*tracking_no/i.test(m)) return 'Nomor resi ini sudah pernah diinput.';
  if (/resi_tracking_no_check/i.test(m)) return 'Format nomor resi tidak dikenali (6–30 huruf/angka).';
  if (/Password should be at least/i.test(m)) return 'Password minimal 6 karakter.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Tidak ada koneksi. Coba lagi.';
  return m;
}

/** Panggil fungsi server admin-users (reset password, akun staf). */
export async function adminUsers<T = Record<string, unknown>>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin-users', { body });
  if (error) {
    let msg = error.message;
    try { msg = (await (error as { context?: Response }).context?.json())?.error || msg; } catch { /* abaikan */ }
    throw new Error(msg);
  }
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as T;
}
