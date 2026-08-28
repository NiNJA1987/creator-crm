#!/usr/bin/env node
/**
 * Republish updated DTF product templates to LeadConnector store.
 * Deletes stale sync products for template categories, then re-publishes templates.
 */
import { chromium } from 'playwright';
import fs from 'fs';

const PRINTFUL_EMAIL = process.env.PRINTFUL_EMAIL || 'pestcontrolsales@gmail.com';
const PRINTFUL_PASSWORD = process.env.PRINTFUL_PASSWORD || '1Lamp4U!';
const STORE_ID = process.env.PRINTFUL_STORE_ID || '13823594';
const REPORT_PATH = '/workspace/scripts/sync-report.json';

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

const report = {
  timestamp: new Date().toISOString(),
  printful: { deleted: [], republished: [], failures: [], templates: [], storeProductsBefore: 0 },
  shopBefore: null,
  shopAfter: null,
};

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function loginPrintful(page) {
  await page.goto('https://www.printful.com/auth/login', { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(1500);
  const cookieBtn = page.locator('button:has-text("Continue to Site")');
  if (await cookieBtn.isVisible({ timeout: 3000 }).catch(() => false)) await cookieBtn.click();
  await page.fill('#login-email', PRINTFUL_EMAIL);
  await page.fill('#login-password', PRINTFUL_PASSWORD);
  await page.press('#login-password', 'Enter');
  await sleep(5000);
  if (page.url().includes('/auth/login')) throw new Error('Printful login failed');
}

async function getTemplates(page) {
  await page.goto('https://www.printful.com/dashboard/product-templates', { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(3000);
  return page.evaluate(() => {
    const results = [];
    document.querySelectorAll('a[href*="/dashboard/product-templates/"]').forEach((a) => {
      const id = a.href.match(/product-templates\/(\d+)/)?.[1];
      const card = a.closest('li, tr, div') || a;
      const name = card.querySelector('h3, h4, [class*="title"]')?.textContent?.trim() || a.textContent?.trim()?.split('\n')[0];
      if (id && name) results.push({ id, name: name.slice(0, 150), url: a.href });
    });
    return [...new Map(results.map((t) => [t.id, t])).values()];
  });
}

async function getStoreProducts(page) {
  const all = [];
  for (let pageNum = 1; pageNum <= 12; pageNum++) {
    await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=${pageNum}&search=`, {
      waitUntil: 'networkidle',
      timeout: 60000,
    });
    await sleep(2000);
    const batch = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('table tbody tr').forEach((row) => {
        const edit = row.querySelector('a[href*="sync/update?id="]');
        const syncId = edit?.href.match(/id=(\d+)/)?.[1];
        if (!syncId) return;
        const name = row.querySelector('td')?.textContent?.trim().replace(/\s+/g, ' ') || '';
        const generating = /generating print files/i.test(row.textContent || '');
        results.push({ syncId, name, editUrl: edit.href, generating });
      });
      return results;
    });
    if (!batch.length) break;
    all.push(...batch);
    if (batch.length < 8) break;
  }
  return [...new Map(all.map((p) => [p.syncId, p])).values()];
}

async function deleteStoreProduct(page, product) {
  const listUrl = `https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=1&search=${encodeURIComponent(product.name.split('#')[0].trim().slice(0, 40))}`;
  await page.goto(listUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(2000);

  const row = page.locator(`a[href*="id=${product.syncId}"]`).locator('xpath=ancestor::tr[1]');
  if (!(await row.isVisible({ timeout: 5000 }).catch(() => false))) {
    return false;
  }

  const menuBtn = row.locator('[data-test*="more"], button[class*="dropdown"], .dropdown-toggle, button:has(svg)').last();
  if (await menuBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
    await menuBtn.click();
    await sleep(500);
  }

  const deleteLink = row.locator('[data-test*="delete"], a:has-text("Delete"), button:has-text("Delete")').first();
  if (!(await deleteLink.isVisible({ timeout: 3000 }).catch(() => false))) {
    await row.locator('text=Delete').first().click({ force: true }).catch(() => {});
  } else {
    await deleteLink.click();
  }
  await sleep(800);

  const confirm = page.locator('button:has-text("Delete product"), button:has-text("Yes, delete"), button:has-text("Delete")').last();
  if (await confirm.isVisible({ timeout: 5000 }).catch(() => false)) {
    await confirm.click();
    await sleep(2500);
    return true;
  }
  return false;
}

async function publishTemplate(page, template) {
  await page.goto(`https://www.printful.com/dashboard/product-templates/${template.id}`, { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(3000);

  const addBtn = page.locator('button:has-text("Add to store"), a:has-text("Add to store")').first();
  if (!(await addBtn.isVisible({ timeout: 8000 }).catch(() => false))) {
    return { ok: false, error: 'Add to store button not found' };
  }
  await addBtn.click();
  await sleep(2500);

  const lc = page.locator('text=/LeadConnector|Lead Connector/i').first();
  if (await lc.isVisible({ timeout: 8000 }).catch(() => false)) {
    await lc.click();
    await sleep(1000);
  }

  for (const label of ['Continue', 'Next', 'Proceed']) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await btn.click();
      await sleep(2000);
    }
  }

  const publish = page.locator('button:has-text("Publish"), button:has-text("Add product"), button:has-text("Submit")').last();
  if (await publish.isVisible({ timeout: 8000 }).catch(() => false)) {
    await publish.click();
    await sleep(5000);
    return { ok: true };
  }

  return { ok: false, error: 'Publish button not found' };
}

async function countShop(page) {
  await page.goto('https://lawnmastersacademy.com/shop', { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(5000);
  return page.evaluate(() => {
    const names = [...document.querySelectorAll('.hl-product-list-product-name')].map((el) => el.textContent?.trim()).filter(Boolean);
    const countText = document.querySelector('.products-count, .ec-mobile-product-count')?.textContent?.trim();
    const issues = {
      welcome: document.body.innerText.includes('Hey there'),
      upsell: document.body.innerText.includes('Upsell Product'),
      notFound404: (document.body.innerText.match(/404 Page Not Found/g) || []).length,
    };
    return { count: names.length, countText, names, issues };
  });
}

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

  try {
    report.shopBefore = await countShop(page);
    console.log('Shop before:', report.shopBefore.count, report.shopBefore.countText);

    await loginPrintful(page);
    report.printful.templates = await getTemplates(page);
    console.log('Templates:', report.printful.templates.length);

    const storeProducts = await getStoreProducts(page);
    report.printful.storeProductsBefore = storeProducts.length;
    console.log('Store products before:', storeProducts.length);

    const toDelete = storeProducts.filter((p) => DELETE_PATTERNS.some((re) => re.test(p.name)));
    console.log('Products to delete (DTF/apparel):', toDelete.length);

    for (const product of toDelete) {
      console.log('Deleting:', product.syncId, product.name.slice(0, 60));
      try {
        const ok = await deleteStoreProduct(page, product);
        if (ok) report.printful.deleted.push(product);
        else report.printful.failures.push({ action: 'delete', product, error: 'Delete failed' });
      } catch (e) {
        report.printful.failures.push({ action: 'delete', product, error: e.message });
      }
      await sleep(1000);
    }

    console.log('Deleted:', report.printful.deleted.length);

    for (const template of report.printful.templates) {
      console.log('Publishing template:', template.id, template.name);
      try {
        const result = await publishTemplate(page, template);
        if (result.ok) report.printful.republished.push(template);
        else report.printful.failures.push({ action: 'publish', template, error: result.error });
      } catch (e) {
        report.printful.failures.push({ action: 'publish', template, error: e.message });
      }
      await sleep(2000);
    }

    console.log('Republished:', report.printful.republished.length);
    console.log('Waiting 60s for Printful mockup generation + CC360 sync...');
    await sleep(60000);

    report.shopAfter = await countShop(page);
    report.summary = {
      shopCountBefore: report.shopBefore?.count,
      shopCountAfter: report.shopAfter?.count,
      deleted: report.printful.deleted.length,
      republished: report.printful.republished.length,
      failures: report.printful.failures.length,
      shopIssuesBefore: report.shopBefore?.issues,
      shopIssuesAfter: report.shopAfter?.issues,
    };

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log('Report written:', REPORT_PATH);
    console.log(JSON.stringify(report.summary, null, 2));
  } catch (err) {
    report.error = err.message;
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    await page.screenshot({ path: '/workspace/scripts/sync-error.png', fullPage: true }).catch(() => {});
    throw err;
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
