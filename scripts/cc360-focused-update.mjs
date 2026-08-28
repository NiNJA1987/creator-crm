import { chromium } from 'playwright';
import fs from 'fs';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';

const SHOP = {
  Home: 'EN26pMYlmS5gZvobl4j5',
  'Products List': 'fp6deVKVqmFHxRsgyLf6',
  Cart: 'CcXWPgKyWTTHBMY6mDzZ',
  Checkout: 'G5NHfIxyld2G3FLrMZV2',
  'Contact Us': 'rh3ziaGBAf91EhAmtTKh',
};
const PRIVACY = 'JdFTwR262qeRr2ZvSULr';
const TERMS = 'cuAerpt7o2AJ5LOh8PLF';

async function frame(page) {
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 50) return f;
  }
  return null;
}

async function patch(page, pageId, patches) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(12000);
  const f = await frame(page);
  if (!f) { console.log('NO FRAME', pageId); return false; }
  const body = await f.locator('body').innerText();
  for (const [search, replace] of patches) {
    if (!body.includes(search.slice(0, 8)) && search !== 'APPEND') continue;
    const el = f.getByText(search.slice(0, 20), { exact: false }).first();
    if (await el.isVisible({ timeout: 3000 }).catch(() => false)) {
      await el.click({ force: true });
      await page.waitForTimeout(1000);
    }
    for (const fr of page.frames()) {
      await fr.evaluate(({ search, replace }) => {
        for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, .ProseMirror, textarea')) {
          const cur = ed.innerText || ed.textContent || ed.value || '';
          if (search !== 'APPEND' && !cur.includes(search.slice(0, 10))) continue;
          ed.focus();
          const val = search === 'APPEND' ? replace : cur.split(search).join(replace);
          if (ed.tagName === 'TEXTAREA') ed.value = val; else ed.innerHTML = val.split('\n').map(l=>`<p>${l}</p>`).join('');
          ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
          return;
        }
      }, { search, replace });
    }
    await page.waitForTimeout(2500);
    console.log('Patched', pageId, search.slice(0, 25));
  }
  const pub = f.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (await pub.isVisible({ timeout: 5000 }).catch(() => false)) {
    await pub.click(); await page.waitForTimeout(3000);
    for (const fr of page.frames()) {
      const b = fr.locator('button').filter({ hasText: /^(Publish|Confirm|Yes)$/ }).last();
      if (await b.isVisible({ timeout: 2000 }).catch(() => false)) { await b.click(); await page.waitForTimeout(8000); break; }
    }
  }
  return true;
}

const SMS_PRIV = `<h2>SMS / Text Messaging</h2><p>No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.</p><p>Small Ideas LLC DBA Lawn Masters Academy. 1762 N 280 W, Orem, UT 84057. Waiting list / launch updates only — academy not yet launched.</p>`;
const SMS_TERMS = `<h2>SMS Messaging Terms</h2><p>Small Ideas LLC DBA Lawn Masters Academy — waiting list updates, launch announcements (when available), coaching inquiry follow-ups, shop cart reminders. Academy not yet launched. Text STOP to opt-out. Text HELP for help. Carriers are not liable for delayed or undelivered messages. Age 18+.</p>`;
const OPTIN = `I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. Academy not yet launched; no course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out. Operated by Small Ideas LLC (EIN 03-0508894). Privacy: https://lawnmastersacademy.com/privacy-policy Terms: https://lawnmastersacademy.com/terms-and-conditions`;

const ctx = await chromium.launchPersistentContext(PROFILE, { headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 }, args: ['--no-sandbox'] });
const page = ctx.pages()[0] || await ctx.newPage();
const r = {};

r.privacy = await patch(page, PRIVACY, [
  ['Site Skeleton', 'Lawn Masters Academy'],
  ['9/06/2023', 'August 2026'],
  ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
  ['APPEND', SMS_PRIV],
]);
r.terms = await patch(page, TERMS, [
  ['Site Skeleton', 'Lawn Masters Academy'],
  ['APPEND', SMS_TERMS],
]);
for (const [name, id] of Object.entries(SHOP)) {
  r['shop_' + name] = await patch(page, id, [
    ['My Store', 'Lawn Masters Academy'],
    ['Hey there', 'Welcome to Lawn Masters Academy'],
    ['Site Skeleton', 'Lawn Masters Academy'],
    ['2023', '2026'],
  ]);
}

// Opt-in funnel
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.getByText('Sites', { exact: true }).first().click(); await page.waitForTimeout(1500);
await page.getByText('Funnels', { exact: true }).first().click(); await page.waitForTimeout(4000);
await page.locator('input[placeholder*="Search" i]').first().fill('Opt In').catch(()=>{});
await page.waitForTimeout(2000);
await page.locator('text=Opt In Funnel').first().click(); await page.waitForTimeout(5000);
await page.locator('text=Edit').first().click(); await page.waitForTimeout(12000);
const optId = page.url().match(/page-builder\/([^?]+)/)?.[1];
if (optId) r.optin = await patch(page, optId, [
  ['Reply STOP', OPTIN],
  ['Your Privacy is our priority', ''],
  ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
]);

// Skeleton globals - open site pages and find Nav Bars / Footer IDs
await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/4iC90PgvD052KRnGi3oP/pages`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
for (const name of ['Nav Bars', 'Footer', 'Privacy Policy', 'Terms and Conditions', 'Contact', 'Book A Call']) {
  const idx = (await page.locator('body').innerText()).split('\n').map(s=>s.trim()).indexOf(name);
  if (idx < 0) continue;
  const editIdx = [...(await page.locator('body').innerText()).split('\n').map(s=>s.trim())].reduce((acc, v, i) => (v === 'Edit' ? [...acc, i] : acc), []);
  // simpler: click text then edit in same row
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/4iC90PgvD052KRnGi3oP/pages`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  const clicked = await page.evaluate((name) => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      if (w.currentNode.textContent?.trim() === name) {
        let el = w.currentNode.parentElement;
        for (let d = 0; d < 8 && el; d++) {
          const btn = [...el.querySelectorAll('*')].find(e => e.textContent?.trim() === 'Edit');
          if (btn) { btn.click(); return true; }
          el = el.parentElement;
        }
      }
    }
    return false;
  }, name);
  if (!clicked) continue;
  await page.waitForTimeout(10000);
  const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
  if (id) r[name] = await patch(page, id, [
    ['Site Skeleton', 'Lawn Masters Academy'],
    ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
  ]);
}

await page.waitForTimeout(45000);
fs.writeFileSync('/workspace/screenshots/focused-results.json', JSON.stringify(r, null, 2));
await ctx.close();
console.log(JSON.stringify(r, null, 2));
