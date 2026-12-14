import data from './data/biaya-hidup-bps-2025.json';
import { monthlyCost, fireNumber, timeToFire } from './calc.js';
import { rp, rpShort, duration } from './format.js';

const $ = (id) => document.getElementById(id);
const cities = data.cities.map((c) => ({ ...c, display: c.kind === 'kota' ? c.name : 'Kab. ' + c.name }));
const byName = (n) => cities.find((c) => c.name === n);
let selected = byName('Kota Jakarta Selatan');
let compare = ['Kota Jakarta Selatan', 'Kota Yogyakarta', 'Kota Malang'].map(byName);
let shown = 12;
const k = (c) => { const m = monthlyCost(c.perCapita.total, 1, 'normal'); return { m, y: m * 12, f: fireNumber(m * 12, 4) }; };
const emojis = ['🏝️', '🌆', '🏔️', '🌴', '🏙️', '🌅'];

function grid() {
  const q = $('q').value.toLowerCase();
  const list = cities.filter((c) => (c.name + c.province).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'id'));
  if (!list.length) { $('grid').innerHTML = '<div class="empty">😕 Oops! Tidak ada hasil ditemukan.</div>'; return; }
  $('grid').innerHTML = list.slice(0, shown).map((c, i) =>
    '<div class="card"><div class="card-icon">' + emojis[i % 6] + '</div><small class="eyebrow">' + c.province.toUpperCase() + '</small>' +
    '<h3>' + c.display + '</h3><p class="desc">Destinasi menarik dengan potensi gaya hidup yang seimbang dan nyaman.</p>' +
    '<div class="badge">Biaya ' + rpShort(k(c).m) + '/bln</div>' +
    '<button class="pill pill-primary" data-id="' + c.id + '">Lihat Detail →</button></div>').join('');
}
function detail() {
  const x = k(selected);
  $('detail').innerHTML = '<small class="eyebrow">INSIGHT</small><h2>Ringkasan Destinasi: ' + selected.display + '</h2>' +
    '<div class="kpis inner"><div class="kpi"><small>BULANAN</small><strong>' + rpShort(x.m) + '</strong><span>Estimasi biaya</span></div>' +
    '<div class="kpi"><small>TAHUNAN</small><strong>' + rpShort(x.y) + '</strong><span>Estimasi biaya</span></div>' +
    '<div class="kpi"><small>FIRE NUMBER</small><strong>' + rpShort(x.f) + '</strong><span>Target dana</span></div></div>';
}
function calc() {
  const r = timeToFire({ age: +$('age').value, savings: +$('savings').value, monthly: +$('monthly').value, returnPct: +$('ret').value, inflationPct: data.inflation.value, targetToday: k(selected).f });
  $('calc-out').innerHTML = r ? '<div class="result-card">🎉 Selamat! Anda bisa pensiun dalam ' + duration(r.months) + '!</div>' : '<div class="result-card">Terjadi kesalahan. Silakan coba lagi.</div>';
}
function comp() {
  $('compare').innerHTML = '<small class="eyebrow">PERBANDINGAN</small><h2>Bandingkan Destinasi</h2><div class="grid three">' +
    compare.map((c) => { const x = k(c); return '<div class="card"><h3>' + c.display + '</h3><div class="badge">' + rpShort(x.m) + '/bln</div><p class="desc">FIRE: ' + rpShort(x.f) + '</p></div>'; }).join('') + '</div>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.id) { selected = cities.find((c) => c.id === b.dataset.id); detail(); calc(); $('detail').scrollIntoView({ behavior: 'smooth' }); }
  if (b.id === 'more') { shown += 12; grid(); }
  if (b.id === 'go') calc();
});
$('q').addEventListener('input', grid);
$('k-cities').textContent = cities.length; $('k-prov').textContent = data.provinces.length;
grid(); detail(); calc(); comp();
