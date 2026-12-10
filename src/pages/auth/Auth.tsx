import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../../lib/auth';
import { REMEMBER_KEY, errText } from '../../lib/supabase';
import { ADMIN_WA, asset, waLink } from '../../lib/format';

/** Format pesan pendaftaran yang dikirim calon customer ke admin. */
const SIGNUP_TEXT = `Halo admin APL, saya mau daftar akun APL Cargo.

Nama: 
Nomor HP (WhatsApp): 
Marking yang diinginkan (3-6 huruf): APL/
Kota: `;

export function Login() {
  const { signIn, session, profile } = useAuth();
  const nav = useNavigate();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(() => { try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch { return true; } });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (session && profile) return <Navigate to={homeFor(profile.role)} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0'); } catch { /* abaikan */ }
    try { await signIn(id, pw); nav('/', { replace: true }); } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }
  const forgot = ADMIN_WA ? waLink(ADMIN_WA, `Halo admin APL, saya lupa password. Nomor HP akun: ${id || '...'}`) : '';
  return (
    <div className="login-wrap bg">
      <img className="login-logo rise" src={asset('logo.png')} alt="APL Trading and Logistics" />
      <form className="auth-card glass rise" onSubmit={submit} style={{ animationDelay: '.08s' }}>
        <h1 className="head" style={{ fontSize: 28, fontWeight: 800, textAlign: 'center' }}>Masuk</h1>
        <label className="field">Nomor HP
          <input className="input" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" inputMode="email" required placeholder="0812xxxxxxxx" />
        </label>
        <label className="field">Password
          <span className="pw-wrap">
            <input className="input" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="pw-eye press" onClick={() => setShow(!show)} aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#525252" strokeWidth="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{show && <path d="M4 4l16 16" />}</svg>
            </button>
          </span>
        </label>
        <span className="small muted" style={{ marginTop: -8 }}>Customer: password sama dengan marking, misalnya APL/BUDI.</span>
        <div className="between" style={{ fontSize: 14 }}>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 18, height: 18, margin: 0, accentColor: '#141414' }} />Ingat saya</label>
          {forgot ? <a href={forgot} target="_blank" rel="noreferrer" className="b">Lupa password?</a> : <span className="muted">Lupa password? Hubungi admin.</span>}
        </div>
        {err && <span className="err" role="alert">{err}</span>}
        <button className="btn btn-primary btn-block press login-btn" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
      <div className="glass rise stack" style={{ width: '100%', maxWidth: 440, boxSizing: 'border-box', borderRadius: 20, padding: '16px 18px', gap: 10, animationDelay: '.16s' }}>
        <span className="sm" style={{ textAlign: 'center' }}>Belum punya akun? Pendaftaran lewat WhatsApp admin.</span>
        {ADMIN_WA ? <a className="btn btn-wa btn-block press" href={waLink(ADMIN_WA, SIGNUP_TEXT)} target="_blank" rel="noreferrer">Daftar lewat WhatsApp</a> : <b style={{ textAlign: 'center' }}>Hubungi admin APL</b>}
      </div>
      <span className="login-foot">© 2026 APL Cargo Trading and Logistics</span>
    </div>
  );
}

export function NotConfigured() {
  return (
    <div className="auth-wrap bg">
      <div className="auth-card glass">
        <img className="logo" src={asset('logo.png')} alt="APL Trading and Logistics" />
        <h1 className="head" style={{ fontSize: 22, fontWeight: 800 }}>Koneksi Supabase belum diisi</h1>
        <span className="sm">Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env.local</code> (lokal) atau di pengaturan Environment variables Cloudflare Pages, lalu build ulang.</span>
      </div>
    </div>
  );
}
