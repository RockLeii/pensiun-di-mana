const full = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const dec = (d) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

export const rp = (n) => (Number.isFinite(n) ? 'Rp' + full.format(Math.round(n)) : 'n/a');

/** Short rupiah: Rp3,64 jt / Rp1,09 M / Rp1,2 T */
export function rpShort(n) {
  if (!Number.isFinite(n)) return 'n/a';
  const a = Math.abs(n);
  if (a >= 1e12) return 'Rp' + dec(2).format(n / 1e12) + ' T';
  if (a >= 1e9) return 'Rp' + dec(2).format(n / 1e9) + ' M';
  if (a >= 1e6) return 'Rp' + dec(2).format(n / 1e6) + ' jt';
  return rp(n);
}

export function duration(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return m + ' bulan';
  if (m === 0) return y + ' tahun';
  return y + ' tahun ' + m + ' bulan';
}

export const pct = (n) => dec(2).format(n).replace(/,?0+$/, '') + '%';

/** Parse "1.500.000" or "1500000" into a number. */
export function parseRupiah(str) {
  const digits = String(str).replace(/[^0-9]/g, '');
  return digits ? Number(digits) : NaN;
}

/** Parse "3,01" or "3.01" into a number. */
export function parseDecimal(str) {
  const s = String(str).trim().replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

export const groupDigits = (n) => (Number.isFinite(n) ? full.format(n) : '');
