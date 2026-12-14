import data from './data/biaya-hidup-bps-2025.json';
import { LIFESTYLE, monthlyCost, fireNumber, timeToFire } from './calc.js';
import { rp, rpShort, duration, pct, parseRupiah, parseDecimal, groupDigits } from './format.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const cities = data.cities.map((c) => ({
  ...c,
  display: c.kind === 'kota' ? c.name : 'Kab. ' + c.name,
  search: (c.name + ' ' + c.province + ' ' + (c.kind === 'kab' ? 'kabupaten kab' : 'kota')).toLowerCase(),
}));
const byId = new Map(cities.map((c) => [c.id, c]));
const findByName = (n) => cities.find((c) => c.name === n);

const PAGE = 50;
const state = {
  selected: (findByName('Kota Jakarta Selatan') ?? cities[0]).id,
  compare: ['Kota Jakarta Selatan', 'Kota Yogyakarta', 'Kota Malang'].map((n) => findByName(n)?.id).filter(Boolean),
  persons: 1,
  lifestyle: 'normal',
  swr: 4,
  inflation: data.inflation.value,
  age: 31, savings: 100_000_000, monthly: 5_000_000, ret: 8,
  q: '', sort: 'asc', kind: 'all', prov: '',
  shown: PAGE,
};

const hashId = location.hash.replace('#', '');
if (byId.has(hashId)) state.selected = hashId;

// ---------- derived numbers ----------
function costs(city) {
  const month = monthlyCost(city.perCapita.total, state.persons, state.lifestyle);
  const year = month * 12;
  const fire = fireNumber(year, state.swr);
  return { month, year, fire };
}
function swrValid() { return Number.isFinite(state.swr) && state.swr >= 1 && state.swr <= 10; }
function inflValid() { return Number.isFinite(state.inflation) && state.inflation >= 0 && state.inflation <= 20; }
function calcIssue() {
  if (!Number.isFinite(state.age) || state.age < 15 || state.age > 90) return 'Isi umur antara 15 dan 90 tahun.';
  if (!Number.isFinite(state.savings) || state.savings < 0) return 'Isi tabungan sekarang, boleh 0.';
  if (!Number.isFinite(state.monthly) || state.monthly < 0) return 'Isi investasi per bulan, boleh 0.';
  if (!Number.isFinite(state.ret) || state.ret < 0 || state.ret > 30) return 'Isi return per tahun antara 0 dan 30%.';
  if (!swrValid()) return 'Safe withdrawal rate harus antara 1% dan 10%.';
  if (!inflValid()) return 'Inflasi harus antara 0% dan 20%.';
  return null;
}
function fireFor(city) {
  if (calcIssue()) return undefined;
  return timeToFire({ age: state.age, savings: state.savings, monthly: state.monthly, returnPct: state.ret, inflationPct: state.inflation, targetToday: costs(city).fire });
}

// ---------- renderers ----------
function renderAnswer() {
  const c = byId.get(state.selected);
  const k = costs(c);
  const l = LIFESTYLE[state.lifestyle];
  const f = fireFor(c);
  let when;
  if (f === undefined) when = '<span class="muted">Lengkapi kalkulator di bawah buat lihat umur pensiun.</span>';
  else if (f === null) when = 'Belum kekejar sampai umur 100 dengan setoran sekarang.';
  else if (f.months === 0) when = '<strong>Udah bisa pensiun sekarang.</strong> Tabungan lo udah lewat angka FIRE.';
  else when = 'Pensiun di umur <strong>' + Math.floor(f.age) + '</strong>, ' + duration(f.months) + ' lagi.';
  $('answer').innerHTML =
    '<div class="answer-head"><div class="answer-name"><h2 id="answer-title" class="h1">' + esc(c.display) + '</h2>' +
    '<p class="meta">' + esc(c.province) + '</p></div>' +
    '<label class="field jump"><span class="label">Ganti kota</span><select id="jump">' + jumpOptions() + '</select></label></div>' +
    '<dl class="figures">' +
    '<div><dt>Biaya per bulan</dt><dd>' + rp(k.month) + '</dd></div>' +
    '<div><dt>Biaya per tahun</dt><dd>' + rp(k.year) + '</dd></div>' +
    '<div class="fig-main"><dt>Angka FIRE <span class="muted">(SWR ' + (swrValid() ? pct(state.swr) : 'n/a') + ')</span></dt><dd>' + (swrValid() ? rp(k.fire) : 'Cek SWR') + '</dd></div>' +
    '</dl>' +
    '<p class="when">' + when + '</p>' +
    '<p class="note">' + rp(c.perCapita.total) + ' per orang per bulan (BPS 2025) &times; ' + state.persons + ' orang &times; ' + l.label + ' ' + Math.round(l.mult * 100) + '%. ' +
    'Makan ' + rp(c.perCapita.food) + ', bukan makanan ' + rp(c.perCapita.nonFood) + ' per orang.</p>';
  $('jump').addEventListener('change', (e) => select(e.target.value, false));
}

let jumpCache = '';
function jumpOptions() {
  if (!jumpCache) {
    const sorted = [...cities].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    jumpCache = sorted.map((c) => '<option value="' + c.id + '">' + esc(c.display + ', ' + c.province) + '</option>').join('');
  }
  return jumpCache.replace('value="' + state.selected + '"', 'value="' + state.selected + '" selected');
}

function renderLifestyle() {
  $('lifestyle').innerHTML = Object.entries(LIFESTYLE).map(([key, l]) =>
    '<label class="seg-item"><input type="radio" name="lifestyle" value="' + key + '"' + (state.lifestyle === key ? ' checked' : '') + ' />' +
    '<span>' + l.label + ' <span class="muted">' + Math.round(l.mult * 100) + '%</span></span></label>').join('');
}

function renderCalc() {
  const c = byId.get(state.selected);
  const issue = calcIssue();
  const el = $('calc-result');
  if (issue) { el.className = 'calc-result is-error'; el.innerHTML = '<p>' + issue + '</p>'; return; }
  const f = fireFor(c);
  const target = costs(c).fire;
  if (f === null) {
    el.className = 'calc-result is-warn';
    el.innerHTML = '<p class="big">Belum kekejar sampai umur 100</p><p>Target ' + rpShort(target) + ' di ' + esc(c.display) + ' naik ikut inflasi lebih cepat dari tabungan lo. Naikin investasi bulanan, cari return lebih tinggi, atau pilih kota yang lebih murah.</p>';
    return;
  }
  if (f.months === 0) {
    el.className = 'calc-result is-ok';
    el.innerHTML = '<p class="big">Udah bisa pensiun sekarang</p><p>Tabungan ' + rpShort(state.savings) + ' udah lewat angka FIRE ' + rpShort(target) + ' buat ' + esc(c.display) + '.</p>';
    return;
  }
  el.className = 'calc-result is-ok';
  el.innerHTML =
    '<p class="big">Umur ' + Math.floor(f.age) + ' <span class="muted">(' + duration(f.months) + ' lagi)</span></p>' +
    '<dl class="mini">' +
    '<div><dt>Target saat itu</dt><dd>' + rpShort(f.target) + '</dd></div>' +
    '<div><dt>Setara hari ini</dt><dd>' + rpShort(target) + '</dd></div>' +
    '<div><dt>Total setoran</dt><dd>' + rpShort(state.savings + state.monthly * f.months) + '</dd></div>' +
    '</dl>' +
    '<p class="note">Target naik ikut inflasi ' + pct(state.inflation) + '/thn. Saldo tumbuh ' + pct(state.ret) + '/thn, dihitung bulanan.</p>';
}

function renderCompare() {
  const list = state.compare.map((id) => byId.get(id)).filter(Boolean);
  const el = $('compare');
  let html = '<div class="list-head"><h2 id="compare-title" class="h2">Bandingin kota</h2>' +
    (list.length ? '<button type="button" class="btn-link" id="cmp-clear">Kosongkan</button>' : '') + '</div>';
  if (list.length === 0) {
    html += '<p class="empty">Centang sampai 3 kota di tabel buat dibandingin di sini.</p>';
  } else {
    const rows = list.map((c) => ({ c, k: costs(c), f: fireFor(c) }));
    const minMonth = Math.min(...rows.map((r) => r.k.month));
    const cell = (fn) => rows.map((r) => '<td class="num">' + fn(r) + '</td>').join('');
    html += '<div class="table-wrap"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Ukuran</span></th>' +
      rows.map((r) => '<th scope="col" class="num"><button type="button" class="link" data-select="' + r.c.id + '">' + esc(r.c.display) + '</button>' +
        '<button type="button" class="x" data-uncompare="' + r.c.id + '" aria-label="Hapus ' + esc(r.c.display) + ' dari perbandingan">&times;</button></th>').join('') +
      '</tr></thead><tbody>' +
      '<tr><th scope="row">Biaya/bulan</th>' + cell((r) => rpShort(r.k.month)) + '</tr>' +
      '<tr><th scope="row">Biaya/tahun</th>' + cell((r) => rpShort(r.k.year)) + '</tr>' +
      '<tr><th scope="row">Angka FIRE</th>' + cell((r) => swrValid() ? rpShort(r.k.fire) : 'n/a') + '</tr>' +
      '<tr><th scope="row">Pensiun umur</th>' + cell((r) => r.f === undefined ? 'n/a' : r.f === null ? '&gt;100' : String(Math.floor(r.f.age))) + '</tr>' +
      '<tr><th scope="row">Selisih/bulan</th>' + cell((r) => r.k.month === minMonth ? '<span class="tag">Termurah</span>' : '+' + rpShort(r.k.month - minMonth)) + '</tr>' +
      '</tbody></table></div>';
    if (list.length === 1) html += '<p class="note">Centang 1 atau 2 kota lagi di tabel buat lihat bedanya.</p>';
    if (list.length === 3) html += '<p class="note">Maksimal 3 kota. Hapus satu dulu kalau mau ganti.</p>';
  }
  el.innerHTML = html;
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = cities.filter((c) =>
    (state.kind === 'all' || c.kind === state.kind) &&
    (!state.prov || c.provinceCode === state.prov) &&
    (!q || q.split(/\s+/).every((t) => c.search.includes(t))));
  if (state.sort === 'asc') list.sort((a, b) => a.perCapita.total - b.perCapita.total);
  else if (state.sort === 'desc') list.sort((a, b) => b.perCapita.total - a.perCapita.total);
  else list.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  return list;
}

function renderList() {
  const list = filtered();
  const total = cities.length;
  $('count').textContent = list.length === total ? 'Semua ' + total : list.length + ' dari ' + total;
  const slice = list.slice(0, state.shown);
  const full = state.compare.length >= 3;
  $('rows').innerHTML = slice.map((c) => {
    const k = costs(c);
    const sel = c.id === state.selected;
    const inCmp = state.compare.includes(c.id);
    return '<tr' + (sel ? ' class="is-selected" aria-current="true"' : '') + '>' +
      '<td class="c-cmp"><input type="checkbox" data-compare="' + c.id + '" aria-label="Bandingkan ' + esc(c.display) + '"' + (inCmp ? ' checked' : '') + (full && !inCmp ? ' disabled title="Maksimal 3 kota"' : '') + ' /></td>' +
      '<td><button type="button" class="link name" data-select="' + c.id + '">' + esc(c.display) + '</button><span class="prov">' + esc(c.province) + '</span></td>' +
      '<td class="num">' + rp(k.month) + '</td>' +
      '<td class="num c-fire">' + (swrValid() ? rpShort(k.fire) : 'n/a') + '</td></tr>';
  }).join('');
  const emptyEl = $('list-empty');
  if (list.length === 0) {
    emptyEl.hidden = false;
    emptyEl.innerHTML = 'Gak ada kab/kota yang cocok sama &ldquo;' + esc(state.q || '') + '&rdquo;' + (state.prov || state.kind !== 'all' ? ' dengan filter ini' : '') +
      '. <button type="button" class="btn-link" id="reset-filter">Hapus pencarian dan filter</button>';
  } else emptyEl.hidden = true;
  const left = list.length - slice.length;
  $('more').hidden = left <= 0;
  $('more').textContent = 'Tampilkan ' + Math.min(PAGE, left) + ' lagi';
}

function renderSources() {
  $('infl-src').innerHTML = 'Default inflasi ' + pct(data.inflation.value) + ': <a href="' + data.inflation.url + '" target="_blank" rel="noopener">BPS, ' + esc(data.inflation.label) + '</a>.';
  const provLinks = data.sources.map((s) => '<a href="' + s.url + '" target="_blank" rel="noopener">' + esc(s.province) + '</a>').join(', ');
  $('sources').innerHTML =
    '<h2 class="h3">Sumber data</h2>' +
    '<p>Biaya hidup: BPS, <em>' + esc(data.title) + '</em>, Susenas Maret ' + data.dataYear + '. ' + data.cities.length + ' kab/kota di ' + data.provinces.length + ' provinsi. Diambil ' + esc(data.retrieved) + '.</p>' +
    '<p>Angka BPS adalah rata-rata pengeluaran konsumsi per orang, bukan biaya pensiun. Pengali jumlah orang dan gaya hidup (hemat 80%, normal 100%, nyaman 150%) adalah asumsi aplikasi ini, bukan data BPS. Biaya kesehatan lansia, sewa vs punya rumah, dan pajak belum dihitung terpisah.</p>' +
    '<details><summary>Tabel BPS per provinsi</summary><p class="links">' + provLinks + '</p></details>' +
    '<p class="muted">Bukan nasihat keuangan. Semua hitungan jalan di browser lo, gak ada data yang dikirim.</p>';
}

function renderAll() { renderAnswer(); renderCalc(); renderCompare(); renderList(); }

// ---------- actions ----------
function select(id, scroll = true) {
  if (!byId.has(id)) return;
  state.selected = id;
  history.replaceState(null, '', '#' + id);
  renderAll();
  if (scroll && window.matchMedia('(max-width: 1023px)').matches) $('answer').scrollIntoView({ block: 'start' });
}
function toggleCompare(id, on) {
  if (on && !state.compare.includes(id) && state.compare.length < 3) state.compare.push(id);
  if (!on) state.compare = state.compare.filter((x) => x !== id);
  renderCompare(); renderList();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.select) select(t.dataset.select);
  else if (t.dataset.uncompare) toggleCompare(t.dataset.uncompare, false);
  else if (t.id === 'cmp-clear') { state.compare = []; renderCompare(); renderList(); }
  else if (t.id === 'reset-filter') { state.q = ''; state.kind = 'all'; state.prov = ''; $('q').value = ''; $('kind').value = 'all'; $('prov').value = ''; state.shown = PAGE; renderList(); }
  else if (t.id === 'more') { state.shown += PAGE; renderList(); }
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset?.compare) toggleCompare(t.dataset.compare, t.checked);
  if (t.name === 'lifestyle') { state.lifestyle = t.value; renderAll(); }
});

function bindNumber(id, key, parser, render, opts = {}) {
  const el = $(id);
  el.addEventListener('input', () => { state[key] = parser(el.value); render(); });
  if (opts.money) el.addEventListener('blur', () => { const n = parser(el.value); if (Number.isFinite(n)) el.value = groupDigits(n); });
}
const swrMsg = () => {
  const m = $('swr-msg');
  const issues = [];
  if (!swrValid()) issues.push('Safe withdrawal rate harus antara 1% dan 10%.');
  if (!inflValid()) issues.push('Inflasi harus antara 0% dan 20%.');
  m.hidden = issues.length === 0;
  m.textContent = issues.join(' ');
};
bindNumber('swr', 'swr', parseDecimal, () => { swrMsg(); renderAll(); });
bindNumber('inflation', 'inflation', parseDecimal, () => { swrMsg(); renderAll(); });
bindNumber('age', 'age', parseDecimal, () => { renderAnswer(); renderCalc(); renderCompare(); });
bindNumber('ret', 'ret', parseDecimal, () => { renderAnswer(); renderCalc(); renderCompare(); });
bindNumber('savings', 'savings', parseRupiah, () => { renderAnswer(); renderCalc(); renderCompare(); }, { money: true });
bindNumber('monthly', 'monthly', parseRupiah, () => { renderAnswer(); renderCalc(); renderCompare(); }, { money: true });
$('persons').addEventListener('change', (e) => { state.persons = Number(e.target.value); renderAll(); });
$('q').addEventListener('input', (e) => { state.q = e.target.value; state.shown = PAGE; renderList(); });
$('sort').addEventListener('change', (e) => { state.sort = e.target.value; renderList(); });
$('kind').addEventListener('change', (e) => { state.kind = e.target.value; state.shown = PAGE; renderList(); });
$('prov').addEventListener('change', (e) => { state.prov = e.target.value; state.shown = PAGE; renderList(); });

$('prov').insertAdjacentHTML('beforeend', [...data.provinces].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  .map((p) => '<option value="' + p.code + '">' + esc(p.name) + '</option>').join(''));
$('city-count').textContent = cities.length;
$('inflation').value = String(data.inflation.value).replace('.', ',');
renderLifestyle();
renderSources();
renderAll();
