import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { errText, supabase } from '../../lib/supabase';
import { ADMIN_WA, dt, prettyPhone, waLink } from '../../lib/format';
import { Icon, useToast } from '../../components/ui';
import { CustShell } from './Home';

export function PasswordForm() {
  const say = useToast();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState({ a: '', b: '' });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (pw.a.length < 6) return say('Password minimal 6 karakter.');
    if (pw.a !== pw.b) return say('Ulangi password belum sama.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw.a });
    setBusy(false);
    if (error) return say(errText(error));
    say('Password diganti'); setOpen(false); setPw({ a: '', b: '' });
  }
  if (!open) return <button className="between press" onClick={() => setOpen(true)} style={{ border: 0, background: 'none', padding: '13px 0', fontWeight: 600, fontSize: 14, width: '100%' }}>Ubah password<Icon name="chev" size={16} color="#525252" /></button>;
  return (
    <div className="stack rise" style={{ padding: '10px 0' }}>
      <label className="field">Password baru<input className="input" type="password" autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} /></label>
      <label className="field">Ulangi password baru<input className="input" type="password" autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} /></label>
      <div className="row"><button className="btn press grow" onClick={() => setOpen(false)}>Batal</button><button className="btn btn-primary press grow" disabled={busy} onClick={save}>Simpan</button></div>
    </div>
  );
}

export function LogoutButton() {
  const { signOut } = useAuth();
  const nav = useNavigate();
  return <button className="btn btn-danger btn-block press" onClick={async () => { await signOut(); nav('/masuk', { replace: true }); }}>Keluar</button>;
}

export default function Profile() {
  const { profile, marking, refresh } = useAuth();
  const say = useToast();
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ full_name: '', address: '', city: '' });
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const start = () => { setF({ full_name: profile.full_name, address: profile.address || '', city: profile.city || '' }); setEdit(true); };
  async function save() {
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ full_name: f.full_name.trim(), address: f.address.trim(), city: f.city.trim() }).eq('id', profile!.id);
    setBusy(false);
    if (error) return say(errText(error));
    await refresh(); setEdit(false); say('Data diri tersimpan');
  }
  const Row = ({ a, b }: { a: string; b: string }) => <div className="between" style={{ padding: '10px 0', borderTop: '1px solid rgba(20,20,20,.06)', fontSize: 14, alignItems: 'flex-start' }}><span className="muted">{a}</span><span className="b" style={{ textAlign: 'right' }}>{b}</span></div>;
  return (
    <CustShell>
      <h1 className="page-title rise">Profil</h1>
      <div className="split">
        <div className="side stack" style={{ position: 'static' }}>
          <section className="glass-dark sheen card-lg row rise" style={{ gap: 14 }}>
            <span className="head" style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 28, background: 'var(--yellow)', color: 'var(--ink)', fontWeight: 800, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{profile.full_name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
            <span className="stack" style={{ gap: 4 }}><span style={{ fontSize: 18, fontWeight: 700 }}>{profile.full_name}</span><span className="sm" style={{ color: '#D4D4D4' }}>{prettyPhone(profile.phone)}</span>
              <span className="head pill" style={{ alignSelf: 'flex-start', color: 'var(--ink)', background: 'var(--yellow)', fontWeight: 800 }}>{marking}</span></span>
          </section>
          <section className="glass rise" style={{ borderRadius: 20, padding: '2px 18px' }}>
            <PasswordForm />
            <Link to="/panduan" className="between press" style={{ padding: '13px 0', borderTop: '1px solid var(--line)', textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>Panduan<Icon name="chev" size={16} color="#525252" /></Link>
            {ADMIN_WA && <a href={waLink(ADMIN_WA, `Halo admin APL, saya ${marking}.`)} target="_blank" rel="noreferrer" className="between press" style={{ padding: '13px 0', borderTop: '1px solid var(--line)', textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>Chat admin WhatsApp<Icon name="chev" size={16} color="#525252" /></a>}
          </section>
          <span className="only-d"><LogoutButton /></span>
        </div>
        <div className="main stack">
          <section className="glass card-lg stack rise" style={{ gap: 0 }}>
            <div className="between" style={{ paddingBottom: 6 }}><h2 style={{ fontSize: 16 }}>Data diri</h2>{!edit && <button className="btn btn-sm press" style={{ borderRadius: 999 }} onClick={start}>Ubah</button>}</div>
            {!edit ? (
              <div>
                <Row a="Nama" b={profile.full_name} />
                <Row a="Nomor HP" b={prettyPhone(profile.phone)} />
                <Row a="Marking" b={marking || '—'} />
                <Row a="Alamat" b={[profile.address, profile.city].filter(Boolean).join(', ') || '—'} />
                <Row a="Terdaftar" b={dt(profile.created_at, false)} />
              </div>
            ) : (
              <div className="stack rise" style={{ paddingTop: 6 }}>
                <label className="field">Nama<input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></label>
                <label className="field">Nomor HP<input className="input" value={prettyPhone(profile.phone)} disabled /><span className="hint">Nomor HP dipakai untuk masuk. Perubahan lewat admin.</span></label>
                <label className="field">Marking<input className="input" value={marking || ''} disabled /><span className="hint">Perubahan marking lewat admin.</span></label>
                <label className="field">Alamat pengiriman<textarea className="input" rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
                <label className="field">Kota<input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></label>
                <div className="row"><button className="btn press grow" onClick={() => setEdit(false)}>Batal</button><button className="btn btn-primary press grow" disabled={busy} onClick={save}>Simpan</button></div>
              </div>
            )}
          </section>
          <span className="only-m"><LogoutButton /></span>
        </div>
      </div>
    </CustShell>
  );
}
