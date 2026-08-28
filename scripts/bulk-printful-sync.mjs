#!/usr/bin/env node
/** Delete stale LeadConnector apparel products and republish all DTF templates. */
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const STORE_ID = '13823594';
const PROFILE = '/tmp/chrome-playwright-profile';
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

const TEMPLATES = [
  { id: '106766168', name: 'Unisex Hoodie' },
  { id: '95166639', name: 'Unisex t-shirt' },
  { id: '95166638', name: 'Unisex t-shirt' },
  { id: '95166637', name: 'Unisex Long Sleeve Tee' },
  { id: '95166636', name: 'Long Sleeve Fitted Crew' },
  { id: '95166635', name: 'Stainless Steel Water Bottle - Slay That Lawn - Pest and Lawn Ginja' },
  { id: '95166634', name: 'Stainless Steel Water Bottle - Ginja Slay That Lawn Green' },
  { id: '95166633', name: 'Stainless Steel Water Bottle - Ginja Slay That Lawn - Yellow Print' },
  { id: '95166632', name: 'Unisex t-shirt' },
  { id: '95166630', name: 'Unisex t-shirt' },
  { id: '95166628', name: 'Unisex t-shirt' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { deleted: [], republished: [], failures: [] };

execSync('cp -a /home/ubuntu/.config/google-chrome/. ' + PROFILE + '/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext(PROFILE, {
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());

async function getStoreProducts() {
  const all = [];
  for (let pageNum = 1; pageNum <= 12; pageNum++) {
    await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=${pageNum}&search=`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await sleep(2000);
    const batch = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('table tbody tr').forEach((row) => {
        const edit = row.querySelector('a[href*="sync/update?id="]');
        const syncId = edit?.href.match(/id=(\d+)/)?.[1];
        if (!syncId) return;
        const name = row.querySelector('.product-name__actual-name')?.textContent?.trim() || '';
        if (name) results.push({ syncId, name });
      });
      return results;
    });
    if (!batch.length) break;
    all.push(...batch);
    if (batch.length < 8 && pageNum > 1) break;
  }
  return [...new Map(all.map((p) => [p.syncId, p])).values()];
}

async function deleteProduct(product) {
  const search = encodeURIComponent(product.name.slice(0, 30));
  await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=1&search=${search}`, {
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
  await sleep(2500);
  return true;
}

async function publishTemplate(template) {
  await page.goto(`https://www.printful.com/dashboard/product-templates/${template.id}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await sleep(2500);
  if (!/dtf printing/i.test(await page.evaluate(() => document.body.innerText))) {
    return { ok: false, skipped: true };
  }
  await page.locator('button:has-text("Add to store")').first().click();
  await sleep(3000);
  const dlg = () => page.locator('.mg-designer-modal, .fullscreen-modal').first();
  if (await dlg().locator('button:has-text("Proceed to mockups")').isVisible({ timeout: 5000 }).catch(() => false)) {
    await dlg().locator('button:has-text("Proceed to mockups")').click({ force: true });
    await sleep(2500);
  }
  await page.evaluate(() => document.querySelector('[data-test="mockup-type-picker"] a.pf-btn-primary')?.click());
  await sleep(3000);
  for (let i = 0; i < 3; i++) {
    const cont = dlg().locator('button:has-text("Continue")').first();
    if (await cont.isVisible({ timeout: 3000 }).catch(() => false)) {
      await cont.click({ force: true });
      await sleep(2500);
    }
  }
  const save = dlg().locator('button:has-text("Save product")').first();
  if (await save.isVisible({ timeout: 8000 }).catch(() => false)) {
    await save.click({ force: true });
    await sleep(8000);
    return { ok: true };
  }
  return { ok: false };
}

const products = await getStoreProducts();
console.log('Store products:', products.length);
const toDelete = products.filter((p) => DELETE_PATTERNS.some((re) => re.test(p.name)));
console.log('To delete:', toDelete.length);

for (const p of toDelete) {
  console.log('DELETE', p.syncId, p.name);
  try {
    if (await deleteProduct(p)) report.deleted.push(p);
    else report.failures.push({ action: 'delete', p });
  } catch (e) {
    report.failures.push({ action: 'delete', p, error: e.message });
  }
  await sleep(600);
}

for (const t of TEMPLATES) {
  console.log('PUBLISH', t.id, t.name);
  try {
    const r = await publishTemplate(t);
    if (r.ok) report.republished.push(t);
    else if (!r.skipped) report.failures.push({ action: 'publish', t });
  } catch (e) {
    report.failures.push({ action: 'publish', t, error: e.message });
  }
}

fs.writeFileSync('/workspace/scripts/bulk-sync-report.json', JSON.stringify(report, null, 2));
console.log('Done. Deleted:', report.deleted.length, 'Republished:', report.republished.length, 'Failures:', report.failures.length);
await browser.close();
