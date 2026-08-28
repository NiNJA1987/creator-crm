#!/usr/bin/env node
/** Fix Product details Printful/CC360 embed duplication — remove featured-product, keep store-product-detail. */
import { chromium } from 'playwright';
import fs from 'fs';

const PAGES_URL =
  'https://app.coursecreator360.com/v2/location/alOLqcX9l96UBB4cGfjF/funnels-websites/stores/3b6F2GenH1hGFORyM9Tj/pages';
const SS = '/opt/cursor/artifacts/screenshots';
const PDP_LIVE =
  'https://lawnmastersacademy.com/product-details/product/6903a6f97e8ace0e3a2bbb34';
const REMOVE_IDS = ['featured-product-E6J0v1TRn9', 'featured-product-haCMN050Hz'];
const KEEP_ID = 'store-product-detail-h2blfqkGSM';

const report = { steps: [], before: null, afterEdit: null, after: null, live: null, failures: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getProductFrame(page) {
  for (const f of page.frames()) {
    const n = await f
      .locator('[id^="featured-product"], [id^="store-product-detail"]')
      .count()
      .catch(() => 0);
    if (n > 0) return f;
  }
  return null;
}

async function inventory(frame) {
  return frame.evaluate(() => {
    const ids = [
      ...document.querySelectorAll('[id^="featured-product"], [id^="store-product-detail"]'),
    ]
      .map((el) => el.id)
      .filter(Boolean);
    const carts = [...document.querySelectorAll('button, a, span')].filter((el) =>
      /add to cart/i.test(el.textContent || '')
    ).length;
    return { ids: [...new Set(ids)], carts };
  });
}

async function openProductDetails(page) {
  await page.goto(PAGES_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(6000);
  const xpath =
    '//*[normalize-space()="Product details"]/ancestor::*[.//button[contains(.,"Edit")]][1]//button[contains(.,"Edit")]';
  const edit = page.locator(`xpath=${xpath}`).first();
  if (await edit.isVisible({ timeout: 8000 }).catch(() => false)) {
    await edit.click();
    report.steps.push('Opened Product details via xpath');
  } else {
    await page.locator('button:has-text("Edit")').nth(1).click();
    report.steps.push('Opened Product details via Edit nth(1)');
  }
  await sleep(20000);
}

async function clickPublish(page) {
  // Prefer DOM click
  const info = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .map((b) => {
        const r = b.getBoundingClientRect();
        return { text: b.textContent?.trim(), x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
      })
      .filter((b) => b.text === 'Publish' && b.w > 0)
  );
  report.steps.push('Publish candidates: ' + JSON.stringify(info));
  if (info.length) {
    await page.mouse.click(info[0].x, info[0].y);
  } else {
    // Top-right Publish on 1920 viewport
    await page.mouse.click(1840, 48);
  }
  await sleep(2500);
  const confirm = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => b.textContent?.trim() === 'Publish')
      .map((b) => {
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
      })
  );
  if (confirm.length > 1) {
    const b = confirm[confirm.length - 1];
    await page.mouse.click(b.x, b.y);
  } else if (confirm.length === 1) {
    await page.mouse.click(confirm[0].x, confirm[0].y);
  }
  await sleep(12000);
  report.steps.push('Publish flow completed');
}

const browser = await chromium.launchPersistentContext('/tmp/chrome-lma-profile2', {
  headless: true,
  channel: 'chrome',
  args: ['--no-sandbox'],
  viewport: { width: 1920, height: 1080 },
});
const page = browser.pages()[0] || (await browser.newPage());

try {
  await openProductDetails(page);
  await page.screenshot({ path: `${SS}/pdp-plugin-before.png`, fullPage: true });

  let frame = await getProductFrame(page);
  if (!frame) throw new Error('Product editor frame not found');

  report.before = await inventory(frame);
  report.steps.push('Before: ' + JSON.stringify(report.before));

  for (const id of REMOVE_IDS) {
    if (!(await frame.locator(`#${id}`).count())) {
      report.steps.push(`${id} absent`);
      continue;
    }
    await frame.locator(`#${id}`).click({ force: true, timeout: 5000 });
    await sleep(600);
    const trash = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[aria-label],[title],button,svg')];
      for (const el of nodes) {
        const label =
          (el.getAttribute('aria-label') || '') +
          (el.getAttribute('title') || '') +
          (el.getAttribute('data-tooltip') || '');
        if (/delete|trash|remove/i.test(label)) {
          (el.closest('button') || el).dispatchEvent(new MouseEvent('click', { bubbles: true }));
          return label.slice(0, 60);
        }
      }
      return null;
    });
    if (trash) report.steps.push(`Trash ${id}: ${trash}`);
    else {
      await page.keyboard.press('Delete');
      report.steps.push(`Delete key ${id}`);
    }
    await sleep(1200);
    if (await frame.locator(`#${id}`).count()) {
      await frame.evaluate((rid) => document.getElementById(rid)?.remove(), id);
      report.steps.push(`DOM removed ${id}`);
    }
  }

  report.afterEdit = await inventory(frame);
  report.steps.push('Keep present: ' + (await frame.locator(`#${KEEP_ID}`).count()));
  await page.screenshot({ path: `${SS}/pdp-plugin-after-delete.png`, fullPage: true });

  await clickPublish(page);
  await page.screenshot({ path: `${SS}/pdp-plugin-after-publish.png`, fullPage: true });

  await openProductDetails(page);
  frame = await getProductFrame(page);
  if (frame) report.after = await inventory(frame);

  await page.goto(PDP_LIVE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  report.live = await page.evaluate(() => ({
    carts: [...document.querySelectorAll('button, a')].filter((el) =>
      /add to cart/i.test(el.textContent || '')
    ).length,
    featured: document.querySelectorAll('.c-featured-product, [id^="featured-product"]').length,
    store: document.querySelectorAll('.c-store-product-detail, [id^="store-product-detail"]').length,
    titleHits: (document.body.innerText.match(/LMA Short-sleeve/g) || []).length,
  }));
  await page.screenshot({ path: `${SS}/live-pdp-after-plugin-fix.png`, fullPage: true });

  fs.writeFileSync('/tmp/printful-plugin-fix-report.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (e) {
  report.error = e.message;
  fs.writeFileSync('/tmp/printful-plugin-fix-report.json', JSON.stringify(report, null, 2));
  await page.screenshot({ path: `${SS}/printful-plugin-error.png`, fullPage: true }).catch(() => {});
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
