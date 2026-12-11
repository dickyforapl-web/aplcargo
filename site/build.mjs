// Situs publik aplcargo.asia: halaman statis, dibuat dari data di file ini.
// Jalankan: node site/build.mjs  -> menulis ke dist/ (index.html + folder per layanan)
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = dirname(fileURLToPath(import.meta.url));
const OUT = join(SRC, '..', 'dist');
const SITE = 'https://aplcargo.asia';

// ---------- kontak: satu nomor admin APL ----------
const WA_ADMIN = '6289687974345';
const IG = 'https://www.instagram.com/aplcargo';
const APP = '/konsolidasi/';
const wa = (num, text) => `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>';
const chat = (text, label = 'Chat admin', cls = 'btn btn-wa') => `<a class="${cls}" href="${esc(wa(WA_ADMIN, text))}" target="_blank" rel="noopener">${WA_ICON}${label}</a>`;
const chips = (xs) => `<div class="facts">${xs.map((x) => `<span class="fact">${x}</span>`).join('')}</div>`;
const list = (xs, cls = 'ticks') => `<ul class="${cls}">${xs.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const more = (title, inner) => `<details class="glass"><summary>${title}</summary><div style="padding:0 0 16px">${inner}</div></details>`;
const head2 = (t, p = '') => `<div class="sec-head"><h2>${t}</h2>${p ? `<p>${p}</p>` : ''}</div>`;

const SERVICES = [
  { slug: 'kirim-pakaian', n: 1, title: 'Kirim pakaian', short: 'Baju, sepatu, dan barang campur lewat laut.', chips: ['Mulai Rp 70.000/kg', '3–6 minggu'], ask: 'Halo admin APL, saya mau tanya kirim pakaian.' },
  { slug: 'kirim-udara', n: 2, title: 'Kirim udara dan barang lain', short: 'Udara untuk yang perlu cepat. Laut per CBM untuk barang non pakaian.', chips: ['Udara Rp 220.000/kg', 'Laut mulai Rp 6,2 jt/CBM'], ask: 'Halo admin APL, saya mau tanya kirim udara / barang non pakaian.' },
  { slug: 'belanja-online', n: 3, title: 'Gabung paket belanja online', short: 'Belanja di Taobao, 1688, Pinduoduo, kirim sekali.', chips: ['10 resi gratis', 'Cek resi dari HP'], ask: 'Halo admin APL, saya mau gabung paket belanja online.' },
  { slug: 'jasa-china', n: 4, title: 'Jasa di China', short: 'Tukar RMB, guide, belanja lewat video call, QC, checkout.', chips: ['Kurs harian', 'Guide 800 yuan/hari'], ask: 'Halo admin APL, saya mau tanya jasa di China.' },
];
const svc = (slug) => SERVICES.find((s) => s.slug === slug);

// ---------- tarif ----------
const KG = [['Sampai 30 kg', 'Rp 75.000', 'kg'], ['31–350 kg', 'Rp 70.000', 'kg']];
const AIR = [['3–200 kg', 'Rp 220.000', 'kg']];
const CBM_GARMENT = [['Semi garment', 'Rp 8.300.000'], ['Tekstil', 'Rp 10.500.000'], ['Garment', 'Rp 12.000.000']];
const CBM_OTHER = [['Non lartas / umum', 'Rp 6.300.000'], ['Lartas berat (makanan)', 'Rp 7.600.000'], ['Lartas ringan (tas)', 'Rp 6.600.000'], ['Tas, sepatu (non brand)', 'Rp 6.200.000'], ['Hot item (kosmetik, obat)', 'Rp 8.600.000']];
const priceCard = (title, rows, unit, foot, eta) => `
  <div class="card glass"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><h3>${title}</h3><span class="tag tag-y">${eta}</span></div>
    <div class="price">${rows.map(([a, b, u]) => `<div><span>${esc(a)}</span><b>${b}<small> /${u || unit}</small></b></div>`).join('')}</div>
    <span class="small muted">${foot}</span></div>`;

const SK = ['Konfirmasi admin sebelum kirim barang ke gudang.', 'ETA bisa berubah kalau ada redline atau random check.', 'Minimal 0,3 CBM non garment, 0,5 CBM garment, 30 kg laut, 3 kg udara.', 'Harga door to door untuk dalam Jakarta.', 'Tidak menerima barang project dengan deadline, ukur ulang, battery, dan powerbank.', 'Barang rawan pecah atau kemasan tidak layak: kerusakan bukan tanggung jawab APL.'];
const extras = `
  <section class="sec">${head2('Ketentuan')}
    <div style="display:grid;gap:10px">
      ${more('Syarat pengiriman', list(SK))}
      ${more('Barang dijemput dari hotel atau toko', list(['Biaya mobil sesuai tarif + 50 RMB handling.', 'Barang di lantai 1, kirim kartu hotel, nomor kamar, dan video barang.', 'Setiap koli diberi marking.', 'By CBM wajib dipisah per kategori, kalau tidak 100 RMB/koli.', 'Packing terbuka atau koyak tidak bisa diklaim.']))}
    </div></section>`;

const calcSection = (mode) => `
  <section class="sec" id="hitung">${head2('Hitung perkiraan ongkir')}
    <div class="card glass calc" data-calc="${mode}">
      <div class="in">
        <label>Panjang (cm)<input type="number" inputmode="decimal" min="0" value="60" data-k="p"></label>
        <label>Lebar (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="l"></label>
        <label>Tinggi (cm)<input type="number" inputmode="decimal" min="0" value="40" data-k="t"></label>
        <label>Kardus<input type="number" inputmode="numeric" min="1" value="2" data-k="q"></label>
        <label>Kg per kardus<input type="number" inputmode="decimal" min="0" value="18" data-k="kg"></label>
        <label>Jenis (CBM)<select data-k="cat">${(mode === 'pakaian' ? CBM_GARMENT : CBM_OTHER).map(([a, b]) => `<option value="${b.replace(/\D/g, '')}" data-g="${mode === 'pakaian' ? 1 : 0}">${esc(a.split(' (')[0])}</option>`).join('')}</select></label>
      </div>
      <div class="out" data-out></div>
      <span class="small muted">Perkiraan. Angka final setelah ditimbang di gudang.</span>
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
  <div class="links"><a href="${esc(wa(WA_ADMIN, 'Halo admin APL'))}" target="_blank" rel="noopener">WA admin 0896-8797-4345</a><a href="${IG}" target="_blank" rel="noopener">Instagram @aplcargo</a><a href="${APP}masuk">Masuk aplikasi</a></div>
  <span class="small muted">© 2026 APL Trading and Logistics · aplcargo.asia</span>
</footer>
${dock ? `<div class="dock glass">${dock}</div>` : ''}
<script src="/site.js" defer></script>
</body>
</html>`;
}

// ---------- 0. halaman awal ----------
const home = layout({
  title: 'APL Cargo · Kirim barang China ke Indonesia',
  desc: 'Kirim barang dari China ke Indonesia lewat laut atau udara, gabung paket belanja online, dan jasa di China.',
  body: `
  <section class="hero">
    <span class="eyebrow">APL Cargo · One step solution</span>
    <h1>Kirim barang dari China ke Indonesia.</h1>
    <p class="lead">Laut, udara, gabung paket belanja online, dan jasa di China.</p>
    <div class="actions"><a class="btn btn-k" href="#layanan">Lihat layanan</a>${chat('Halo admin APL, saya mau tanya layanan APL Cargo.', 'Chat admin', 'btn btn-w')}</div>
  </section>
  <section class="sec" id="layanan">${head2('Layanan')}
    <div class="svcs">${SERVICES.map((s) => `
      <a class="svc glass" href="/${s.slug}/">
        <span class="n">${s.n}</span>
        <h3>${s.title}</h3>
        <p class="muted" style="font-size:15px">${s.short}</p>
        ${chips(s.chips)}
        <span class="svc-foot"><span></span><span class="go">Lihat →</span></span>
      </a>`).join('')}
    </div>
  </section>
  <section class="sec"><div class="final dark">
    <h2 style="color:#fff">Sudah jadi customer?</h2>
    <a class="btn btn-y" href="${APP}masuk">Masuk aplikasi</a>
  </div></section>`,
  dock: chat('Halo admin APL, saya mau tanya layanan APL Cargo.'),
});

// ---------- 1. kirim pakaian ----------
const s1 = svc('kirim-pakaian');
const p1 = layout({
  slug: s1.slug, title: 'Kirim pakaian China ke Indonesia · APL Cargo',
  desc: 'Kirim baju, sepatu, dan barang campur dari China lewat laut. Mulai Rp 70.000/kg, 3–6 minggu.',
  body: `
  <section class="hero">
    <span class="eyebrow">Layanan 1</span>
    <h1>Kirim pakaian</h1>
    <p class="lead">${s1.short}</p>
    ${chips(['Mulai Rp 70.000/kg', 'Minimal 30 kg', '3–6 minggu'])}
    <div class="actions">${chat(s1.ask)}</div>
  </section>
  <section class="sec" id="tarif">${head2('Tarif')}
    <div class="grid-2">
      ${priceCard('Laut per kg', KG, 'kg', 'Bersih se-Pulau Sumatra dan Jawa.', '3–6 minggu')}
      ${priceCard('Laut per CBM', CBM_GARMENT, 'CBM', 'Bersih sampai Jakarta. Minimal 0,5 CBM.', '4–7 minggu')}
    </div>
    <div class="note">Barang campur wajib per kg. Satu jenis pakaian boleh per CBM.</div></section>
  ${calcSection('pakaian')}
  ${extras}`,
  dock: chat(s1.ask),
});

// ---------- 2. kirim udara dan barang lain ----------
const s2 = svc('kirim-udara');
const p2 = layout({
  slug: s2.slug, title: 'Kirim udara dan barang non pakaian China ke Indonesia · APL Cargo',
  desc: 'Udara Rp 220.000/kg, 7–14 hari. Laut per CBM untuk barang non pakaian mulai Rp 6.200.000.',
  body: `
  <section class="hero">
    <span class="eyebrow">Layanan 2</span>
    <h1>Kirim udara dan barang lain</h1>
    <p class="lead">${s2.short}</p>
    ${chips(['Udara Rp 220.000/kg', 'Udara 7–14 hari', 'Laut 4–7 minggu'])}
    <div class="actions">${chat(s2.ask)}</div>
  </section>
  <section class="sec" id="tarif">${head2('Tarif')}
    <div class="grid-2">
      ${priceCard('Udara', AIR, 'kg', 'Sampai Medan, Pekanbaru, Padang, Palembang, Jambi, Jakarta. Minimal 3 kg.', '7–14 hari')}
      ${priceCard('Laut per CBM', CBM_OTHER, 'CBM', 'Bersih sampai Jakarta. Minimal 0,3 CBM.', '4–7 minggu')}
    </div></section>
  <section class="sec" id="udara">${head2('Aturan udara')}
    <div class="card glass">${list(['Hanya barang siap kirim: tanpa repack, tanpa bongkar.', '1 kali masuk gudang = 1 resi.', 'Minta penjual padatkan packing supaya tidak kena volume.', 'Tidak setuju hitungan: return 50 RMB/resi + ongkir, atau dijalankan.', 'Barang tanpa marking yang hilang bukan tanggung jawab APL.'])}</div></section>
  ${calcSection('lain')}
  ${extras}`,
  dock: chat(s2.ask),
});

// ---------- 3. gabung paket belanja online ----------
const s3 = svc('belanja-online');
const p3 = layout({
  slug: s3.slug, title: 'Gabung paket belanja Taobao, 1688, Pinduoduo · APL Cargo',
  desc: 'Konsolidasi gratis 10 resi per trip. Paket belanja online digabung di gudang Guangzhou, status resi dicek dari HP.',
  body: `
  <section class="hero">
    <span class="eyebrow">Layanan 3</span>
    <h1>Gabung paket belanja online</h1>
    <p class="lead">${s3.short}</p>
    ${chips(['Konsolidasi gratis', '10 resi/trip gratis', 'Cek resi dari HP'])}
    <div class="actions">${chat('Halo admin APL, saya mau daftar akun konsolidasi.\n\nNama: \nNomor HP (WhatsApp): \nMarking yang diinginkan (3-6 huruf): APL/\nKota: ', 'Daftar lewat admin')}<a class="btn btn-w" href="${APP}masuk">Masuk aplikasi</a></div>
  </section>
  <section class="sec" id="alur">${head2('Alur')}
    <div class="card glass"><ol class="steps">
      <li><b>Chat admin, dapat marking dan alamat gudang</b></li>
      <li><b>Checkout dengan marking di akhir alamat</b></li>
      <li><b>Input semua nomor resi di aplikasi</b></li>
      <li><b>Semua resi Diterima, barang direpack dan ditimbang</b></li>
      <li><b>Dikirim by KG atau CBM, biaya diinfo lewat grup</b></li>
    </ol></div></section>
  <section class="sec" id="aturan">${head2('Aturan')}
    <div class="card dark">${list(['10 resi per trip gratis.', 'Resi ke-11 dst 10 RMB/resi, maksimal 25 resi.', 'Resi yang tidak diinput tidak bisa dikomplain.', 'Barang campur wajib kirim by KG.', 'Pindah ke gudang lain: 250 RMB per 10 resi.', 'Tidak ada return, gudang tidak hitung PCS.'])}</div></section>`,
  dock: chat(s3.ask) + `<a class="btn btn-k" href="${APP}masuk">Masuk</a>`,
});

// ---------- 4. jasa di China ----------
const s4 = svc('jasa-china');
const svcCard = (title, price, unit, items, extra = '') => `
  <div class="card glass"><h3>${title}</h3>${price ? `<b class="head" style="font-size:26px">${price}<small class="muted" style="font:500 14px Inter"> ${unit}</small></b>` : ''}${list(items)}${extra}</div>`;
const p4 = layout({
  slug: s4.slug, title: 'Jasa di China: tukar RMB, guide, VC belanja, QC, checkout 1688 · APL Cargo',
  desc: 'Tukar RMB kurs harian, guide di Guangzhou mulai 800 yuan/hari, belanja lewat video call, QC, dan jasa checkout 1688/Taobao.',
  body: `
  <section class="hero">
    <span class="eyebrow">Layanan 4</span>
    <h1>Jasa di China</h1>
    <p class="lead">${s4.short}</p>
    <div class="actions">${chat(s4.ask)}</div>
  </section>
  <section class="sec">
    <div class="grid-2">
      <div class="card dark"><h3 style="color:#fff">Tukar RMB</h3><span style="color:#D4D4D4">Kurs update setiap hari.</span>${chat('Halo admin APL, saya mau tanya kurs RMB hari ini.', 'Tanya kurs hari ini', 'btn btn-y')}</div>
      ${svcCard('Guide ke China', '800 yuan', '/hari di Guangzhou', ['Luar Guangzhou 1.000 yuan/hari (24 jam).', 'Maksimal 3 orang, overtime 100 yuan/jam.', 'Ke pasar, pabrik, booking hotel dan tiket.'])}
      ${svcCard('Belanja lewat video call dan QC', '800 yuan', '/hari', ['Ditemani lewat video call di pasar.', 'Cari supplier dan tawar harga.', 'Cek barang di toko atau pabrik.'])}
      ${svcCard('Checkout 1688 dan Taobao', '450 RMB', '/checkout', ['Bebas jumlah barang dan toko.', 'Berlaku 2 hari.', 'Tidak bisa revisi atau refund.'])}
    </div></section>
  <section class="sec">${head2('Info lain')}
    <div style="display:grid;gap:10px">
      ${more('Jemput di bandara', list(['Landing pagi sampai siang: 350 yuan.', 'Landing malam: 600 yuan.', 'Termasuk taxi guide dan taxi ke hotel.']))}
      ${more('Cara booking', list(['Hubungi admin minimal H-1.', 'DP Rp 2.000.000 untuk kunci tanggal.', 'Overtime dan jemput bandara dibayar ke guide di hari itu.']))}
      ${more('Biaya yang ditanggung tamu', list(['Di Guangzhou: makan dan transport tamu serta guide.', 'Luar Guangzhou: tiket dan hotel guide.']))}
    </div></section>`,
  dock: chat(s4.ask),
});

// ---------- tulis ----------
const pages = { '': home, 'kirim-pakaian': p1, 'kirim-udara': p2, 'belanja-online': p3, 'jasa-china': p4 };
for (const [slug, html] of Object.entries(pages)) {
  const f = join(OUT, slug, 'index.html');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
}
for (const f of ['site.css', 'site.js', 'logo.png']) copyFileSync(join(SRC, f), join(OUT, f));
writeFileSync(join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.keys(pages).map((s) => `<url><loc>${SITE}/${s ? s + '/' : ''}</loc></url>`).join('')}</urlset>\n`);
writeFileSync(join(OUT, 'robots.txt'), `User-agent: *\nDisallow: /konsolidasi/\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('site: ' + Object.keys(pages).length + ' halaman');
