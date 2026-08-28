/**
 * Navigate CC360 UI to find working page builder URL for shop
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const urls = [];

  page.on('framenavigated', f => urls.push({ type: 'frame', url: f.url() }));
  page.on('response', r => {
    const u = r.url();
    if (u.includes('page-builder') || u.includes('page/data') || u.includes('websites') || u.includes('funnels/builder'))
      urls.push({ type: 'resp', url: u.slice(0, 150), status: r.status() });
  });

  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
  await page.waitForTimeout(8000);

  console.log('After dashboard load, URL:', page.url());
  await page.screenshot({ path: path.join(OUT, 'nav-01-dashboard.png'), fullPage: true });

  // Try Sites menu
  for (const label of ['Sites', 'Websites', 'Website', 'Funnels']) {
    const el = page.getByRole('link', { name: new RegExp(label, 'i') }).first();
    if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('Clicking link:', label);
      await el.click();
      await page.waitForTimeout(5000);
      console.log('URL:', page.url());
      await page.screenshot({ path: path.join(OUT, `nav-02-${label}.png`), fullPage: true });
      break;
    }
  }

  // Direct v2 sites URL
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  }).catch(() => {});
  await page.waitForTimeout(8000);
  console.log('Websites URL:', page.url());
  const body = await page.locator('body').innerText();
  console.log('Body snippet:', body.slice(0, 500).replace(/\n/g, ' | '));
  await page.screenshot({ path: path.join(OUT, 'nav-03-websites.png'), fullPage: true });

  // Look for Lawn Masters Shop
  for (const text of ['Lawn Masters Shop', 'Lawn Masters', 'Shop', '3b6F2GenH1hGFORyM9Tj']) {
    const el = page.getByText(text, { exact: false }).first();
    if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('Found text:', text);
    }
  }

  // Try old location sites URL
  const altUrls = [
    `https://app.coursecreator360.com/location/${LOCATION}/funnels-websites/websites`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/sites`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/3b6F2GenH1hGFORyM9Tj`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/3b6F2GenH1hGFORyM9Tj/pages`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/page-builder/fp6deVKVqmFHxRsgyLf6?source=website`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/builder/fp6deVKVqmFHxRsgyLf6`,
    `https://page-builder.leadconnectorhq.com/location/${LOCATION}/page-builder/fp6deVKVqmFHxRsgyLf6`,
  ];

  for (const url of altUrls) {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(e => null);
    await page.waitForTimeout(5000);
    const b = await page.locator('body').innerText().catch(() => '');
    console.log(`\n${url}\n  status-ish bodyLen=${b.length} hasPublish=${b.includes('Publish')} hasHey=${b.includes('Hey there')}`);
    if (b.includes('Publish') || b.includes('Hey there') || page.frames().length > 2) {
      await page.screenshot({ path: path.join(OUT, 'nav-working-builder.png'), fullPage: true });
      console.log('  ** POSSIBLE WORKING BUILDER **');
      console.log('  Frames:', page.frames().map(f => f.url().slice(0, 100)));
    }
  }

  fs.writeFileSync(path.join(OUT, 'nav-urls.json'), JSON.stringify(urls.slice(-100), null, 2));
  await context.close();
}

main();
