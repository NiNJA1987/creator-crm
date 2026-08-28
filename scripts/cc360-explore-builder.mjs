import { chromium } from 'playwright';
import fs from 'fs';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const TERMS_ID = 'cuAerpt7o2AJ5LOh8PLF';

const context = await chromium.launchPersistentContext('/tmp/chrome-profile-copy', {
  headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
  args: ['--no-sandbox'],
});
const page = context.pages()[0] || await context.newPage();

await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${TERMS_ID}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });

let f;
for (let i = 0; i < 30; i++) {
  await page.waitForTimeout(1000);
  f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
  if (f && (await f.locator('body').innerText()).length > 100) break;
}

// Click FTFM text
await f.getByText('FTFM', { exact: false }).first().click({ force: true });
await page.waitForTimeout(3000);

// Log all inputs across all frames
for (const fr of page.frames()) {
  const inputs = await fr.locator('textarea, input, [contenteditable="true"], .ql-editor, .ProseMirror').all();
  console.log('Frame', fr.url().slice(0, 80), 'inputs:', inputs.length);
  for (let i = 0; i < Math.min(inputs.length, 5); i++) {
    const tag = await inputs[i].evaluate(el => ({ tag: el.tagName, class: el.className?.slice?.(0,60), ce: el.contentEditable, ph: el.placeholder }));
    console.log(' ', i, tag);
  }
}

// Try sidebar in parent frames
const sidebarText = await page.locator('[contenteditable="true"], .ql-editor, textarea').allTextContents();
console.log('Parent editables:', sidebarText.length);

// Save iframe HTML snippet
const html = await f.content();
fs.writeFileSync('/workspace/screenshots/builder-iframe.html', html.slice(0, 200000));
console.log('HTML saved', html.length);

// Try double-click FTFM and type
await f.getByText('FTFM').first().dblclick({ force: true });
await page.waitForTimeout(2000);
await page.keyboard.press('Control+a');
await page.keyboard.type('LMA test replacement');
await page.waitForTimeout(2000);

await page.screenshot({ path: '/workspace/screenshots/builder-edit-test.png', fullPage: true });
await context.close();
