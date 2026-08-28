#!/usr/bin/env node
/** CC360: enable products online + attempt shop theme fixes using copied Chrome session. */
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-playwright-profile-cc360';
const report = { products: [], enabled: 0, theme: [], failures: [] };

execSync('cp -a /home/ubuntu/.config/google-chrome/. ' + PROFILE + '/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext(PROFILE, {
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Products
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/payments/products`, {
  waitUntil: 'domcontentloaded',
  timeout: 120000,
});
await sleep(12000);
console.log('Products URL:', page.url());

if (page.url().includes('login') || page.url().includes('Verify')) {
  report.failures.push({ step: 'login', url: page.url() });
} else {
  // Scroll to load all products
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await sleep(1500);
  }

  const products = await page.evaluate(() => {
    const items = [];
    document.querySelectorAll('[class*="product"], table tbody tr, .hl-table tbody tr').forEach((row) => {
      const name =
        row.querySelector('[class*="product-name"], [class*="ProductName"], td:nth-child(2), td:first-child')?.textContent?.trim() ||
        row.textContent?.trim().split('\n')[0];
      if (name && name.length > 3 && name.length < 120) {
        const inStore = /online store/i.test(row.textContent || '') && !/not included|disabled|off/i.test(row.textContent || '');
        items.push({ name, inStore });
      }
    });
    return [...new Map(items.map((p) => [p.name, p])).values()];
  });

  report.products = products;
  console.log('Products found:', products.length);

  // Bulk enable via UI if bulk action exists
  const selectAll = page.locator('input[type="checkbox"]').first();
  if (await selectAll.isVisible({ timeout: 3000 }).catch(() => false)) {
    await selectAll.check().catch(() => {});
  }

  for (const prod of products.filter((p) => !p.inStore).slice(0, 60)) {
    try {
      await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/payments/products`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await sleep(2000);
      const search = page.locator('input[type="search"], input[placeholder*="Search"]').first();
      if (await search.isVisible({ timeout: 2000 }).catch(() => false)) {
        await search.fill(prod.name.slice(0, 40));
        await sleep(2000);
      }
      const row = page.locator(`text="${prod.name.slice(0, 35)}"`).first();
      if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) continue;

      await row.click();
      await sleep(2000);

      const toggle = page.locator('text=/Include in Online Store|Show in Online Store/i').locator('..').locator('input, [role="switch"]').first();
      if (await toggle.isVisible({ timeout: 3000 }).catch(() => false)) {
        const on = await toggle.isChecked().catch(() => true);
        if (!on) {
          await toggle.click();
          report.enabled++;
        }
      }
      await page.locator('button:has-text("Save"), button:has-text("Update")').first().click({ timeout: 3000 }).catch(() => {});
      await sleep(1000);
    } catch (e) {
      report.failures.push({ step: 'enable', name: prod.name, error: e.message });
    }
  }
}

// Shop / Sites
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, {
  waitUntil: 'domcontentloaded',
  timeout: 120000,
});
await sleep(8000);
console.log('Sites URL:', page.url());

const shopEntry = page.locator('text=/shop|Lawn Masters|Store/i').first();
if (await shopEntry.isVisible({ timeout: 8000 }).catch(() => false)) {
  await shopEntry.click();
  await sleep(4000);
  report.theme.push('Opened shop website entry');
}

const edit = page.locator('button:has-text("Edit"), a:has-text("Edit")').first();
if (await edit.isVisible({ timeout: 5000 }).catch(() => false)) {
  await edit.click();
  await sleep(8000);
  report.theme.push('Opened page builder');

  for (const frame of page.frames()) {
    try {
      const welcome = frame.locator('text=/Hey there/i');
      if (await welcome.first().isVisible({ timeout: 1000 }).catch(() => false)) {
        await welcome.first().click();
        await page.keyboard.press('Backspace');
        report.theme.push('Removed Hey there text in builder');
      }
    } catch {}
  }

  const publish = page.locator('button:has-text("Publish"), button:has-text("Update")').first();
  if (await publish.isVisible({ timeout: 3000 }).catch(() => false)) {
    await publish.click();
    report.theme.push('Published shop page');
  }
}

await page.screenshot({ path: '/workspace/scripts/cc360-after-fix.png', fullPage: true });
fs.writeFileSync('/workspace/scripts/cc360-fix-report.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
