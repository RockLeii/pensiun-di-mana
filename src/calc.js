// Pure calculation helpers. No DOM here so they can be tested in Node.

export const LIFESTYLE = {
  hemat: { label: 'Hemat', mult: 0.8, hint: '80% dari rata-rata BPS' },
  normal: { label: 'Normal', mult: 1, hint: 'sama dengan rata-rata BPS' },
  nyaman: { label: 'Nyaman', mult: 1.5, hint: '150% dari rata-rata BPS' },
};

/** Monthly cost for a household = BPS per-capita monthly spend x persons x lifestyle multiplier. */
export function monthlyCost(perCapita, persons, lifestyleKey) {
  const l = LIFESTYLE[lifestyleKey] ?? LIFESTYLE.normal;
  return perCapita * persons * l.mult;
}

/** FIRE number = annual spending / safe withdrawal rate. */
export function fireNumber(annualSpend, swrPct) {
  if (!(swrPct > 0)) return NaN;
  return annualSpend / (swrPct / 100);
}

/**
 * Month-by-month simulation.
 * - Balance grows at the nominal annual return (compounded monthly) and gets the monthly
 *   investment at the end of each month.
 * - The FIRE target starts at today's FIRE number and grows with inflation (compounded monthly),
 *   so the answer is in "future rupiah" that keep today's lifestyle.
 * Returns { months, age, target, balance } or null if not reached by maxAge.
 */
export function timeToFire({ age, savings, monthly, returnPct, inflationPct, targetToday, maxAge = 100 }) {
  if (!(targetToday > 0) || !(age >= 0)) return null;
  const rm = Math.pow(1 + returnPct / 100, 1 / 12) - 1;
  const im = Math.pow(1 + inflationPct / 100, 1 / 12) - 1;
  let balance = savings;
  let target = targetToday;
  if (balance >= target) return { months: 0, age, target, balance };
  const maxMonths = Math.max(0, Math.round((maxAge - age) * 12));
  for (let m = 1; m <= maxMonths; m++) {
    balance = balance * (1 + rm) + monthly;
    target = target * (1 + im);
    if (balance >= target) return { months: m, age: age + m / 12, target, balance };
  }
  return null;
}
