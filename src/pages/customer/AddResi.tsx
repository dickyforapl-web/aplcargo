import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { errText, supabase } from '../../lib/supabase';
import { TRACKING_RE, normTracking } from '../../lib/format';
import { guessCourier } from '../../lib/tracking';
import { Icon, useToast } from '../../components/ui';
import { CustShell } from './Home';
import { useAuth } from '../../lib/auth';
import { PendingMarking } from '../../components/PendingMarking';

export default function AddResi() {
  const { markingApproved } = useAuth();
  const nav = useNavigate();
  const say = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<string[]>([]);

  const all = [...new Set(text.split(/[\s,;]+/).map(normTracking).filter(Boolean))];
  const bad = all.filter((x) => !TRACKING_RE.test(x));
  const list = all.filter((x) => TRACKING_RE.test(x));

  async function paste() {
    try { const t = await navigator.clipboard.readText(); setText(text ? text.trimEnd() + '\n' + t : t); }
    catch { say('Tidak bisa membaca clipboard. Tekan lama di kolom lalu pilih Tempel.'); }
  }

  async function save() {
    if (!list.length) return;
    setBusy(true); setErrs([]);
    const fails: string[] = []; let ok = 0;
    for (const no of list) {
      const { error } = await supabase.from('resi').insert({ tracking_no: no, courier: guessCourier(no) || null } as never);
      if (error) fails.push(no + ': ' + errText(error)); else ok++;
    }
    setBusy(false);
    if (fails.length) { setErrs(fails); if (ok) say(ok + ' resi tersimpan'); return; }
    say(ok + ' resi tersimpan');
    nav('/resi');
  }

  if (!markingApproved) return <CustShell><h1 className="page-title rise">Tambah resi</h1><PendingMarking /></CustShell>;
  return (
    <CustShell>
      <h1 className="page-title rise">Tambah resi</h1>
      <div className="stack" style={{ maxWidth: 640 }}>
        <label className="glass card field rise">
          <span className="between">Nomor resi<button type="button" className="btn press" style={{ height: 34, fontSize: 13 }} onClick={paste}><Icon name="copy" size={16} />Tempel</button></span>
          <textarea className="input head" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={'SF1402955512037\n75391200348812'} style={{ fontWeight: 600, fontSize: 16 }} autoCapitalize="characters" spellCheck={false} />
          <span className="hint" style={{ color: bad.length ? 'var(--red)' : list.length ? 'var(--green)' : undefined }}>
            {bad.length ? `${bad.length} nomor formatnya tidak dikenali: ${bad.slice(0, 3).join(', ')}` : list.length ? `${list.length} nomor siap disimpan` : 'Salin nomor resi dari aplikasi belanja lalu tempel di sini, atau ketik. Lebih dari satu: pisahkan dengan baris baru.'}
          </span>
        </label>
        {errs.length > 0 && <div className="note-red">{errs.map((e) => <div key={e}>{e}</div>)}</div>}
        <button className="btn btn-primary btn-block press" disabled={!list.length || busy} onClick={save}>{busy ? 'Menyimpan…' : list.length ? `Simpan ${list.length} resi` : 'Simpan'}</button>
      </div>
    </CustShell>
  );
}
