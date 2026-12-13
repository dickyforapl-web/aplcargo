import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { ADMIN_WA, FREE_RESI, LATE_DAYS, MAX_RESI, RESI_FEE_RMB, STATUS, VOL_DIVISOR, WAREHOUSE, copyText, fullAddress, num, waLink } from '../../lib/format';
import { Icon, Pill, useToast } from '../../components/ui';
import { CustShell } from './Home';

const TOPICS: [string, string, string][] = [
  ['alamat', 'Alamat gudang', 'Salin per kolom untuk formulir alamat'],
  ['aturan', 'Aturan konsolidasi', `${FREE_RESI} resi gratis per trip, maksimal ${MAX_RESI}`],
  ['cara', 'Cara mengisi alamat saat belanja', 'Taobao, 1688, Pinduoduo'],
  ['foto', 'Cara salin nomor resi', 'Dari aplikasi belanja ke Tambah resi'],
  ['status', 'Arti status resi', 'Dari Menunggu sampai Dikirim'],
  ['waktu', 'Perkiraan waktu', 'Dari penjual sampai Indonesia'],
  ['tarif', 'Tarif dan cara hitung', 'Laut per kg atau CBM, udara per kg'],
  ['larangan', 'Barang yang tidak bisa dikirim', 'Cek sebelum checkout'],
  ['masalah', 'Kalau paket bermasalah', 'Belum tiba, tanpa marking, rusak'],
  ['penjual', 'Pesan untuk penjual', 'Teks Mandarin siap salin'],
  ['syarat', 'Syarat dan ketentuan', 'Mengirim berarti paham dan setuju'],
  ['faq', 'Pertanyaan umum', 'Lupa password, paket lebih dulu tiba'],
];

function Steps({ items }: { items: [string, string][] }) {
  return <div className="stack">{items.map(([t, d], i) => (
    <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 12 }}>
      <span style={{ width: 28, height: 28, flexShrink: 0, borderRadius: 14, background: 'var(--yellow)', fontWeight: 800, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
      <span className="stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 14 }}>{t}</span><span className="sm muted" style={{ lineHeight: 1.5 }}>{d}</span></span>
    </div>))}</div>;
}
const Sec = ({ title, children }: { title?: string; children: ReactNode }) => <section className="glass card-lg stack rise">{title && <h2 style={{ fontSize: 16 }}>{title}</h2>}{children}</section>;

function Address({ m }: { m: string }) {
  const say = useToast();
  const [cp, setCp] = useState('');
  const fields: [string, string, string][] = [
    ['n', 'Penerima (收件人)', WAREHOUSE.name], ['t', 'Telepon (电话)', WAREHOUSE.phone],
    ['r', 'Wilayah (所在地区)', WAREHOUSE.region], ['a', 'Alamat detail (详细地址)', WAREHOUSE.street + m],
  ];
  return (
    <section className="glass-dark sheen card-lg stack rise" style={{ gap: 4 }}>
      <h2 style={{ fontSize: 16, marginBottom: 4 }}>Alamat gudang Guangzhou</h2>
      <span className="small" style={{ color: '#D4D4D4', marginBottom: 6 }}>Salin per kolom sesuai formulir alamat di aplikasi belanja.</span>
      {fields.map(([k, l, v]) => (
        <div key={k} className="between" style={{ padding: '10px 0', borderTop: '1px solid rgba(255,255,255,.1)' }}>
          <div lang="zh" className="stack" style={{ gap: 2, minWidth: 0 }}><span className="small" style={{ color: '#A3A3A3' }}>{l}</span><span style={{ fontSize: 14, lineHeight: 1.45 }}>{v}</span></div>
          <button className="btn btn-sm press" style={{ borderRadius: 999, background: cp === k ? 'var(--green)' : 'rgba(255,255,255,.12)', color: '#fff', borderColor: 'rgba(255,255,255,.2)' }}
            onClick={async () => { await copyText(v); setCp(k); setTimeout(() => setCp(''), 1500); }}>{cp === k ? 'Tersalin' : 'Salin'}</button>
        </div>
      ))}
      <button className="btn btn-primary press" style={{ marginTop: 6 }} onClick={async () => { await copyText(fullAddress(m)); say('Alamat lengkap tersalin'); }}>Salin alamat lengkap</button>
      <span className="note-yellow" style={{ marginTop: 6, color: 'var(--ink)' }}>{m} wajib ada di akhir alamat detail. Tanpa marking, paket masuk antrean paket tak dikenal.</span>
    </section>
  );
}

const Dot = ({ children, c = 'var(--yellow)' }: { children: ReactNode; c?: string }) => (
  <div className="row" style={{ alignItems: 'flex-start' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: c, marginTop: 6, flexShrink: 0 }} /><span style={{ fontSize: 14, lineHeight: 1.5 }}>{children}</span></div>
);
function PriceTable({ title, unit, rows, foot, eta }: { title: string; unit: string; rows: [string, string][]; foot: string; eta: string }) {
  return (
    <Sec title={title}>
      <div className="stack" style={{ gap: 0 }}>{rows.map(([a, b], i) => (
        <div key={a} className="between" style={{ padding: '10px 0', borderTop: i ? '1px solid var(--line)' : 0, gap: 12, alignItems: 'flex-start' }}>
          <span className="sm" style={{ lineHeight: 1.45 }}>{a}</span><span className="head b" style={{ fontSize: 15, flexShrink: 0, textAlign: 'right' }}>{b}<span className="small muted" style={{ fontWeight: 500 }}> /{unit}</span></span>
        </div>))}</div>
      <div className="between wrap small muted" style={{ gap: 8 }}><span>{foot}</span><span className="b" style={{ color: 'var(--ink)' }}>ETA {eta}</span></div>
    </Sec>
  );
}

function Calc() {
  const [v, setV] = useState({ p: 50, l: 40, t: 30, q: 1 });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: Math.max(0, Number(e.target.value) || 0) });
  const vol = v.p * v.l * v.t * v.q;
  return (
    <Sec title="Hitung ukuran kardus">
      <span className="sm muted" style={{ lineHeight: 1.5 }}>Laut dihitung dari volume. Udara dihitung dari berat asli atau berat volume, mana yang lebih besar.</span>
      <div className="grid2" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
        {([['p', 'P (cm)'], ['l', 'L (cm)'], ['t', 'T (cm)'], ['q', 'Kardus']] as const).map(([k, l]) => (
          <label key={k} className="field" style={{ fontWeight: 400 }}>{l}<input className="input" type="number" min={0} value={v[k]} onChange={set(k)} /></label>
        ))}
      </div>
      <div className="grid2">
        <div className="card" style={{ background: 'rgba(255,255,255,.7)' }}><span className="small muted">Volume (laut)</span><div className="head" style={{ fontSize: 22, fontWeight: 800 }}>{num(vol / 1e6, 3)} CBM</div></div>
        <div className="card" style={{ background: 'rgba(255,255,255,.7)' }}><span className="small muted">Berat volume (udara)</span><div className="head" style={{ fontSize: 22, fontWeight: 800 }}>{num(vol / VOL_DIVISOR, 1)} kg</div></div>
      </div>
      <span className="small muted">CBM = P × L × T (cm) ÷ 1.000.000. Berat volume = P × L × T ÷ {num(VOL_DIVISOR)}.</span>
    </Sec>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  const items: [string, string][] = [
    ['Paket sampai sebelum resi diinput?', 'Paket tetap dicatat gudang. Begitu resi diinput, statusnya langsung berubah jadi Diterima.'],
    ['Lupa menulis marking di alamat?', 'Segera input resinya dan hubungi admin. Paket tanpa marking masuk antrean paket tak dikenal sampai dicocokkan.'],
    ['Satu resi isinya beberapa kardus?', 'Buka resinya di menu Resi, lalu isi Jumlah koli selama paket belum tiba. Gudang men-scan setiap kardus. Kalau baru sebagian yang tiba, statusnya Diterima sebagian, dan repack menunggu sampai semua kardus lengkap.'],
    ['Satu pesanan dikirim dalam beberapa paket?', 'Setiap paket biasanya punya nomor resi sendiri. Input semua nomornya supaya jumlah koli di marking cocok.'],
    ['Lupa password?', 'Tekan Lupa password? di halaman masuk untuk chat admin. Password akan dikembalikan ke marking.'],
  ];
  return <div className="list">{items.map(([q, a], i) => (
    <div key={i} className="glass" style={{ borderRadius: 14, overflow: 'hidden' }}>
      <button className="press" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} style={{ width: '100%', border: 0, background: 'transparent', padding: '14px 16px', display: 'flex', justifyContent: 'space-between', gap: 12, textAlign: 'left', fontWeight: 700, fontSize: 14 }}>{q}<span className="muted" style={{ fontSize: 20, lineHeight: 1 }}>{open === i ? '−' : '+'}</span></button>
      {open === i && <p className="rise sm muted" style={{ margin: 0, padding: '0 16px 14px', lineHeight: 1.6 }}>{a}</p>}
    </div>))}</div>;
}

function Topic({ k, m }: { k: string; m: string }) {
  const say = useToast();
  const msg = `您好，请在每个包裹外箱写上唛头 ${m}。发货后请把快递单号发给我。谢谢！`;
  switch (k) {
    case 'alamat': return <Address m={m} />;
    case 'aturan': return <div className="stack">
      <section className="glass-dark sheen card-lg stack" style={{ gap: 6 }}>
        <span className="small" style={{ color: '#D4D4D4' }}>Berlaku untuk kirim laut (KG/CBM)</span>
        <span className="head" style={{ fontSize: 22, fontWeight: 800, color: 'var(--yellow)' }}>Konsolidasi gratis</span>
        <span className="sm" style={{ color: '#E5E5E5', lineHeight: 1.5 }}>Gudang bantu repack dan menyatukan barang. Tidak bisa ball press.</span>
      </section>
      <Sec title="Konsolidasi marketplace">
        <span className="small muted">Taobao, 1688, Pinduoduo. 1 trip = semua resi yang digabung dalam satu kiriman.</span>
        <Steps items={[
          [`Maksimal ${FREE_RESI} resi per trip, gratis`, `Resi ke-1 sampai ke-${FREE_RESI} tidak dikenakan biaya konsolidasi.`],
          [`Resi ke-${FREE_RESI + 1} dan seterusnya ${RESI_FEE_RMB} RMB per resi`, `Maksimal ${MAX_RESI} resi dalam 1 trip. Aplikasi menolak resi ke-${MAX_RESI + 1}.`],
          ['Wajib input resi', 'Setelah belanja, masukkan nomor resi di menu Tambah resi.'],
          ['Resi yang tidak diinput tidak bisa dikomplain', 'Gudang hanya mencocokkan paket dengan resi yang ada di aplikasi.'],
          ['Hanya untuk kirim via APL (KG/CBM)', 'Kalau setelah konsolidasi dan hitung ongkir Anda tidak setuju lalu ingin menarik barang ke gudang lain, biayanya 250 RMB per 10 resi.'],
        ]} />
        <Link to="/resi/tambah" className="btn btn-primary press">Tambah resi</Link>
      </Sec>
      <Sec title="Mengirim berarti setuju">
        <Dot>Barang diterima di gudang berarti siap repack dan kirim.</Dot>
        <Dot>Tidak melayani return.</Dot>
        <Dot>Gudang tidak bisa membuka dan menghitung jumlah PCS barang.</Dot>
      </Sec>
      <span className="note-red">Pastikan barang sudah sesuai sebelum dikirim ke gudang. Dengan mengirim barang ke gudang APL, Anda dianggap sudah membaca, memahami, dan menyetujui seluruh ketentuan konsolidasi ini.</span>
    </div>;

    case 'cara': return <Sec title="Cara mengisi alamat saat belanja"><Steps items={[
      ['Buka alamat pengiriman', 'Di Taobao, 1688, atau Pinduoduo: menu akun, lalu Alamat pengiriman (收货地址), lalu tambah alamat baru.'],
      ['Isi penerima dan telepon', `Penerima ${WAREHOUSE.name}, telepon ${WAREHOUSE.phone}.`],
      ['Pilih wilayah', WAREHOUSE.region + '.'],
      ['Isi alamat detail', `Salin alamat detail. Pastikan ${m} ada di bagian akhir.`],
      ['Checkout, lalu input resi', 'Setelah penjual mengirim, salin nomor resi dan masukkan di menu Tambah resi.'],
    ]} /><Link to="/resi/tambah" className="btn btn-primary press">Tambah resi</Link></Sec>;
    case 'foto': return <Sec title="Cara salin nomor resi"><Steps items={[
      ['Buka detail pengiriman', 'Di aplikasi belanja buka pesanan, lalu Lihat pengiriman (查看物流) sampai nomor resi (运单号) terlihat.'],
      ['Salin nomor resi', 'Tekan lama nomor resi lalu pilih Salin (复制). Nomor pesanan (订单号) bukan nomor resi.'],
      ['Tempel di Tambah resi', 'Buka Tambah resi, tekan Tempel, lalu Simpan. Beberapa nomor boleh sekaligus, satu nomor per baris.'],
    ]} /><Link to="/resi/tambah" className="btn btn-primary press">Tambah resi</Link></Sec>;
    case 'status': return <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>{Object.values(STATUS).map((s) => (
      <div key={s.label} className="glass card stack rise" style={{ gap: 6 }}><Pill fg={s.fg} bg={s.bg}>{s.label}</Pill><span className="sm muted" style={{ lineHeight: 1.5 }}>{s.desc}</span></div>))}</div>;
    case 'waktu': return <Sec title="Perkiraan waktu">
      {([['Penjual ke gudang Guangzhou', 'Bervariasi', 'Tergantung penjual dan ekspedisi di China.'], ['Menunggu semua resi tiba', 'Bervariasi', 'Repack dimulai setelah semua resi di marking lengkap.'], ['Laut per kg', '3–6 minggu', 'Sampai Sumatra dan Jawa.'], ['Laut per CBM', '4–7 minggu', 'Sampai Jakarta.'], ['Udara', '7–14 hari', 'Sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta.']] as const).map(([a, b, c]) => (
        <div key={a} className="between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)', alignItems: 'flex-start' }}><span className="stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 14 }}>{a}</span>{c && <span className="small muted">{c}</span>}</span><span className="head b" style={{ fontSize: 15, flexShrink: 0 }}>{b}</span></div>))}
      <span className="note-yellow">ETA bisa berubah kalau terjadi redline atau terkena random check. Libur nasional China seperti Imlek dan Golden Week (1–7 Oktober) juga membuat penjual dan ekspedisi berhenti beberapa hari.</span></Sec>;
    case 'tarif': return <div className="stack">
      <PriceTable title="Laut per kg" unit="kg" rows={[['30 kg (bisa gabung baju, sepatu, dll)', 'Rp 75.000'], ['31–350 kg (bisa gabung baju, sepatu, dll)', 'Rp 70.000']]} foot="Bersih se-Pulau Sumatra dan Jawa. Minimal 30 kg." eta="3–6 minggu" />
      <PriceTable title="Udara" unit="kg" rows={[['3–200 kg (bisa gabung baju, sepatu, dll)', 'Rp 220.000']]} foot="Bersih sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta. Minimal 3 kg." eta="7–14 hari" />
      <PriceTable title="Laut per CBM" unit="CBM" rows={[
        ['Non lartas / umum', 'Rp 6.300.000'], ['Lartas berat (contoh: makanan)', 'Rp 7.600.000'], ['Lartas ringan (contoh: tas)', 'Rp 6.600.000'],
        ['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Semi garment (handuk, sarung tangan, kaos kaki, pakaian dalam)', 'Rp 8.300.000'],
        ['Hot item (kosmetik, obat)', 'Rp 8.600.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000'],
      ]} foot="Bersih sampai Jakarta. Minimal 0,3 CBM non garment, 0,5 CBM garment per sekali masuk gudang." eta="4–7 minggu" />
      <Calc />
      <Sec title="Pembayaran"><span className="sm" style={{ lineHeight: 1.6 }}>Tagihan dikirim admin setelah repack, karena berat dan ukuran baru pasti setelah paket digabung. Hasil repack (jumlah kardus, berat, volume) tampil di Beranda. Resi ke-{FREE_RESI + 1} dan seterusnya dalam satu trip ditagih {RESI_FEE_RMB} RMB per resi.</span></Sec>
      <span className="small muted">Harga bisa berubah tanpa pemberitahuan sebelumnya. Harga terbaru selalu bisa ditanyakan ke admin.</span>
    </div>;
    case 'larangan': return <Sec title="Barang yang tidak bisa dikirim">
      <span className="sm b" style={{ color: 'var(--red)' }}>Tidak diterima</span>
      {['Battery dan powerbank', 'Senjata, amunisi, dan replikanya', 'Narkotika dan obat terlarang', 'Bahan mudah terbakar atau meledak, termasuk korek gas dan kembang api', 'Uang dan dokumen palsu', 'Barang project yang punya deadline (tanggal batas waktu tertentu)'].map((b) => <span key={b} className="sm" style={{ padding: '9px 12px', borderRadius: 10, background: 'rgba(220,38,38,.07)' }}>{b}</span>)}
      <span className="sm b" style={{ color: 'var(--orange-text)' }}>Tanya admin sebelum checkout</span>
      <div className="row wrap" style={{ gap: 6 }}>{['Barang dengan baterai bawaan', 'Cairan, pasta, kosmetik', 'Makanan, minuman, suplemen', 'Obat dan alat kesehatan', 'Barang bermerek', 'Magnet dan serbuk'].map((b) => <span key={b} className="sm" style={{ padding: '7px 11px', borderRadius: 999, background: 'rgba(244,81,30,.1)', border: '1px solid rgba(244,81,30,.25)' }}>{b}</span>)}</div>
      <span className="note-yellow">Ragu dengan barang tertentu? Tanya admin sebelum checkout. Gudang tidak menerima permintaan ukur ulang barang.</span></Sec>;
    case 'masalah': return <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>{([
      [`Resi belum tiba lebih dari ${LATE_DAYS} hari`, 'Tanyakan ke penjual apakah paket sudah dikirim, lalu cocokkan nomor resi dengan yang ada di aplikasi belanja.', 'Gudang hanya bisa mencatat paket yang sudah tiba.'],
      ['Paket tiba tanpa marking', 'Input nomor resinya. Kalau sudah diinput tapi belum cocok, kirim screenshot pesanan ke admin.', 'Paket disimpan sebagai paket tak dikenal, lalu dicocokkan dengan resi yang diinput.'],
      ['Status Bermasalah', 'Buka detail resi untuk membaca catatan admin. Minta foto paket ke admin kalau perlu.', 'Admin menulis catatan di resi dan menghubungi lewat WhatsApp.'],
      ['Salah input nomor resi', 'Hapus dari detail resi selama statusnya Menunggu, lalu input nomor yang benar.', 'Kalau sudah Diterima, admin yang membetulkan.'],
    ] as const).map(([t, y, a]) => (
      <div key={t} className="glass card stack" style={{ gap: 10 }}><span className="b" style={{ fontSize: 15 }}>{t}</span>
        <div className="stack" style={{ gap: 2 }}><span className="small b muted">YANG ANDA LAKUKAN</span><span className="sm" style={{ lineHeight: 1.5 }}>{y}</span></div>
        <div className="stack" style={{ gap: 2 }}><span className="small b muted">DARI APL</span><span className="sm muted" style={{ lineHeight: 1.5 }}>{a}</span></div></div>))}</div>;
    case 'penjual': return <div className="stack">
      <section className="glass-dark card-lg stack">
        <span className="sm b" style={{ color: 'var(--yellow)' }}>Kirim ke penjual lewat chat toko</span>
        <p lang="zh" style={{ margin: 0, fontSize: 16, lineHeight: 1.6 }}>{msg}</p>
        <p className="small" style={{ margin: 0, color: '#D4D4D4', lineHeight: 1.5 }}>Artinya: Tolong tulis marking {m} di setiap kardus. Setelah dikirim, mohon kirimkan nomor resinya. Terima kasih.</p>
        <button className="btn btn-sm press" style={{ alignSelf: 'flex-start', borderRadius: 999, background: 'rgba(255,255,255,.12)', color: '#fff', borderColor: 'rgba(255,255,255,.25)' }} onClick={async () => { await copyText(msg); say('Pesan tersalin'); }}>Salin pesan</button>
      </section>
      <Sec title="Yang perlu diperhatikan">{[`Minta marking ${m} ditulis juga di kardus, bukan hanya di alamat.`, 'Satu pesanan bisa dikirim dalam beberapa paket. Input semua nomor resinya.', 'Cek lagi alamat tersimpan di aplikasi belanja setiap kali checkout.', 'Simpan screenshot halaman pengiriman sampai paket diterima gudang.'].map((t) => (
        <div key={t} className="row" style={{ alignItems: 'flex-start' }}><span style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--yellow)', marginTop: 6, flexShrink: 0 }} /><span style={{ fontSize: 14, lineHeight: 1.5 }}>{t}</span></div>))}</Sec>
    </div>;
    case 'syarat': return <div className="stack">
      <Sec title="Syarat dan ketentuan">
        <span className="small muted">Mengirim berarti paham dan setuju.</span>
        <Steps items={[
          ['Konfirmasi admin', 'Wajib konfirmasi admin APL sebelum mengirim ke gudang.'],
          ['ETA bisa berubah', 'Kalau terjadi redline dan terkena random check.'],
          ['Minimal CBM', 'Non garment 0,3 CBM dan garment 0,5 CBM, per sekali masuk gudang.'],
          ['Minimal laut per kg', '30 kg.'],
          ['Minimal udara', '3 kg.'],
          ['Harga door to door', 'Harga tertera sudah terima bersih door to door untuk dalam Jakarta.'],
          ['Barang project', 'Tidak menerima barang project yang punya deadline (tanggal batas waktu tertentu).'],
          ['Ukur ulang', 'Tidak menerima ukur ulang barang.'],
          ['Battery dan powerbank', 'Tidak diterima.'],
          ['Kerusakan dan kehilangan', 'APL tidak bertanggung jawab atas kerusakan atau kehilangan selama pengiriman kalau barang rawan pecah atau penyok, kemasannya tidak baik, atau tidak sesuai standar dari supplier atau shipper.'],
        ]} />
      </Sec>
      <Link to="/panduan/aturan" className="glass card between press" style={{ textDecoration: 'none' }}><span className="stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 14 }}>Aturan konsolidasi</span><span className="small muted">{FREE_RESI} resi gratis per trip, maksimal {MAX_RESI}</span></span><Icon name="chev" size={16} color="#525252" /></Link>
      <span className="small muted">Syarat dan ketentuan lengkap dilampirkan sebelum pengiriman dan bisa berubah tanpa pemberitahuan sebelumnya.</span>
    </div>;
    case 'faq': return <Faq />;
    default: return null;
  }
}

const Help = ({ m }: { m: string }) => (
  <section className="glass card-lg stack rise">
    <span className="b" style={{ fontSize: 15 }}>Masih ada pertanyaan?</span>
    <span className="sm muted">Admin APL Cargo membalas lewat WhatsApp pada jam kerja.</span>
    {ADMIN_WA ? <a className="btn btn-wa press" href={waLink(ADMIN_WA, `Halo admin APL, saya ${m}.`)} target="_blank" rel="noreferrer"><Icon name="wa" size={18} color="#fff" />Chat admin</a> : <span className="small muted">Nomor WhatsApp admin belum diatur.</span>}
  </section>
);

export default function Guide() {
  const { topic } = useParams();
  const nav = useNavigate();
  const { marking } = useAuth();
  const m = marking || 'APL/XXXX';
  const cur = TOPICS.find((t) => t[0] === topic);
  return (
    <CustShell>
      {/* HP: daftar topik → isi. Desktop: menu kiri + isi */}
      <div className={'only-m stack' + (cur ? ' hide' : '')}>
        <h1 className="page-title rise">Panduan</h1>
        <section className="glass-dark sheen card-lg stack rise" style={{ gap: 8 }}>
          <span className="small" style={{ color: '#D4D4D4' }}>Alamat gudang Guangzhou</span>
          <span lang="zh" style={{ fontSize: 14, lineHeight: 1.55 }}>{WAREHOUSE.name} · {WAREHOUSE.phone}<br />广东省广州市白云区龙归街道{WAREHOUSE.street}<b style={{ color: 'var(--yellow)' }}>{m}</b></span>
          <div className="row"><CopyAll m={m} /><Link to="/panduan/alamat" className="btn btn-sm press" style={{ height: 40, background: 'rgba(255,255,255,.1)', color: '#fff', borderColor: 'rgba(255,255,255,.25)' }}>Per kolom</Link></div>
        </section>
        <nav className="glass rise" aria-label="Topik panduan" style={{ borderRadius: 20, padding: '4px 16px' }}>
          {TOPICS.filter((t) => t[0] !== 'alamat').map(([k, t, d], i) => (
            <Link key={k} to={'/panduan/' + k} className="between press" style={{ padding: '12px 0', borderTop: i ? '1px solid var(--line)' : 0, textDecoration: 'none' }}>
              <span className="stack" style={{ gap: 2 }}><span className="b" style={{ fontSize: 14 }}>{t}</span><span className="small muted">{d}</span></span><Icon name="chev" size={16} color="#525252" />
            </Link>))}
        </nav>
        <Help m={m} />
      </div>
      {cur && <div className="only-m stack">
        <button className="row press" onClick={() => nav('/panduan')} style={{ border: 0, background: 'none', padding: '4px 0', fontWeight: 600, fontSize: 14, gap: 4 }}><Icon name="back" size={18} />Semua panduan</button>
        <h1 className="head rise" style={{ fontSize: 24, fontWeight: 800 }}>{cur[1]}</h1>
        <Topic k={cur[0]} m={m} />
      </div>}
      <div className="only-d stack">
        <div className="rise stack" style={{ gap: 4 }}><h1 className="page-title">Panduan</h1><span className="sm muted">Pilih topik di kiri.</span></div>
        <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
          <div className="stack" style={{ flex: '0 0 300px', position: 'sticky', top: 100 }}>
            <nav className="glass" style={{ borderRadius: 20, padding: 8, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {TOPICS.map(([k, t]) => { const on = (cur?.[0] || 'alamat') === k; return (
                <Link key={k} to={'/panduan/' + k} className="press" style={{ borderRadius: 12, padding: '10px 12px', textDecoration: 'none', fontWeight: 600, fontSize: 14, background: on ? 'var(--ink)' : 'transparent', color: on ? '#fff' : 'var(--ink)' }}>{t}</Link>); })}
            </nav>
            <Help m={m} />
          </div>
          <div className="stack grow" style={{ maxWidth: 860 }}>
            <div className="stack" style={{ gap: 2 }}><h2 className="head" style={{ fontSize: 22, fontWeight: 800 }}>{(cur || TOPICS[0])[1]}</h2><span className="sm muted">{(cur || TOPICS[0])[2]}</span></div>
            <Topic k={(cur || TOPICS[0])[0]} m={m} />
          </div>
        </div>
      </div>
    </CustShell>
  );
}

function CopyAll({ m }: { m: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn btn-sm press grow" style={{ height: 40, background: ok ? 'var(--green)' : 'var(--yellow)', color: ok ? '#fff' : 'var(--ink)', borderColor: 'transparent', fontWeight: 700 }}
    onClick={async () => { await copyText(fullAddress(m)); setOk(true); setTimeout(() => setOk(false), 1500); }}>{ok ? 'Tersalin' : 'Salin alamat lengkap'}</button>;
}
