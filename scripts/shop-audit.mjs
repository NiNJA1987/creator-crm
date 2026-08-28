#!/usr/bin/env node
/**
 * Full shop audit - count all products across pagination
 */
import { chromium } from 'playwright';

const SHOP_URL = 'https://lawnmastersacademy.com/shop';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();

await page.goto(SHOP_URL, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(4000);

const allProducts = [];
let pageNum = 1;

while (true) {
  const batch = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.hl-product-list-item')];
    return items.map((item) => {
      const name = item.querySelector('.hl-product-list-product-name')?.textContent?.trim();
      const price = item.querySelector('.hl-product-list-product-price')?.textContent?.trim();
      const href = item.closest('a')?.href || item.querySelector('a')?.href;
      const img = item.querySelector('img')?.src;
      return { name, price, href, img };
    }).filter(p => p.name);
  });

  allProducts.push(...batch);
  console.log(`Page ${pageNum}: ${batch.length} products`);

  const nextBtn = page.locator('.ec-pagination-btn:has-text("Next"), button:has-text("Next")').last();
  const isDisabled = await nextBtn.isDisabled().catch(() => true);
  if (isDisabled || batch.length === 0) break;

  await nextBtn.click();
  await page.waitForTimeout(3000);
  pageNum++;
  if (pageNum > 20) break;
}

const countText = await page.evaluate(() => {
  return document.querySelector('.products-count, .ec-mobile-product-count')?.textContent?.trim();
});

// Dedupe by href
const unique = [...new Map(allProducts.map(p => [p.href || p.name, p])).values()];

const report = {
  countText,
  totalUnique: unique.length,
  totalScraped: allProducts.length,
  pages: pageNum,
  products: unique,
};

console.log(JSON.stringify(report, null, 2));
import fs from 'fs';
fs.writeFileSync('/workspace/scripts/shop-audit.json', JSON.stringify(report, null, 2));

await browser.close();
