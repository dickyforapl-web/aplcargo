// menu di HP
const bar = document.querySelector('.top');
const mb = document.querySelector('.menu-btn');
if (bar && mb) {
  mb.addEventListener('click', () => { const o = bar.classList.toggle('open'); mb.setAttribute('aria-expanded', String(o)); mb.textContent = o ? '✕' : '☰'; });
  bar.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', () => { bar.classList.remove('open'); mb.textContent = '☰'; }));
}

// kalkulator ongkir (perkiraan)
const rp = (n) => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const fmt = (n, d) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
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
    const cbmTxt = [rp(cbmBill * rate), `${fmt(cbm, 3)} CBM${cbm < minCbm ? `, dihitung minimal ${fmt(minCbm, 1)} CBM` : ''}`];
    let A;
    if (mode === 'pakaian') {
      const kgBill = Math.max(real, 30);
      const r = kgBill > 30 ? 70000 : 75000;
      A = ['Laut per kg', rp(kgBill * r), `${fmt(real, 1)} kg${real < 30 ? ', dihitung minimal 30 kg' : ''} × ${rp(r)}${real > 200 ? '. Di atas 200 kg, tanya admin' : ''}`];
    } else {
      const vol = (p * l * t * q) / 6000;
      const air = Math.max(real, vol, 3);
      A = ['Udara', rp(air * 220000), `${fmt(air, 1)} kg dihitung (${vol > real ? 'berat volume' : 'berat asli'})`];
    }
    if (out) out.innerHTML = res(...A) + res('Laut per CBM · ' + sel.selectedOptions[0].text, ...cbmTxt);
    else { put('a', ...A); put('b', null, ...cbmTxt); }
  }
  box.addEventListener('input', run);
  run();
});
