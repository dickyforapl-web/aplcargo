// menu di HP
const bar = document.querySelector('.top');
const mb = document.querySelector('.menu-btn');
if (bar && mb) {
  mb.addEventListener('click', () => { const o = bar.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); mb.textContent = o ? '✕' : '☰'; });
  bar.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => { bar.classList.remove('open'); mb.textContent = '☰'; }));
}

// kalkulator ongkir (perkiraan)
const LANG = (document.documentElement.lang || 'id').slice(0, 2);
const T = {
  id: { sea: 'Laut per kg', air: 'Udara', minKg: ', dihitung minimal 30 kg', over: '. Di atas 200 kg, tanya admin', counted: 'kg dihitung', vol: 'berat volume', real: 'berat asli', minCbm: ', dihitung minimal', cbmSea: 'Laut per CBM', vol0: 'Volume barang Anda', askHi: 'Halo admin APL, saya mau tanya harga kirim laut per CBM.', askKind: 'Jenis barang', askVol: 'Perkiraan volume', askBox: 'kardus', airHi: 'Halo admin APL, saya mau tanya harga kirim udara.', kgHi: 'Halo admin APL, saya mau tanya total ongkir kirim laut per kg.', askW: 'Perkiraan berat dihitung' },
  en: { sea: 'Sea per kg', air: 'Air', minKg: ', charged at minimum 30 kg', over: '. Over 200 kg, ask admin', counted: 'kg charged', vol: 'volume weight', real: 'actual weight', minCbm: ', charged at minimum', cbmSea: 'Sea per CBM', vol0: 'Your goods volume', askHi: 'Hello APL admin, I would like a price for sea shipping per CBM.', askKind: 'Goods type', askVol: 'Estimated volume', askBox: 'boxes', airHi: 'Hello APL admin, I would like a price for air shipping.', kgHi: 'Hello APL admin, I would like the total cost for sea shipping per kg.', askW: 'Estimated chargeable weight' },
  zh: { sea: '海运按公斤', air: '空运', minKg: '，按最低 30 公斤计费', over: '。超过 200 公斤请咨询客服', counted: '公斤计费', vol: '体积重', real: '实际重量', minCbm: '，按最低', cbmSea: '海运按立方', vol0: '货物体积', askHi: '您好 APL 客服，我想咨询海运按立方的价格。', askKind: '货物类型', askVol: '预计体积', askBox: '箱', airHi: '您好 APL 客服，我想咨询空运价格。', kgHi: '您好 APL 客服，我想咨询海运按公斤的总运费。', askW: '预计计费重量' },
}[LANG] || {};
const NUM = LANG === 'en' ? 'en-US' : 'id-ID';
const rp = (n) => 'Rp ' + Math.round(n).toLocaleString(NUM);
const fmt = (n, d) => n.toLocaleString(NUM, { minimumFractionDigits: d, maximumFractionDigits: d });
document.querySelectorAll('[data-calc]').forEach((box) => {
  const mode = box.dataset.calc;
  const out = box.querySelector('[data-out]');
  const put = (r, label, big, small) => { const el = box.querySelector(`[data-r="${r}"]`); if (label != null) el.querySelector('[data-l]').textContent = label; el.querySelector('[data-v]').textContent = big; el.querySelector('[data-s]').textContent = small; };
  const get = (k) => Math.max(0, Number(box.querySelector(`[data-k="${k}"]`).value) || 0);
  const res = (label, big, small) => `<div class="res"><span>${label}</span><b>${big}</b><small>${small}</small></div>`;
  function run() {
    const p = get('p'), l = get('l'), t = get('t'), q = Math.max(1, get('q')), kg = get('kg');
    const sel = box.querySelector('[data-k="cat"]');
    const rate = Number(sel.value) || 0;
    const garment = sel.selectedOptions[0]?.dataset.g === '1';
    const cbm = (p * l * t * q) / 1e6;
    const real = kg * q;
    const minCbm = garment ? 0.5 : 0.3;
    const cbmBill = Math.max(cbm, minCbm);
    const cbmTxt = [rp(cbmBill * rate), `${fmt(cbm, 3)} CBM${cbm < minCbm ? `${T.minCbm} ${fmt(minCbm, 1)} CBM` : ''}`];
    let A;
    if (mode === 'pakaian') {
      const kgBill = Math.max(real, 30);
      const r = kgBill > 30 ? 70000 : 75000;
      const kgAsk = box.querySelector('[data-ask-air]');
      A = kgAsk ? [T.sea, `${fmt(kgBill, 1)} kg`, `${fmt(real, 1)} kg ${T.real}${real < 30 ? ' · min. 30 kg' : ''}${real > 200 ? T.over : ''}`] : [T.sea, rp(kgBill * r), `${fmt(real, 1)} kg${real < 30 ? T.minKg : ''} × ${rp(r)}${real > 200 ? T.over : ''}`];
      if (kgAsk) { const a = kgAsk.querySelector('[data-wa]'); a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(`${T.kgHi}\n${T.askW}: ${fmt(kgBill, 1)} kg (${q} ${T.askBox} ${fmt(p, 0)}×${fmt(l, 0)}×${fmt(t, 0)} cm, ${fmt(real, 1)} kg)\n${T.askVol}: ${fmt(cbm, 2)} CBM`); }
    } else {
      const vol = (p * l * t * q) / 6000;
      const air = Math.max(real, vol, 3);
      const airAsk = box.querySelector('[data-ask-air]');
      A = airAsk ? [T.air, `${fmt(air, 1)} kg`, `${T.counted} (${vol > real ? T.vol : T.real})`] : [T.air, rp(air * 220000), `${fmt(air, 1)} ${T.counted} (${vol > real ? T.vol : T.real})`];
      if (airAsk) { const a = airAsk.querySelector('[data-wa]'); a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(`${T.airHi}\n${T.askW}: ${fmt(air, 1)} kg (${q} ${T.askBox} ${fmt(p, 0)}×${fmt(l, 0)}×${fmt(t, 0)} cm, ${fmt(real, 1)} kg)`); }
    }
    if (out) out.innerHTML = res(...A) + res(T.cbmSea + ' · ' + sel.selectedOptions[0].text, ...cbmTxt);
    else {
      put('a', ...A);
      const ask = box.querySelector('[data-ask]');
      if (ask) {
        const volTxt = `${fmt(cbm, 2)} CBM`;
        put('b', null, volTxt, cbm < minCbm ? `${T.minCbm.replace(/^, /, '')} ${fmt(minCbm, 1)} CBM` : T.vol0);
        const kind = sel.selectedOptions[0].text;
        ask.querySelector('[data-wa]').href = ask.querySelector('[data-wa]').href.split('?')[0] + '?text=' + encodeURIComponent(`${T.askHi}\n${T.askKind}: ${kind}\n${T.askVol}: ${volTxt} (${q} ${T.askBox} ${fmt(p, 0)}×${fmt(l, 0)}×${fmt(t, 0)} cm)`);
      } else put('b', null, ...cbmTxt);
    }
  }
  box.addEventListener('input', run);
  run();
});

// peta rute: negara berganti sendiri tiap 4 detik dan bisa diklik
document.querySelectorAll('[data-routes]').forEach((box) => {
  const radios = [...box.querySelectorAll(':scope > input[type=radio]')];
  if (!radios.length) return;
  if (!radios.some((r) => r.checked)) radios[0].checked = true;
  if (radios.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // selalu berganti sendiri; klik pengunjung hanya mengulang hitungan 4 detik
  let timer;
  const next = () => { const i = radios.findIndex((r) => r.checked); radios[(i + 1) % radios.length].checked = true; };
  const start = () => { clearInterval(timer); timer = setInterval(() => { if (!document.hidden) next(); }, 4000); };
  radios.forEach((r) => r.addEventListener('change', start));
  start();
});

// tutup pilihan bahasa kalau klik di luar
document.addEventListener('click', (e) => {
  document.querySelectorAll('details.langs[open]').forEach((d) => { if (!d.contains(e.target)) d.removeAttribute('open'); });
});
