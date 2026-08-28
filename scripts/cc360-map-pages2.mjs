import { chromium } from 'playwright';
import fs from 'fs';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy2';
const SITE_ID = '4iC90PgvD052KRnGi3oP';

const context = await chromium.launchPersistentContext(PROFILE, {
  headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const page = context.pages()[0] || await context.newPage();

await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(5000);

// Extract page rows with Edit buttons via evaluate
const pages = await page.evaluate(() => {
  const results = [];
  const allText = document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean);
  for (let i = 0; i < allText.length; i++) {
    if (allText[i] === 'Edit' && i > 0) {
      results.push({ name: allText[i-1], index: i });
    }
  }
  return results;
});
console.log('Pages with Edit:', JSON.stringify(pages, null, 2));

// Click each Edit and capture page builder URL
const pageMap = {};
for (const p of pages.filter(x => /Privacy|Terms|Opt|Footer|Contact/i.test(x.name))) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  
  const editButtons = page.locator('button:has-text("Edit"), a:has-text("Edit"), span:has-text("Edit")');
  const count = await editButtons.count();
  
  // Find index of page name
  const idx = pages.findIndex(x => x.name === p.name);
  if (idx >= 0 && idx < count) {
    await editButtons.nth(idx).click();
    await page.waitForTimeout(10000);
    const url = page.url();
    const id = url.match(/page-builder\/([^?]+)/)?.[1];
    pageMap[p.name] = { id, url };
    console.log(p.name, '->', id);
    
    const frame = page.frames().find(f => f.url().includes('page-builder.leadconnectorhq.com'));
    if (frame) {
      const t = await frame.locator('body').innerText();
      const liveUrl = t.match(/https:\/\/lawnmastersacademy\.com\/[^\s•]+/)?.[0];
      pageMap[p.name].liveUrl = liveUrl;
      pageMap[p.name].preview = t.slice(0, 200);
    }
  }
}

fs.writeFileSync('/workspace/screenshots/page-map.json', JSON.stringify(pageMap, null, 2));
console.log(JSON.stringify(pageMap, null, 2));
await context.close();
