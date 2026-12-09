import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { ADMIN_WA, prettyPhone, waLink } from '../lib/format';
import { Icon, useToast } from './ui';

export const confirmText = (name: string, phone: string | null | undefined, code: string) =>
  `Halo admin APL, saya baru daftar dan minta konfirmasi marking.\nNama: ${name}\nNomor HP: ${prettyPhone(phone ?? null)}\nMarking: ${code}`;

/** Kartu untuk customer yang markingnya belum dikonfirmasi admin. */
export function PendingMarking() {
  const { profile, marking, refresh, markingApproved } = useAuth();
  const say = useToast();
  const [busy, setBusy] = useState(false);
  if (markingApproved || !marking) return null;
  return (
    <section className="glass card-lg rise stack" style={{ gap: 10, borderColor: 'rgba(202,138,4,.45)', background: 'rgba(254,243,199,.7)' }}>
      <span className="b" style={{ fontSize: 16 }}>Marking {marking} menunggu konfirmasi admin</span>
      <span className="sm" style={{ lineHeight: 1.55 }}>Resi bisa diinput setelah marking dikonfirmasi. Kirim pesan konfirmasi ke admin lewat WhatsApp.</span>
      <div className="row wrap" style={{ gap: 8 }}>
        {ADMIN_WA && <a className="btn btn-wa press" href={waLink(ADMIN_WA, confirmText(profile?.full_name || '', profile?.phone, marking))} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Konfirmasi ke admin</a>}
        <button className="btn press" disabled={busy} onClick={async () => { setBusy(true); await refresh(); setBusy(false); say('Status diperbarui'); }}>{busy ? 'Mengecek…' : 'Cek lagi'}</button>
      </div>
    </section>
  );
}
