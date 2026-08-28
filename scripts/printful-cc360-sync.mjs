#!/usr/bin/env node
/**
 * Printful → LeadConnector (CC360) product sync for Lawn Masters Academy
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const EMAIL = process.env.SYNC_EMAIL || 'Jared@lawnmastersacademy.com';
const PASSWORD = process.env.SYNC_PASSWORD || '1Righteous**';
const CC360_LOCATION = 'alOLqcX9l96UBB4cGfjF';
const SHOP_URL = 'https://lawnmastersacademy.com/shop';
const REPORT_PATH = '/workspace/scripts/sync-report.json';

const report = {
  timestamp: new Date().toISOString(),
  shopBefore: null,
  shopAfter: null,
  printful: {
    templates: [],
    storeProductsBefore: [],
    storeProductsAfter: [],
    removed: [],
    published: [],
    failures: [],
  },
  cc360: {
    productsBefore: [],
    productsAfter: [],
    publishedToStore: [],
    failures: [],
  },
};

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function countShopProducts(page) {
  await page.goto(SHOP_URL, { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(3000);

  const data = await page.evaluate(() => {
    const items = document.querySelectorAll('.hl-product-list-item, a[href*="/product-details/product/"]');
    const names = [...document.querySelectorAll('.hl-product-list-product-name')].map((el) => el.textContent?.trim()).filter(Boolean);
    const countEl = document.querySelector('.products-count, .ec-mobile-product-count, .product-count');
    const countText = countEl?.textContent?.trim() || '';
    const hrefs = [...document.querySelectorAll('a[href*="/product-details/product/"]')].map((a) => a.getAttribute('href'));
    return {
      itemCount: items.length,
      names,
      countText,
      hrefs: [...new Set(hrefs)],
    };
  });

  return {
    count: data.names.length || data.itemCount,
    names: data.names,
    countText: data.countText,
    productUrls: data.hrefs,
  };
}

async function loginPrintful(page) {
  console.log('Logging into Printful...');
  await page.goto('https://www.printful.com/auth/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(2000);

  // Handle cookie banner if present
  try {
    const accept = page.locator('button:has-text("Accept"), button:has-text("Accept all"), #onetrust-accept-btn-handler');
    if (await accept.first().isVisible({ timeout: 3000 })) {
      await accept.first().click();
    }
  } catch {}

  await page.fill('input[type="email"], input[name="email"]', EMAIL);
  await page.fill('input[type="password"], input[name="password"]', PASSWORD);
  await page.click('button[type="submit"], button:has-text("Log in"), button:has-text("Sign in")');
  await page.waitForURL(/printful\.com\/(dashboard|stores|my-products)/, { timeout: 60000 }).catch(() => {});
  await sleep(3000);

  const url = page.url();
  if (url.includes('/auth/login')) {
    throw new Error('Printful login failed - still on login page');
  }
  console.log('Printful login OK:', url);
}

async function getPrintfulTemplates(page) {
  console.log('Fetching product templates...');
  await page.goto('https://www.printful.com/dashboard/product-templates', { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(4000);

  const templates = await page.evaluate(async () => {
    const results = [];
    // Try API intercept approach - look for template cards in DOM
    const cards = document.querySelectorAll('[data-testid*="template"], .product-template, .pf-product-card, .dashboard-product-card, tr[data-id], .product-card');
    cards.forEach((card, i) => {
      const name = card.querySelector('h3, h4, .product-name, [class*="title"], [class*="name"]')?.textContent?.trim();
      const id = card.getAttribute('data-id') || card.getAttribute('data-template-id') || `card-${i}`;
      if (name) results.push({ id, name });
    });

    // Also try table rows
    document.querySelectorAll('table tbody tr').forEach((row, i) => {
      const name = row.querySelector('td')?.textContent?.trim();
      if (name && name.length > 2) results.push({ id: `row-${i}`, name });
    });

    return results;
  });

  // Try API via page context
  const apiTemplates = await page.evaluate(async () => {
    try {
      const res = await fetch('/dashboard/product-templates/list?offset=0&limit=100', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        if (data?.result?.items) {
          return data.result.items.map((t) => ({ id: String(t.id), name: t.title || t.name || `Template ${t.id}` }));
        }
        if (Array.isArray(data)) {
          return data.map((t) => ({ id: String(t.id), name: t.title || t.name }));
        }
      }
    } catch {}
    return null;
  });

  const final = apiTemplates?.length ? apiTemplates : templates;
  console.log(`Found ${final.length} templates`);
  return final;
}

async function getLeadConnectorStoreProducts(page) {
  console.log('Fetching Lead Connector store products...');
  await page.goto('https://www.printful.com/dashboard/store', { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(3000);

  // Find Lead Connector store
  const storeLink = page.locator('text=/Lead Connector|LeadConnector/i').first();
  if (await storeLink.isVisible({ timeout: 5000 }).catch(() => false)) {
    await storeLink.click();
    await sleep(2000);
  } else {
    // Navigate via stores list
    await page.goto('https://www.printful.com/dashboard/stores', { waitUntil: 'networkidle', timeout: 60000 });
    await sleep(3000);
    const lcStore = page.locator('a:has-text("Lead Connector"), a:has-text("LeadConnector"), [href*="lead"]').first();
    if (await lcStore.isVisible({ timeout: 5000 }).catch(() => false)) {
      await lcStore.click();
      await sleep(2000);
    }
  }

  // Go to products in store
  await page.goto('https://www.printful.com/dashboard/store/products', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await sleep(3000);

  const products = await page.evaluate(async () => {
    const results = [];
    try {
      const res = await fetch('/dashboard/store/products/list?offset=0&limit=100', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const items = data?.result?.items || data?.items || [];
        return items.map((p) => ({
          id: String(p.id || p.sync_product_id),
          name: p.name || p.title || p.external_name,
          syncProductId: p.sync_product_id || p.id,
        }));
      }
    } catch {}

    document.querySelectorAll('table tbody tr, [data-product-id], .product-row').forEach((row, i) => {
      const name = row.querySelector('td, .product-name, [class*="name"]')?.textContent?.trim();
      const id = row.getAttribute('data-product-id') || row.getAttribute('data-id') || `prod-${i}`;
      if (name) results.push({ id, name });
    });
    return results;
  });

  console.log(`Found ${products.length} store products`);
  return products;
}

async function removeStoreProduct(page, product) {
  console.log(`  Removing store product: ${product.name}`);
  try {
    const deleted = await page.evaluate(async (prodId) => {
      try {
        const res = await fetch(`/dashboard/store/products/${prodId}/delete`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        });
        return res.ok;
      } catch {
        return false;
      }
    }, product.id || product.syncProductId);

    if (deleted) return true;

    // UI fallback: navigate and delete
    await page.goto(`https://www.printful.com/dashboard/store/products`, { waitUntil: 'networkidle', timeout: 30000 });
    await sleep(2000);
    const row = page.locator(`tr:has-text("${product.name.substring(0, 30)}")`).first();
    if (await row.isVisible({ timeout: 3000 }).catch(() => false)) {
      await row.locator('button[aria-label*="More"], .dropdown-toggle, [data-testid*="menu"]').first().click().catch(() => {});
      await sleep(500);
      await page.locator('text=/Delete|Remove/i').first().click();
      await sleep(500);
      await page.locator('button:has-text("Delete"), button:has-text("Confirm"), button:has-text("Yes")').first().click();
      await sleep(2000);
      return true;
    }
    return false;
  } catch (e) {
    console.error(`  Failed to remove ${product.name}:`, e.message);
    return false;
  }
}

async function publishTemplateToStore(page, template) {
  console.log(`  Publishing template: ${template.name}`);
  try {
    // Navigate to template and add to store
    await page.goto(`https://www.printful.com/dashboard/product-templates/${template.id}`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    await sleep(2000);

    // Try "Add to store" or "Publish" button
    const addBtn = page.locator('button:has-text("Add to store"), button:has-text("Publish"), a:has-text("Add to store"), a:has-text("Publish")').first();
    if (await addBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addBtn.click();
      await sleep(2000);

      // Select Lead Connector store
      const lcOption = page.locator('text=/Lead Connector|LeadConnector/i').first();
      if (await lcOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        await lcOption.click();
        await sleep(1000);
      }

      // Continue through publish flow
      const continueBtn = page.locator('button:has-text("Continue"), button:has-text("Next"), button:has-text("Proceed")').first();
      if (await continueBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await continueBtn.click();
        await sleep(2000);
      }

      const publishBtn = page.locator('button:has-text("Publish"), button:has-text("Submit"), button:has-text("Add product")').last();
      if (await publishBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await publishBtn.click();
        await sleep(3000);
      }
      return true;
    }

    // Alternative: use product templates list with hover publish
    await page.goto('https://www.printful.com/dashboard/product-templates', { waitUntil: 'networkidle', timeout: 60000 });
    await sleep(2000);

    const templateCard = page.locator(`text="${template.name}"`).first();
    if (await templateCard.isVisible({ timeout: 3000 }).catch(() => false)) {
      await templateCard.hover();
      await sleep(500);
      const publishLink = page.locator('button:has-text("Publish"), a:has-text("Publish"), button:has-text("Add to store")').first();
      if (await publishLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await publishLink.click();
        await sleep(2000);
        await page.locator('text=/Lead Connector/i').first().click().catch(() => {});
        await sleep(1000);
        await page.locator('button:has-text("Publish"), button:has-text("Submit")').last().click().catch(() => {});
        await sleep(3000);
        return true;
      }
    }

    return false;
  } catch (e) {
    console.error(`  Failed to publish ${template.name}:`, e.message);
    return false;
  }
}

async function loginCC360(page) {
  console.log('Logging into CC360...');
  await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(3000);

  const url = page.url();
  if (url.includes('login') || url.includes('signin') || url.includes('auth')) {
    await page.fill('input[type="email"], input[name="email"]', EMAIL);
    await page.fill('input[type="password"], input[name="password"]', PASSWORD);
    await page.click('button[type="submit"], button:has-text("Sign in"), button:has-text("Log in")');
    await sleep(5000);
    await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/dashboard`, { waitUntil: 'networkidle', timeout: 60000 });
    await sleep(3000);
  }

  if (page.url().includes('login')) {
    throw new Error('CC360 login failed');
  }
  console.log('CC360 login OK');
}

async function getCC360Products(page) {
  console.log('Fetching CC360 products...');
  await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/payments/products`, { waitUntil: 'networkidle', timeout: 60000 });
  await sleep(4000);

  const products = await page.evaluate(() => {
    const results = [];
    document.querySelectorAll('table tbody tr, [class*="product-row"], .hl-table tbody tr').forEach((row) => {
      const cells = row.querySelectorAll('td');
      const name = cells[0]?.textContent?.trim() || row.querySelector('[class*="name"]')?.textContent?.trim();
      const inStore = row.textContent?.includes('Online Store') || row.querySelector('[class*="toggle"][aria-checked="true"]');
      if (name && name.length > 1) {
        results.push({ name, inOnlineStore: !!inStore });
      }
    });
    return results;
  });

  console.log(`Found ${products.length} CC360 products`);
  return products;
}

async function enableProductsInOnlineStore(page, productNames) {
  let enabled = 0;
  for (const name of productNames) {
    try {
      await page.goto(`https://app.coursecreator360.com/v2/location/${CC360_LOCATION}/payments/products`, { waitUntil: 'networkidle', timeout: 30000 });
      await sleep(2000);

      const row = page.locator(`tr:has-text("${name.substring(0, 40)}")`).first();
      if (await row.isVisible({ timeout: 3000 }).catch(() => false)) {
        await row.locator('button:has-text("Edit"), [aria-label="Edit"], .edit-btn').first().click().catch(async () => {
          await row.click();
        });
        await sleep(2000);

        const toggle = page.locator('text=/Include in Online Store|Online Store/i').locator('..').locator('input[type="checkbox"], [role="switch"]').first();
        if (await toggle.isVisible({ timeout: 3000 }).catch(() => false)) {
          const checked = await toggle.isChecked().catch(() => false);
          if (!checked) {
            await toggle.click();
            enabled++;
          }
        }

        await page.locator('button:has-text("Save"), button:has-text("Update")').first().click().catch(() => {});
        await sleep(1500);
      }
    } catch (e) {
      report.cc360.failures.push({ name, error: e.message });
    }
  }
  return enabled;
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });
  const page = await context.newPage();

  try {
    // BEFORE: Shop count
    console.log('\n=== BEFORE: Shop product count ===');
    report.shopBefore = await countShopProducts(page);
    console.log('Shop before:', JSON.stringify(report.shopBefore, null, 2));

    // Printful login and audit
    await loginPrintful(page);
    report.printful.templates = await getPrintfulTemplates(page);
    report.printful.storeProductsBefore = await getLeadConnectorStoreProducts(page);

    // Take screenshot for debugging
    await page.screenshot({ path: '/workspace/scripts/printful-store-before.png', fullPage: true });

    // Remove existing store products
    console.log('\n=== Removing old store products ===');
    for (const product of report.printful.storeProductsBefore) {
      const ok = await removeStoreProduct(page, product);
      if (ok) {
        report.printful.removed.push(product);
      } else {
        report.printful.failures.push({ action: 'remove', product, error: 'Could not remove' });
      }
      await sleep(1000);
    }

    // Publish all templates to Lead Connector store
    console.log('\n=== Publishing templates to Lead Connector store ===');
    for (const template of report.printful.templates) {
      const ok = await publishTemplateToStore(page, template);
      if (ok) {
        report.printful.published.push(template);
      } else {
        report.printful.failures.push({ action: 'publish', template, error: 'Could not publish' });
      }
      await sleep(2000);
    }

    // Verify store products after
    report.printful.storeProductsAfter = await getLeadConnectorStoreProducts(page);
    await page.screenshot({ path: '/workspace/scripts/printful-store-after.png', fullPage: true });

    // CC360 verification
    console.log('\n=== CC360 verification ===');
    await loginCC360(page);
    report.cc360.productsBefore = await getCC360Products(page);
    await page.screenshot({ path: '/workspace/scripts/cc360-products.png', fullPage: true });

    // Wait for sync propagation
    console.log('Waiting 30s for sync propagation...');
    await sleep(30000);

    report.cc360.productsAfter = await getCC360Products(page);

    // Enable products in online store
    const productNames = report.cc360.productsAfter.map((p) => p.name);
    const enabled = await enableProductsInOnlineStore(page, productNames);
    report.cc360.publishedToStore = productNames.slice(0, enabled);

    // AFTER: Shop count
    console.log('\n=== AFTER: Shop product count ===');
    await sleep(15000);
    report.shopAfter = await countShopProducts(page);
    console.log('Shop after:', JSON.stringify(report.shopAfter, null, 2));

    report.summary = {
      shopCountBefore: report.shopBefore?.count || 0,
      shopCountAfter: report.shopAfter?.count || 0,
      templatesTotal: report.printful.templates.length,
      storeProductsBefore: report.printful.storeProductsBefore.length,
      storeProductsAfter: report.printful.storeProductsAfter.length,
      removed: report.printful.removed.length,
      republished: report.printful.published.length,
      printfulFailures: report.printful.failures.length,
      cc360ProductsAfter: report.cc360.productsAfter.length,
      cc360Failures: report.cc360.failures.length,
    };

    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    console.log('\n=== SYNC REPORT ===');
    console.log(JSON.stringify(report.summary, null, 2));
    console.log(`Full report: ${REPORT_PATH}`);
  } catch (err) {
    console.error('Sync error:', err);
    report.error = err.message;
    await page.screenshot({ path: '/workspace/scripts/sync-error.png', fullPage: true }).catch(() => {});
    fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
    throw err;
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
