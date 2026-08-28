/**
 * CC360 UI removal — strip LLC/DBA/address via page builder text edits + publish
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SITE = '4iC90PgvD052KRnGi3oP';
const SHOP = '3b6F2GenH1hGFORyM9Tj';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

const PRIORITY_IDS = {
  'Footer': 'uxuLQw31bx6ixYckI7bH',
  'Nav Bars': 'VQzDCttfhV8pH9iRJxUq',
  'Privacy Policy': 'JdFTwR262qeRr2ZvSULr',
  'Terms': 'cuAerpt7o2AJ5LOh8PLF',
  'Shop Home': 'EN26pMYlmS5gZvobl4j5',
  'Shop Products': 'fp6deVKVqmFHxRsgyLf6',
  'Shop Cart': 'CcXWPgKyWTTHBMY6mDzZ',
};
const OPTIN_FORM_ID = 'HnR1XZfT0R2UDhJPcQiH';

const SEARCH_REPLACE = [
  ['Small Ideas LLC DBA Lawn Masters Academy', ''],
  ['Small Ideas LLC DBA', ''],
  ['Small Ideas LLC', ''],
  ['1762 N 280 W, Orem, UT 84057', ''],
  ['1762 N 280 W', ''],
  ['Mailing address: 1762 N 280 W, Orem, UT 84057', ''],
  ['Mailing address:', ''],
  ['operated by Small Ideas LLC (EIN 03-0508894)', ''],
  ['Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894).', ''],
  ['Operated by Small Ideas LLC (EIN 03-0508894).', ''],
  ['EIN 03-0508894', ''],
  ['DBA Lawn Masters Academy', 'Lawn Masters Academy'],
];

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function frame(page) {
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 50) return f;
  }
  return null;
}

async function open(page, id) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${id}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  }).catch(() => {});
  return frame(page);
}

async function replaceInAllFrames(page, search, replace) {
  let hit = false;
  for (const fr of page.frames()) {
    const ok = await fr.evaluate(({ search, replace }) => {
      let found = false;
      for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, .ProseMirror, textarea')) {
        const cur = ed.innerText || ed.textContent || ed.value || '';
        if (!cur.includes(search)) continue;
        ed.focus();
        const val = replace === '' ? cur.replace(search, '').replace(/\n\s*\n/g, '\n').trim() : cur.split(search).join(replace);
        if (ed.tagName === 'TEXTAREA') ed.value = val;
        else ed.innerHTML = val.split('\n').filter(l => l.trim()).map(l => `<p>${l}</p>`).join('') || '<p><br></p>';
        ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        found = true;
      }
      // Also check preview canvas text nodes
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        if (n.textContent?.includes(search)) {
          n.textContent = replace === '' ? n.textContent.replace(search, '').trim() : n.textContent.split(search).join(replace);
          found = true;
        }
      }
      return found;
    }, { search, replace });
    if (ok) hit = true;
  }
  if (hit) await page.waitForTimeout(2000);
  return hit;
}

async function clickAndReplace(page, fr, search, replace) {
  const el = fr.getByText(search, { exact: false }).first();
  if (!await el.isVisible({ timeout: 5000 }).catch(() => false)) return false;
  await el.click({ force: true });
  await page.waitForTimeout(1000);
  await el.dblclick({ force: true }).catch(() => {});
  await page.waitForTimeout(1000);
  return replaceInAllFrames(page, search, replace);
}

async function stripPage(page, pageId, label) {
  log(`\n--- ${label} (${pageId}) ---`);
  const fr = await open(page, pageId);
  if (!fr) { log('No builder frame'); return false; }

  const body = await fr.locator('body').innerText();
  fs.writeFileSync(path.join(OUT, `strip-${label.replace(/\s/g,'')}-before.txt`), body);

  let changes = 0;
  for (const [search, replace] of SEARCH_REPLACE) {
    if (!body.includes(search.slice(0, Math.min(10, search.length))) && !body.includes(search)) {
      // try partial for address
      if (search.includes('1762') && !body.includes('1762')) continue;
      if (search.includes('Small Ideas') && !/Small Ideas/i.test(body)) continue;
      continue;
    }
    const viaClick = await clickAndReplace(page, fr, search, replace);
    const viaFrames = viaClick || await replaceInAllFrames(page, search, replace);
    if (viaFrames) { log(`Removed/replaced: ${search.slice(0, 40)}`); changes++; }
  }

  // Re-read and retry if LLC/address still in preview iframe
  const preview = page.frames().find(f => f.url().includes('page-builder') || f.name()?.includes('preview'));
  for (const f of [fr, preview, ...page.frames()]) {
    if (!f) continue;
    const t = await f.locator('body').innerText().catch(() => '');
    if (/Small Ideas|1762 N 280/i.test(t)) {
      for (const [search, replace] of SEARCH_REPLACE) {
        await replaceInAllFrames(page, search, replace);
      }
    }
  }

  await page.waitForTimeout(3000);
  return publish(page, fr, pageId);
}

async function publish(page, fr, pageId) {
  const pub = fr.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 10000 }).catch(() => false)) { log('No publish btn'); return false; }
  await pub.click();
  await page.waitForTimeout(3000);
  for (const f of page.frames()) {
    for (const t of ['Publish', 'Confirm', 'Yes', 'Update']) {
      const b = f.locator('button').filter({ hasText: new RegExp(`^${t}$`) }).last();
      if (await b.isVisible({ timeout: 2000 }).catch(() => false)) {
        await b.click();
        await page.waitForTimeout(10000);
        log(`Published ${pageId}`);
        return true;
      }
    }
  }
  return true;
}

async function mapAndStripSite(page, siteId, prefix) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, {
    waitUntil: 'domcontentloaded', timeout: 90000,
  });
  await page.waitForTimeout(4000);
  const names = await page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map(s => s.trim());
    const out = [];
    for (let i = 0; i < lines.length; i++) if (lines[i] === 'Edit' && i > 0) out.push(lines[i - 1]);
    return out;
  });
  const results = {};
  const edits = page.locator('text=Edit');
  const n = await edits.count();
  log(`${prefix}: ${n} pages`);
  for (let i = 0; i < n; i++) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, {
      waitUntil: 'domcontentloaded', timeout: 90000,
    });
    await page.waitForTimeout(2500);
    await edits.nth(i).scrollIntoViewIfNeeded();
    await edits.nth(i).click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    const name = names[i] || `page${i}`;
    if (!id) continue;
    const fr = await frame(page);
    if (!fr) continue;
    const body = await fr.locator('body').innerText();
    if (!/Small Ideas|1762 N 280|DBA|EIN 03/i.test(body)) {
      // still strip globals/footer/nav on all pages
      if (!/nav bars|footer|contact|book|privacy|terms|main|home|opt/i.test(name)) continue;
    }
    for (const [search, replace] of SEARCH_REPLACE) {
      if (body.includes(search) || (search.includes('1762') && body.includes('1762')) || (search.includes('Small') && /Small Ideas/i.test(body))) {
        await clickAndReplace(page, fr, search, replace);
        await replaceInAllFrames(page, search, replace);
      }
    }
    results[`${prefix}_${name}`] = await publish(page, fr, id);
  }
  return results;
}

async function patchForm(page) {
  log('\n--- Form ---');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/${OPTIN_FORM_ID}`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
  await page.waitForTimeout(5000);
  if ((await page.locator('body').innerText()).includes('Sign into your account')) return false;

  for (const label of ['Opt in to Receive', 'Opt in to receive', 'T & C', 'terms_and_conditions', 'SMS']) {
    const field = page.locator(`text=${label}`).first();
    if (await field.isVisible({ timeout: 2000 }).catch(() => false)) {
      await field.click();
      await page.waitForTimeout(1500);
      break;
    }
  }

  const clean = `I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders at the phone number provided. The academy is not yet launched; these messages do not include course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out. See our Privacy Policy (https://lawnmastersacademy.com/privacy-policy) and Terms & Conditions (https://lawnmastersacademy.com/terms-and-conditions).`;

  for (const sel of ['textarea', '[contenteditable="true"]']) {
    const eds = page.locator(sel);
    for (let i = 0; i < await eds.count(); i++) {
      const t = await eds.nth(i).innerText().catch(() => '');
      if (/STOP|consent|Privacy|SMS|Small Ideas|1762|operated by/i.test(t)) {
        await eds.nth(i).click();
        await page.keyboard.press('Control+a');
        await page.keyboard.type(clean, { delay: 1 });
        log('Form disclosure cleaned');
        break;
      }
    }
  }

  for (const btn of ['Save', 'Update']) {
    const b = page.locator('button').filter({ hasText: new RegExp(`^${btn}$`) }).first();
    if (await b.isVisible({ timeout: 3000 }).catch(() => false)) {
      await b.click();
      await page.waitForTimeout(5000);
      return true;
    }
  }
  return false;
}

async function verifyLive() {
  const pages = {
    home: 'https://lawnmastersacademy.com/',
    optin: 'https://lawnmastersacademy.com/optin',
    privacy: 'https://lawnmastersacademy.com/privacy-policy',
    terms: 'https://lawnmastersacademy.com/terms-and-conditions',
    contact: 'https://lawnmastersacademy.com/contact',
    book: 'https://lawnmastersacademy.com/book-a-call',
    shop: 'https://lawnmastersacademy.com/shop',
  };
  const r = {};
  for (const [name, url] of Object.entries(pages)) {
    const h = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } }).then(x => x.text()).catch(() => '');
    const fail = [];
    if (/Small Ideas|DBA Lawn Masters Academy/i.test(h)) fail.push('Small Ideas/DBA');
    if (/1762 N 280|84057/i.test(h)) fail.push('street address');
    r[name] = { url, status: fail.length ? 'FAIL' : 'PASS', fail };
  }
  fs.writeFileSync('/workspace/verification-llc-removal.json', JSON.stringify(r, null, 2));
  return r;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const results = {};

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');
    log('Session OK');

    // Priority pages first
    for (const [label, id] of Object.entries(PRIORITY_IDS)) {
      results[label] = await stripPage(page, id, label);
    }

    results.skeleton = await mapAndStripSite(page, SITE, 'skel');
    results.shop = await mapAndStripSite(page, SHOP, 'shop');

    // Opt-in funnel
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByText('Sites', { exact: true }).first().click();
    await page.waitForTimeout(1500);
    await page.getByText('Funnels', { exact: true }).first().click();
    await page.waitForTimeout(4000);
    await page.locator('input[placeholder*="Search" i]').first().fill('Opt In').catch(() => {});
    await page.waitForTimeout(2000);
    await page.locator('text=Opt In Funnel').first().click();
    await page.waitForTimeout(5000);
    await page.locator('text=Edit').first().click();
    await page.waitForTimeout(12000);
    const optinId = page.url().match(/page-builder\/([^?]+)/)?.[1];
    if (optinId) results.optinFunnel = await stripPage(page, optinId, 'Opt In Funnel');

    results.form = await patchForm(page);

    log('Waiting 90s CDN...');
    await page.waitForTimeout(90000);
    results.verify = await verifyLive();
  } catch (e) {
    log('ERROR: ' + e.message);
    results.error = e.message;
  } finally {
    fs.writeFileSync(path.join(OUT, 'llc-ui-removal-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'llc-ui-removal-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== VERIFY ===');
  if (results.verify) for (const [k, v] of Object.entries(results.verify)) console.log(`${k}: ${v.status}${v.fail?.length ? ' (' + v.fail.join(', ') + ')' : ''}`);
}

main();
