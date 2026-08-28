#!/usr/bin/env node
/** Delete stale apparel products by scanning each sync list page. */
import { chromium } from 'playwright';
import { execSync } from 'child_process';

const STORE_ID = '13823594';
const PATTERNS = [/unisex t-shirt/i, /short-sleeve/i, /long sleeve/i, /hoodie/i, /water bottle/i, /stainless steel/i, /staple t-shirt/i];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

execSync('cp -a /home/ubuntu/.config/google-chrome/. /tmp/chrome-playwright-profile/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext('/tmp/chrome-playwright-profile', {
  headless: true, args: ['--no-sandbox'], viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());
let deleted = 0;

for (let pageNum = 1; pageNum <= 15; pageNum++) {
  await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=${pageNum}&search=`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
  await sleep(2500);

  const targets = await page.evaluate((patterns) => {
    const pats = patterns.map((p) => new RegExp(p.slice(1, -2), 'i'));
    return [...document.querySelectorAll('table tbody tr')]
      .map((row) => {
        const name = row.querySelector('.product-name__actual-name')?.textContent?.trim();
        const edit = row.querySelector('a[href*="sync/update?id="]');
        const syncId = edit?.href.match(/id=(\d+)/)?.[1];
        if (!name || !syncId || !pats.some((re) => re.test(name))) return null;
        return { syncId, name };
      })
      .filter(Boolean);
  }, PATTERNS.map((p) => p.toString()));

  console.log('Page', pageNum, 'targets on page:', targets.length);
  if (!targets.length && pageNum > 1) {
    const rows = await page.locator('table tbody tr').count();
    if (rows === 0) break;
  }

  for (const t of targets) {
    const row = page.locator(`a[href*="id=${t.syncId}"]`).locator('xpath=ancestor::tr[1]');
    if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) continue;
    try {
      await row.locator('[data-testid="dropdownToggle"]').click();
      await sleep(400);
      await row.locator('[data-test*="delete-btn"]').click();
      await sleep(800);
      await page.locator('.modal .delete-modal-label').click({ force: true });
      await sleep(400);
      await page.locator('.modal-footer a.pf-btn-primary[href="javascript:"]').click({ force: true });
      await sleep(2500);
      deleted++;
      console.log('DELETED', t.syncId, t.name);
    } catch (e) {
      console.log('FAIL', t.syncId, e.message);
    }
  }
}

console.log('Total deleted this run:', deleted);
await browser.close();
