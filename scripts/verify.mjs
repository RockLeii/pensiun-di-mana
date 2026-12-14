// Usage: node scripts/verify.mjs <baseUrl> [shotsDir]
// Needs Playwright. Set PLAYWRIGHT_PATH to a playwright package dir if it isn't installed here.
import { mkdirSync } from 'node:fs';
const pwPath = process.env.PLAYWRIGHT_PATH || 'playwright';
const { chromium } = await import(pwPath);
const base = (process.argv[2] || 'http://localhost:4173').replace(/\/$/, '');
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
let fail = 0;
const widths = [360, 390, 768, 1280, 1440];

async function overflow(page, strict) {
  return page.evaluate((strict) => {
    const vw = document.documentElement.clientWidth;
    const doc = document.documentElement.scrollWidth - vw;
    const bad = [];
    if (strict) {
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        if (r.right > vw + 0.5 || r.left < -0.5) bad.push((el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + el.className).slice(0, 60) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
        // inner horizontal overflow of the table wrappers counts as a layout bug too
        if (el.classList.contains('table-wrap') && el.scrollWidth > el.clientWidth + 1) bad.push('table-wrap scroll ' + el.scrollWidth + '>' + el.clientWidth);
      }
    }
    return { doc, bad: bad.slice(0, 8) };
  }, strict);
}

for (const [path, strict] of [['/', true], ['/#W-THA', true], ['/#region=eropa', true], ['/#region=amerika', true], ['/tanpa-noslop.html', false]]) {
  for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    await page.goto(base + path, { waitUntil: 'networkidle' });
    const o = await overflow(page, strict);
    const ok = o.doc <= 0 && o.bad.length === 0;
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' overflow ' + path + ' @' + w + ' docOverflow=' + o.doc + (o.bad.length ? ' ' + JSON.stringify(o.bad) : ''));
    await page.close();
  }
}

// Interaction checks on the main app
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  const res = await page.textContent('#calc-result');
  const fire = await page.textContent('.fig-main dd');
  console.log('default city:', (await page.textContent('#answer-title')).trim(), '| FIRE:', fire.trim(), '| calc:', res.replace(/\s+/g, ' ').trim().slice(0, 80));
  if (!/1\.090\.921\.500/.test(fire) || !/Umur 44/.test(res)) { fail++; console.log('FAIL hand-checked numbers'); } else console.log('PASS hand-checked numbers');
  await page.fill('#q', 'zzzz');
  const empty = await page.textContent('#list-empty');
  console.log('empty state:', empty.trim().slice(0, 80));
  for (const w of [360]) { await page.setViewportSize({ width: w, height: 800 }); const o = await overflow(page, true); console.log((o.doc <= 0 && !o.bad.length ? 'PASS' : 'FAIL') + ' overflow empty-state @' + w); }
  await page.fill('#q', '');
  await page.fill('#monthly', '0'); await page.fill('#savings', '0');
  console.log('never state:', (await page.textContent('#calc-result')).trim().slice(0, 60));
  await page.fill('#age', '5');
  console.log('error state:', (await page.textContent('#calc-result')).trim().slice(0, 60));
  await page.click('#cmp-clear');
  console.log('compare empty:', (await page.textContent('#compare .empty')).trim());
  await page.close();
}
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(base + '/#W-THA', { waitUntil: 'networkidle' });
  const fire = (await page.textContent('.fig-main dd')).trim();
  const title = (await page.textContent('#answer-title')).trim();
  const mixed = await page.locator('#compare .note', { hasText: 'Campuran sumber' }).count();
  const tab = await page.getAttribute('[data-region="asia"]', 'aria-selected');
  console.log('intl:', title, fire, 'mixedNote=' + mixed, 'asiaTab=' + tab);
  if (fire !== 'Rp2.165.478.000' || !mixed || tab !== 'true') { fail++; console.log('FAIL intl hand check'); } else console.log('PASS intl hand check');
  await page.click('[data-region="eropa"]');
  await page.fill('#q', 'qqq');
  console.log('intl empty:', (await page.textContent('#list-empty')).trim().slice(0, 60));
  await page.close();
}

if (shots) {
  for (const [name, vp] of [['desktop-1280x800', { width: 1280, height: 800 }], ['mobile-390x844', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp });
    await page.goto(base + '/#W-THA', { waitUntil: 'networkidle' });
    await page.screenshot({ path: shots + '/intl-' + name + '.png' });
    await page.screenshot({ path: shots + '/intl-' + name + '-full.png', fullPage: true });
    if (vp.width < 500) { await page.locator('#regions').scrollIntoViewIfNeeded(); await page.evaluate(() => document.getElementById('regions').scrollIntoView({ block: 'start' })); await page.screenshot({ path: shots + '/intl-' + name + '-list.png' }); }
    await page.close();
  }
  for (const [name, vp] of [['desktop-1280x800', { width: 1280, height: 800 }], ['mobile-390x844', { width: 390, height: 844 }]]) {
    for (const [tag, path] of [['noslop', '/'], ['tanpa-noslop', '/tanpa-noslop.html']]) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
      await page.goto(base + path, { waitUntil: 'networkidle' });
      await page.screenshot({ path: shots + '/' + tag + '-' + name + '.png' });
      if (tag === 'noslop') await page.screenshot({ path: shots + '/' + tag + '-' + name + '-full.png', fullPage: true });
      await page.close();
    }
    // side-by-side comparison
    const { readFileSync } = await import('node:fs');
    const a = readFileSync(shots + '/tanpa-noslop-' + name + '.png').toString('base64');
    const b = readFileSync(shots + '/noslop-' + name + '.png').toString('base64');
    const W = vp.width, H = vp.height;
    const page = await browser.newPage({ viewport: { width: W * 2 + 72, height: H + 76 }, deviceScaleFactor: 1 });
    await page.setContent('<body style="margin:0;background:#e2e8f0;font:600 18px system-ui,sans-serif;color:#0f172a">' +
      '<div style="display:flex;gap:24px;padding:16px 24px">' +
      '<figure style="margin:0"><figcaption style="height:36px">Sebelum: gaya AI generik</figcaption><img style="display:block;border:1px solid #94a3b8" width="' + W + '" height="' + H + '" src="data:image/png;base64,' + a + '"></figure>' +
      '<figure style="margin:0"><figcaption style="height:36px">Sesudah: No Slop UI</figcaption><img style="display:block;border:1px solid #94a3b8" width="' + W + '" height="' + H + '" src="data:image/png;base64,' + b + '"></figure>' +
      '</div></body>');
    await page.screenshot({ path: shots + '/compare-' + name + '.png', fullPage: true });
    await page.close();
  }
  console.log('screenshots saved to', shots);
}
await browser.close();
console.log(fail ? fail + ' check(s) failed' : 'all checks passed');
process.exit(fail ? 1 : 0);
