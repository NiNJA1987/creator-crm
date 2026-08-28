#!/usr/bin/env node
/**
 * Full shop fix using copied Chrome profile (preserves Printful + CC360 sessions).
 */
import { chromium } from 'playwright';
import fs from 'fs';
import { execSync } from 'child_process';

const STORE_ID = '13823594';
const CC360_LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-playwright-profile';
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
  shopBefore: null,
  shopAfter: null,
  printful: { templates: [], deleted: [], republished: [], failures: [], storeProductsBefore: 0 },
  cc360: { productsChecked: 0, enabledOnline: 0, themeFixes: [], failures: [] },
};

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function refreshProfile() {
  try {
    execSync('cp -a /home/ubuntu/.config/google-chrome/. ' + PROFILE + '/', { stdio: 'pipe' });
  } catch {}
}

async function countShop(page) {
  await page.goto('https://lawnmastersacademy.com/shop', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  return page.evaluate(() => {
    const names = [...document.querySelectorAll('.hl-product-list-product-name')].map((el) => el.textContent?.trim()).filter(Boolean);
    const countText = document.querySelector('.products-count, .ec-mobile-product-count')?.textContent?.trim();
    return {
      count: names.length,
      countText,
      names,
      issues: {
        welcome: document.body.innerText.includes('Hey there'),
        upsell: document.body.innerText.includes('Upsell Product'),
        notFound404: (document.body.innerText.match(/404 Page Not Found/g) || []).length,
      },
    };
  });
}

async function getTemplates(page) {
  await page.goto('https://www.printful.com/dashboard/product-templates', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  return page.evaluate(() => {
    const results = [];
    document.querySelectorAll('a[href*="/dashboard/product-templates/"]').forEach((a) => {
      const id = a.href.match(/product-templates\/(\d+)/)?.[1];
      const card = a.closest('li, tr, div, article') || a.parentElement?.parentElement || a;
      const name = card.querySelector('h3, h4, [class*="title"]')?.textContent?.trim() || a.textContent?.trim()?.split('\n')[0];
      const text = card.textContent || '';
      const dtf = /dtf printing/i.test(text);
      if (id && name) results.push({ id, name: name.slice(0, 150), dtf, url: a.href });
    });
    return [...new Map(results.map((t) => [t.id, t])).values()];
  });
}

async function getStoreProducts(page) {
  const all = [];
  for (let pageNum = 1; pageNum <= 12; pageNum++) {
    await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=${pageNum}&search=`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await sleep(2500);
    const batch = await page.evaluate(() => {
      const results = [];
      document.querySelectorAll('table tbody tr').forEach((row) => {
        const edit = row.querySelector('a[href*="sync/update?id="]');
        const syncId = edit?.href.match(/id=(\d+)/)?.[1];
        if (!syncId) return;
        const name =
          row.querySelector('.product-name__actual-name, .sync-products-list-item__title')?.textContent?.trim() ||
          row.querySelector('td')?.textContent?.trim().replace(/\s+/g, ' ') ||
          '';
        const generating = /generating print files/i.test(row.textContent || '');
        results.push({ syncId, name, generating, editUrl: edit.href });
      });
      return results;
    });
    if (!batch.length) break;
    all.push(...batch);
    if (batch.length < 8 && pageNum > 1) break;
  }
  return [...new Map(all.map((p) => [p.syncId, p])).values()];
}

async function deleteStoreProduct(page, product) {
  const search = encodeURIComponent((product.name || 'shirt').split('#')[0].trim().slice(0, 30));
  await page.goto(`https://www.printful.com/dashboard/sync?store=${STORE_ID}&syncProductType=all&page=1&search=${search}`, {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await sleep(2000);

  const row = page.locator(`a[href*="id=${product.syncId}"]`).locator('xpath=ancestor::tr[1]');
  if (!(await row.isVisible({ timeout: 5000 }).catch(() => false))) return false;

  await row.locator('[data-testid="dropdownToggle"]').click();
  await sleep(600);
  await row.locator('[data-test*="delete-btn"]').click();
  await sleep(1000);

  await page.locator('.modal .delete-modal-label').click({ force: true });
  await sleep(500);
  await page.locator('.modal-footer a.pf-btn-primary[href="javascript:"]').click({ force: true });
  await sleep(3000);
  return true;
}

async function publishTemplate(page, template) {
  await page.goto(`https://www.printful.com/dashboard/product-templates/${template.id}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3000);

  const bodyText = await page.evaluate(() => document.body.innerText);
  if (!/dtf printing/i.test(bodyText)) {
    return { ok: false, skipped: true, error: 'DTF not available on template' };
  }

  const addBtn = page.locator('button:has-text("Add to store"), a:has-text("Add to store")').first();
  if (!(await addBtn.isVisible({ timeout: 8000 }).catch(() => false))) {
    return { ok: false, error: 'Add to store not found' };
  }
  await addBtn.click();
  await sleep(2500);

  await page.locator('text=/LeadConnector|Lead Connector/i').first().click({ timeout: 8000 }).catch(() => {});
  await sleep(1500);

  // Select mockup views where offered
  for (const view of ['Front', 'Back', 'Side', 'Left', 'Right']) {
    const viewBtn = page.locator(`button:has-text("${view}"), label:has-text("${view}")`).first();
    if (await viewBtn.isVisible({ timeout: 800 }).catch(() => false)) {
      await viewBtn.click().catch(() => {});
      await sleep(300);
    }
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
    await sleep(6000);
    return { ok: true };
  }
  return { ok: false, error: 'Publish button not found' };
}

async function fixCC360Products(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/payments/products`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await sleep(5000);

  const url = page.url();
  if (url.includes('login') || url.includes('Verify Security')) {
    report.cc360.failures.push({ step: 'products', error: 'Not logged in or 2FA required: ' + url });
    return;
  }

  const products = await page.evaluate(() => {
    const rows = [];
    document.querySelectorAll('table tbody tr, [class*="product-row"]').forEach((row) => {
      const name = row.querySelector('td, [class*="name"]')?.textContent?.trim();
      const inStore = /online store/i.test(row.textContent || '') && !/off|disabled/i.test(row.textContent || '');
      if (name && name.length > 2) rows.push({ name, inStore });
    });
    return rows;
  });

  report.cc360.productsChecked = products.length;
  console.log('CC360 products found:', products.length);

  // Enable online store for products that appear disabled (sample first 50 via edit)
  let enabled = 0;
  for (const prod of products.slice(0, 50)) {
    if (prod.inStore) continue;
    try {
      await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/payments/products`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await sleep(1500);
      const row = page.locator(`tr:has-text("${prod.name.substring(0, 35)}")`).first();
      if (!(await row.isVisible({ timeout: 3000 }).catch(() => false))) continue;

      await row.locator('button:has-text("Edit"), [aria-label*="Edit"], a:has-text("Edit")').first().click({ timeout: 3000 }).catch(() => row.click());
      await sleep(2500);

      const toggle = page.locator('text=/Include in Online Store|Online Store/i').locator('..').locator('input, [role="switch"]').first();
      if (await toggle.isVisible({ timeout: 3000 }).catch(() => false)) {
        const on = await toggle.isChecked().catch(() => true);
        if (!on) {
          await toggle.click();
          enabled++;
        }
      }
      await page.locator('button:has-text("Save"), button:has-text("Update")').first().click({ timeout: 3000 }).catch(() => {});
      await sleep(1500);
    } catch (e) {
      report.cc360.failures.push({ step: 'enable-product', name: prod.name, error: e.message });
    }
  }
  report.cc360.enabledOnline = enabled;
}

async function fixCC360ShopTheme(page) {
  // Sites / funnels builder for shop
  const urls = [
    `https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/funnels-websites/websites`,
    `https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/sites`,
  ];

  for (const url of urls) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await sleep(4000);
    if (page.url().includes('login')) continue;

    const links = await page.evaluate(() =>
      [...document.querySelectorAll('a')]
        .map((a) => ({ href: a.href, text: a.textContent?.trim() }))
        .filter((l) => /shop|store|lawn masters/i.test((l.text || '') + l.href))
    );

    if (links.length) {
      await page.goto(links[0].href, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await sleep(4000);
      break;
    }
  }

  const body = await page.evaluate(() => document.body.innerText.slice(0, 2000));
  console.log('Shop builder page sample:', body.slice(0, 300));

  // Try to open shop page editor directly
  await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/funnels-websites/websites`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  }).catch(() => {});
  await sleep(3000);

  const shopLink = page.locator('text=/shop|Lawn Masters Shop|Online Store/i').first();
  if (await shopLink.isVisible({ timeout: 5000 }).catch(() => false)) {
    await shopLink.click();
    await sleep(4000);
  }

  const editBtn = page.locator('button:has-text("Edit"), a:has-text("Edit")').first();
  if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await editBtn.click();
    await sleep(5000);
    report.cc360.themeFixes.push('Opened shop page editor');
  }

  // In builder iframe - remove welcome text if editable
  for (const frame of page.frames()) {
    try {
      const welcome = frame.locator('text=/Hey there—welcome in!/i').first();
      if (await welcome.isVisible({ timeout: 1000 }).catch(() => false)) {
        await welcome.click();
        await sleep(500);
        await page.keyboard.press('Backspace');
        report.cc360.themeFixes.push('Removed Hey there welcome text');
      }
    } catch {}
  }

  const publishBtn = page.locator('button:has-text("Publish"), button:has-text("Update"), button:has-text("Save")').first();
  if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await publishBtn.click().catch(() => {});
    report.cc360.themeFixes.push('Attempted publish/save');
  }

  await page.screenshot({ path: '/workspace/scripts/cc360-shop-builder.png', fullPage: true }).catch(() => {});
}

async function main() {
  refreshProfile();

  const browser = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    viewport: { width: 1400, height: 900 },
  });

  const page = browser.pages()[0] || (await browser.newPage());

  try {
    report.shopBefore = await countShop(page);
    console.log('Shop BEFORE:', report.shopBefore.count, report.shopBefore.countText, report.shopBefore.issues);
    await page.screenshot({ path: '/workspace/scripts/shop-before-fix.png', fullPage: true });

    // PRINTFUL
    report.printful.templates = await getTemplates(page);
    console.log('Templates:', report.printful.templates.length, report.printful.templates.filter((t) => t.dtf).length, 'with DTF');

    const storeProducts = await getStoreProducts(page);
    report.printful.storeProductsBefore = storeProducts.length;
    console.log('Store products before:', storeProducts.length);

    const toDelete = storeProducts.filter((p) => DELETE_PATTERNS.some((re) => re.test(p.name)));
    console.log('Deleting stale apparel/DTF store products:', toDelete.length);

    for (const product of toDelete) {
      console.log('  delete', product.syncId, product.name.slice(0, 50));
      try {
        const ok = await deleteStoreProduct(page, product);
        if (ok) report.printful.deleted.push(product);
        else report.printful.failures.push({ action: 'delete', product, error: 'failed' });
      } catch (e) {
        report.printful.failures.push({ action: 'delete', product, error: e.message });
      }
      await sleep(800);
    }

    for (const template of report.printful.templates) {
      console.log('  publish template', template.id, template.name);
      try {
        const result = await publishTemplate(page, template);
        if (result.ok) report.printful.republished.push(template);
        else if (result.skipped) report.printful.failures.push({ action: 'publish-skipped', template, error: result.error });
        else report.printful.failures.push({ action: 'publish', template, error: result.error });
      } catch (e) {
        report.printful.failures.push({ action: 'publish', template, error: e.message });
      }
      await sleep(1500);
    }

    console.log('Deleted:', report.printful.deleted.length, 'Republished:', report.printful.republished.length);

    // CC360
    refreshProfile();
    await fixCC360Products(page);
    await fixCC360ShopTheme(page);

    console.log('Waiting 90s for sync propagation...');
    await sleep(90000);

    report.shopAfter = await countShop(page);
    await page.screenshot({ path: '/workspace/scripts/shop-after-fix.png', fullPage: true });

    // Sample product screenshots
    const sampleUrls = [
      'https://lawnmastersacademy.com/product-details/product/6903a6f97e8ace0e3a2bbb34',
      'https://lawnmastersacademy.com/product-details/product/6903a6ed256b9be7672ac1f5',
    ];
    report.sampleProducts = [];
    for (const url of sampleUrls) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await sleep(3000);
      const info = await page.evaluate(() => ({
        title: document.querySelector('h1, [class*="product-name"]')?.textContent?.trim(),
        img: document.querySelector('.hl-product-image, img[class*="product"]')?.src,
        welcome: document.body.innerText.includes('Hey there'),
      }));
      const slug = url.split('/').pop();
      await page.screenshot({ path: `/workspace/scripts/product-after-${slug}.png`, fullPage: true });
      report.sampleProducts.push({ url, ...info });
    }

    report.summary = {
      shopCountBefore: report.shopBefore?.count,
      shopCountAfter: report.shopAfter?.count,
      deleted: report.printful.deleted.length,
      republished: report.printful.republished.length,
      printfulFailures: report.printful.failures.length,
      cc360ProductsChecked: report.cc360.productsChecked,
      cc360EnabledOnline: report.cc360.enabledOnline,
      themeFixes: report.cc360.themeFixes,
      shopIssuesBefore: report.shopBefore?.issues,
      shopIssuesAfter: report.shopAfter?.issues,
    };

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log('\n=== SUMMARY ===');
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
