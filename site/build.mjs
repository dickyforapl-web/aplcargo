// Situs publik aplcargo.asia: halaman statis, dibuat dari data di file ini.
// Jalankan: node site/build.mjs  -> menulis ke dist/ (index.html + folder per layanan)
import { mkdirSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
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

// ---------- data layanan ----------
const SERVICES = [
  { slug: 'kirim-pakaian', n: 1, title: 'Kirim pakaian', who: 'zaka', short: 'Baju, sepatu, dan barang campur lewat laut. Dihitung per kg atau per CBM.',
    points: ['Laut per kg mulai Rp 70.000', 'Garment per CBM mulai Rp 8.300.000', 'Sampai 3–6 minggu'], ask: 'Halo admin APL, saya mau tanya kirim pakaian.' },
  { slug: 'kirim-udara', n: 2, title: 'Kirim udara dan barang lain', who: 'rizal', short: 'Udara untuk barang yang perlu cepat. Laut per CBM untuk tas, sepatu, kosmetik, makanan, dan barang umum.',
    points: ['Udara Rp 220.000/kg, 7–14 hari', 'Laut per CBM mulai Rp 6.200.000', 'Sampai 4–7 minggu'], ask: 'Halo admin APL, saya mau tanya kirim udara / barang non pakaian.' },
  { slug: 'belanja-online', n: 3, title: 'Gabung paket belanja online', who: 'dicky', short: 'Belanja di Taobao, 1688, atau Pinduoduo. Paket dikumpulkan di gudang Guangzhou, digabung, lalu dikirim sekali.',
    points: ['10 resi per trip gratis', 'Cek status resi dari HP', 'Repack dan foto barang'], ask: 'Halo admin APL, saya mau gabung paket belanja online di APL.' },
  { slug: 'jasa-china', n: 4, title: 'Jasa di China', who: 'dicky', short: 'Tukar RMB, guide ke pasar dan pabrik, belanja lewat video call, cek barang (QC), dan jasa checkout 1688/Taobao.',
    points: ['Kurs RMB update harian', 'Guide mulai 800 yuan/hari', 'Checkout 1688/Taobao 450 RMB'], ask: 'Halo admin APL, saya mau tanya jasa di China.' },
];
const svc = (slug) => SERVICES.find((s) => s.slug === slug);

// ---------- tarif ----------
const KG = [['Sampai 30 kg (dihitung 30 kg)', 'Rp 75.000', 'kg'], ['31–350 kg', 'Rp 70.000', 'kg']];
const AIR = [['3–200 kg', 'Rp 220.000', 'kg']];
const CBM_GARMENT = [['Semi garment (handuk, sarung tangan, kaos kaki, pakaian dalam)', 'Rp 8.300.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000']];
const CBM_OTHER = [['Non lartas / umum', 'Rp 6.300.000'], ['Lartas berat (contoh: makanan)', 'Rp 7.600.000'], ['Lartas ringan (contoh: tas)', 'Rp 6.600.000'], ['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Hot item (kosmetik, obat)', 'Rp 8.600.000']];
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
    <div class="card glass"><ol class="steps">${SK.map((x) => `<li><span style="color:var(--ink);font-size:15px">${x}</span></li>`).join('')}</ol></div></section>`;

const pickupSection = `
  <section class="sec" id="pickup"><div class="sec-head"><h2>Barang dijemput dari hotel atau toko</h2><p>Kalau Anda belanja langsung di China, barang bisa dijemput tim APL.</p></div>
    <div class="grid-2">
      <div class="card dark"><h3 style="color:#fff">Biaya pick up</h3><div class="price" style="color:#fff"><div style="border-color:rgba(255,255,255,.12)"><span>Mobil</span><b>Sesuai tarif</b></div><div style="border-color:rgba(255,255,255,.12)"><span>Handling</span><b>+ 50 RMB</b></div><div style="border-color:rgba(255,255,255,.12)"><span>Pemisahan barang (by CBM, kalau belum dipisah)</span><b>100 RMB<small style="color:#A3A3A3"> /koli</small></b></div></div></div>
      <div class="card glass"><h3>Yang perlu disiapkan</h3><ul class="ticks">
        <li>Barang diletakkan di lantai 1.</li>
        <li>Kirim kartu nama hotel, nomor kamar, video lokasi barang, dan video kondisi barang.</li>
        <li>Setiap koli diberi marking atau kode.</li>
        <li>By CBM: barang wajib dipisah per kategori (sepatu, sandal, tas, baju). By kilo: boleh digabung.</li>
        <li>Packing rapi, kuat, dan tidak mudah sobek.</li></ul></div>
    </div>
    <div class="note note-r">Barang hilang atau rusak karena packing terbuka, koyak, atau tidak layak tidak bisa diklaim.</div></section>`;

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
function layout({ slug = '', title, desc, body, dock }) {
  const url = SITE + '/' + (slug ? slug + '/' : '');
  const nav = SERVICES.map((s) => `<a href="/${s.slug}/"${s.slug === slug ? ' aria-current="page"' : ''}>${s.title}</a>`).join('');
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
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
  <button class="menu-btn" type="button" aria-label="Buka menu" aria-expanded="false">☰</button>
  <nav aria-label="Layanan">${nav}<a href="${APP}masuk">Masuk aplikasi</a></nav>
</header>
<main class="wrap">
${body}
</main>
<footer class="wrap foot">
  <img src="/logo.png" alt="APL Trading and Logistics" width="134" height="44">
  <div class="cols">
    <div><b>Layanan</b>${SERVICES.map((s) => `<a href="/${s.slug}/">${s.title}</a>`).join('')}</div>
    <div><b>Kontak</b><a href="${esc(wa(WA_ADMIN, 'Halo admin APL'))}" target="_blank" rel="noopener">WA admin 0896-8797-4345</a><a href="${IG}" target="_blank" rel="noopener">Instagram @aplcargo</a></div>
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
const calcCard = (mode, cls = '') => `
    <div class="card calc ${cls}" data-calc="${mode}">
      <div class="in">
        <label>Panjang (cm)<input type="number" inputmode="decimal" min="0" value="60" data-k="p"></label>
        <label>Lebar (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="l"></label>
        <label>Tinggi (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="t"></label>
        <label>Kardus<input type="number" inputmode="numeric" min="1" value="2" data-k="q"></label>
        <label>Kg per kardus<input type="number" inputmode="decimal" min="0" value="18" data-k="kg"></label>
        <label>Jenis (CBM)<select data-k="cat">${(mode === 'pakaian' ? CBM_GARMENT : CBM_OTHER).map(([a, b]) => `<option value="${b.replace(/\D/g, '')}" data-g="${mode === 'pakaian' ? 1 : 0}">${esc(a.split(' (')[0])}</option>`).join('')}</select></label>
      </div>
      <div class="out" data-out></div>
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
    <div class="ta">${bigCard({ tag: 'Barang campur', title: 'Per kg', price: 'Rp 70.000', unit: 'kg', ticks: ['31–350 kg. Sampai 30 kg: Rp 75.000/kg', 'Baju, sepatu, tas boleh digabung', 'Bersih se-Sumatra dan Jawa, 3–6 minggu'] })}
      ${bigCard({ dark: true, tag: 'Satu jenis pakaian', title: 'Per CBM', price: 'Rp 8,3 jt', unit: 'CBM', rows: [['Semi garment', 'Rp 8.300.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000']], foot: 'Bersih sampai Jakarta, minimal 0,5 CBM, 4–7 minggu' })}
    </div></section>
  <section class="sec" id="hitung"><div class="sec-head"><h2>Hitung ongkir</h2></div>${calcCard('pakaian', 'glass calc-row')}</section>`;

// ---------- 0. halaman awal ----------
const home = layout({
  title: 'APL Cargo · Kirim barang China ke Indonesia',
  desc: 'Kirim pakaian dan barang lain dari China ke Indonesia lewat laut atau udara, gabung paket belanja online, tukar RMB, guide, dan QC di China.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow" style="color: #525252">APL Cargo · One step solution</span>
    <h1>Barang dari China, sampai ke Indonesia.</h1>
    <p class="lead">Kirim lewat laut atau udara, gabung paket belanja online, sampai urusan di China seperti tukar RMB, guide, dan cek barang. Pilih layanan sesuai kebutuhan Anda.</p>
    <div class="actions"><a class="btn btn-k" href="#layanan">Lihat layanan</a><a class="btn btn-w" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya layanan APL Cargo.'))}" target="_blank" rel="noopener">${WA_ICON}Chat admin</a></div>
  </div>
  <figure class="hero-img"><img src="/img/home-1200.webp" srcset="/img/home-720.webp 720w, /img/home-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Kapal kontainer dan pesawat kargo di pelabuhan" width="1200" height="800" fetchpriority="high"></figure>
  </section>

  <section class="sec" id="layanan"><div class="sec-head"><h2>Layanan APL Cargo</h2></div>
    <div class="oc">${SERVICES.map((s, i) => `
      <a class="oc-tile${i === 0 ? ' oc-big' : ''}" href="/${s.slug}/" style="background-image:url('/img/${s.slug}-${i === 0 ? 1200 : 720}.webp')"><span class="oc-body"><span><b>${s.title}</b><span>${SHORT[s.slug]}</span></span><i>${ARROW}</i></span></a>`).join('')}
    </div>
  </section>

  <section class="sec">
    <div class="sec-head"><h2>Bingung pilih yang mana?</h2></div>
    <div class="pick">
      <a class="glass" href="/kirim-pakaian/">Saya mau kirim baju, sepatu, atau barang campur <b>Kirim pakaian →</b></a>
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

// ---------- 1. kirim pakaian ----------
const s1 = svc('kirim-pakaian');
const p1 = layout({
  slug: s1.slug, title: 'Kirim pakaian China ke Indonesia · APL Cargo',
  desc: 'Kirim baju, sepatu, dan barang campur dari China lewat laut. Per kg mulai Rp 70.000, bersih se-Pulau Sumatra dan Jawa, 3–6 minggu.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 1 · BY SEA</span>
    <h1>Kirim pakaian</h1>
    <p class="lead">Baju, sepatu, dan barang campur dari China ke Indonesia lewat laut. Barang campur dihitung per kg. Kalau hanya satu jenis pakaian, bisa dihitung per CBM.</p>
    <div class="facts"><span class="fact">Per kg mulai Rp 70.000</span><span class="fact">Minimal 30 kg</span><span class="fact">3–6 minggu</span><span class="fact">Bersih se-Sumatra dan Jawa</span></div>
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
  desc: 'Kirim udara Rp 220.000/kg, 7–14 hari. Kirim laut per CBM untuk tas, sepatu, kosmetik, makanan, dan barang umum mulai Rp 6.200.000.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 2 · Udara dan laut per CBM</span>
    <h1>Kirim udara dan barang lain</h1>
    <p class="lead">Udara untuk barang yang perlu cepat sampai. Laut per CBM untuk barang selain pakaian: tas, sepatu, kosmetik, makanan, dan barang umum.</p>
    <div class="facts"><span class="fact">Udara Rp 220.000/kg</span><span class="fact">Udara 7–14 hari</span><span class="fact">Laut per CBM mulai Rp 6.200.000</span><span class="fact">Laut 4–7 minggu</span></div>
    ${person('rizal', s2.ask)}
  </div>
  <figure class="hero-img"><img src="/img/kirim-udara-1200.webp" srcset="/img/kirim-udara-720.webp 720w, /img/kirim-udara-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Palet barang campuran di depan pesawat kargo" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#tarif">Tarif</a><a href="#udara">Aturan udara</a><a href="#hitung">Hitung ongkir</a><a href="#pickup">Pick up</a><a href="#syarat">Syarat</a></nav>
  <section class="sec" id="tarif"><div class="sec-head"><h2>Tarif</h2><p>Harga sudah bersih sampai tujuan yang tertulis di setiap tabel.</p></div>
    <div class="grid-2">
      ${priceCard('Udara', AIR, 'kg', 'Bisa packing gabung. Bersih sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta. Minimal 3 kg.', 'ETA 7–14 hari')}
      ${priceCard('Laut per CBM', CBM_OTHER, 'CBM', 'Bersih sampai Jakarta. Minimal 0,3 CBM per sekali masuk gudang.', 'ETA 4–7 minggu')}
    </div></section>
  <section class="sec" id="udara"><div class="sec-head"><h2>Aturan kirim udara</h2><p>Gudang udara memproses ratusan resi setiap hari dengan sistem antrian. Aturan ini supaya barang tidak tercecer.</p></div>
    <div class="card glass"><ol class="steps">
      <li><div><b>Hanya barang siap kirim</b><span>Tidak ada repack, tidak bongkar, dan tidak menunggu barang lain.</span></div></li>
      <li><div><b>1 kali masuk gudang = 1 resi</b><span>Setiap kiriman yang masuk gudang udara dihitung satu resi.</span></div></li>
      <li><div><b>Minta penjual memadatkan packing</b><span>Buang kardus yang tidak perlu supaya tidak terkena berat volume.</span></div></li>
      <li><div><b>Tidak setuju hitungan? Dua pilihan</b><span>Barang di-return, atau tetap dijalankan.</span></div></li>
      <li><div><b>Biaya return 50 RMB per resi</b><span>Ditambah ongkir ke alamat tujuan return.</span></div></li>
      <li><div><b>Barang wajib diberi marking</b><span>Barang tanpa marking yang hilang bukan tanggung jawab APL.</span></div></li>
    </ol></div></section>
  ${calcSection('lain')}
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
  <nav class="subnav" aria-label="Isi halaman"><a href="#alur">Alur</a><a href="#aturan">Aturan</a><a href="#kirim">Cara kirim</a><a href="#faq">Tanya jawab</a></nav>
  <section class="sec" id="alur"><div class="sec-head"><h2>Alur konsolidasi</h2></div>
    <div class="card glass"><ol class="steps">
      <li><div><b>Hubungi admin</b><span>Lewat WhatsApp admin APL.</span></div></li>
      <li><div><b>Buat marking</b><span>Admin membuatkan akun, kode marking (misalnya APL/BUDI), dan memberi alamat gudang.</span></div></li>
      <li><div><b>Isi alamat dan marking saat checkout</b><span>Marking ditulis di akhir alamat gudang, sesuai petunjuk.</span></div></li>
      <li><div><b>Input semua nomor resi</b><span>Setelah belanja, salin dan tempel nomor resi di aplikasi. Wajib.</span></div></li>
      <li><div><b>Tunggu barang tiba di gudang</b><span>Status resi berubah dari Menunggu jadi Diterima saat paket di-scan gudang.</span></div></li>
      <li><div><b>Cek status di aplikasi</b><span>Kalau semua resi sudah Diterima (barang lengkap), barang mulai direpack.</span></div></li>
      <li><div><b>Repack, ukur, dan timbang</b><span>Hasilnya (kardus, berat, volume, foto) muncul di aplikasi, lalu barang dikirim by KG atau CBM.</span></div></li>
      <li><div><b>Info biaya lewat grup</b><span>Tagihan, pembayaran, dan pengiriman diinformasikan lewat grup WhatsApp.</span></div></li>
    </ol></div></section>
  <section class="sec" id="aturan"><div class="sec-head"><h2>Aturan konsolidasi</h2><p>Berlaku untuk kirim laut (KG/CBM). Gudang bantu repack dan menyatukan barang, tidak bisa ball press. 1 trip = semua resi yang digabung dalam satu kiriman.</p></div>
    <div class="grid-2">
      <div class="card dark"><ol class="steps">
        <li><div><b>Maksimal 10 resi per trip, gratis</b></div></li>
        <li><div><b>Resi ke-11 dan seterusnya 10 RMB per resi</b><span>Maksimal 25 resi dalam 1 trip.</span></div></li>
        <li><div><b>Wajib input resi di aplikasi</b><span>Setelah belanja, langsung masukkan nomor resinya.</span></div></li>
        <li><div><b>Resi yang tidak diinput tidak bisa dikomplain</b></div></li>
        <li><div><b>Hanya untuk kirim via APL (KG/CBM)</b><span>Kalau setelah konsolidasi dan hitung ongkir tidak setuju lalu ingin menarik barang ke gudang lain, biayanya 250 RMB per 10 resi.</span></div></li>
      </ol></div>
      <div class="card glass"><h3>Mengirim berarti setuju</h3><ul class="ticks">
        <li>Barang diterima di gudang berarti siap repack dan kirim.</li></ul><ul class="ticks no">
        <li>Tidak melayani return.</li><li>Gudang tidak membuka dan menghitung jumlah PCS barang.</li></ul>
        <div class="note note-r">Pastikan barang sudah sesuai sebelum dikirim penjual ke gudang. Dengan mengirim barang ke gudang APL, Anda dianggap sudah membaca, memahami, dan menyetujui seluruh ketentuan konsolidasi.</div></div>
    </div></section>
  <section class="sec" id="kirim"><div class="sec-head"><h2>Dikirim by KG atau CBM?</h2></div>
    <div class="grid-2">
      <div class="card glass"><h3>Barang campur → wajib by KG</h3><p class="muted">Baju, sepatu, tas, aksesoris, dan lainnya dalam satu kiriman. Tarif di halaman <a href="/kirim-pakaian/">Kirim pakaian</a>.</p></div>
      <div class="card glass"><h3>Satu kategori → boleh by CBM</h3><p class="muted">Kalau isinya satu jenis barang saja. Tarif per CBM ada di <a href="/kirim-pakaian/#tarif">Kirim pakaian</a> dan <a href="/kirim-udara/#tarif">Kirim udara dan barang lain</a>.</p></div>
    </div></section>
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
  desc: 'Tukar RMB dengan kurs harian, guide ke pasar dan pabrik di Guangzhou mulai 800 yuan/hari, belanja lewat video call, QC barang, dan jasa checkout 1688/Taobao.',
  body: `
  <section class="hero hero-split"><div class="hero-text">
    <span class="eyebrow">Layanan 4 · Di China</span>
    <h1>Jasa di China</h1>
    <p class="lead">Semua urusan bisnis Anda di China: tukar RMB, ditemani guide ke pasar dan pabrik, belanja lewat video call, cek barang di supplier, sampai checkout 1688 dan Taobao.</p>
    <div class="facts"><span class="fact">Kurs RMB update harian</span><span class="fact">Guide dan VC mulai 800 yuan/hari</span><span class="fact">Checkout 450 RMB</span></div>
    ${person('dicky', s4.ask)}
  </div>
  <figure class="hero-img"><img src="/img/jasa-china-1200.webp" srcset="/img/jasa-china-720.webp 720w, /img/jasa-china-1200.webp 1200w" sizes="(max-width: 860px) 100vw, 540px" alt="Video call dengan supplier dan pengecekan barang di China" width="1200" height="800"></figure>
  </section>
  <nav class="subnav" aria-label="Isi halaman"><a href="#rmb">Tukar RMB</a><a href="#guide">Guide ke China</a><a href="#vc">VC belanja dan QC</a><a href="#checkout">Jasa checkout</a><a href="#booking">Booking</a></nav>

  <section class="sec" id="rmb"><div class="final dark">
    <div style="display:grid;gap:6px;max-width:56ch"><span class="eyebrow" style="color:var(--yellow)">Tukar RMB</span><h2 style="color:#fff">Kurs berubah setiap hari</h2><p style="color:#D4D4D4">Untuk bayar supplier atau keperluan di China. Tanyakan kurs hari ini langsung ke admin. Pembayaran ke supplier juga bisa dibantu, Anda cukup transfer Rupiah.</p></div>
    ${contactBtn('dicky', 'Halo admin APL, saya mau tanya kurs RMB hari ini.', 'btn btn-y')}
  </div></section>

  <section class="sec" id="fee"><div class="sec-head"><h2>Fee guide, VC, dan QC</h2><p>Satu fee untuk maksimal 3 orang.</p></div>
    <div class="grid">
      <div class="card glass"><span class="tag">Dalam Guangzhou</span><b class="head" style="font-size:30px">800 yuan<small class="muted" style="font:500 15px Inter"> /hari</small></b><span class="muted">8 jam, dihitung dari mulai jalan.</span></div>
      <div class="card glass"><span class="tag">Luar Guangzhou</span><b class="head" style="font-size:30px">1.000 yuan<small class="muted" style="font:500 15px Inter"> /hari</small></b><span class="muted">24 jam penuh bersama tamu. Belum termasuk transportasi dan akomodasi guide.</span></div>
      <div class="card glass"><span class="tag">Overtime</span><b class="head" style="font-size:30px">100 yuan<small class="muted" style="font:500 15px Inter"> /jam</small></b><span class="muted">Dibayar langsung ke guide di hari yang sama.</span></div>
    </div></section>

  <section class="sec" id="guide"><div class="sec-head"><h2>Guide ke China</h2><p>Ditemani tim APL selama di China, dari pasar grosir sampai pabrik.</p></div>
    <div class="grid-2">
      <div class="card glass"><h3>Yang dibantu guide</h3><ul class="ticks">
        <li>Mengajak ke pasar stock, atau mengikuti tujuan Anda kalau sudah ada.</li>
        <li>Mencari pabrik dan membuat janji temu setelah DP dan booking tanggal.</li>
        <li>Menyusun itinerary, booking hotel dan tiket kereta. Anda cukup bayar Rupiah.</li>
        <li>Urusan sehari-hari: makan, wisata, belanja, jadwal perjalanan.</li>
        <li>Cara bayar dan kirim barang, termasuk belanja lagi dari Indonesia setelah pulang.</li>
        <li>Gratis: daftar pasar, supplier murah, ekspedisi murah, dan mekanisme impor.</li></ul></div>
      <div class="card glass"><h3>Biaya yang ditanggung tamu</h3><ul class="ticks">
        <li>Di Guangzhou: makan dan transport tamu serta guide.</li>
        <li>Ke luar Guangzhou: tiket dan hotel guide.</li></ul>
        <h3 style="margin-top:6px">Jemput di bandara</h3>
        <div class="price"><div><span>Landing pagi sampai siang</span><b>350 yuan</b></div><div><span>Landing malam</span><b>600 yuan</b></div></div>
        <span class="small muted">Sudah termasuk taxi guide dan taxi dari bandara ke hotel. Malam hari tidak ada transportasi umum dan bandara sekitar 1 jam dari kami. Dibayar langsung ke guide di hari yang sama.</span></div>
    </div></section>

  <section class="sec" id="vc"><div class="sec-head"><h2>Belanja lewat video call dan QC</h2><p>Tidak perlu datang ke China. Tim APL ke pasar atau supplier, Anda ikut lewat video call.</p></div>
    <div class="grid-2">
      <div class="card glass"><h3>Belanja lewat video call</h3><ul class="ticks">
        <li>Pendampingan via video call di pasar.</li>
        <li>Cari supplier dan negosiasi harga langsung di lokasi.</li>
        <li>Foto dan video detail barang sesuai permintaan.</li>
        <li>Harga barang langsung dari seller, biaya belanja ditanggung klien.</li>
        <li>Pembayaran ke supplier bisa dibantu (transfer Rupiah), opsional.</li></ul></div>
      <div class="card glass"><h3>Cek barang (QC) dan visit</h3><ul class="ticks">
        <li>Kunjungan ke toko, gudang, atau pabrik sesuai jadwal dan lokasi yang disepakati.</li>
        <li>Sebelumnya Anda kirim detail pesanan dan poin cek: jenis, jumlah, warna, ukuran, spesifikasi.</li>
        <li>Cek kondisi fisik, kesesuaian dengan pesanan, dan kemasan, sesuai akses dari supplier.</li>
        <li>Hasil cek dikirim lewat foto, video, atau video call.</li>
        <li>Kalau ada yang tidak sesuai atau rusak, tim APL melapor dan membantu komunikasi dengan supplier.</li></ul>
        <span class="small muted">Keputusan terima, perbaikan, atau ganti barang tetap dari Anda dan kesepakatan dengan supplier. Pengecekan bersifat visual. Uji teknis atau laboratorium perlu dibicarakan dulu.</span></div>
    </div></section>

  <section class="sec" id="checkout"><div class="sec-head"><h2>Jasa checkout 1688 dan Taobao</h2><p>Untuk yang belum punya akun atau cara bayar di marketplace China.</p></div>
    <div class="grid-2">
      <div class="card dark"><span class="tag tag-y" style="justify-self:start">Fee layanan</span><b class="head" style="font-size:34px;color:#fff">450 RMB<small style="font:500 15px Inter;color:#A3A3A3"> /checkout</small></b>
        <ul class="ticks" style="color:#E5E5E5"><li>Bebas jumlah barang dan bebas toko dalam 1 kali checkout.</li><li>Berlaku 2 hari sejak fee dibayar. Lewat dari itu fee hangus.</li><li>Kalau dikirim ke gudang APL, fee ini di luar jasa repacking.</li></ul></div>
      <div class="card glass"><h3>Siapkan sebelum checkout</h3><ul class="ticks"><li>Link produk atau foto barang.</li><li>Detail produk: varian, ukuran, warna.</li><li>Jumlah barang yang dibeli.</li></ul>
        <div class="note note-r">Setelah checkout, pesanan tidak bisa direvisi, dibatalkan, atau direfund. Data yang terlambat atau perubahan setelah checkout dihitung transaksi baru.</div></div>
    </div></section>

  <section class="sec" id="booking"><div class="sec-head"><h2>Cara booking</h2></div>
    <div class="card glass"><ol class="steps">
      <li><div><b>Hubungi admin minimal H-1</b><span>Sebelum jadwal guide, VC, atau QC.</span></div></li>
      <li><div><b>Bayar DP Rp 2.000.000</b><span>Untuk mengunci tanggal dan jadwal riset supplier. Setelah DP, itinerary dan booking hotel disusun.</span></div></li>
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

// ---------- opsi: Kirim udara, Gabung paket, Jasa di China ----------
const H2 = (t) => `<div class="sec-head"><h2>${t}</h2></div>`;
const AIR_RULES = [['Barang siap kirim', 'Tanpa repack dan bongkar'], ['1 kali masuk gudang = 1 resi', 'Dihitung per kedatangan'], ['Padatkan packing', 'Supaya tidak kena berat volume'], ['Tidak setuju hitungan', 'Return atau tetap dijalankan'], ['Return 50 RMB/resi', 'Ditambah ongkir ke alamat'], ['Wajib marking', 'Tanpa marking, hilang bukan tanggung jawab APL']];
const udaraCards = (extraUdara = '') => `<div class="ta">${bigCard({ tag: 'Perlu cepat', title: 'Udara', price: 'Rp 220.000', unit: 'kg', from: false, ticks: ['3–200 kg, minimal 3 kg', 'Sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta', '7–14 hari'], extra: extraUdara })}
      ${bigCard({ dark: true, tag: 'Barang non pakaian', title: 'Laut per CBM', price: 'Rp 6,2 jt', unit: 'CBM', rows: [['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Non lartas / umum', 'Rp 6.300.000'], ['Lartas ringan (tas)', 'Rp 6.600.000'], ['Lartas berat (makanan)', 'Rp 7.600.000'], ['Hot item (kosmetik, obat)', 'Rp 8.600.000']], foot: 'Bersih sampai Jakarta, minimal 0,3 CBM, 4–7 minggu' })}</div>`;
const udaraCalc = `<section class="sec">${H2('Hitung ongkir')}${calcCard('lain', 'glass calc-row')}</section>`;
const UA = `<section class="sec">${H2('Tarif')}${udaraCards()}</section>
  <section class="sec">${H2('Aturan kirim udara')}<div class="tiles">${AIR_RULES.map(([t, d], i) => `<div class="tile glass"><span class="num">${i + 1}</span><b>${t}</b><span>${d}</span></div>`).join('')}</div></section>${udaraCalc}`;
const UB = `<section class="sec">${H2('Tarif')}${udaraCards()}</section>
  <section class="sec"><div class="strip dark"><div><span class="eyebrow" style="color:var(--yellow)">Sebelum kirim udara</span><h3 style="color:#fff;font-size:24px;margin-top:4px">6 aturan gudang udara</h3></div><ul class="ticks strip-list">${AIR_RULES.map(([t]) => `<li>${t}</li>`).join('')}</ul></div></section>${udaraCalc}`;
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
const BC = `<section class="sec">${H2('Alur dan aturan')}<div class="tb"><div class="card glass"><ol class="steps tight">${STEPS.map((t) => `<li><b>${t}</b></li>`).join('')}</ol></div>
    <div class="stats"><div class="stat" style="background:var(--yellow)"><b>10</b><span>resi per trip gratis</span></div><div class="stat glass"><b>25</b><span>resi maksimal per trip</span></div><div class="stat glass"><b>10 RMB</b><span>per resi, mulai resi ke-11</span></div><div class="stat dark"><b style="color:#fff">250 RMB</b><span style="color:#D4D4D4">per 10 resi kalau tarik ke gudang lain</span></div>
      <div class="note note-r" style="grid-column:1/-1">Tidak ada return, gudang tidak menghitung PCS, dan resi yang tidak diinput tidak bisa dikomplain. Barang campur wajib by KG.</div></div></div></section>`;

const JASA = [
  { k: 'rmb', t: 'Tukar RMB', price: 'Kurs harian', unit: '', items: ['Untuk bayar supplier', 'Transfer cukup pakai Rupiah'], dark: true },
  { k: 'guide', t: 'Guide ke China', price: '800 yuan', unit: '/hari', items: ['Guangzhou, 8 jam', 'Luar Guangzhou 1.000 yuan (24 jam)', 'Maksimal 3 orang'] },
  { k: 'vc', t: 'VC belanja dan QC', price: '800 yuan', unit: '/hari', items: ['Ikut belanja lewat video call', 'Cari supplier dan cek barang'] },
  { k: 'co', t: 'Checkout 1688/Taobao', price: '450 RMB', unit: '/checkout', items: ['Bebas jumlah barang dan toko', 'Berlaku 2 hari, tanpa refund'] },
];
const rmbBtn = `<a class="btn btn-y btn-sm" href="${esc(wa(WA_ADMIN, 'Halo admin APL, saya mau tanya kurs RMB hari ini.'))}" target="_blank" rel="noopener">${WA_ICON}Tanya kurs hari ini</a>`;
const jasaInfo = `<div class="mini"><span class="glass"><b>Jemput bandara</b>350 yuan pagi–siang · 600 yuan malam</span><span class="glass"><b>Booking</b>Minimal H-1 · DP Rp 2.000.000</span><span class="glass"><b>Overtime</b>100 yuan/jam</span></div>`;
const jasaDetail = `<div style="display:grid;gap:10px">
      <details class="glass"><summary>Yang dibantu guide</summary><p>Ke pasar stock atau tujuan Anda, cari pabrik dan janji temu, itinerary, booking hotel dan tiket kereta, urusan sehari-hari, cara bayar dan kirim barang. Gratis daftar pasar, supplier, ekspedisi murah, dan mekanisme impor.</p></details>
      <details class="glass"><summary>Teknis VC belanja dan QC</summary><p>Video call di pasar, cari supplier dan tawar harga, foto dan video barang. QC: kunjungan ke toko, gudang, atau pabrik, cek fisik dan kemasan sesuai poin yang Anda kirim, hasil lewat foto, video, atau video call.</p></details>
      <details class="glass"><summary>Biaya yang ditanggung tamu</summary><p>Di Guangzhou: makan dan transport tamu serta guide. Luar Guangzhou: tiket dan hotel guide.</p></details>
    </div>`;
const JA = `<section class="sec">${H2('Layanan dan harga')}<div class="jgrid">${JASA.map((j) => `<div class="ta-card ${j.dark ? 'dark' : 'glass'}"><h3${j.dark ? ' style="color:#fff"' : ''}>${j.t}</h3><div class="ta-price"><b style="font-size:28px;white-space:nowrap">${j.price}</b><span>${j.unit}</span></div><ul class="ticks"${j.dark ? ' style="color:#E5E5E5"' : ''}>${j.items.map((x) => `<li>${x}</li>`).join('')}</ul>${j.dark ? rmbBtn : ''}</div>`).join('')}</div>${jasaInfo}</section>
  <section class="sec">${H2('Detail')}${jasaDetail}</section>`;
const JB = `<section class="sec">${H2('Layanan dan harga')}<div class="jt">${JASA.map((j, i) => `<input type="radio" name="jt" id="jt-${j.k}"${i === 1 ? ' checked' : ''}>`).join('')}
    <div class="jt-tabs glass">${JASA.map((j) => `<label for="jt-${j.k}">${j.t}</label>`).join('')}</div>
    ${JASA.map((j) => `<div class="jt-panel jt-${j.k} card glass"><div class="tc-big"><b>${j.price}</b><span>${j.unit}</span></div><div class="tc-facts">${j.items.map((x) => `<span>${x}</span>`).join('')}${j.k === 'rmb' ? rmbBtn : ''}</div></div>`).join('')}</div>${jasaInfo}</section>
  <section class="sec">${H2('Detail')}${jasaDetail}</section>`;
const JC = `<section class="sec"><div class="final dark"><div style="display:grid;gap:6px"><span class="eyebrow" style="color:var(--yellow)">Tukar RMB</span><h2 style="color:#fff">Kurs update setiap hari</h2></div>${rmbBtn}</div></section>
  <section class="sec">${H2('Daftar harga')}<div class="card glass"><div class="plist">${[['Guide di Guangzhou', '800 yuan', '/hari · 8 jam · maks 3 orang'], ['Guide luar Guangzhou', '1.000 yuan', '/hari · 24 jam'], ['VC belanja dan QC', '800 yuan', '/hari'], ['Overtime', '100 yuan', '/jam'], ['Checkout 1688/Taobao', '450 RMB', '/checkout · berlaku 2 hari'], ['Jemput bandara pagi–siang', '350 yuan', ''], ['Jemput bandara malam', '600 yuan', ''], ['DP booking', 'Rp 2.000.000', 'minimal H-1']].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div></div></section>
  <section class="sec">${H2('Detail')}${jasaDetail}</section>`;
Object.assign(OPSI, {
  ua: { name: 'Kirim udara opsi A — aturan kotak', html: UA }, ub: { name: 'Kirim udara opsi B — aturan satu kartu', html: UB }, uc: { name: 'Kirim udara opsi C — aturan di kartu udara', html: UC },
  ba: { name: 'Gabung paket opsi A — stepper', html: BA }, bb: { name: 'Gabung paket opsi B — 4 tahap', html: BB }, bc: { name: 'Gabung paket opsi C — angka penting', html: BC },
  ja: { name: 'Jasa di China opsi A — kartu harga', html: JA }, jb: { name: 'Jasa di China opsi B — tab', html: JB }, jc: { name: 'Jasa di China opsi C — daftar harga', html: JC },
});

if (process.env.OPSI) {
  for (const [k, o] of Object.entries(OPSI)) {
    const f = join(OUT, '_opsi', k, 'index.html');
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${o.name}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Archivo:wght@700;800;900&display=swap"><link rel="stylesheet" href="/site.css"></head><body><main class="wrap">${o.html}</main><script src="/site.js" defer></script></body></html>`);
  }
}

// ---------- tulis ----------
const pages = { '': home, 'kirim-pakaian': p1, 'kirim-udara': p2, 'belanja-online': p3, 'jasa-china': p4 };
for (const [slug, html] of Object.entries(pages)) {
  const f = join(OUT, slug, 'index.html');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
}
for (const f of ['site.css', 'site.js', 'logo.png']) copyFileSync(join(SRC, f), join(OUT, f));
mkdirSync(join(OUT, 'img'), { recursive: true });
for (const f of readdirSync(join(SRC, 'img'))) copyFileSync(join(SRC, 'img', f), join(OUT, 'img', f));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(pages).map((s) => `<url><loc>${SITE}/${s ? s + '/' : ''}</loc></url>`).join('')}</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /konsolidasi/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('site: ' + Object.keys(pages).length + ' halaman');
