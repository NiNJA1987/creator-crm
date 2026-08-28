#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
execSync('cp -a /home/ubuntu/.config/google-chrome/. /tmp/chrome-playwright-profile-cc360/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext('/tmp/chrome-playwright-profile-cc360', {
  headless: true, args: ['--no-sandbox'], viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { enabled: [], skipped: [], failures: [] };

await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/payments/products`, {
  waitUntil: 'domcontentloaded', timeout: 120000,
});
await sleep(8000);
await page.keyboard.press('Escape').catch(() => {});

const productNames = [];
for (let p = 0; p < 10; p++) {
  const names = await page.evaluate(() =>
    [...document.querySelectorAll('table tbody tr')]
      .map((row) => row.querySelector('td:nth-child(2), [class*="product-name"]')?.textContent?.trim().split('\n')[0])
      .filter((n) => n && n.length > 2 && !/calendar|strategy session|347|197/i.test(n))
  );
  productNames.push(...names);
  const next = page.locator('[aria-label="Next page"], button:has-text("Next")').first();
  if (!(await next.isEnabled().catch(() => false))) break;
  await next.click();
  await sleep(2000);
}

const unique = [...new Set(productNames)];
console.log('Products to check:', unique.length);

for (const name of unique) {
  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/payments/products`, {
      waitUntil: 'domcontentloaded', timeout: 60000,
    });
    await sleep(2000);
    const search = page.locator('input[placeholder*="Search"], input[type="search"]').first();
    if (await search.isVisible({ timeout: 3000 }).catch(() => false)) {
      await search.fill(name.slice(0, 40));
      await sleep(2000);
    }

    const row = page.locator(`table tbody tr:has-text("${name.slice(0, 30)}")`).first();
    if (!(await row.isVisible({ timeout: 4000 }).catch(() => false))) {
      report.skipped.push(name);
      continue;
    }

    // Click row or edit in actions menu
    await row.locator('button, [aria-label*="Edit"], [aria-label*="More"]').last().click({ timeout: 3000 }).catch(async () => {
      await row.click();
    });
    await sleep(1500);

    const editLink = page.locator('text=Edit, a:has-text("Edit Product"), button:has-text("Edit")').first();
    if (await editLink.isVisible({ timeout: 2000 }).catch(() => false)) {
      await editLink.click();
      await sleep(2500);
    } else {
      await row.dblclick().catch(() => {});
      await sleep(2500);
    }

    const toggle = page.locator('text=/Include in Online Store|Show in Online Store/i').locator('xpath=ancestor::div[1]').locator('input, [role="switch"]').first();
    if (await toggle.isVisible({ timeout: 5000 }).catch(() => false)) {
      const on = await toggle.isChecked().catch(() => false);
      if (!on) {
        await toggle.click();
        report.enabled.push(name);
        console.log('ENABLED', name);
      }
      await page.locator('button:has-text("Save"), button:has-text("Update")').first().click({ timeout: 5000 }).catch(() => {});
      await sleep(1500);
    } else {
      report.failures.push({ name, error: 'toggle not found' });
    }
  } catch (e) {
    report.failures.push({ name, error: e.message });
  }
}

fs.writeFileSync('/workspace/scripts/cc360-enable-report.json', JSON.stringify(report, null, 2));
console.log('Enabled:', report.enabled.length, 'Failures:', report.failures.length);
await browser.close();
