/**
 * Fetch shop page data via authenticated Playwright request context
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SHOP_PAGES = {
  'Products List': 'fp6deVKVqmFHxRsgyLf6',
  Home: 'EN26pMYlmS5gZvobl4j5',
  Cart: 'CcXWPgKyWTTHBMY6mDzZ',
};

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function main() {
  rmLock();
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: true, channel: 'chrome', args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();

  // Warm up session on app domain
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
  await page.waitForTimeout(5000);

  const cookies = await context.cookies();
  console.log('Cookies:', cookies.map(c => c.name).join(', '));

  for (const [label, pageId] of Object.entries(SHOP_PAGES)) {
    const url = `https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${pageId}`;
    const resp = await page.request.get(url);
    console.log(`${label} GET ${resp.status()}`);
    if (resp.ok()) {
      const data = await resp.json();
      fs.writeFileSync(path.join('/workspace/screenshots', `shop-${pageId}-data.json`), JSON.stringify(data, null, 2));
      const s = JSON.stringify(data);
      console.log(`  Hey there: ${s.includes('Hey there')}`);
      console.log(`  Our Products: ${s.includes('Our Products')}`);
      console.log(`  My Store: ${s.includes('My Store')}`);
      console.log(`  nav white: ${s.includes('background-color:var(--white)')}`);
    } else {
      console.log('  body:', (await resp.text()).slice(0, 200));
    }
  }

  await context.close();
}

main();
