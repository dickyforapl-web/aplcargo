// Draf halaman Lacak kiriman (aplcargo.asia/lacak/). Data di sini contoh untuk mockup.
const I = {
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  ship: '<path d="M3 17l2 4h14l2-4H3z"/><path d="M5 17V11h14v6M9 11V6h6v5M12 3v3"/>',
  plane: '<path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5V9l8 5v2l-8-2.5V18l2.5 2v1.5L12 20.5l-4 1V20l2.5-2v-4.5L2.5 16v-2l8-5z"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  truck: '<path d="M1 5h14v11H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
};
const ic = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

// Tahap perjalanan. Admin mengisi tahap 3–6 per keberangkatan, tahap 7 per kiriman (resi kurir).
const STAGES = (route) => [
  ['Diterima di gudang Guangzhou', 'box'],
  ['Dikemas, siap berangkat', 'box'],
  [route === 'udara' ? 'Berangkat dengan pesawat' : 'Berangkat dengan kapal', route === 'udara' ? 'plane' : 'ship'],
  [route === 'udara' ? 'Tiba di bandara Soekarno-Hatta' : 'Tiba di pelabuhan Tanjung Priok', 'flag'],
  ['Proses bea cukai', 'flag'],
  ['Tiba di gudang APL Jakarta', 'box'],
  ['Dikirim kurir ke alamat Anda', 'truck'],
  ['Diterima', 'check'],
];
const PHASE = (route) => [['Gudang China', 'box', [0, 1]], [route === 'udara' ? 'Di udara' : 'Di laut', route === 'udara' ? 'plane' : 'ship', [2]], ['Di Indonesia', 'flag', [3, 4, 5]], ['Diantar', 'truck', [6, 7]]];

function phases(route, cur) {
  return `<ol class="lk-ph">${PHASE(route).map(([t, k, idx]) => {
    const st = Math.max(...idx) < cur ? 'done' : idx.includes(cur) ? (cur === 7 ? 'done' : 'now') : 'todo';
    return `<li class="${st}"><span class="lk-ph-i">${ic(st === 'done' ? 'check' : k, 18)}</span><span>${t}</span></li>`;
  }).join('')}</ol>`;
}

function timeline(route, dates, cur, extra = {}) {
  const S = STAGES(route);
  return `<ol class="lk-tl">${S.map(([t], i) => {
    if (i > cur) return '';
    const st = i < cur || cur === 7 ? 'done' : 'now';
    const d = dates[i] ? `<span class="lk-tl-d">${dates[i]}</span>` : '';
    const x = extra[i] ? `<span class="lk-tl-x">${extra[i]}</span>` : '';
    return `<li class="${st}"><span class="lk-tl-dot"></span><span class="lk-tl-t"><b>${t}</b>${x}</span>${d}</li>`;
  }).reverse().join('')}</ol>`;
}

const searchBox = (val = '') => `
<form class="lk-form" action="/lacak/" onsubmit="return false">
  <label class="lk-field">${ic('search', 20)}<input name="q" value="${val}" placeholder="Marking atau nomor resi" autocomplete="off" autocapitalize="characters" aria-label="Nomor yang mau dilacak"></label>
  <button class="btn btn-k" type="submit">Lacak</button>
</form>`;

const hero = (val, compact) => `
<section class="lk-hero glass${compact ? ' lk-compact' : ''}">
  ${compact ? '' : '<span class="eyebrow">Lacak kiriman</span><h1>Barang Anda sudah sampai mana?</h1><p class="muted">Kiriman laut, udara, dan kurir lokal bisa dicek di sini.</p>'}
  ${searchBox(val)}
  ${compact ? '' : `<div class="lk-try"><span class="small muted">Bisa pakai:</span><span class="lk-ex"><b>Marking</b> APL/LUISA</span><span class="lk-ex"><b>Resi China</b> Taobao, 1688, Pinduoduo</span><span class="lk-ex"><b>Resi kurir</b> JNE, J&amp;T, SiCepat</span></div>`}
</section>`;

const ship = ({ mark, short, seq, route, cur, dates, facts, eta, extra, open = true, courier }) => {
  const S = STAGES(route);
  return `
<article class="lk-ship glass${open ? '' : ' lk-closed'}">
  <header class="lk-sh">
    <span class="lk-route ${route}">${ic(route === 'udara' ? 'plane' : 'ship', 18)}${route === 'udara' ? 'Udara' : 'Laut'}</span>
    <span class="lk-sh-t"><b class="head">${short ? '' : mark + ' · '}Kiriman ke-${seq}</b><span class="small muted">${facts}</span></span>
    <span class="tag ${cur === 7 ? 'lk-ok' : 'tag-y'}">${S[cur][0]}</span>
  </header>
  ${open ? `${phases(route, cur)}
  ${eta ? `<div class="lk-eta"><span>Perkiraan sampai</span><b class="head">${eta}</b></div>` : ''}
  ${courier || ''}
  ${timeline(route, dates, cur, extra)}` : ''}
</article>`;
};

const courierCard = `
<div class="lk-cour">
  <span class="lk-cour-logo">J&amp;T</span>
  <span class="lk-cour-t"><span class="small muted">Resi J&amp;T Express</span><b class="head">JX3618829047</b></span>
  <span class="lk-cour-a"><button class="btn btn-w btn-sm" type="button">${ic('copy', 16)}Salin</button><a class="btn btn-y btn-sm" href="#">Cek di J&amp;T${ic('out', 16)}</a></span>
</div>`;

const privacy = `<p class="small muted lk-priv">Demi privasi, nama penerima, alamat, dan isi barang tidak ditampilkan. Detail lengkap ada di <a href="/konsolidasi/masuk">aplikasi</a>.</p>`;
const help = `<div class="lk-help glass"><span><b>Ada yang tidak sesuai?</b><span class="small muted">Kirim nomornya ke admin, kami cek manual.</span></span><a class="btn btn-wa btn-sm" href="#">Chat admin</a></div>`;

export const LACAK = {
  cari: {
    name: 'Lacak kiriman: halaman cari',
    body: () => `${hero('')}
<section class="lk-how">
  <div class="lk-how-i glass"><span class="lk-n">1</span><b>Ketik marking Anda</b><span class="small muted">Contoh APL/LUISA. Semua kiriman dengan marking itu tampil.</span></div>
  <div class="lk-how-i glass"><span class="lk-n">2</span><b>Atau resi belanja di China</b><span class="small muted">Lihat resi itu sudah tiba di gudang dan ikut kiriman yang mana.</span></div>
  <div class="lk-how-i glass"><span class="lk-n">3</span><b>Atau resi kurir lokal</b><span class="small muted">Resi JNE, J&amp;T, dan lainnya dari kami setelah barang tiba di Jakarta.</span></div>
</section>`,
  },
  marking: {
    name: 'Lacak kiriman: hasil marking (laut)',
    body: () => `${hero('APL/LUISA', true)}
<div class="lk-found"><span class="small muted">Hasil untuk marking</span><h1 class="head">APL/LUISA</h1><span class="muted">1 kiriman di perjalanan · 4 resi di gudang Guangzhou · 2 kiriman selesai</span></div>
${ship({ mark: 'APL/LUISA', short: 1, seq: 3, route: 'laut', cur: 4, facts: '6 koli · 0,84 CBM · 9 resi', eta: '29 Des – 5 Jan',
  dates: ['28 Nov', '1 Des', '3 Des', '17 Des', 'Sejak 18 Des'], extra: { 2: 'Kapal berangkat dari Nansha, Guangzhou', 4: 'Biasanya 3–7 hari kerja' } })}
<article class="lk-ship glass">
  <header class="lk-sh"><span class="lk-route wh">${ic('box', 18)}Gudang</span><span class="lk-sh-t"><b class="head">Belum dikirim</b><span class="small muted">Resi yang sudah atau akan tiba di gudang Guangzhou</span></span><span class="tag">4 resi</span></header>
  <ul class="lk-resi">
    <li><span>YT •••• 6814</span><span class="lk-ok">Diterima 20 Des · 2/2 koli</span></li>
    <li><span>SF •••• 0937</span><span class="lk-ok">Diterima 19 Des · 1 koli</span></li>
    <li><span>JT •••• 5521</span><span class="lk-part">Diterima sebagian · 1/3 koli</span></li>
    <li><span>ZTO •••• 2207</span><span class="muted">Belum tiba</span></li>
  </ul>
</article>
${ship({ mark: 'APL/LUISA', short: 1, seq: 2, route: 'udara', cur: 7, facts: 'Diterima 14 Nov · 3 koli', open: false })}
${ship({ mark: 'APL/LUISA', short: 1, seq: 1, route: 'laut', cur: 7, facts: 'Diterima 2 Okt · 5 koli', open: false })}
${privacy}${help}`,
  },
  resi: {
    name: 'Lacak kiriman: hasil resi China (udara)',
    body: () => `${hero('94769804861', true)}
<div class="lk-found"><span class="small muted">Resi China</span><h1 class="head">94769804861</h1><span class="muted">Diterima gudang 15 Des, 1 koli. Ikut kiriman <b>APL/MNBA · Kiriman ke-1</b>.</span></div>
${ship({ mark: 'APL/MNBA', seq: 1, route: 'udara', cur: 2, facts: '2 koli · 18,5 kg · 4 resi', eta: '28 Des – 4 Jan',
  dates: ['15 Des', '19 Des', 'Sejak 21 Des'], extra: { 2: 'Penerbangan Guangzhou ke Jakarta' } })}
${privacy}${help}`,
  },
  lokal: {
    name: 'Lacak kiriman: sudah di kurir lokal',
    body: () => `${hero('JX3618829047', true)}
<div class="lk-found"><span class="small muted">Resi kurir lokal</span><h1 class="head">JX3618829047</h1><span class="muted">Kiriman <b>APL/DDMJ · Kiriman ke-5</b> sudah diserahkan ke J&amp;T Express.</span></div>
${ship({ mark: 'APL/DDMJ', seq: 5, route: 'laut', cur: 6, facts: '4 koli · 0,52 CBM', courier: courierCard,
  dates: ['14 Nov', '18 Nov', '20 Nov', '4 Des', '5 Des', '12 Des', '21 Des'], extra: { 6: 'Lanjut cek di situs J&amp;T untuk posisi terbaru' } })}
${privacy}${help}`,
  },
  kosong: {
    name: 'Lacak kiriman: nomor tidak ditemukan',
    body: () => `${hero('YT751234009', true)}
<section class="lk-none glass">
  <h1 class="head">Nomor tidak ditemukan</h1>
  <p class="muted">Coba cek lagi beberapa hal ini:</p>
  <ul class="lk-tips">
    <li>Resi China baru muncul setelah Anda input di aplikasi, atau setelah barang tiba di gudang.</li>
    <li>Marking ditulis lengkap dengan APL/, contoh APL/LUISA.</li>
    <li>Huruf O dan angka 0, huruf I dan angka 1 sering tertukar.</li>
  </ul>
</section>
${help}`,
  },
};
