/**
 * Explore new CC360 page builder structure (no leadconnector iframe)
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const PAGE_ID = 'fp6deVKVqmFHxRsgyLf6';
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
  const responses = [];

  page.on('response', async (r) => {
    const u = r.url();
    if (u.includes('page/data') || u.includes('autosave') || u.includes('builder')) {
      responses.push({ url: u.slice(0, 120), status: r.status() });
    }
  });

  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${PAGE_ID}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });

  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(2000);
    const body = await page.locator('body').innerText().catch(() => '');
    const frames = page.frames();
    console.log(`[${i * 2}s] bodyLen=${body.length} frames=${frames.length} snippet=${body.slice(0, 80).replace(/\n/g, ' ')}`);

    if (body.includes('Hey there') || body.includes('Publish') || body.includes('Lawn Masters')) {
      console.log('Content loaded!');
      break;
    }
    for (const f of frames) {
      const t = await f.locator('body').innerText().catch(() => '');
      if (t.includes('Hey there') || t.includes('Publish')) {
        console.log('Found in frame:', f.url().slice(0, 100));
        break;
      }
    }
  }

  await page.screenshot({ path: path.join(OUT, 'shop-explore.png'), fullPage: true });

  const allFrames = page.frames().map(f => ({ url: f.url(), len: 0 }));
  for (const fr of page.frames()) {
    fr.locator('body').innerText().then(t => {
      const idx = allFrames.findIndex(x => x.url === fr.url());
      if (idx >= 0) allFrames[idx].len = t.length;
    }).catch(() => {});
  }
  await page.waitForTimeout(1000);

  console.log('\nFrames:');
  for (const f of page.frames()) {
    const t = await f.locator('body').innerText().catch(() => '');
    console.log(`  ${f.url().slice(0, 100)} | ${t.length} chars`);
    if (t.includes('Hey there')) console.log('    -> HAS Hey there');
  }

  console.log('\nBuilder responses:', JSON.stringify(responses.slice(-20), null, 2));

  // Try clicking Publish
  const pub = page.locator('button').filter({ hasText: /^Publish$/ }).first();
  console.log('Publish visible:', await pub.isVisible().catch(() => false));

  // Search for Hey there in page
  const hey = page.getByText('Hey there', { exact: false });
  console.log('Hey there visible:', await hey.isVisible().catch(() => false));

  fs.writeFileSync(path.join(OUT, 'shop-explore-responses.json'), JSON.stringify(responses, null, 2));
  await context.close();
}

main();
