/**
 * CC360 editor with proper contenteditable + autosave wait + publish
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

const SITE_SKELETON = '4iC90PgvD052KRnGi3oP';
const SHOP_SITE = '3b6F2GenH1hGFORyM9Tj';
const TERMS_ID = 'cuAerpt7o2AJ5LOh8PLF';
const PRIVACY_ID = 'JdFTwR262qeRr2ZvSULr';

async function ctx() {
  return chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

async function frame(page) {
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 100) return f;
  }
  return null;
}

async function open(page, id) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${id}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return frame(page);
}

async function waitAutosave(page, pageId, timeout = 15000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeout);
    const handler = (req) => {
      if (req.url().includes(`autosave/${pageId}`) && req.method() === 'POST') {
        clearTimeout(timer);
        page.off('request', handler);
        resolve(true);
      }
    };
    page.on('request', handler);
  });
}

async function setContentEditable(page, fr, searchText, newText) {
  // Click canvas text
  const el = fr.getByText(searchText, { exact: false }).first();
  if (!await el.isVisible({ timeout: 8000 }).catch(() => false)) return false;

  await el.click({ force: true });
  await page.waitForTimeout(1500);
  await el.dblclick({ force: true });
  await page.waitForTimeout(1500);

  // Find editor in any frame and set with input events
  for (const f of page.frames()) {
    const edited = await f.evaluate(({ searchText, newText }) => {
      const editables = [...document.querySelectorAll('[contenteditable="true"], .ql-editor, .ProseMirror, textarea')];
      for (const ed of editables) {
        const rect = ed.getBoundingClientRect();
        if (rect.width < 30) continue;
        const cur = ed.innerText || ed.textContent || ed.value || '';
        if (cur.includes(searchText.slice(0, 15)) || searchText === 'FTFM' && cur.includes('FTFM')) {
          ed.focus();
          if (ed.tagName === 'TEXTAREA' || ed.tagName === 'INPUT') {
            ed.value = cur.replace(/FTFM/g, 'LMA').replace(/2023/g, '2026').includes(searchText.slice(0,10)) ? newText : cur.replace(/FTFM/g,'LMA').replace(/2023 Lawn Masters Academy/g,'© 2026 Lawn Masters Academy').replace(/9\/06\/2023/g,'August 2026');
            ed.dispatchEvent(new Event('input', { bubbles: true }));
            ed.dispatchEvent(new Event('change', { bubbles: true }));
          } else {
            const updated = searchText === 'FTFM' ? cur.replace(/FTFM/g, 'LMA') :
              searchText.includes('Upon purchasing') ? newText :
              searchText.includes('2023') ? cur.replace(/© 2023|2023 Lawn Masters Academy/g, '© 2026 Lawn Masters Academy') :
              searchText.includes('9/06') ? cur.replace(/9\/06\/2023/g, 'August 2026') :
              searchText.includes('support@') ? newText :
              searchText.includes('My Store') ? cur.replace(/My Store/g, 'Lawn Masters Academy') :
              searchText.includes('Hey there') ? cur.replace(/Hey there[^!]*!/g, 'Welcome to Lawn Masters Academy') :
              searchText.includes('Site Skeleton') ? cur.replace(/Site Skeleton/g, 'Lawn Masters Academy') :
              searchText.includes('Reply STOP') ? newText :
              searchText.includes('Your Privacy') ? newText : newText;
            ed.innerHTML = updated.split('\n').map(l => `<p>${l}</p>`).join('');
            ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
          }
          return true;
        }
      }
      return false;
    }, { searchText, newText });
    if (edited) {
      await page.waitForTimeout(2000);
      log(`Edited: ${searchText.slice(0, 35)}`);
      return true;
    }
  }
  return false;
}

async function appendTextBlock(page, fr, pageId, content) {
  await fr.getByText('Build', { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(1000);
  const add = fr.getByText('Add Element', { exact: false }).first();
  if (!await add.isVisible({ timeout: 5000 }).catch(() => false)) return false;
  await add.click();
  await page.waitForTimeout(1500);

  for (const label of ['Text Element', 'Text', '1 Column', 'Paragraph']) {
    const opt = fr.getByText(label, { exact: false }).first();
    if (await opt.isVisible({ timeout: 1500 }).catch(() => false)) {
      await opt.click();
      await page.waitForTimeout(2000);
      break;
    }
  }

  for (const f of page.frames()) {
    const ok = await f.evaluate((content) => {
      const ed = document.querySelector('[contenteditable="true"], .ql-editor, .ProseMirror, textarea');
      if (!ed) return false;
      ed.focus();
      if (ed.tagName === 'TEXTAREA') ed.value = content;
      else ed.innerHTML = content.split('\n\n').map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
      ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
      return true;
    }, content);
    if (ok) {
      await page.waitForTimeout(2000);
      log('Appended text block');
      return true;
    }
  }
  return false;
}

async function publish(page, fr, pageId) {
  const autosavePromise = waitAutosave(page, pageId);
  await page.waitForTimeout(3000);
  await autosavePromise.catch(() => {});

  const pub = fr.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 8000 }).catch(() => false)) return false;
  await pub.click();
  await page.waitForTimeout(3000);
  for (const f of page.frames()) {
    const btn = f.locator('button').filter({ hasText: /^(Publish|Confirm|Yes|Update)$/ }).last();
    if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(10000);
      log('Published ' + pageId);
      return true;
    }
  }
  return true;
}

async function mapSitePages(page, siteId) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(4000);
  const names = await page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < lines.length; i++) if (lines[i] === 'Edit' && i > 0) out.push(lines[i-1]);
    return out;
  });
  const map = {};
  const edits = page.locator('button,a,span').filter({ hasText: /^Edit$/ });
  const n = await edits.count();
  for (let i = 0; i < n; i++) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(2500);
    await edits.nth(i).scrollIntoViewIfNeeded();
    await edits.nth(i).click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    if (id) map[names[i]] = id;
  }
  return map;
}

const SMS_TERMS_APPEND = `SMS Messaging Terms

Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program — waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. The academy is not yet launched; these messages do not include course delivery or enrollment funnels.

Opt-Out: Text STOP to unsubscribe. Help: Text HELP or contact support@lawnmastersacademy.com or 888.559.5296. Carrier Liability: Carriers are not liable for delayed or undelivered messages. Message frequency varies. Message and data rates may apply. Privacy: https://lawnmastersacademy.com/privacy-policy. Age Restriction: You must be 18 years of age or older to use this SMS service.`;

const SMS_PRIVACY_APPEND = `SMS / Text Messaging

No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.

Information collected via opt-in/waitlist forms: phone, name, optional email — used for waiting list updates and launch announcements only (academy not yet launched). Reply STOP to opt out. Small Ideas LLC DBA Lawn Masters Academy, 1762 N 280 W, Orem, UT 84057.`;

const CONSENT = `CONSENT — By joining our waiting list or submitting an inquiry, you may consent to receive emails about launch updates and academy news. Email consent is separate from SMS consent. SMS consent is not required to join the waiting list. The academy is not yet launched; no course content or enrollment funnels will be sent until launch.`;

const OPTIN_DISCLOSURE = `I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. Academy not yet launched; no course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out. Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894). Privacy: https://lawnmastersacademy.com/privacy-policy Terms: https://lawnmastersacademy.com/terms-and-conditions`;

async function editTerms(page) {
  const fr = await open(page, TERMS_ID);
  if (!fr) return false;
  await setContentEditable(page, fr, 'FTFM', 'LMA');
  await setContentEditable(page, fr, 'Upon purchasing a course', CONSENT);
  await setContentEditable(page, fr, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  const body = await fr.locator('body').innerText();
  if (!body.includes('SMS Messaging Terms')) await appendTextBlock(page, fr, TERMS_ID, SMS_TERMS_APPEND);
  return publish(page, fr, TERMS_ID);
}

async function editPrivacy(page) {
  const fr = await open(page, PRIVACY_ID);
  if (!fr) return false;
  await setContentEditable(page, fr, 'Site Skeleton', 'Lawn Masters Academy');
  await setContentEditable(page, fr, '9/06/2023', 'August 2026');
  await setContentEditable(page, fr, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  await setContentEditable(page, fr, 'support@lawnmastersacademy.com', 'support@lawnmastersacademy.com\nSmall Ideas LLC DBA Lawn Masters Academy\n1762 N 280 W, Orem, UT 84057');
  const body = await fr.locator('body').innerText();
  if (!body.includes('No mobile information')) await appendTextBlock(page, fr, PRIVACY_ID, SMS_PRIVACY_APPEND);
  return publish(page, fr, PRIVACY_ID);
}

async function editShopPages(page) {
  const map = await mapSitePages(page, SHOP_SITE);
  fs.writeFileSync(path.join(OUT, 'shop-pages.json'), JSON.stringify(map, null, 2));
  log('Shop pages: ' + Object.keys(map).join(', '));
  let any = false;
  for (const [name, id] of Object.entries(map)) {
    const fr = await open(page, id);
    if (!fr) continue;
    const body = await fr.locator('body').innerText();
    let changed = false;
    if (body.includes('My Store')) { await setContentEditable(page, fr, 'My Store', 'Lawn Masters Academy'); changed = true; }
    if (body.includes('Hey there')) { await setContentEditable(page, fr, 'Hey there', 'Welcome to Lawn Masters Academy'); changed = true; }
    if (body.includes('2023')) { await setContentEditable(page, fr, '2023', '2026'); changed = true; }
    if (changed || /nav|footer|shop|home/i.test(name)) {
      await publish(page, fr, id);
      any = true;
      log('Shop updated: ' + name);
    }
  }
  return any;
}

async function editGlobalSections(page) {
  const map = await mapSitePages(page, SITE_SKELETON);
  fs.writeFileSync(path.join(OUT, 'skeleton-pages.json'), JSON.stringify(map, null, 2));
  log('Skeleton pages: ' + Object.keys(map).join(', '));

  for (const key of ['Nav Bars', 'Footer']) {
    const id = map[key];
    if (!id) continue;
    const fr = await open(page, id);
    if (!fr) continue;
    const body = await fr.locator('body').innerText();
    if (body.includes('Site Skeleton')) await setContentEditable(page, fr, 'Site Skeleton', 'Lawn Masters Academy');
    if (body.includes('2023')) await setContentEditable(page, fr, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
    // Fix Return Home - click and set URL in sidebar
    if (await fr.getByText('Return Home', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
      await fr.getByText('Return Home').first().click({ force: true });
      await page.waitForTimeout(1500);
      const urlIn = page.locator('input').filter({ has: page.locator('[placeholder*="url" i]') }).first();
      const urlIn2 = page.locator('input[placeholder*="URL" i], input[placeholder*="url" i], input[type="url"]').first();
      for (const inp of [urlIn, urlIn2]) {
        if (await inp.isVisible({ timeout: 1000 }).catch(() => false)) {
          await inp.fill('https://lawnmastersacademy.com/');
          log('Return Home URL set');
          break;
        }
      }
    }
    await publish(page, fr, id);
    log('Published global: ' + key);
  }

  // Fix legal/content pages branding
  for (const [name, id] of Object.entries(map)) {
    if (!/privacy|terms|contact|book|footer|nav/i.test(name)) continue;
    const fr = await open(page, id);
    if (!fr) continue;
    const body = await fr.locator('body').innerText();
    if (body.includes('Site Skeleton')) await setContentEditable(page, fr, 'Site Skeleton', 'Lawn Masters Academy');
    if (body.includes('2023')) await setContentEditable(page, fr, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
    if (name === 'Privacy Policy') await editPrivacy(page);
    else if (name === 'Terms and Conditions') await editTerms(page);
    else await publish(page, fr, id);
  }
  return true;
}

async function editOptIn(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.getByText('Sites', { exact: true }).first().click();
  await page.waitForTimeout(1500);
  await page.getByText('Funnels', { exact: true }).first().click();
  await page.waitForTimeout(4000);
  const s = page.locator('input[placeholder*="Search" i]').first();
  if (await s.isVisible().catch(() => false)) { await s.fill('Opt In'); await page.waitForTimeout(2000); }
  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(5000);
  await page.locator('button:has-text("Edit"),a:has-text("Edit")').first().click();
  await page.waitForTimeout(12000);
  const fr = await frame(page);
  if (!fr) return false;
  const body = await fr.locator('body').innerText();
  const pageId = page.url().match(/page-builder\/([^?]+)/)?.[1] || 'optin';
  if (body.includes('Reply STOP')) await setContentEditable(page, fr, 'Reply STOP to unsubscribe', OPTIN_DISCLOSURE);
  if (body.includes('Your Privacy is our priority')) await setContentEditable(page, fr, 'Your Privacy is our priority', OPTIN_DISCLOSURE);
  if (body.includes('2023')) await setContentEditable(page, fr, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  return publish(page, fr, pageId);
}

async function verify() {
  const pages = ['home:https://lawnmastersacademy.com/','shop:https://lawnmastersacademy.com/shop','privacy:https://lawnmastersacademy.com/privacy-policy','terms:https://lawnmastersacademy.com/terms-and-conditions','optin:https://lawnmastersacademy.com/optin','contact:https://lawnmastersacademy.com/contact','book:https://lawnmastersacademy.com/book-a-call'];
  const r = {};
  for (const p of pages) {
    const [name, url] = p.split(':').concat(p.split(':').slice(1)).slice(0,2);
    const [n, u] = p.includes('https') ? [p.split(':')[0], p.slice(p.indexOf('http'))] : [name, url];
    const html = await fetch(u).then(x=>x.text()).catch(()=>'');
    const c = {
      lma: /Lawn Masters Academy/i.test(html),
      noSkeleton: !/Site Skeleton/i.test(html),
      noMyStore: !/My Store/i.test(html),
      noHeyThere: !/Hey there/i.test(html),
      privacyLink: /privacy-policy/i.test(html),
      termsLink: /terms-and-conditions/i.test(html),
      c2026: /2026/i.test(html),
      no2023: !/© 2023|2023 Lawn Masters/i.test(html),
    };
    if (n==='terms') Object.assign(c, { noFTFM: !/FTFM/i.test(html), smsTerms: /SMS Messaging Terms/i.test(html) });
    if (n==='privacy') Object.assign(c, { sms: /No mobile information|SMS/i.test(html), smallIdeas: /Small Ideas LLC/i.test(html) });
    if (n==='optin') Object.assign(c, { help: /HELP/i.test(html), smallIdeas: /Small Ideas LLC/i.test(html), waitlist: /waiting list|not yet launched|launch announcement/i.test(html), smsOpt: !/data-required=\"true\".*terms_and_conditions/.test(html) });
    const fail = Object.entries(c).filter(([,v])=>!v).map(([k])=>k);
    r[n] = { url: u, status: fail.length?'FAIL':'PASS', fail };
  }
  fs.writeFileSync('/workspace/verification-live.json', JSON.stringify(r,null,2));
  return r;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const context = await ctx();
  const page = context.pages()[0] || await context.newPage();
  const results = {};

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    results.global = await editGlobalSections(page);
    results.shop = await editShopPages(page);
    results.terms = await editTerms(page);
    results.privacy = await editPrivacy(page);
    results.optin = await editOptIn(page);

    log('Waiting 45s CDN...');
    await page.waitForTimeout(45000);
    results.verify = await verify();
  } catch (e) {
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'v5-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'v5-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }
  console.log(JSON.stringify(results, null, 2));
}

main();
