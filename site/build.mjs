// Situs publik aplcargo.asia: halaman statis, dibuat dari data di file ini.
// Jalankan: node site/build.mjs  -> menulis ke dist/ (index.html + folder per layanan)
import { mkdirSync, writeFileSync, copyFileSync, readdirSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = dirname(fileURLToPath(import.meta.url));
const OUT = join(SRC, '..', 'dist');
const SITE = 'https://aplcargo.asia';

// ---------- kontak ----------
// Semua kontak ke satu nomor: WA admin APL.
const WA_ADMIN = '6289687974345';
const IG = 'https://www.instagram.com/aplcargo';
const APP = '/konsolidasi/';
const wa = (num, text) => `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>';

const contactBtn = (_p, text, cls = 'btn btn-wa') => `<a class="${cls}" href="${esc(wa(WA_ADMIN, text))}" target="_blank" rel="noopener">${WA_ICON}Chat admin</a>`;
const person = (_p, text) => `
  <div class="actions">${contactBtn(0, text)}</div>`;

const CBMV = process.env.CBMV ?? 'a';
const cbmFrom = (x) => (CBMV === 'a' ? 'tanya admin' : 'mulai ' + x);
// ---------- data layanan ----------
const SERVICES = [
  { slug: 'kirim-pakaian', n: 1, title: 'Kirim pakaian', who: 'zaka', short: 'Lewat laut. Per kg bisa packing mix, per CBM untuk satu jenis pakaian.',
    points: ['Laut per kg mulai Rp 70.000', (CBMV === 'a' ? 'Per CBM untuk satu jenis pakaian' : `Garment per CBM ${cbmFrom('Rp 8.300.000')}`), 'Sampai 4–7 minggu'], ask: 'Halo admin APL, saya mau tanya kirim pakaian.' },
  { slug: 'kirim-udara', n: 2, title: 'Kirim udara dan barang lain', who: 'rizal', short: 'Udara untuk barang yang perlu cepat, boleh dicampur. Laut per CBM untuk tas, sepatu, kosmetik, makanan, dan barang umum.',
    points: CBMV === 'a' ? ['Udara 7–14 hari, boleh dicampur', 'Laut per CBM 4–7 minggu', 'Tanya harga langsung ke admin'] : ['Udara Rp 220.000/kg, 7–14 hari', `Laut per CBM ${cbmFrom('Rp 6.200.000')}`, 'Sampai 4–7 minggu'], ask: 'Halo admin APL, saya mau tanya kirim udara / barang non pakaian.' },
  { slug: 'belanja-online', n: 3, title: 'Gabung paket belanja online', who: 'dicky', short: 'Belanja di Taobao, 1688, atau Pinduoduo. Paket dikumpulkan di gudang Guangzhou, digabung, lalu dikirim sekali.',
    points: ['10 resi per trip gratis', 'Cek status resi dari HP', 'Repack dan foto barang'], ask: 'Halo admin APL, saya mau gabung paket belanja online di APL.' },
  { slug: 'jasa-china', n: 4, title: 'Jasa di China', who: 'dicky', short: 'Tukar RMB, guide ke pasar dan pabrik, belanja lewat video call, cek barang (QC), dan jasa checkout 1688/Taobao.',
    points: CBMV === 'a' ? ['Kurs RMB update harian', 'Guide, VC belanja, dan QC', 'Jasa checkout 1688/Taobao'] : ['Kurs RMB update harian', 'Guide mulai 800 yuan/hari', 'Checkout 1688/Taobao 450 RMB'], ask: 'Halo admin APL, saya mau tanya jasa di China.' },
];
const svc = (slug) => SERVICES.find((s) => s.slug === slug);

// ---------- tarif ----------
const KG = [['Sampai 30 kg (dihitung 30 kg)', 'Rp 75.000', 'kg'], ['31–200 kg', 'Rp 70.000', 'kg']];
const AIR = [['3–200 kg', 'Rp 220.000', 'kg']];
const CBM_GARMENT = [['Semi garment (handuk, sarung tangan, kaos kaki, pakaian dalam)', 'Rp 8.300.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000']];
const CBM_OTHER = [['Non lartas / umum', 'Rp 6.300.000'], ['Lartas berat (contoh: makanan)', 'Rp 7.600.000'], ['Lartas ringan (contoh: tas)', 'Rp 6.600.000'], ['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Hot item (kosmetik, obat)', 'Rp 8.600.000']];
// Harga per CBM: '' = angka lengkap (live sekarang), 'a' = lewat chat admin, 'b' = chat admin + "mulai dari"
const cbmAsk = (kind, jenis = '', vol = '') => `Halo admin APL, saya mau tanya harga kirim laut per CBM.\nJenis barang: ${jenis || (kind === 'pakaian' ? 'pakaian' : 'barang non pakaian')}\nPerkiraan volume: ${vol || '... CBM'}`;
const cbmChat = ({ kind, from, min }) => {
  const list = kind === 'pakaian' ? CBM_GARMENT : CBM_OTHER;
  return `
      <div class="ta-card dark cbm-ask">
        <span class="tag tag-y">${kind === 'pakaian' ? 'Satu jenis pakaian' : 'Barang non pakaian'}</span>
        <h3 style="color:#fff">${kind === 'pakaian' ? 'Per CBM' : 'Laut per CBM'}</h3>
        ${CBMV === 'b' ? `<div class="ta-price"><small>mulai</small><b>${from}</b><span>/CBM</span></div>` : `<a class="btn btn-wa cbm-cta" href="${esc(wa(WA_ADMIN, cbmAsk(kind)))}" target="_blank" rel="noopener">${WA_ICON}Tanya admin</a>`}
        <span class="small" style="color:#D4D4D4">Harga tergantung jenis barang dan volume. Admin balas dengan harga hari ini.</span>
        <div class="cbm-kinds">${list.map(([a]) => `<span>${esc(a.split(' (')[0])}</span>`).join('')}</div>
        <ul class="ticks cbm-terms"><li>Satu jenis barang per CBM</li><li>Minimal ${min} CBM per sekali masuk gudang</li><li>Bersih sampai Jakarta, 4–7 minggu</li></ul>
        ${CBMV === 'b' ? `<a class="btn btn-y" href="${esc(wa(WA_ADMIN, cbmAsk(kind)))}" target="_blank" rel="noopener">${WA_ICON}Tanya harga per CBM</a>` : ''}
      </div>`;
};
const kgAsk = () => 'Halo admin APL, saya mau tanya total ongkir kirim laut per kg.';
const airAsk = (kg = '') => `Halo admin APL, saya mau tanya harga kirim udara.\nPerkiraan berat: ${kg || '... kg'}`;
const airChat = ({ tag, title, ticks = [], extra = '' }) => `
      <div class="ta-card glass cbm-ask air-ask">
        <span class="tag">${tag}</span>
        <h3>${title}</h3>
        <a class="btn btn-wa cbm-cta" href="${esc(wa(WA_ADMIN, airAsk()))}" target="_blank" rel="noopener">${WA_ICON}Tanya admin</a>
        <ul class="ticks">${ticks.map((t) => `<li>${t}</li>`).join('')}</ul>
        ${extra}
      </div>`;
const priceCard = (title, rows, unit, foot, eta) => `
  <div class="card glass"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3>${title}</h3><span class="tag tag-y">${eta}</span></div>
    <div class="price">${rows.map(([a, b, u]) => `<div><span>${esc(a)}</span><b>${b}<small> /${u || unit}</small></b></div>`).join('')}</div>
    <span class="small muted">${foot}</span></div>`;

const SK = [
  'Wajib konfirmasi admin APL sebelum mengirim barang ke gudang.',
  'ETA bisa berubah kalau terjadi redline atau terkena random check.',
  'Minimal non garment 0,3 CBM dan garment 0,5 CBM, per sekali masuk gudang.',
  'Minimal kirim laut per kg 30 kg. Minimal kirim udara 3 kg.',
  'Harga sudah terima bersih door to door untuk dalam Jakarta.',
  'Tidak menerima barang project yang punya deadline (tanggal batas waktu tertentu).',
  'Tidak menerima ukur ulang barang.',
  'Tidak menerima battery dan powerbank.',
  'APL tidak bertanggung jawab atas kerusakan atau kehilangan kalau barang rawan pecah atau penyok, kemasannya tidak baik, atau tidak sesuai standar dari supplier atau shipper.',
];
const skSection = (id = 'syarat') => `
  <section class="sec" id="${id}"><div class="sec-head"><h2>Syarat dan ketentuan</h2><p>Mengirim barang berarti paham dan setuju. Syarat lengkap dilampirkan sebelum pengiriman dan bisa berubah tanpa pemberitahuan sebelumnya.</p></div>
    <div class="card glass sk"><input type="checkbox" id="${id}-all" class="sk-t"><ol class="steps">${SK.map((x, i) => `<li${i > 3 ? ' class="sk-x"' : ''}><span style="color:var(--ink)">${x}</span></li>`).join('')}</ol><label for="${id}-all" class="sk-more">Lihat semua syarat (${SK.length})</label></div></section>`;

const pickupSection = `
  <section class="sec" id="pickup"><div class="sec-head"><h2>Barang dijemput dari hotel atau toko</h2><p>Kalau Anda belanja langsung di China, barang bisa dijemput tim APL.</p></div>
    <div class="grid-2">
      <div class="card dark pickup-fee"><h3 style="color:#fff">Biaya pick up</h3><div class="price" style="color:#fff"><div style="border-color:rgba(255,255,255,.12)"><span>Mobil</span><b>Sesuai tarif</b></div><div style="border-color:rgba(255,255,255,.12)"><span>Handling</span><b>+ 50 RMB</b></div><div style="border-color:rgba(255,255,255,.12)"><span><span class="lf">Pemisahan barang (by CBM, kalau belum dipisah)</span><span class="ls">Pisah barang (CBM)</span></span><b>100 RMB<small style="color:#A3A3A3"> /koli</small></b></div></div></div>
      <div class="card glass"><h3>Yang perlu disiapkan</h3><ul class="ticks prep"><li><span><b class="ls">Taruh di lantai 1</b><span class="lf">Barang diletakkan di lantai 1.</span></span></li><li><span><b class="ls">Info hotel dan video</b><span class="lf">Kirim kartu nama hotel, nomor kamar, video lokasi barang, dan video kondisi barang.</span></span></li><li><span><b class="ls">Marking tiap koli</b><span class="lf">Setiap koli diberi marking atau kode.</span></span></li><li><span><b class="ls">CBM dipisah per kategori</b><span class="lf">By CBM: barang wajib dipisah per kategori (sepatu, sandal, tas, baju). By kilo: boleh digabung.</span></span></li><li><span><b class="ls">Packing rapi dan kuat</b><span class="lf">Packing rapi, kuat, dan tidak mudah sobek.</span></span></li></ul></div>
    </div>
    <div class="note note-r pick-note">Barang hilang atau rusak karena packing terbuka, koyak, atau tidak layak tidak bisa diklaim.</div></section>`;

const calcSection = (mode) => `
  <section class="sec" id="hitung"><div class="sec-head"><h2>Hitung perkiraan ongkir</h2><p>Masukkan ukuran dan berat kardus. Angka final dihitung setelah barang ditimbang dan diukur di gudang.</p></div>
    <div class="card glass calc" data-calc="${mode}">
      <div class="in">
        <label>Panjang (cm)<input type="number" inputmode="decimal" min="0" value="60" data-k="p"></label>
        <label>Lebar (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="l"></label>
        <label>Tinggi (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="t"></label>
        <label>Jumlah kardus<input type="number" inputmode="numeric" min="1" value="2" data-k="q"></label>
        <label>Berat per kardus (kg)<input type="number" inputmode="decimal" min="0" value="18" data-k="kg"></label>
        <label>Jenis barang (per CBM)<select data-k="cat">${(mode === 'pakaian' ? CBM_GARMENT : CBM_OTHER).map(([a, b]) => `<option value="${b.replace(/\D/g, '')}" data-g="${mode === 'pakaian' ? 1 : 0}">${esc(a.split(' (')[0])}</option>`).join('')}</select></label>
      </div>
      <div class="out" data-out></div>
      <span class="small muted">CBM = P × L × T ÷ 1.000.000. Berat volume udara = P × L × T ÷ 6.000, dipakai kalau lebih besar dari berat asli.</span>
    </div></section>`;

// ---------- halaman ----------
function layout({ slug = '', title, desc, body, dock, lacak }) {
  const url = SITE + '/' + (slug ? slug + '/' : '');
  const nav = SERVICES.map((s) => `<a data-t="nav" href="/${s.slug}/"${s.slug === slug ? ' aria-current="page"' : ''}>${s.title}</a>`).join('');
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
${['id', 'en', 'zh'].map((l) => `<link rel="alternate" hreflang="${l === 'zh' ? 'zh-Hans' : l}" href="${SITE}/${l === 'id' ? '' : l + '/'}${slug ? slug + '/' : ''}">`).join('')}<link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/logo.png"><meta property="og:locale" content="id_ID">
<meta name="theme-color" content="#F2F1EC">
<link rel="icon" href="/konsolidasi/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Archivo:wght@700;800;900&display=swap">
<link rel="stylesheet" href="/site.css">
</head>
<body>
<header class="top glass wrap" id="top">
  <a class="logo" href="/" aria-label="APL Cargo, ke halaman awal"><img src="/logo.png" alt="APL Trading and Logistics" width="122" height="40"></a>
  <details class="langs"><summary aria-label="Bahasa"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span data-t="langcur">ID</span></summary><div class="langs-menu">${[['id', 'Bahasa Indonesia'], ['en', 'English'], ['zh', '中文']].map(([l, t]) => `<a data-lang="${l}" href="/${l === 'id' ? '' : l + '/'}${slug ? slug + '/' : ''}" hreflang="${l === 'zh' ? 'zh-Hans' : l}"${l === 'id' ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</div></details>
  <button class="menu-btn" type="button" aria-label="Buka menu" aria-expanded="false">☰</button>
  <nav aria-label="Layanan">${nav}${lacak ? `<a data-t="nav" href="/lacak/" aria-current="page">Lacak kiriman</a>` : ''}<a data-t="nav" href="${APP}masuk">Masuk aplikasi</a></nav>
</header>
<main class="wrap">
${body}
</main>
<footer class="wrap foot">
  <img src="/logo.png" alt="APL Trading and Logistics" width="134" height="44">
  <div class="cols">
    <div><b>Layanan</b>${SERVICES.map((s) => `<a href="/${s.slug}/">${s.title}</a>`).join('')}</div>
    <div><b>Kontak</b><a href="${esc(wa(WA_ADMIN, 'Halo admin APL'))}" target="_blank" rel="noopener">WA admin <span class="fbr">0896-8797-4345</span></a><a href="${IG}" target="_blank" rel="noopener">Instagram <span class="fbr">@aplcargo</span></a></div>
    <div><b>Customer</b><a href="${APP}masuk">Masuk aplikasi konsolidasi</a><span class="muted">Gudang penerimaan: Baiyun, Guangzhou</span></div>
  </div>
  <span class="small muted">© 2026 APL Trading and Logistics · aplcargo.asia</span>
</footer>
${dock ? `<div class="dock glass">${dock}</div>` : ''}
<script src="/site.js" defer></script>
</body>
</html>`;
}

const SHORT = { 'kirim-pakaian': 'Lewat laut, mulai Rp 70.000/kg', 'kirim-udara': 'Udara 7–14 hari, laut per CBM', 'belanja-online': '10 resi per trip gratis', 'jasa-china': 'Tukar RMB, guide, QC, checkout' };
const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

// ---------- kartu harga (opsi A terpilih) ----------
const calcField = (full, short, k, v, mode = 'decimal') => `<label><span class="lf">${full}</span><span class="ls">${short}</span><input type="number" inputmode="${mode}" min="0" value="${v}" data-k="${k}"></label>`;
const calcCard = (mode, cls = '') => `
    <div class="card calc calc2 ${cls}" data-calc="${mode}">
      <div class="in">
        ${calcField('Panjang (cm)', 'P cm', 'p', 60)}${calcField('Lebar (cm)', 'L cm', 'l', 40)}${calcField('Tinggi (cm)', 'T cm', 't', 40)}${calcField('Kardus', 'Koli', 'q', 2, 'numeric')}${calcField('Kg per kardus', 'Kg/koli', 'kg', 18)}
      </div>
      <div class="out">
        ${CBMV === 'a' ? `<div class="res res-ask" data-r="a" data-ask-air><span data-l></span><b data-v></b><small data-s></small><a class="btn btn-wa btn-sm" data-wa href="${esc(wa(WA_ADMIN, mode === 'lain' ? airAsk() : kgAsk()))}" target="_blank" rel="noopener">${WA_ICON}Tanya total biaya</a></div>` : '<div class="res" data-r="a"><span data-l></span><b data-v></b><small data-s></small></div>'}
        ${CBMV ? `<div class="res res-ask" data-r="b" data-ask="${mode}"><label class="res-cat"><span>Laut per CBM</span><select data-k="cat" aria-label="Jenis barang (CBM)">${(mode === 'pakaian' ? CBM_GARMENT : CBM_OTHER).map(([a]) => `<option data-g="${mode === 'pakaian' ? 1 : 0}">${esc(a.split(' (')[0])}</option>`).join('')}</select></label><b data-v></b><small data-s></small><a class="btn btn-wa btn-sm" data-wa href="${esc(wa(WA_ADMIN, cbmAsk(mode)))}" target="_blank" rel="noopener">${WA_ICON}Tanya total biaya</a></div>` : `<div class="res" data-r="b"><label class="res-cat"><span>Laut per CBM</span><select data-k="cat" aria-label="Jenis barang (CBM)">${(mode === 'pakaian' ? CBM_GARMENT : CBM_OTHER).map(([a, b]) => `<option value="${b.replace(/\D/g, '')}" data-g="${mode === 'pakaian' ? 1 : 0}">${esc(a.split(' (')[0])}</option>`).join('')}</select></label><b data-v></b><small data-s></small></div>`}
      </div>
      <span class="small muted">Perkiraan. Angka final setelah ditimbang dan diukur di gudang.</span>
    </div>`;
const bigCard = ({ dark = false, tag, title, price, unit, from = true, ticks = [], rows = [], foot = '', extra = '' }) => `
      <div class="ta-card ${dark ? 'dark' : 'glass'}">
        <span class="tag${dark ? ' tag-y' : ''}">${tag}</span>
        <h3${dark ? ' style="color:#fff"' : ''}>${title}</h3>
        <div class="ta-price">${from ? '<small>mulai</small>' : ''}<b>${price}</b><span>/${unit}</span></div>
        ${ticks.length ? `<ul class="ticks">${ticks.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''}
        ${rows.length ? `<div class="ta-rows">${rows.map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('')}</div>` : ''}
        ${foot ? `<span class="small" style="color:${dark ? '#A3A3A3' : 'var(--muted)'}">${foot}</span>` : ''}${extra}
      </div>`;
const PAKAIAN_TARIF = `
  <section class="sec" id="tarif"><div class="sec-head"><h2>Tarif</h2></div>
    <div class="ta">${bigCard({ tag: 'Bisa packing mix', title: 'Per kg', price: 'Rp 70.000', unit: 'kg', ticks: ['31–200 kg. Sampai 30 kg: Rp 75.000/kg', 'Garment, lartas, dan hot item boleh dicampur', 'Bersih se-Sumatra dan Jawa, 4–7 minggu'] })}
      ${CBMV ? cbmChat({ kind: 'pakaian', from: 'Rp 8,3 jt', min: '0,5' }) : bigCard({ dark: true, tag: 'Satu jenis pakaian', title: 'Per CBM', price: 'Rp 8,3 jt', unit: 'CBM', rows: [['Semi garment', 'Rp 8.300.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000']], foot: 'Bersih sampai Jakarta, minimal 0,5 CBM, 4–7 minggu' })}
    </div></section>
  <section class="sec" id="hitung"><div class="sec-head"><h2>Hitung ongkir</h2></div>${calcCard('pakaian', 'glass calc-row')}</section>`;

// ---------- negara tujuan ----------
// Foto: site/img/dest-<key>-1200.webp dan -720.webp. Selama belum ada, pakai foto cadangan.
const DEST = [
  { k: 'indonesia', name: 'Indonesia', note: 'Tarif lengkap ada di halaman layanan', fb: 'home', ll: [106.8, -6.2], lab: 'r', info: 'Laut mulai Rp 70.000/kg · udara 7–14 hari', link: ['Lihat layanan', '#layanan'] },
  { k: 'qatar', name: 'Qatar', note: 'Udara dan laut, tarif lewat admin', fb: 'kirim-udara', ll: [51.5, 25.3], lab: 't' },
  { k: 'asia-tenggara', name: 'Asia Tenggara', note: 'Udara dan laut, tarif lewat admin', fb: 'belanja-online', ll: [100.5, 13.7], lab: 'l' },
  { k: 'korea', name: 'Korea Selatan', note: 'Udara dan laut, tarif lewat admin', fb: 'kirim-pakaian', ll: [127.5, 36.5], lab: 't' },
  { k: 'taiwan', name: 'Taiwan', note: 'Udara dan laut, tarif lewat admin', fb: 'jasa-china', ll: [121.4, 24.6], lab: 'r' },
  { k: 'eropa', name: 'Eropa', note: 'Beberapa negara, tarif lewat admin', fb: 'home', ll: [5, 51], lab: 'b' },
  { k: 'amerika', name: 'Amerika Serikat', note: 'Udara dan laut, tarif lewat admin', fb: 'kirim-udara', ll: [-118.2, 34], lab: 'b' },
];
const destImg = (d, w) => existsSync(join(SRC, 'img', `dest-${d.k}-${w}.webp`)) ? `/img/dest-${d.k}-${w}.webp` : `/img/${d.fb}-${w}.webp`;
const SLIDE_S = 5, MOVE_S = 0.9;
const slideKeys = (() => { // geser otomatis, tanpa JavaScript
  const n = DEST.length, T = n * SLIDE_S, step = 100 / (n + 1); let k = '';
  for (let i = 0; i < n; i++) {
    const a = (i * SLIDE_S / T) * 100, b = (((i + 1) * SLIDE_S - MOVE_S) / T) * 100;
    k += `${a.toFixed(2)}%,${b.toFixed(2)}%{transform:translate${'{AX}'}(-${(i * step).toFixed(4)}%)}`;
  }
  return k + `100%{transform:translate${'{AX}'}(-${(n * step).toFixed(4)}%)}`;
})();
const SLIDE_CSS = `<style>@keyframes hs-x{${slideKeys.replaceAll('{AX}', 'X')}}@keyframes hs-y{${slideKeys.replaceAll('{AX}', 'Y')}}.hs-track,.dest-words{animation-duration:${DEST.length * SLIDE_S}s}.hs-track{width:${(DEST.length + 1) * 100}%}</style>`;
const loop = [...DEST, DEST[0]];
const heroSlides = `${SLIDE_CSS}<figure class="hero-img hero-slides" aria-hidden="true"><div class="hs-track">${loop.map((d, i) => `<div class="hs-slide"><img src="${destImg(d, 1200)}" srcset="${destImg(d, 720)} 720w, ${destImg(d, 1200)} 1200w" sizes="100vw" alt="" width="1200" height="800"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}><span class="hs-chip">China → ${d.name}</span></div>`).join('')}</div></figure>`;
const destSection = `
  <section class="sec" id="tujuan"><div class="sec-head"><h2>Negara tujuan</h2><p>Dari gudang kami di Guangzhou, barang bisa dikirim ke negara-negara ini.</p></div>
    <div class="dest-grid">${DEST.map((d) => `<div class="dest glass"><span class="dest-route">China → ${d.name}</span><b>${d.name}</b><span class="muted">${d.note}</span>${d.k === 'indonesia' ? '<a class="dest-link" href="#layanan">Lihat layanan</a>' : `<a class="dest-link" href="${esc(wa(WA_ADMIN, `Halo admin APL, saya mau tanya kirim barang dari China ke ${d.name}.`))}" target="_blank" rel="noopener">Tanya tarif</a>`}</div>`).join('')}</div>
  </section>`;

// ---------- pembuka beranda: peta rute interaktif ----------
const MAP = { lon0: -15, lat0: 60, k: 1000 / 310, w: 1000, h: 239 };
const xy = ([lon, lat]) => [((lon < -30 ? lon + 360 : lon) - MAP.lon0) * MAP.k, (MAP.lat0 - lat) * MAP.k];
const ORIGIN = xy([113.3, 23.1]); // Guangzhou
const arcD = ([x0, y0], [x1, y1]) => {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const bend = Math.max(16, len * 0.3), nx = dy / len, ny = -dx / len, sgn = ny < 0 ? 1 : -1;
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}Q${(mx + nx * bend * sgn).toFixed(1)} ${(my + ny * bend * sgn).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
};
const pct = ([x, y]) => `left:${(x / MAP.w * 100).toFixed(2)}%;top:${(y / MAP.h * 100).toFixed(2)}%`;
const PLANE = 'M12 0C12 1 10.5 1.6 9 1.6H4L-2 10H-5L-1.5 1.6H-6.5L-9 4.5H-11.5L-9.8 0L-11.5 -4.5H-9L-6.5 -1.6H-1.5L-5 -10H-2L4 -1.6H9C10.5 -1.6 12 -1 12 0Z';
const RID = 'rt';
const STEP = 4, NN = DEST.length, CYC = STEP * NN, ON = (100 / NN).toFixed(3);
const AUTO = '.rhero:not(:has(>input:checked))';
const routeCss = `@keyframes rtOn{0%{stroke:var(--rt-on);stroke-width:3.4;stroke-dasharray:none}${ON}%,100%{stroke:var(--rt-off);stroke-width:1.8;stroke-dasharray:5 6}}@keyframes rtShow{0%{opacity:1}${ON}%,100%{opacity:0}}@keyframes rtDst{0%{fill:var(--rt-on)}${ON}%,100%{fill:#fff}}@keyframes rtLab{0%{background:var(--rt-on);color:#fff;border-color:transparent}${ON}%,100%{background:rgba(255,255,255,.94);color:var(--ink);border-color:rgba(20,20,20,.1)}}@keyframes rtVis{0%{visibility:visible;opacity:1}${ON}%,100%{visibility:hidden;opacity:0}}@keyframes rtBg{0%{opacity:0}2%{opacity:1}${ON}%{opacity:1}${(+ON + 2).toFixed(3)}%,100%{opacity:0}}`
  + `${AUTO} .ri{display:grid;visibility:hidden}`
  + DEST.map((r, i) => {
    const t = `${CYC}s step-end ${i * STEP}s infinite`;
    return `#${RID}-${r.k}:checked~.rbg .bg-${r.k}{opacity:1}#${RID}-${r.k}:checked~.rbox .rt-${r.k} .arc{stroke:var(--rt-on);stroke-width:3.4;stroke-dasharray:none}#${RID}-${r.k}:checked~.rbox .rt-${r.k} .plane{opacity:1}#${RID}-${r.k}:checked~.rbox .rt-${r.k} .dst{fill:var(--rt-on)}#${RID}-${r.k}:checked~.rbox label[for=${RID}-${r.k}]{background:var(--rt-on);color:#fff;border-color:transparent}#${RID}-${r.k}:checked~.rbox .ri-${r.k}{display:grid}`
      + `${AUTO} .rt-${r.k} .arc{animation:rt-flow 1.1s linear infinite,rtOn ${t}}${AUTO} .rt-${r.k} .plane{animation:rtShow ${t}}${AUTO} .rt-${r.k} .dst{animation:rtDst ${t}}${AUTO} label[for=${RID}-${r.k}]{animation:rtLab ${t}}${AUTO} .ri-${r.k}{animation:rtVis ${t}}${AUTO} .bg-${r.k}{animation:rtBg ${CYC}s linear ${i * STEP}s infinite}`;
  }).join('')
  + (() => { // HP: peta lebih lebar dari layar, digeser supaya rute aktif terlihat
    const W = 1.4, v = 1 / W, ox = ORIGIN[0] / MAP.w;
    const tx = DEST.map((r) => { const mid = (ox + xy(r.ll)[0] / MAP.w) / 2; return -Math.min(Math.max(mid - v / 2, 0), 1 - v) * 100; });
    let k = '';
    tx.forEach((t, i) => { const a = (i / NN) * 100, b = ((i + 1) / NN) * 100 - 100 / NN * 0.22; k += `${a.toFixed(2)}%,${b.toFixed(2)}%{transform:translateX(${t.toFixed(2)}%)}`; });
    k += `100%{transform:translateX(${tx[0].toFixed(2)}%)}`;
    return `@keyframes rtPan{${k}}@media (max-width:860px){${AUTO} .rmap{animation:rtPan ${CYC}s ease-in-out infinite}`
      + DEST.map((r, i) => `#${RID}-${r.k}:checked~.rbox .rmap{transform:translateX(${tx[i].toFixed(2)}%)}`).join('') + '}';
  })();
const routeHero = `<style>${routeCss}</style>
  <section class="hero rhero" data-routes>
    ${DEST.map((r) => `<input type="radio" name="${RID}" id="${RID}-${r.k}">`).join('')}
    <div class="rbg" aria-hidden="true">${DEST.map((r, i) => `<img class="bg-${r.k}" src="${destImg(r, 1200)}" srcset="${destImg(r, 720)} 720w, ${destImg(r, 1200)} 1200w" sizes="100vw" alt="" width="1200" height="800"${i ? ' loading="lazy"' : ' fetchpriority="high"'}>`).join('')}</div>
    <div class="rh-text">
      <span class="eyebrow">APL Cargo · Import &amp; Export</span>
      <h1>Kirim barang dari China ke <em>berbagai negara.</em></h1>
      <div class="rh-side"><p class="lead">Lewat laut atau udara, langsung dari gudang kami di Guangzhou. Pilih negara untuk melihat rutenya.</p>
      <div class="actions"><a class="btn btn-k" href="#layanan">Lihat layanan</a><a class="btn btn-w" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya layanan APL Cargo.'))}" target="_blank" rel="noopener">${WA_ICON}Chat admin</a></div></div>
    </div>
    <div class="rbox">
      <div class="rscroll"><div class="rmap">
        <img src="/img/map-dots.svg" alt="" width="1000" height="239">
        <svg viewBox="0 0 ${MAP.w} ${MAP.h}" aria-hidden="true">
          ${DEST.map((r) => { const at = xy(r.ll), d = arcD(ORIGIN, at); return `<g class="rt rt-${r.k}"><path class="arc" d="${d}"/><g class="plane"><path d="${PLANE}"/><animateMotion dur="${(2 + Math.hypot(at[0] - ORIGIN[0], at[1] - ORIGIN[1]) / 180).toFixed(1)}s" repeatCount="indefinite" rotate="auto" path="${d}"/></g><circle class="dst" cx="${at[0].toFixed(1)}" cy="${at[1].toFixed(1)}" r="4.2"/></g>`; }).join('')}
          <circle class="org-pulse" cx="${ORIGIN[0].toFixed(1)}" cy="${ORIGIN[1].toFixed(1)}" r="5"/><circle class="org" cx="${ORIGIN[0].toFixed(1)}" cy="${ORIGIN[1].toFixed(1)}" r="4.6"/>
        </svg>
        <span class="rlab rlab-org" style="${pct(ORIGIN)}">Guangzhou</span>
        ${DEST.map((r) => `<label class="rlab rlab-${r.lab}" for="${RID}-${r.k}" data-x="${(xy(r.ll)[0] / MAP.w).toFixed(3)}" style="${pct(xy(r.ll))}">${r.name}</label>`).join('')}
      </div></div>
      <div class="rchips">${DEST.map((r) => `<label for="${RID}-${r.k}">${r.name}</label>`).join('')}</div>
      <div class="rinfo">${DEST.map((r) => `<div class="ri ri-${r.k}"><span class="ri-route">Guangzhou → ${r.name}</span><b>${r.name}</b><span class="ri-note">${r.info || r.note}</span>${r.link ? `<a class="ri-btn" href="${r.link[1]}">${r.link[0]}</a>` : `<a class="ri-btn" href="${esc(wa(WA_ADMIN, `Halo admin APL, saya mau tanya kirim barang dari China ke ${r.name}.`))}" target="_blank" rel="noopener">${WA_ICON}Tanya tarif</a>`}</div>`).join('')}</div>
    </div>
  </section>`;

// ---------- 0. halaman awal ----------
const home = layout({
  title: 'APL Cargo · Kirim barang dari China ke berbagai negara',
  desc: 'Kirim barang dari China ke berbagai negara: Indonesia, Qatar, Asia Tenggara, Korea Selatan, Taiwan, Eropa, dan Amerika Serikat, lewat laut atau udara. Juga gabung paket belanja online, tukar RMB, guide, dan QC di China.',
  body: `
  ${routeHero}

  <section class="sec" id="layanan"><div class="sec-head"><h2>Layanan APL Cargo</h2></div>
    <div class="oc">${SERVICES.map((s, i) => `
      <a class="oc-tile${i === 0 ? ' oc-big' : ''}" href="/${s.slug}/" style="background-image:url('/img/${s.slug}-${i === 0 ? 1200 : 720}.webp')"><span class="oc-body"><span><b>${s.title}</b><span>${SHORT[s.slug]}</span></span><i>${ARROW}</i></span></a>`).join('')}
    </div>
  </section>
${destSection}
  <section class="sec">
    <div class="sec-head"><h2>Bingung pilih yang mana?</h2></div>
    <div class="pick">
      <a class="glass" href="/kirim-pakaian/">Saya mau kirim pakaian atau barang campur lewat laut <b>Kirim pakaian →</b></a>
      <a class="glass" href="/kirim-udara/">Barang saya perlu cepat sampai, atau bukan pakaian <b>Kirim udara dan barang lain →</b></a>
      <a class="glass" href="/belanja-online/">Saya belanja di Taobao, 1688, atau Pinduoduo <b>Gabung paket →</b></a>
      <a class="glass" href="/jasa-china/">Saya perlu RMB, guide, cari supplier, atau cek barang <b>Jasa di China →</b></a>
    </div>
  </section>

  <section class="sec"><div class="final dark">
    <div style="display:grid;gap:6px"><h2 style="color:#fff">Sudah jadi customer konsolidasi?</h2><p style="color:#D4D4D4">Masuk ke aplikasi untuk input resi dan cek status paket.</p></div>
    <a class="btn btn-y" href="${APP}masuk">Masuk aplikasi</a>
  </div></section>`,
  dock: `<a class="btn btn-wa" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya layanan APL Cargo.'))}" target="_blank" rel="noopener">${WA_ICON}Chat admin</a>`,
});

// ---------- bagian halaman 2-4 (dipilih: udara B, gabung C, jasa A) ----------
const H2 = (t) => `<div class="sec-head"><h2>${t}</h2></div>`;
const AIR_RULES = [['Barang siap kirim', 'Tanpa repack dan bongkar'], ['1 kali masuk gudang = 1 resi', 'Dihitung per kedatangan'], ['Padatkan packing', 'Supaya tidak kena berat volume'], ['Tidak setuju hitungan', 'Return atau tetap dijalankan'], ['Return 50 RMB/resi', 'Ditambah ongkir ke alamat'], ['Wajib marking', 'Tanpa marking, hilang bukan tanggung jawab APL']];
const udaraCards = (extraUdara = '') => `<div class="ta">${(CBMV === 'a' ? airChat : bigCard)({ tag: 'Perlu cepat', title: 'Udara', price: 'Rp 220.000', unit: 'kg', from: false, ticks: ['3–200 kg, minimal 3 kg', 'Barang boleh dicampur', 'Sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta', '7–14 hari'], extra: extraUdara })}
      ${CBMV ? cbmChat({ kind: 'lain', from: 'Rp 6,2 jt', min: '0,3' }) : bigCard({ dark: true, tag: 'Barang non pakaian', title: 'Laut per CBM', price: 'Rp 6,2 jt', unit: 'CBM', rows: [['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Non lartas / umum', 'Rp 6.300.000'], ['Lartas ringan (tas)', 'Rp 6.600.000'], ['Lartas berat (makanan)', 'Rp 7.600.000'], ['Hot item (kosmetik, obat)', 'Rp 8.600.000']], foot: 'Bersih sampai Jakarta, minimal 0,3 CBM, 4–7 minggu' })}</div>`;
const udaraCalc = `<section class="sec" id="hitung">${H2('Hitung ongkir')}${calcCard('lain', 'glass calc-row')}</section>`;
const UA = `<section class="sec">${H2('Tarif')}${udaraCards()}</section>
  <section class="sec">${H2('Aturan kirim udara')}<div class="tiles">${AIR_RULES.map(([t, d], i) => `<div class="tile glass"><span class="num">${i + 1}</span><b>${t}</b><span>${d}</span></div>`).join('')}</div></section>${udaraCalc}`;
const UB = `<section class="sec" id="tarif">${H2('Tarif')}${udaraCards()}</section>
  <section class="sec" id="udara"><div class="strip dark"><div><span class="eyebrow" style="color:var(--yellow)">Sebelum kirim udara</span><h3 style="color:#fff;font-size:24px;margin-top:4px">6 aturan gudang udara</h3></div><ul class="ticks strip-list">${AIR_RULES.map(([t]) => `<li>${t}</li>`).join('')}</ul></div></section>${udaraCalc}`;
const UC = `<section class="sec">${H2('Tarif')}${udaraCards(`<div class="in-rules"><b>Aturan udara</b>${AIR_RULES.map(([t, d], i) => `<span><i>${i + 1}</i>${t}<small>${d}</small></span>`).join('')}</div>`)}</section>${udaraCalc}`;

const STEPS = ['Chat admin', 'Dapat marking dan alamat gudang', 'Checkout pakai marking', 'Input semua nomor resi', 'Tunggu barang tiba', 'Cek status di aplikasi', 'Repack, ukur, timbang', 'Info biaya lewat grup'];
const KONS_RULES = ['Resi ke-11 dst 10 RMB/resi, maksimal 25', 'Wajib input resi di aplikasi', 'Resi tidak diinput tidak bisa komplain', 'Tarik ke gudang lain 250 RMB/10 resi'];
const agree = `<div class="ta-card glass"><h3>Mengirim berarti setuju</h3><ul class="ticks"><li>Barang diterima gudang = siap repack dan kirim</li></ul><ul class="ticks no"><li>Tidak melayani return</li><li>Gudang tidak menghitung jumlah PCS</li></ul>
        <div class="kgcbm"><span><b>Barang campur</b>wajib by KG</span><span><b>Satu kategori</b>boleh by CBM</span></div></div>`;
const BA = `<section class="sec">${H2('Alur')}<ol class="stepper">${STEPS.map((t) => `<li>${t}</li>`).join('')}</ol></section>
  <section class="sec">${H2('Aturan')}<div class="ta"><div class="ta-card dark"><span class="tag tag-y">Konsolidasi gratis</span><div class="ta-price"><b>10 resi</b><span>/trip gratis</span></div><ul class="ticks" style="color:#E5E5E5">${KONS_RULES.map((r) => `<li>${r}</li>`).join('')}</ul><span class="small" style="color:#A3A3A3">Berlaku untuk kirim laut. Tidak bisa ball press.</span></div>
      ${agree}</div></section>`;
const BB = `<section class="sec">${H2('Alur')}<div class="groups">${[['Daftar', 'Chat admin, dapat marking dan alamat gudang'], ['Belanja', 'Checkout pakai marking, lalu input semua resi'], ['Di gudang', 'Barang tiba, di-scan, direpack, ditimbang'], ['Kirim', 'By KG atau CBM, biaya diinfo lewat grup']].map(([t, d], i) => `<div class="group glass"><span class="num">${i + 1}</span><b>${t}</b><span>${d}</span></div>`).join('')}</div></section>
  <section class="sec">${H2('Aturan')}<div class="three">
      <div class="three-col glass"><span class="tag" style="background:rgba(21,128,61,.12);color:var(--green)">Gratis</span><b>10 resi per trip</b><span>Repack dan penyatuan barang</span></div>
      <div class="three-col glass"><span class="tag tag-y">Berbayar</span><b>10 RMB/resi</b><span>Resi ke-11 dst, maksimal 25</span><b>250 RMB/10 resi</b><span>Tarik ke gudang lain</span></div>
      <div class="three-col glass"><span class="tag" style="background:rgba(185,28,28,.1);color:var(--red)">Tidak bisa</span><b>Return</b><b>Hitung jumlah PCS</b><b>Komplain resi yang tidak diinput</b></div>
    </div><div class="kgcbm wide"><span><b>Barang campur</b>wajib by KG</span><span><b>Satu kategori</b>boleh by CBM</span></div></section>`;
const BC = `<section class="sec" id="alur">${H2('Alur dan aturan')}<div class="tb"><div class="card glass"><ol class="steps tight">${STEPS.map((t) => `<li><b>${t}</b></li>`).join('')}</ol></div>
    <div class="stats"><div class="stat" style="background:var(--yellow)"><b>10</b><span>resi per trip gratis</span></div><div class="stat glass"><b>25</b><span>resi maksimal per trip</span></div><div class="stat glass"><b>10 RMB</b><span>per resi, mulai resi ke-11</span></div><div class="stat dark"><b style="color:#fff">250 RMB</b><span style="color:#D4D4D4">per 10 resi kalau tarik ke gudang lain</span></div>
      <div class="note note-r" style="grid-column:1/-1">Tidak ada return, gudang tidak menghitung PCS, dan resi yang tidak diinput tidak bisa dikomplain. Barang campur wajib by KG.</div></div></div></section>`;

const JASA = [
  { k: 'rmb', t: 'Tukar RMB', price: 'Kurs harian', unit: '', items: ['Untuk bayar supplier', 'Transfer cukup pakai Rupiah'], dark: true },
  { k: 'guide', t: 'Guide ke China', price: '800 yuan', unit: '/hari', items: ['Guangzhou, 8 jam', CBMV === 'a' ? 'Luar Guangzhou, 24 jam' : 'Luar Guangzhou 1.000 yuan (24 jam)', 'Maksimal 3 orang'], ask: 'Halo admin APL, saya mau tanya harga guide di China.' },
  { k: 'vc', t: 'VC belanja dan QC', price: '800 yuan', unit: '/hari', items: ['Ikut belanja lewat video call', 'Cari supplier dan cek barang'], ask: 'Halo admin APL, saya mau tanya harga VC belanja dan QC.' },
  { k: 'co', t: 'Checkout 1688/Taobao', price: '450 RMB', unit: '/checkout', items: ['Bebas jumlah barang dan toko', 'Berlaku 2 hari, tanpa refund'], ask: 'Halo admin APL, saya mau tanya harga jasa checkout 1688/Taobao.' },
];
const rmbBtn = `<a class="btn ${CBMV === 'a' ? 'btn-wa' : 'btn-y'} btn-sm" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya kurs RMB hari ini.'))}" target="_blank" rel="noopener">${WA_ICON}Tanya kurs hari ini</a>`;
const jasaInfo = CBMV === 'a' ? `<div class="mini"><span class="glass"><b>Jemput bandara</b>Pagi–siang dan malam</span><span class="glass"><b>Booking</b>Minimal H-1, dengan DP</span><span class="glass"><b>Overtime</b>Dihitung per jam</span></div>` : `<div class="mini"><span class="glass"><b>Jemput bandara</b>350 yuan pagi–siang · 600 yuan malam</span><span class="glass"><b>Booking</b>Minimal H-1 · DP Rp 2.000.000</span><span class="glass"><b>Overtime</b>100 yuan/jam</span></div>`;
const jasaDetail = `<div style="display:grid;gap:10px">
      <details class="glass"><summary>Yang dibantu guide</summary><p>Ke pasar stock atau tujuan Anda, cari pabrik dan janji temu, itinerary, booking hotel dan tiket kereta, urusan sehari-hari, cara bayar dan kirim barang. Gratis daftar pasar, supplier, ekspedisi murah, dan mekanisme impor.</p></details>
      <details class="glass"><summary>Teknis VC belanja dan QC</summary><p>Video call di pasar, cari supplier dan tawar harga, foto dan video barang. QC: kunjungan ke toko, gudang, atau pabrik, cek fisik dan kemasan sesuai poin yang Anda kirim, hasil lewat foto, video, atau video call.</p></details>
      <details class="glass"><summary>Biaya yang ditanggung tamu</summary><p>Di Guangzhou: makan dan transport tamu serta guide. Luar Guangzhou: tiket dan hotel guide.</p></details>
    </div>`;
const JA = `<section class="sec" id="harga">${H2(CBMV === 'a' ? 'Layanan' : 'Layanan dan harga')}<div class="jgrid">${JASA.map((j) => `<div class="ta-card ${j.dark ? 'dark' : 'glass'}"><h3${j.dark ? ' style="color:#fff"' : ''}>${j.t}</h3>${CBMV === 'a' && j.ask ? `<a class="btn btn-wa cbm-cta" href="${esc(wa(WA_ADMIN, j.ask))}" target="_blank" rel="noopener">${WA_ICON}Tanya admin</a>` : `<div class="ta-price"><b style="font-size:28px;white-space:nowrap">${j.price}</b><span>${j.unit}</span></div>`}<ul class="ticks"${j.dark ? ' style="color:#E5E5E5"' : ''}>${j.items.map((x) => `<li>${x}</li>`).join('')}</ul>${j.dark ? rmbBtn : ''}</div>`).join('')}</div>${jasaInfo}</section>
  <section class="sec" id="detail">${H2('Detail')}${jasaDetail}</section>`;
const JB = `<section class="sec">${H2('Layanan dan harga')}<div class="jt">${JASA.map((j, i) => `<input type="radio" name="jt" id="jt-${j.k}"${i === 1 ? ' checked' : ''}>`).join('')}
    <div class="jt-tabs glass">${JASA.map((j) => `<label for="jt-${j.k}">${j.t}</label>`).join('')}</div>
    ${JASA.map((j) => `<div class="jt-panel jt-${j.k} card glass"><div class="tc-big"><b>${j.price}</b><span>${j.unit}</span></div><div class="tc-facts">${j.items.map((x) => `<span>${x}</span>`).join('')}${j.k === 'rmb' ? rmbBtn : ''}</div></div>`).join('')}</div>${jasaInfo}</section>
  <section class="sec">${H2('Detail')}${jasaDetail}</section>`;
const JC = `<section class="sec"><div class="final dark"><div style="display:grid;gap:6px"><span class="eyebrow" style="color:var(--yellow)">Tukar RMB</span><h2 style="color:#fff">Kurs update setiap hari</h2></div>${rmbBtn}</div></section>
  <section class="sec">${H2('Daftar harga')}<div class="card glass"><div class="plist">${[['Guide di Guangzhou', '800 yuan', '/hari · 8 jam · maks 3 orang'], ['Guide luar Guangzhou', '1.000 yuan', '/hari · 24 jam'], ['VC belanja dan QC', '800 yuan', '/hari'], ['Overtime', '100 yuan', '/jam'], ['Checkout 1688/Taobao', '450 RMB', '/checkout · berlaku 2 hari'], ['Jemput bandara pagi–siang', '350 yuan', ''], ['Jemput bandara malam', '600 yuan', ''], ['DP booking', 'Rp 2.000.000', 'minimal H-1']].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div></div></section>
  <section class="sec">${H2('Detail')}${jasaDetail}</section>`;
// ---------- 1. kirim pakaian ----------
const s1 = svc('kirim-pakaian');
const p1 = layout({
  slug: s1.slug, title: 'Kirim pakaian China ke Indonesia · APL Cargo',
  desc: 'Kirim pakaian dan barang campur dari China lewat laut. Per kg mulai Rp 70.000, bisa packing mix, bersih se-Pulau Sumatra dan Jawa, 4–7 minggu.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 1 · BY SEA</span>
    <h1>Kirim pakaian</h1>
    <p class="lead">Kirim dari China ke Indonesia lewat laut. Per kg bisa packing mix: garment, lartas, dan hot item dalam satu kiriman. Per CBM khusus satu jenis pakaian.</p>
    <div class="facts"><span class="fact">Per kg mulai Rp 70.000</span><span class="fact">Minimal 30 kg</span><span class="fact">4–7 minggu</span><span class="fact">Bersih se-Sumatra dan Jawa</span></div>
    ${person('zaka', s1.ask)}
  </div>
  <figure class="hero-img"><img src="/img/kirim-pakaian-1200.webp" srcset="/img/kirim-pakaian-720.webp 720w, /img/kirim-pakaian-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Kardus berisi baju, celana, dan sepatu di samping timbangan" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#tarif">Tarif</a><a href="#hitung">Hitung ongkir</a><a href="#pickup">Pick up</a><a href="#syarat">Syarat</a></nav>
  ${PAKAIAN_TARIF}
  ${pickupSection}
  ${skSection()}`,
  dock: contactBtn('zaka', s1.ask),
});

// ---------- 2. kirim udara dan barang lain ----------
const s2 = svc('kirim-udara');
const p2 = layout({
  slug: s2.slug, title: 'Kirim udara dan barang non pakaian China ke Indonesia · APL Cargo',
  desc: CBMV === 'a' ? 'Kirim udara 7–14 hari, barang boleh dicampur. Kirim laut per CBM untuk tas, sepatu, kosmetik, makanan, dan barang umum. Tanya harga langsung ke admin lewat WhatsApp.' : `Kirim udara Rp 220.000/kg, 7–14 hari. Kirim laut per CBM untuk tas, sepatu, kosmetik, makanan, dan barang umum ${cbmFrom('Rp 6.200.000')}.`,
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 2 · Udara dan laut per CBM</span>
    <h1>Kirim udara dan barang lain</h1>
    <p class="lead">Udara untuk barang yang perlu cepat sampai, dan barangnya boleh dicampur. Laut per CBM untuk barang selain pakaian: tas, sepatu, kosmetik, makanan, dan barang umum.</p>
    <div class="facts"><span class="fact">${CBMV === 'a' ? 'Harga: tanya admin' : 'Udara Rp 220.000/kg'}</span><span class="fact">Udara 7–14 hari</span><span class="fact">${CBMV === 'a' ? 'Laut per CBM' : 'Laut per CBM ' + cbmFrom('Rp 6.200.000')}</span><span class="fact">Laut 4–7 minggu</span></div>
    ${person('rizal', s2.ask)}
  </div>
  <figure class="hero-img"><img src="/img/kirim-udara-1200.webp" srcset="/img/kirim-udara-720.webp 720w, /img/kirim-udara-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Palet barang campuran di depan pesawat kargo" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#tarif">Tarif</a><a href="#udara">Aturan udara</a><a href="#hitung">Hitung ongkir</a><a href="#pickup">Pick up</a><a href="#syarat">Syarat</a></nav>
  ${UB}
  ${pickupSection}
  ${skSection()}`,
  dock: contactBtn('rizal', s2.ask),
});

// ---------- 3. gabung paket belanja online ----------
const s3 = svc('belanja-online');
const p3 = layout({
  slug: s3.slug, title: 'Gabung paket belanja Taobao, 1688, Pinduoduo · APL Cargo',
  desc: 'Konsolidasi gratis 10 resi per trip. Paket belanja online dikumpulkan di gudang Guangzhou, direpack, lalu dikirim ke Indonesia. Status resi bisa dicek dari HP.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 3 · Konsolidasi</span>
    <h1>Gabung paket belanja online</h1>
    <p class="lead">Belanja dari banyak toko di Taobao, 1688, atau Pinduoduo. Semua paket dikirim ke gudang APL di Guangzhou, digabung, ditimbang, lalu dikirim ke Indonesia dalam satu kiriman.</p>
    <div class="facts"><span class="fact">Konsolidasi gratis</span><span class="fact">10 resi per trip gratis</span><span class="fact">Maksimal 25 resi per trip</span><span class="fact">Status resi di aplikasi</span></div>
    <div class="actions">${contactBtn('dicky', 'Halo admin APL, saya mau daftar akun konsolidasi APL.\n\nNama: \nNomor HP (WhatsApp): \nMarking yang diinginkan (3-6 huruf): APL/\nKota: ')}<a class="btn btn-w" href="${APP}masuk">Masuk aplikasi</a></div>
  </div>
  <figure class="hero-img"><img src="/img/belanja-online-1200.webp" srcset="/img/belanja-online-720.webp 720w, /img/belanja-online-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Paket belanja online digabung dalam satu kardus besar" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#alur">Alur dan aturan</a><a href="#faq">Tanya jawab</a></nav>
  ${BC}
  <section class="sec" id="faq"><div class="sec-head"><h2>Tanya jawab</h2></div>
    <div style="display:grid;gap:10px">
      <details class="glass"><summary>Apa itu marking?</summary><p>Kode untuk setiap customer, misalnya APL/BUDI. Marking ditulis di akhir alamat gudang saat checkout, supaya paket dikenali begitu tiba di Guangzhou.</p></details>
      <details class="glass"><summary>Bagaimana cara masuk aplikasi?</summary><p>Buka aplcargo.asia/konsolidasi, masuk pakai nomor HP. Password sama dengan marking Anda, misalnya APL/BUDI.</p></details>
      <details class="glass"><summary>Paket tiba sebelum nomor resinya diinput?</summary><p>Paket tetap dicatat gudang dan otomatis cocok begitu nomor resinya diinput. Tetap input secepatnya, karena resi yang tidak diinput tidak bisa dikomplain.</p></details>
      <details class="glass"><summary>Kapan barang mulai direpack?</summary><p>Setelah semua resi di marking Anda berstatus Diterima. Kalau ada resi yang lebih dari 7 hari belum tiba, aplikasi menandainya supaya bisa dicek ke penjual.</p></details>
    </div></section>`,
  dock: contactBtn('dicky', s3.ask) + `<a class="btn btn-k" href="${APP}masuk">Masuk</a>`,
});

// ---------- 4. jasa di China ----------
const s4 = svc('jasa-china');
const p4 = layout({
  slug: s4.slug, title: 'Jasa di China: tukar RMB, guide, VC belanja, QC, checkout 1688 · APL Cargo',
  desc: CBMV === 'a' ? 'Tukar RMB dengan kurs harian, guide ke pasar dan pabrik di Guangzhou, belanja lewat video call, QC barang, dan jasa checkout 1688/Taobao.' : 'Tukar RMB dengan kurs harian, guide ke pasar dan pabrik di Guangzhou mulai 800 yuan/hari, belanja lewat video call, QC barang, dan jasa checkout 1688/Taobao.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 4 · Di China</span>
    <h1>Jasa di China</h1>
    <p class="lead">Semua urusan bisnis Anda di China: tukar RMB, ditemani guide ke pasar dan pabrik, belanja lewat video call, cek barang di supplier, sampai checkout 1688 dan Taobao.</p>
    <div class="facts"><span class="fact">Kurs RMB update harian</span>${CBMV === 'a' ? '<span class="fact">Guide dan VC per hari</span><span class="fact">Harga: tanya admin</span>' : '<span class="fact">Guide dan VC mulai 800 yuan/hari</span><span class="fact">Checkout 450 RMB</span>'}</div>
    ${person('dicky', s4.ask)}
  </div>
  <figure class="hero-img"><img src="/img/jasa-china-1200.webp" srcset="/img/jasa-china-720.webp 720w, /img/jasa-china-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Video call dengan supplier dan pengecekan barang di China" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#harga">${CBMV === 'a' ? 'Layanan' : 'Layanan dan harga'}</a><a href="#detail">Detail</a><a href="#booking">Booking</a></nav>

  ${JA}

  <section class="sec" id="booking"><div class="sec-head"><h2>Cara booking</h2></div>
    <div class="card glass"><ol class="steps">
      <li><div><b>Hubungi admin minimal H-1</b><span>Sebelum jadwal guide, VC, atau QC.</span></div></li>
      <li><div><b>${CBMV === 'a' ? 'Bayar DP' : 'Bayar DP Rp 2.000.000'}</b><span>${CBMV === 'a' ? 'Jumlah DP diinfokan admin. ' : ''}Untuk mengunci tanggal dan jadwal riset supplier. Setelah DP, itinerary dan booking hotel disusun.</span></div></li>
      <li><div><b>Hari pelaksanaan</b><span>Overtime dan jemput bandara dibayar langsung ke guide di hari yang sama.</span></div></li>
    </ol></div>
    <div class="note">Ada pertanyaan soal teknis pengiriman, detail pasar, atau kebutuhan QC? Langsung diskusikan dengan admin.</div></section>`,
  dock: contactBtn('dicky', s4.ask),
});

// ---------- opsi bagian Layanan (hanya untuk mockup: OPSI=1) ----------
const head3 = `<div class="sec-head"><h2>Layanan APL Cargo</h2></div>`;
const OPSI = {
  a: { name: 'Opsi A — kartu foto', html: `<section class="sec">${head3}<div class="oa">${SERVICES.map((s) => `
    <a class="oa-card glass" href="/${s.slug}/"><img src="/img/${s.slug}-720.webp" alt="" width="720" height="480"><span class="oa-body"><span class="oa-t"><b>${s.title}</b><i>${ARROW}</i></span><span class="muted">${SHORT[s.slug]}</span></span></a>`).join('')}</div></section>` },
  b: { name: 'Opsi B — daftar ringkas', html: `<section class="sec">${head3}<div class="ob">${SERVICES.map((s) => `
    <a class="ob-row glass" href="/${s.slug}/"><img src="/img/${s.slug}-card.webp" alt="" width="480" height="480"><span class="ob-body"><b>${s.title}</b><span class="muted">${SHORT[s.slug]}</span></span><i>${ARROW}</i></a>`).join('')}</div></section>` },
  c: { name: 'Opsi C — foto penuh', html: `<section class="sec">${head3}<div class="oc">${SERVICES.map((s, i) => `
    <a class="oc-tile${i === 0 ? ' oc-big' : ''}" href="/${s.slug}/" style="background-image:url('/img/${s.slug}-${i === 0 ? 1200 : 720}.webp')"><span class="oc-body"><span><b>${s.title}</b><span>${SHORT[s.slug]}</span></span><i>${ARROW}</i></span></a>`).join('')}</div></section>` },
};
// opsi bagian Tarif + Per kg/CBM + Hitung ongkir (halaman Kirim pakaian)
const TA = `
  <section class="sec">${'<div class="sec-head"><h2>Tarif</h2></div>'}
    <div class="ta">
      <div class="ta-card glass">
        <span class="tag">Barang campur</span>
        <h3>Per kg</h3>
        <div class="ta-price"><small>mulai</small><b>Rp 70.000</b><span>/kg</span></div>
        <ul class="ticks"><li>31–350 kg. Sampai 30 kg: Rp 75.000/kg</li><li>Baju, sepatu, tas boleh digabung</li><li>Bersih se-Sumatra dan Jawa, 3–6 minggu</li></ul>
      </div>
      <div class="ta-card dark">
        <span class="tag tag-y">Satu jenis pakaian</span>
        <h3 style="color:#fff">Per CBM</h3>
        <div class="ta-price"><small>mulai</small><b>Rp 8,3 jt</b><span>/CBM</span></div>
        <div class="ta-rows"><span>Semi garment <b>Rp 8.300.000</b></span><span>Tekstil <b>Rp 10.500.000</b></span><span>Garment <b>Rp 12.000.000</b></span></div>
        <span class="small" style="color:#A3A3A3">Bersih sampai Jakarta, minimal 0,5 CBM, 4–7 minggu</span>
      </div>
    </div>
  </section>
  <section class="sec"><div class="sec-head"><h2>Hitung ongkir</h2></div>${calcCard('pakaian', 'glass calc-row')}</section>`;
const TB = `
  <section class="sec"><div class="sec-head"><h2>Tarif dan hitung ongkir</h2></div>
    <div class="tb">
      <div class="card glass tb-table">
        <div class="tb-h"><b>Per kg</b><span class="tag">barang campur · 3–6 minggu</span></div>
        <div class="price"><div><span>Sampai 30 kg</span><b>Rp 75.000<small> /kg</small></b></div><div><span>31–350 kg</span><b>Rp 70.000<small> /kg</small></b></div></div>
        <div class="tb-h" style="margin-top:8px"><b>Per CBM</b><span class="tag">satu jenis pakaian · 4–7 minggu</span></div>
        <div class="price"><div><span>Semi garment</span><b>Rp 8.300.000<small> /CBM</small></b></div><div><span>Tekstil</span><b>Rp 10.500.000<small> /CBM</small></b></div><div><span>Garment</span><b>Rp 12.000.000<small> /CBM</small></b></div></div>
        <span class="small muted">Per kg bersih se-Sumatra dan Jawa. Per CBM bersih sampai Jakarta, minimal 0,5 CBM.</span>
      </div>
      ${calcCard('pakaian', 'dark calc-dark')}
    </div>
  </section>`;
const TC = `
  <section class="sec"><div class="sec-head"><h2>Tarif</h2></div>
    <div class="tc">
      <input type="radio" name="tc" id="tc-kg" checked><input type="radio" name="tc" id="tc-cbm">
      <div class="tc-tabs glass"><label for="tc-kg">Per kg <small>barang campur</small></label><label for="tc-cbm">Per CBM <small>satu jenis pakaian</small></label></div>
      <div class="tc-panel tc-kg card glass">
        <div class="tc-big"><small>mulai</small><b>Rp 70.000</b><span>/kg</span></div>
        <div class="tc-facts"><span><b>Rp 75.000</b>sampai 30 kg</span><span><b>Rp 70.000</b>31–350 kg</span><span><b>3–6 minggu</b>bersih se-Sumatra dan Jawa</span></div>
      </div>
      <div class="tc-panel tc-cbm card glass">
        <div class="tc-big"><small>mulai</small><b>Rp 8,3 jt</b><span>/CBM</span></div>
        <div class="tc-facts"><span><b>Rp 8,3 jt</b>semi garment</span><span><b>Rp 10,5 jt</b>tekstil</span><span><b>Rp 12 jt</b>garment</span><span><b>4–7 minggu</b>bersih sampai Jakarta, min. 0,5 CBM</span></div>
      </div>
    </div>
  </section>
  <section class="sec"><div class="sec-head"><h2>Hitung ongkir</h2></div>${calcCard('pakaian', 'glass calc-row')}</section>`;
Object.assign(OPSI, {
  ta: { name: 'Tarif opsi A — kartu harga', html: TA },
  tb: { name: 'Tarif opsi B — tabel dan kalkulator berdampingan', html: TB },
  tc: { name: 'Tarif opsi C — tab per kg / per CBM', html: TC },
});

Object.assign(OPSI, {
  ua: { name: 'Kirim udara opsi A — aturan kotak', html: UA }, ub: { name: 'Kirim udara opsi B — aturan satu kartu', html: UB }, uc: { name: 'Kirim udara opsi C — aturan di kartu udara', html: UC },
  ba: { name: 'Gabung paket opsi A — stepper', html: BA }, bb: { name: 'Gabung paket opsi B — 4 tahap', html: BB }, bc: { name: 'Gabung paket opsi C — angka penting', html: BC },
  ja: { name: 'Jasa di China opsi A — kartu harga', html: JA }, jb: { name: 'Jasa di China opsi B — tab', html: JB }, jc: { name: 'Jasa di China opsi C — daftar harga', html: JC },
});

// opsi hook beranda
const destLine = `<span class="dest-line"><span class="dest-words">${loop.map((d) => `<span>${d.name}.</span>`).join('')}</span></span>`;
const hookBtns = `<div class="actions"><a class="btn btn-k" href="#layanan">Lihat layanan</a><a class="btn btn-w" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya layanan APL Cargo.'))}" target="_blank" rel="noopener">${WA_ICON}Chat admin</a></div>`;
const hookWrap = (inner, v = '') => `<section class="hero hero-split hero-home hook ${v}"><div class="hero-text">${inner}</div>${heroSlides}</section>`;
const HA = hookWrap(`
    <span class="eyebrow" style="color:#525252">Jasa impor dari China</span>
    <h1>Impor dari China tanpa ribet,<br>sampai ke ${destLine}</h1>
    <p class="lead">Dari cari barang, cek kualitas, sampai kirim ke alamat Anda. Cukup satu admin untuk semua urusan.</p>
    ${hookBtns}
    <ul class="hook-proof"><li><b>Gudang di Guangzhou</b><span>Barang dikumpulkan dan dicek</span></li><li><b>Tarif jelas</b><span>Per kg atau per CBM</span></li><li><b>Cek status dari HP</b><span>Lewat aplikasi APL</span></li></ul>`, 'hook-a');
const HB = hookWrap(`
    <span class="eyebrow" style="color:#525252">Untuk pebisnis, reseller, dan pembeli online</span>
    <h1>Anda belanja di China. Kami kirim sampai ke ${destLine}</h1>
    <ol class="hook-steps"><li><b>Belanja</b><span>Di supplier, pasar, Taobao, atau 1688</span></li><li><b>Masuk gudang APL</b><span>Dikumpulkan dan dicek di Guangzhou</span></li><li><b>Dikirim</b><span>Lewat laut atau udara ke negara Anda</span></li></ol>
    ${hookBtns}`);
const HC = hookWrap(`
    <span class="eyebrow" style="color:#525252">APL Cargo · Impor dari China</span>
    <h1>Barang dari China, sampai ke ${destLine}</h1>
    <p class="lead">Kirim laut atau udara, gabung paket belanja online, dan urusan di China. Semua lewat satu admin.</p>
    <div class="hook-stats"><span><b>Rp 70.000</b>mulai per kg, laut</span><span><b>7–14 hari</b>kirim udara</span><span><b>10 resi</b>gratis gabung paket per trip</span><span><b>6 wilayah</b>tujuan pengiriman</span></div>
    ${hookBtns}`);
Object.assign(OPSI, {
  ha: { name: 'Hook beranda opsi A — tanpa ribet + 3 alasan', html: HA }, hb: { name: 'Hook beranda opsi B — Anda belanja, kami kirim + 3 langkah', html: HB }, hc: { name: 'Hook beranda opsi C — angka penting', html: HC },
});

if (process.env.OPSI) {
  const { LACAK } = await import('./lacak.mjs');
  for (const [k, o] of Object.entries(LACAK)) {
    const f = join(OUT, '_opsi', 'lacak-' + k, 'index.html');
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, layout({ slug: 'lacak', title: 'Lacak kiriman · APL Cargo', desc: 'Cek posisi kiriman laut, udara, dan kurir lokal.', body: o.body(), lacak: true }));
  }
  for (const [k, o] of Object.entries(OPSI)) {
    const f = join(OUT, '_opsi', k, 'index.html');
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${o.name}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Archivo:wght@700;800;900&display=swap"><link rel="stylesheet" href="/site.css"></head><body><main class="wrap">${o.html}</main><script src="/site.js" defer></script></body></html>`);
  }
}

// ---------- tulis ----------
const pages = { '': home, 'kirim-pakaian': p1, 'kirim-udara': p2, 'belanja-online': p3, 'jasa-china': p4 };

// ---------- terjemahan (EN, 中文) ----------
// Halaman Indonesia diterjemahkan per potongan teks memakai site/i18n.json.
const I18N = JSON.parse(readFileSync(join(SRC, 'i18n.json'), 'utf8'));
const NEUTRAL = /^[\s\d.,:;–\-+/×→·%()=~'"&;#!?*]*(Rp|RMB|CBM|kg|yuan|QC|VC|APL|PCS|ETA|DP|WA|ID|EN|中文|\d|[\s.,:;–\-+/×→·%()])*$/;
const missing = new Map();
const tr = (txt, lang, ctx) => {
  const core = txt.trim();
  const ctxHit = ctx && I18N[ctx + ':' + core]?.[lang];
  if (ctxHit != null) return txt.replace(core, ctxHit);
  if (!core || !/\p{L}/u.test(core) || NEUTRAL.test(core)) return txt;
  const hit = I18N[core]?.[lang];
  if (hit == null) { missing.set(core, (missing.get(core) || 0) + 1); return txt; }
  return txt.replace(core, hit);
};
const LOCALE = { en: 'en_US', zh: 'zh_CN' };
function translate(html, lang, slug) {
  const parts = html.split(/(<[^>]+>)/);
  let skip = null, ctx = null;
  return parts.map((t) => {
    if (t.startsWith('<')) {
      ctx = (t.match(/ data-t="([^"]+)"/) || [])[1] || null;
      const tag = (t.match(/^<\/?([a-zA-Z0-9]+)/) || [])[1]?.toLowerCase();
      if (skip) { if (t.toLowerCase() === `</${skip}>`) skip = null; return t; }
      if (['script', 'style', 'svg'].includes(tag) && !t.startsWith('</') && !t.endsWith('/>')) skip = tag;
      let out = t;
      if (tag === 'html') out = out.replace('lang="id"', `lang="${lang === 'zh' ? 'zh-Hans' : 'en'}"`);
      if (tag === 'meta') {
        out = out.replace('content="id_ID"', `content="${LOCALE[lang]}"`);
        if (/name="description"|property="og:(title|description)"/.test(out)) out = out.replace(/content="([^"]*)"/, (m, v) => `content="${tr(v, lang)}"`);
        out = out.replace(/(property="og:url" content=")https:\/\/aplcargo\.asia\//, `$1https://aplcargo.asia/${lang}/`);
      }
      if (tag === 'link' && /rel="canonical"/.test(out)) out = out.replace('href="https://aplcargo.asia/', `href="https://aplcargo.asia/${lang}/`);
      out = out.replace(/ (alt|aria-label|title)="([^"]*)"/g, (m, k, v) => ` ${k}="${tr(v, lang)}"`);
      if (tag === 'a') {
        if (/data-lang=/.test(out)) out = out.replace(' aria-current="true"', '').replace(`data-lang="${lang}"`, `data-lang="${lang}" aria-current="true"`);
        else out = out.replace(/href="\/(?!konsolidasi|img\/|en\/|zh\/)([^"]*)"/, `href="/${lang}/$1"`);
        out = out.replace(/(href="https:\/\/wa\.me\/\d+\?text=)([^"]*)"/, (m, pre, q) => `${pre}${encodeURIComponent(tr(decodeURIComponent(q), lang))}"`);
      }
      return out;
    }
    return skip ? t : tr(t, lang, ctx);
  }).join('');
}
const LANGS = ['en', 'zh'];
for (const [slug, html] of Object.entries(pages)) {
  const write = (dir, h) => { const f = join(OUT, dir, slug, 'index.html'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, h); };
  write('', html);
  for (const l of LANGS) write(l, translate(html, l, slug));
}
rmSync('/tmp/i18n-missing.json', { force: true });
if (missing.size) {
  writeFileSync('/tmp/i18n-missing.json', JSON.stringify([...missing.keys()], null, 1));
  console.warn(`terjemahan belum ada: ${missing.size} teks (lihat /tmp/i18n-missing.json)`);
}
for (const f of ['site.css', 'site.js', 'logo.png', 'logo-dark.png']) copyFileSync(join(SRC, f), join(OUT, f));
mkdirSync(join(OUT, 'img'), { recursive: true });
for (const f of readdirSync(join(SRC, 'img'))) copyFileSync(join(SRC, 'img', f), join(OUT, 'img', f));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', 'en/', 'zh/'].flatMap((l) => Object.keys(pages).map((s) => `<url><loc>${SITE}/${l}${s ? s + '/' : ''}</loc></url>`)).join('')}</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /konsolidasi/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('site: ' + Object.keys(pages).length + ' halaman x 3 bahasa');
