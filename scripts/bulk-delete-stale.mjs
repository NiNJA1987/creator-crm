#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const STORE_ID = '13823594';
const DELETE_PATTERNS = [
  /short-sleeve unisex t-shirt/i,
  /unisex t-shirt/i,
  /unisex long sleeve tee/i,
  /long sleeve fitted crew/i,
  /stainless steel water bottle/i,
  /water bottle/i,
  /unisex hoodie/i,
  /unisex staple t-shirt/i,
  /men'?s long sleeve/i,
  /long sleeve with/i,
  /short-sleeve lma/i,
  /short-sleeve unisex red/i,
  /short-sleeve unisex t-shirt ginja/i,
  /unisex long sleeve tee \| bella/i,
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
execSync('cp -a /home/ubuntu/.config/google-chrome/. /tmp/chrome-playwright-profile/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext('/tmp/chrome-playwright-profile', {
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());

async function getProducts() {
  const all = [];
  for (let pageNum = 1; pageNum <= 15; pageNum++) {
    await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=${pageNum}&search=`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await sleep(2500);
    const batch = await page.evaluate(() =>
      [...document.querySelectorAll('table tbody tr')]
        .map((row) => {
          const edit = row.querySelector('a[href*="sync/update?id="]');
          const syncId = edit?.href.match(/id=(\d+)/)?.[1];
          const name = row.querySelector('.product-name__actual-name')?.textContent?.trim();
          return syncId && name ? { syncId, name } : null;
        })
        .filter(Boolean)
    );
    console.log('Page', pageNum, batch.length);
    if (!batch.length) break;
    all.push(...batch);
    if (batch.length < 8) break;
  }
  return [...new Map(all.map((p) => [p.syncId, p])).values()];
}

async function deleteProduct(product) {
  await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=1&search=${encodeURIComponent(product.name.slice(0, 35))}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await sleep(2000);
  const row = page.locator(`a[href*="id=${product.syncId}"]`).locator('xpath=ancestor::tr[1]');
  if (!(await row.isVisible({ timeout: 4000 }).catch(() => false))) return false;
  await row.locator('[data-testid="dropdownToggle"]').click();
  await sleep(400);
  await row.locator('[data-test*="delete-btn"]').click();
  await sleep(800);
  await page.locator('.modal .delete-modal-label').click({ force: true });
  await sleep(400);
  await page.locator('.modal-footer a.pf-btn-primary[href="javascript:"]').click({ force: true });
  await sleep(2000);
  return true;
}

const products = await getProducts();
const targets = products.filter((p) => DELETE_PATTERNS.some((re) => re.test(p.name)));
console.log('Total:', products.length, 'Delete targets:', targets.length);

const deleted = [];
for (const p of targets) {
  console.log('DELETE', p.syncId, p.name);
  if (await deleteProduct(p)) deleted.push(p);
  await sleep(500);
}

fs.writeFileSync('/workspace/scripts/delete-report.json', JSON.stringify({ total: products.length, targets: targets.length, deleted: deleted.length, deletedIds: deleted }, null, 2));
console.log('Deleted', deleted.length, 'of', targets.length);
await browser.close();
