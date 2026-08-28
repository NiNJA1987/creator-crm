#!/usr/bin/env node
/** CC360 v2: load all products, toggle Include in Online Store, edit shop page. */
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-playwright-profile-cc360';
const report = { enabled: [], theme: [], failures: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

execSync('cp -a /home/ubuntu/.config/google-chrome/. ' + PROFILE + '/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext(PROFILE, {
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());

// Close sub-account search overlay if present
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/payments/products`, {
  waitUntil: 'domcontentloaded',
  timeout: 120000,
});
await sleep(8000);
await page.keyboard.press('Escape').catch(() => {});
await sleep(1000);

// Paginate products if next exists
let allHrefs = [];
for (let p = 0; p < 10; p++) {
  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll('a[href*="/payments/products/"]')].map((a) => ({
      href: a.href,
      text: a.textContent?.trim().slice(0, 80),
    }))
  );
  allHrefs.push(...hrefs);
  const next = page.locator('button:has-text("Next"), [aria-label="Next page"]').first();
  if (!(await next.isVisible({ timeout: 1000 }).catch(() => false)) || (await next.isDisabled().catch(() => true))) break;
  await next.click();
  await sleep(2000);
}
allHrefs = [...new Map(allHrefs.map((h) => [h.href, h])).values()];
console.log('Product edit links:', allHrefs.length);

for (const { href, text } of allHrefs.slice(0, 50)) {
  if (/calendar|347/i.test(text)) continue;
  try {
    await page.goto(href, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(2500);
    const toggle = page.locator('text=/Include in Online Store|Show in Online Store/i').locator('..').locator('input[type="checkbox"], [role="switch"]').first();
    if (await toggle.isVisible({ timeout: 5000 }).catch(() => false)) {
      const on = await toggle.isChecked().catch(() => false);
      if (!on) {
        await toggle.click();
        report.enabled.push(text);
      }
    }
    await page.locator('button:has-text("Save"), button:has-text("Update Product")').first().click({ timeout: 5000 }).catch(() => {});
    await sleep(1500);
  } catch (e) {
    report.failures.push({ href, error: e.message });
  }
}

// Shop page via Websites
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, {
  waitUntil: 'domcontentloaded',
  timeout: 120000,
});
await sleep(5000);
await page.keyboard.press('Escape').catch(() => {});

const rows = await page.evaluate(() =>
  [...document.querySelectorAll('tr, [class*="website-row"]')].map((r) => ({
    text: r.textContent?.trim().slice(0, 100),
    edit: r.querySelector('a[href*="websites"], button:has-text("Edit")')?.closest('tr')?.innerHTML?.slice(0, 100),
  })).filter((r) => /shop|lawn|store|lma/i.test(r.text || ''))
);
console.log('Website rows:', rows);

const shopRow = page.locator('tr:has-text("Shop"), tr:has-text("Lawn Masters"), tr:has-text("shop")').first();
if (await shopRow.isVisible({ timeout: 5000 }).catch(() => false)) {
  await shopRow.locator('a:has-text("Edit"), button:has-text("Edit")').first().click({ timeout: 5000 }).catch(() => shopRow.click());
  await sleep(8000);
  report.theme.push('Opened website editor');
}

// Try Stores tab
await page.locator('a:has-text("Stores"), button:has-text("Stores")').first().click({ timeout: 5000 }).catch(() => {});
await sleep(4000);

await page.screenshot({ path: '/workspace/scripts/cc360-v2.png', fullPage: true });
fs.writeFileSync('/workspace/scripts/cc360-fix-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
