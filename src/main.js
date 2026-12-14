import data from './data/biaya-hidup-bps-2025.json';
import intl from './data/luar-negeri-wb.json';
import { LIFESTYLE, monthlyCost, fireNumber, timeToFire } from './calc.js';
import { rp, rpShort, duration, pct, parseRupiah, parseDecimal, groupDigits } from './format.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = (n) => 'US$' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const REGIONS = { id: 'Indonesia', asia: 'Asia', amerika: 'Amerika', eropa: 'Eropa' };

// One "place" model for BPS kab/kota and World Bank countries.
const places = [
  ...data.cities.map((c) => ({
    id: c.id, source: 'bps', region: 'id', kind: c.kind, provinceCode: c.provinceCode,
    display: c.kind === 'kota' ? c.name : 'Kab. ' + c.name,
    sub: c.province,
    monthly: c.perCapita.total, raw: c,
    search: (c.name + ' ' + c.province + ' ' + (c.kind === 'kab' ? 'kabupaten kab' : 'kota')).toLowerCase(),
  })),
  ...intl.countries.map((c) => ({
    id: 'W-' + c.iso3, source: 'wb', region: c.continent,
    display: c.reference ? 'Indonesia (patokan World Bank)' : c.name,
    sub: REGIONS[c.continent] + ', rata-rata nasional ' + c.year,
    monthly: c.perCapitaMonthIdr, raw: c,
    search: (c.name + ' ' + c.iso3 + ' ' + REGIONS[c.continent]).toLowerCase(),
  })),
];
const byId = new Map(places.map((p) => [p.id, p]));
const bpsCount = data.cities.length;
const wbCountries = intl.countries.filter((c) => !c.reference);
const findBps = (n) => places.find((p) => p.source === 'bps' && p.raw.name === n);
const wbIdn = byId.get('W-IDN');

const PAGE = 50;
const state = {
  selected: (findBps('Kota Jakarta Selatan') ?? places[0]).id,
  compare: [findBps('Kota Jakarta Selatan')?.id, 'W-THA', 'W-PRT'].filter((id) => id && byId.has(id)),
  persons: 1, lifestyle: 'normal', swr: 4, inflation: data.inflation.value,
  age: 31, savings: 100_000_000, monthly: 5_000_000, ret: 8,
  region: 'id', q: '', sort: 'asc', kind: 'all', prov: '', shown: PAGE,
};

function applyHash() {
  const h = decodeURIComponent(location.hash.replace('#', ''));
  if (byId.has(h)) { state.selected = h; state.region = byId.get(h).region; }
  else if (h.startsWith('region=') && REGIONS[h.slice(7)]) state.region = h.slice(7);
}
applyHash();

// ---------- derived numbers ----------
function costs(p) {
  const month = monthlyCost(p.monthly, state.persons, state.lifestyle);
  const year = month * 12;
  return { month, year, fire: fireNumber(year, state.swr) };
}
const swrValid = () => Number.isFinite(state.swr) && state.swr >= 1 && state.swr <= 10;
const inflValid = () => Number.isFinite(state.inflation) && state.inflation >= 0 && state.inflation <= 20;
function calcIssue() {
  if (!Number.isFinite(state.age) || state.age < 15 || state.age > 90) return 'Isi umur antara 15 dan 90 tahun.';
  if (!Number.isFinite(state.savings) || state.savings < 0) return 'Isi tabungan sekarang, boleh 0.';
  if (!Number.isFinite(state.monthly) || state.monthly < 0) return 'Isi investasi per bulan, boleh 0.';
  if (!Number.isFinite(state.ret) || state.ret < 0 || state.ret > 30) return 'Isi return per tahun antara 0 dan 30%.';
  if (!swrValid()) return 'Safe withdrawal rate harus antara 1% dan 10%.';
  if (!inflValid()) return 'Inflasi harus antara 0% dan 20%.';
  return null;
}
function fireFor(p) {
  if (calcIssue()) return undefined;
  return timeToFire({ age: state.age, savings: state.savings, monthly: state.monthly, returnPct: state.ret, inflationPct: state.inflation, targetToday: costs(p).fire });
}
const srcTag = (p) => '<span class="src src-' + p.source + '" title="' + (p.source === 'bps' ? 'BPS Susenas 2025, per kab/kota' : 'World Bank WDI, rata-rata negara') + '">' + (p.source === 'bps' ? 'BPS' : 'WB') + '</span>';

// ---------- renderers ----------
function basisNote(p) {
  const l = LIFESTYLE[state.lifestyle];
  const mult = ' &times; ' + state.persons + ' orang &times; ' + l.label + ' ' + Math.round(l.mult * 100) + '%.';
  if (p.source === 'bps') {
    return '<p class="note">' + rp(p.monthly) + ' per orang per bulan (BPS, Susenas 2025)' + mult +
      ' Makan ' + rp(p.raw.perCapita.food) + ', bukan makanan ' + rp(p.raw.perCapita.nonFood) + ' per orang.</p>';
  }
  const c = p.raw;
  return '<p class="note">' + usd(c.perCapitaMonthUsd) + ' per orang per bulan (World Bank, ' + c.year + ') &times; Rp' + groupDigits(intl.fx.rate) + ' = ' + rp(p.monthly) + mult + '</p>' +
    '<p class="method">Ini rata-rata belanja konsumsi per orang se-negara, bukan anggaran pensiun, dan metodenya beda dari BPS. ' +
    'Patokan: Indonesia versi World Bank ' + rpShort(wbIdn.monthly) + '/orang/bulan, rata-rata BPS kab/kota termahal ' + rpShort(maxBps) + '.</p>';
}
const maxBps = Math.max(...data.cities.map((c) => c.perCapita.total));

function renderAnswer() {
  const p = byId.get(state.selected);
  const k = costs(p);
  const f = fireFor(p);
  let when;
  if (f === undefined) when = '<span class="muted">Lengkapi kalkulator di bawah buat lihat umur pensiun.</span>';
  else if (f === null) when = 'Belum kekejar sampai umur 100 dengan setoran sekarang.';
  else if (f.months === 0) when = '<strong>Udah bisa pensiun sekarang.</strong> Tabungan lo udah lewat angka FIRE.';
  else when = 'Pensiun di umur <strong>' + Math.floor(f.age) + '</strong>, ' + duration(f.months) + ' lagi.';
  $('answer').innerHTML =
    '<div class="answer-head"><div class="answer-name"><h2 id="answer-title" class="h1">' + esc(p.display) + '</h2>' +
    '<p class="meta">' + srcTag(p) + ' ' + esc(p.sub) + '</p></div>' +
    '<label class="field jump"><span class="label">Ganti tempat</span><select id="jump">' + jumpOptions() + '</select></label></div>' +
    '<dl class="figures">' +
    '<div><dt>Biaya per bulan</dt><dd>' + rp(k.month) + '</dd></div>' +
    '<div><dt>Biaya per tahun</dt><dd>' + rp(k.year) + '</dd></div>' +
    '<div class="fig-main"><dt>Angka FIRE <span class="muted">(SWR ' + (swrValid() ? pct(state.swr) : 'n/a') + ')</span></dt><dd>' + (swrValid() ? rp(k.fire) : 'Cek SWR') + '</dd></div>' +
    '</dl><p class="when">' + when + '</p>' + basisNote(p);
  $('jump').addEventListener('change', (e) => select(e.target.value, false));
}

let jumpCache = '';
function jumpOptions() {
  if (!jumpCache) {
    const group = (label, list) => '<optgroup label="' + label + '">' + list.map((p) => '<option value="' + p.id + '">' + esc(p.source === 'bps' ? p.display + ', ' + p.sub : p.display) + '</option>').join('') + '</optgroup>';
    const sortName = (a, b) => a.display.localeCompare(b.display, 'id');
    jumpCache = Object.keys(REGIONS).map((r) => group(r === 'id' ? 'Indonesia (BPS, kab/kota)' : REGIONS[r] + ' (World Bank, negara)', places.filter((p) => p.region === r && !(r === 'asia' && p.id === 'W-IDN')).sort(sortName))).join('');
  }
  return jumpCache.replace('value="' + state.selected + '"', 'value="' + state.selected + '" selected');
}

function renderLifestyle() {
  $('lifestyle').innerHTML = Object.entries(LIFESTYLE).map(([key, l]) =>
    '<label class="seg-item"><input type="radio" name="lifestyle" value="' + key + '"' + (state.lifestyle === key ? ' checked' : '') + ' />' +
    '<span>' + l.label + ' <span class="muted">' + Math.round(l.mult * 100) + '%</span></span></label>').join('');
}

function renderCalc() {
  const p = byId.get(state.selected);
  const issue = calcIssue();
  const el = $('calc-result');
  if (issue) { el.className = 'calc-result is-error'; el.innerHTML = '<p>' + issue + '</p>'; return; }
  const f = fireFor(p);
  const target = costs(p).fire;
  if (f === null) {
    el.className = 'calc-result is-warn';
    el.innerHTML = '<p class="big">Belum kekejar sampai umur 100</p><p>Target ' + rpShort(target) + ' di ' + esc(p.display) + ' naik ikut inflasi lebih cepat dari tabungan lo. Naikin investasi bulanan, cari return lebih tinggi, atau pilih tempat yang lebih murah.</p>';
    return;
  }
  if (f.months === 0) {
    el.className = 'calc-result is-ok';
    el.innerHTML = '<p class="big">Udah bisa pensiun sekarang</p><p>Tabungan ' + rpShort(state.savings) + ' udah lewat angka FIRE ' + rpShort(target) + ' buat ' + esc(p.display) + '.</p>';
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
    '<p class="note">Untuk ' + esc(p.display) + '. Target naik ikut inflasi ' + pct(state.inflation) + '/thn (inflasi Indonesia; inflasi dan kurs negara tujuan tidak dimodelkan). Saldo tumbuh ' + pct(state.ret) + '/thn, dihitung bulanan.</p>';
}

function renderCompare() {
  const list = state.compare.map((id) => byId.get(id)).filter(Boolean);
  const el = $('compare');
  let html = '<div class="list-head"><h2 id="compare-title" class="h2">Bandingin tempat</h2>' +
    (list.length ? '<button type="button" class="btn-link" id="cmp-clear">Kosongkan</button>' : '') + '</div>';
  if (list.length === 0) {
    html += '<p class="empty">Centang sampai 3 tempat di tabel buat dibandingin di sini. Boleh campur kab/kota Indonesia dan negara lain.</p>';
  } else {
    const rows = list.map((p) => ({ p, k: costs(p), f: fireFor(p) }));
    const minMonth = Math.min(...rows.map((r) => r.k.month));
    const cell = (fn) => rows.map((r) => '<td class="num">' + fn(r) + '</td>').join('');
    html += '<div class="table-wrap"><table class="cmp"><thead><tr><th scope="col"><span class="sr">Ukuran</span></th>' +
      rows.map((r) => '<th scope="col" class="num"><button type="button" class="link" data-select="' + r.p.id + '">' + esc(r.p.display) + '</button>' +
        '<span class="cmp-meta">' + srcTag(r.p) + '<button type="button" class="x" data-uncompare="' + r.p.id + '" aria-label="Hapus ' + esc(r.p.display) + ' dari perbandingan">&times;</button></span></th>').join('') +
      '</tr></thead><tbody>' +
      '<tr><th scope="row">Biaya/bulan</th>' + cell((r) => rpShort(r.k.month)) + '</tr>' +
      '<tr><th scope="row">Biaya/tahun</th>' + cell((r) => rpShort(r.k.year)) + '</tr>' +
      '<tr><th scope="row">Angka FIRE</th>' + cell((r) => (swrValid() ? rpShort(r.k.fire) : 'n/a')) + '</tr>' +
      '<tr><th scope="row">Pensiun umur</th>' + cell((r) => (r.f === undefined ? 'n/a' : r.f === null ? '&gt;100' : String(Math.floor(r.f.age)))) + '</tr>' +
      '<tr><th scope="row">Selisih/bulan</th>' + cell((r) => (r.k.month === minMonth ? '<span class="tag">Termurah</span>' : '+' + rpShort(r.k.month - minMonth))) + '</tr>' +
      '</tbody></table></div>';
    const sources = new Set(list.map((p) => p.source));
    if (sources.size > 1) html += '<p class="note">Campuran sumber: BPS (per kab/kota, survei rumah tangga) dan World Bank (rata-rata negara, neraca nasional). Metodenya beda, jadi anggap selisihnya kasaran.</p>';
    if (list.length === 1) html += '<p class="note">Centang 1 atau 2 tempat lagi di tabel buat lihat bedanya.</p>';
    if (list.length === 3) html += '<p class="note">Maksimal 3 tempat. Hapus satu dulu kalau mau ganti.</p>';
  }
  el.innerHTML = html;
}

function filtered() {
  const q = state.q.trim().toLowerCase();
  let list = places.filter((p) =>
    p.region === state.region &&
    (state.region !== 'id' || ((state.kind === 'all' || p.kind === state.kind) && (!state.prov || p.provinceCode === state.prov))) &&
    (!q || q.split(/\s+/).every((t) => p.search.includes(t))));
  if (state.sort === 'asc') list.sort((a, b) => a.monthly - b.monthly);
  else if (state.sort === 'desc') list.sort((a, b) => b.monthly - a.monthly);
  else list.sort((a, b) => a.display.localeCompare(b.display, 'id'));
  return list;
}

function renderRegion() {
  const isId = state.region === 'id';
  document.querySelectorAll('[data-region]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.region === state.region)));
  $('list-title').textContent = isId ? 'Semua kab/kota' : 'Negara di ' + REGIONS[state.region];
  $('f-kind').hidden = !isId; $('f-prov').hidden = !isId;
  $('filters').classList.toggle('filters-intl', !isId);
  $('q').placeholder = isId ? 'Nama kota, kabupaten, atau provinsi' : 'Nama negara';
  $('th-name').textContent = isId ? 'Kab/kota' : 'Negara';
  const n = $('region-note');
  if (isId) { n.hidden = true; n.innerHTML = ''; }
  else {
    n.hidden = false;
    n.innerHTML = 'Rata-rata belanja konsumsi per orang se-negara (World Bank WDI), dirupiahkan pakai kurs pasar ECB ' + esc(fmtDate(intl.fx.date)) + ': US$1 = Rp' + groupDigits(intl.fx.rate) + '. Kurs pasar, bukan PPP: kira-kira rupiah yang lo butuhin kalau duitnya ditukar ke mata uang setempat. Metode beda dari BPS, jadi bandingin dengan baris <em>Indonesia (patokan World Bank)</em>' + (state.region === 'asia' ? ' di tabel ini.' : ' di tab Asia.');
  }
}
const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

function renderList() {
  renderRegion();
  const list = filtered();
  const total = places.filter((p) => p.region === state.region).length;
  $('count').textContent = list.length === total ? 'Semua ' + total : list.length + ' dari ' + total;
  const slice = list.slice(0, state.shown);
  const full = state.compare.length >= 3;
  $('rows').innerHTML = slice.map((p) => {
    const k = costs(p);
    const sel = p.id === state.selected;
    const inCmp = state.compare.includes(p.id);
    return '<tr class="' + (sel ? 'is-selected' : '') + (p.raw.reference ? ' is-ref' : '') + '"' + (sel ? ' aria-current="true"' : '') + '>' +
      '<td class="c-cmp"><input type="checkbox" data-compare="' + p.id + '" aria-label="Bandingkan ' + esc(p.display) + '"' + (inCmp ? ' checked' : '') + (full && !inCmp ? ' disabled title="Maksimal 3 tempat"' : '') + ' /></td>' +
      '<td><button type="button" class="link name" data-select="' + p.id + '">' + esc(p.display) + '</button><span class="prov">' + esc(p.source === 'bps' ? p.sub : 'Data ' + p.raw.year + ', ' + usd(p.raw.perCapitaMonthUsd) + '/bln') + '</span></td>' +
      '<td class="num">' + rp(k.month) + '</td>' +
      '<td class="num c-fire">' + (swrValid() ? rpShort(k.fire) : 'n/a') + '</td></tr>';
  }).join('');
  const emptyEl = $('list-empty');
  if (list.length === 0) {
    emptyEl.hidden = false;
    emptyEl.innerHTML = (state.region === 'id' ? 'Gak ada kab/kota' : 'Gak ada negara di ' + REGIONS[state.region]) + ' yang cocok sama &ldquo;' + esc(state.q || '') + '&rdquo;' +
      (state.region === 'id' && (state.prov || state.kind !== 'all') ? ' dengan filter ini' : '') +
      '. <button type="button" class="btn-link" id="reset-filter">Hapus pencarian' + (state.region === 'id' ? ' dan filter' : '') + '</button>';
  } else emptyEl.hidden = true;
  const left = list.length - slice.length;
  $('more').hidden = left <= 0;
  $('more').textContent = 'Tampilkan ' + Math.min(PAGE, left) + ' lagi';
}

function renderSources() {
  $('infl-src').innerHTML = 'Default inflasi ' + pct(data.inflation.value) + ': <a href="' + data.inflation.url + '" target="_blank" rel="noopener">BPS, ' + esc(data.inflation.label) + '</a>.';
  const provLinks = data.sources.map((s) => '<a href="' + s.url + '" target="_blank" rel="noopener">' + esc(s.province) + '</a>').join(', ');
  const missing = intl.notes.find((n) => n.startsWith('Laos'));
  $('sources').innerHTML =
    '<h2 class="h3">Sumber data</h2>' +
    '<p><strong>Indonesia:</strong> BPS, <em>' + esc(data.title) + '</em>, Susenas Maret ' + data.dataYear + '. ' + bpsCount + ' kab/kota di ' + data.provinces.length + ' provinsi. Diambil ' + esc(data.retrieved) + '.</p>' +
    '<details><summary>Tabel BPS per provinsi</summary><p class="links">' + provLinks + '</p></details>' +
    '<p><strong>Luar negeri:</strong> World Bank WDI (lisensi CC BY 4.0), <a href="' + intl.sources[0].url + '" target="_blank" rel="noopener">belanja konsumsi rumah tangga (US$ berlaku)</a> dibagi <a href="' + intl.sources[1].url + '" target="_blank" rel="noopener">jumlah penduduk</a>, tahun terbaru per negara (2022 sampai 2025), update WDI ' + esc(fmtDate(intl.lastUpdated)) + '. ' + wbCountries.length + ' negara. ' + esc(missing) + '</p>' +
    '<p><strong>Kurs:</strong> <a href="' + intl.fx.url + '" target="_blank" rel="noopener">kurs referensi ECB</a> ' + esc(fmtDate(intl.fx.date)) + ', US$1 = Rp' + groupDigits(intl.fx.rate) + ' (silang lewat EUR).</p>' +
    '<p>Semua angka adalah rata-rata pengeluaran konsumsi per orang, bukan biaya pensiun. Angka luar negeri pakai metode neraca nasional dan level negara, jadi tidak setara langsung dengan angka BPS per kab/kota. Pengali jumlah orang dan gaya hidup (hemat 80%, normal 100%, nyaman 150%) adalah asumsi aplikasi ini. Biaya kesehatan lansia, visa, sewa vs punya rumah, dan pajak belum dihitung.</p>' +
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
function setRegion(r) {
  if (!REGIONS[r] || r === state.region) return;
  state.region = r; state.q = ''; $('q').value = ''; state.shown = PAGE;
  renderList();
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
  else if (t.dataset.region) setRegion(t.dataset.region);
  else if (t.dataset.uncompare) toggleCompare(t.dataset.uncompare, false);
  else if (t.id === 'cmp-clear') { state.compare = []; renderCompare(); renderList(); }
  else if (t.id === 'reset-filter') { state.q = ''; state.kind = 'all'; state.prov = ''; $('q').value = ''; $('kind').value = 'all'; $('prov').value = ''; state.shown = PAGE; renderList(); }
  else if (t.id === 'more') { state.shown += PAGE; renderList(); }
});
$('regions').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const keys = Object.keys(REGIONS);
  const i = (keys.indexOf(state.region) + (e.key === 'ArrowRight' ? 1 : keys.length - 1)) % keys.length;
  setRegion(keys[i]);
  document.querySelector('[data-region="' + keys[i] + '"]').focus();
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
const calcRender = () => { renderAnswer(); renderCalc(); renderCompare(); };
bindNumber('swr', 'swr', parseDecimal, () => { swrMsg(); renderAll(); });
bindNumber('inflation', 'inflation', parseDecimal, () => { swrMsg(); renderAll(); });
bindNumber('age', 'age', parseDecimal, calcRender);
bindNumber('ret', 'ret', parseDecimal, calcRender);
bindNumber('savings', 'savings', parseRupiah, calcRender, { money: true });
bindNumber('monthly', 'monthly', parseRupiah, calcRender, { money: true });
$('persons').addEventListener('change', (e) => { state.persons = Number(e.target.value); renderAll(); });
$('q').addEventListener('input', (e) => { state.q = e.target.value; state.shown = PAGE; renderList(); });
$('sort').addEventListener('change', (e) => { state.sort = e.target.value; renderList(); });
$('kind').addEventListener('change', (e) => { state.kind = e.target.value; state.shown = PAGE; renderList(); });
$('prov').addEventListener('change', (e) => { state.prov = e.target.value; state.shown = PAGE; renderList(); });
window.addEventListener('hashchange', () => { applyHash(); renderAll(); });

$('prov').insertAdjacentHTML('beforeend', [...data.provinces].sort((a, b) => a.name.localeCompare(b.name, 'id'))
  .map((p) => '<option value="' + p.code + '">' + esc(p.name) + '</option>').join(''));
$('city-count').textContent = bpsCount;
$('country-count').textContent = wbCountries.length;
$('inflation').value = String(data.inflation.value).replace('.', ',');
renderLifestyle();
renderSources();
renderAll();
