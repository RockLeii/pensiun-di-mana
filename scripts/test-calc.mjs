import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { monthlyCost, fireNumber, timeToFire } from '../src/calc.js';

const data = JSON.parse(readFileSync(new URL('../src/data/biaya-hidup-bps-2025.json', import.meta.url)));
const jaksel = data.cities.find((c) => c.name === 'Kota Jakarta Selatan');
assert.equal(jaksel.perCapita.total, 3636405);

const m = monthlyCost(jaksel.perCapita.total, 1, 'normal');
assert.equal(m, 3636405);
const annual = m * 12;
assert.equal(annual, 43636860);
const fire = fireNumber(annual, 4);
assert.equal(fire, 1090921500);

// lifestyle + persons
assert.equal(monthlyCost(1_000_000, 2, 'hemat'), 1_600_000);
assert.equal(monthlyCost(1_000_000, 2, 'nyaman'), 3_000_000);

const r = timeToFire({ age: 31, savings: 100_000_000, monthly: 5_000_000, returnPct: 8, inflationPct: 3.01, targetToday: fire });
console.log(JSON.stringify({ monthly: m, annual, fire, months: r.months, age: r.age, target: Math.round(r.target), balance: Math.round(r.balance) }));

// already there
assert.equal(timeToFire({ age: 40, savings: 2e9, monthly: 0, returnPct: 5, inflationPct: 3, targetToday: 1e9 }).months, 0);
// never
assert.equal(timeToFire({ age: 40, savings: 0, monthly: 100_000, returnPct: 0, inflationPct: 5, targetToday: 1e10 }), null);
console.log('calc tests ok');
