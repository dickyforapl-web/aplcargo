import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../../lib/auth';
import { REMEMBER_KEY, errText, supabase } from '../../lib/supabase';
import { ADMIN_WA, MARKING_RE, WAREHOUSE, cleanMarking, copyText, fullAddress, normPhone, waLink } from '../../lib/format';
import { confirmText } from '../../components/PendingMarking';
import { useToast } from '../../components/ui';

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
      <img className="login-logo rise" src="/logo.png" alt="APL Trading and Logistics" />
      <form className="auth-card glass rise" onSubmit={submit} style={{ animationDelay: '.08s' }}>
        <h1 className="head" style={{ fontSize: 28, fontWeight: 800, textAlign: 'center' }}>Masuk</h1>
        <label className="field">Email atau nomor HP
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
        <div className="between" style={{ fontSize: 14 }}>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 18, height: 18, margin: 0, accentColor: '#141414' }} />Ingat saya</label>
          {forgot ? <a href={forgot} target="_blank" rel="noreferrer" className="b">Lupa password?</a> : <span className="muted">Lupa password? Hubungi admin.</span>}
        </div>
        {err && <span className="err" role="alert">{err}</span>}
        <button className="btn btn-primary btn-block press login-btn" disabled={busy}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
      <span className="rise" style={{ fontSize: 14, color: '#525252', textAlign: 'center', animationDelay: '.16s' }}>Belum punya akun? <Link to="/daftar" className="b">Daftar sebagai customer</Link></span>
      <span className="login-foot">© 2026 APL Cargo Trading and Logistics</span>
    </div>
  );
}

export function Register() {
  const { signUp, session, profile, marking: myMarking } = useAuth();
  const nav = useNavigate();
  const say = useToast();
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ full_name: '', phone: '', password: '', marking: 'APL/', address: '', city: '' });
  const [avail, setAvail] = useState<null | boolean>(null);
  const [registering, setRegistering] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const mk = f.marking.toUpperCase().trim();

  useEffect(() => {
    setAvail(null);
    if (!MARKING_RE.test(mk)) return;
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('marking_available', { p_code: mk });
      setAvail(Boolean(data));
    }, 350);
    return () => clearTimeout(t);
  }, [mk]);

  if (session && profile && !registering) return <Navigate to={homeFor(profile.role)} replace />;

  const mkMsg = mk.length <= 4 ? 'APL/ lalu 3–6 huruf, misalnya APL/CTRA. Dikonfirmasi admin lewat WhatsApp.' : !MARKING_RE.test(mk) ? 'Minimal 3 huruf, maksimal 6.' : avail === null ? 'Mengecek…' : avail ? 'Tersedia.' : 'Sudah dipakai. Pilih yang lain.';
  const mkColor = avail === true ? 'var(--green)' : MARKING_RE.test(mk) && avail === false ? 'var(--red)' : 'var(--muted)';
  const phoneOk = normPhone(f.phone).length >= 10;

  function next(e: FormEvent) {
    e.preventDefault(); setErr('');
    if (!f.full_name.trim()) return setErr('Isi nama.');
    if (!phoneOk) return setErr('Nomor HP belum lengkap.');
    if (f.password.length < 6) return setErr('Password minimal 6 karakter.');
    if (!avail) return setErr('Pilih marking yang tersedia.');
    setStep(2);
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true); setRegistering(true);
    try { await signUp({ ...f, marking: mk }); setStep(3); } catch (e) { setErr(errText(e)); setRegistering(false); } finally { setBusy(false); }
  }
  const code = myMarking || mk;
  return (
    <div className="auth-wrap bg">
      <div className="auth-card glass rise">
        <img className="logo" src="/logo.png" alt="APL Trading and Logistics" />
        <div className="steps" aria-label={'Langkah ' + step + ' dari 3'}>{[1, 2, 3].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}</div>
        {step === 1 && (
          <form className="stack" onSubmit={next}>
            <h1 className="head" style={{ fontSize: 24, fontWeight: 800 }}>Daftar customer</h1>
            <label className="field">Nama<input className="input" value={f.full_name} onChange={set('full_name')} autoComplete="name" required /></label>
            <label className="field">Nomor HP (WhatsApp)<input className="input" value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="0812xxxxxxxx" required /></label>
            <label className="field">Password<input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={6} required /><span className="hint">Minimal 6 karakter.</span></label>
            <label className="field">Marking
              <input className="input head" style={{ fontWeight: 800, textTransform: 'uppercase' }} value={f.marking} onChange={(e) => setF({ ...f, marking: cleanMarking(e.target.value) })} autoCapitalize="characters" maxLength={10} required />
              <span className="hint" style={{ color: mkColor }}>{mkMsg}</span>
            </label>
            {err && <span className="err" role="alert">{err}</span>}
            <button className="btn btn-primary btn-block press">Lanjut</button>
            <div className="between sm"><span className="muted">Sudah punya akun?</span><Link to="/masuk" className="b">Masuk</Link></div>
          </form>
        )}
        {step === 2 && (
          <form className="stack" onSubmit={submit}>
            <h1 className="head" style={{ fontSize: 24, fontWeight: 800 }}>Alamat pengiriman di Indonesia</h1>
            <span className="sm muted">Alamat tujuan barang setelah tiba di Indonesia. Bisa diubah nanti di Profil.</span>
            <label className="field">Alamat lengkap<textarea className="input" rows={3} value={f.address} onChange={set('address')} required /></label>
            <label className="field">Kota<input className="input" value={f.city} onChange={set('city')} required /></label>
            {err && <span className="err" role="alert">{err}</span>}
            <div className="row"><button type="button" className="btn press" onClick={() => setStep(1)}>Kembali</button><button className="btn btn-primary press grow" disabled={busy}>{busy ? 'Menyimpan…' : 'Daftar'}</button></div>
          </form>
        )}
        {step === 3 && (
          <div className="stack">
            <h1 className="head" style={{ fontSize: 24, fontWeight: 800 }}>Konfirmasi marking ke admin</h1>
            <span className="sm" style={{ lineHeight: 1.55 }}>Akun sudah dibuat. Marking <b>{code}</b> aktif setelah dikonfirmasi admin. Sebelum itu resi belum bisa diinput.</span>
            {ADMIN_WA && <a className="btn btn-wa btn-block press" href={waLink(ADMIN_WA, confirmText(f.full_name, normPhone(f.phone), code))} target="_blank" rel="noreferrer">Kirim konfirmasi lewat WhatsApp</a>}
            <span className="sm" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>Alamat gudang untuk checkout di Taobao, 1688, atau Pinduoduo. Marking <b>{code}</b> wajib ada di akhir alamat.</span>
            <div className="glass-dark card-lg" lang="zh" style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-line' }}>
              收件人: {WAREHOUSE.name}{'\n'}电话: {WAREHOUSE.phone}{'\n'}地址: 广东省广州市白云区龙归街道{WAREHOUSE.street}<b style={{ color: 'var(--yellow)' }}>{code}</b>
            </div>
            <button className="btn press" onClick={async () => { await copyText(fullAddress(code)); say('Alamat tersalin'); }}>Salin alamat lengkap</button>
            <button className="btn press" onClick={() => nav('/', { replace: true })}>Ke beranda</button>
          </div>
        )}
      </div>
    </div>
  );
}

export function NotConfigured() {
  return (
    <div className="auth-wrap bg">
      <div className="auth-card glass">
        <img className="logo" src="/logo.png" alt="APL Trading and Logistics" />
        <h1 className="head" style={{ fontSize: 22, fontWeight: 800 }}>Koneksi Supabase belum diisi</h1>
        <span className="sm">Isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di file <code>.env.local</code> (lokal) atau di pengaturan Environment variables Cloudflare Pages, lalu build ulang.</span>
      </div>
    </div>
  );
}
