import { chromium } from 'playwright';
import fs from 'fs';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SITE_ID = '4iC90PgvD052KRnGi3oP';

async function getFrame(page) {
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(1000);
    const frame = page.frames().find(f => f.url().includes('page-builder.leadconnectorhq.com'));
    if (frame) {
      const t = await frame.locator('body').innerText().catch(() => '');
      if (t.length > 50) return frame;
    }
  }
  return null;
}

async function openPageEditor(page, pageName) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.locator(`text=${pageName}`).first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);

  const clicked = await page.evaluate((pageName) => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      if (walker.currentNode.textContent?.trim() === pageName) {
        let el = walker.currentNode.parentElement;
        for (let i = 0; i < 8 && el; i++) {
          const edit = [...el.querySelectorAll('button, a, span, div')].find(e => e.textContent?.trim() === 'Edit');
          if (edit) { edit.click(); return true; }
          el = el.parentElement;
        }
      }
    }
    return false;
  }, pageName);

  if (!clicked) return null;
  await page.waitForTimeout(8000);
  const url = page.url();
  const id = url.match(/page-builder\/([^?]+)/)?.[1];
  return { id, url };
}

const context = await chromium.launchPersistentContext(PROFILE, {
  headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const page = context.pages()[0] || await context.newPage();

const pageMap = {};
for (const name of ['Privacy Policy', 'Terms and Conditions', 'Contact', 'Footer']) {
  const result = await openPageEditor(page, name);
  if (result) {
    pageMap[name] = result;
    console.log(name, '->', result.id, result.url);
    const frame = await getFrame(page);
    if (frame) {
      const text = await frame.locator('body').innerText();
      const urlMatch = text.match(/https:\/\/lawnmastersacademy\.com\/[^\s•]+/);
      console.log('  Live URL:', urlMatch?.[0]);
    }
    await page.goBack().catch(() => {});
    await page.waitForTimeout(2000);
  } else {
    console.log('FAILED:', name);
  }
}

// Find Opt In Funnel
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels/list`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
const search = page.locator('input[placeholder*="Search" i]').first();
if (await search.isVisible().catch(() => false)) {
  await search.fill('Opt In');
  await page.waitForTimeout(2000);
}
const optInVisible = await page.locator('text=Opt In Funnel').isVisible().catch(() => false);
console.log('Opt In Funnel visible:', optInVisible);
if (optInVisible) {
  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(5000);
  console.log('Funnel URL:', page.url());
  const funnelText = await page.locator('body').innerText();
  fs.writeFileSync('/workspace/screenshots/optin-funnel-steps.txt', funnelText);
  console.log(funnelText.slice(0, 2000));
}

fs.writeFileSync('/workspace/screenshots/page-map.json', JSON.stringify(pageMap, null, 2));
await context.close();
