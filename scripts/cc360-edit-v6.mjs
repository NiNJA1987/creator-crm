/**
 * CC360 API-driven page updater — GET page data, patch JSON, autosave, publish
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';

const PAGES = {
  terms: 'cuAerpt7o2AJ5LOh8PLF',
  privacy: 'JdFTwR262qeRr2ZvSULr',
};

const REPLACEMENTS = [
  [/FTFM/g, 'LMA'],
  [/Site Skeleton/g, 'Lawn Masters Academy'],
  [/© 2023/g, '© 2026'],
  [/2023 Lawn Masters Academy/g, '© 2026 Lawn Masters Academy'],
  [/9\/06\/2023/g, 'August 2026'],
  [/My Store/g, 'Lawn Masters Academy'],
  [/Hey there—welcome in!/g, 'Welcome to Lawn Masters Academy'],
  [/Hey there, welcome in!/gi, 'Welcome to Lawn Masters Academy'],
  [/site-skeleton-main/g, ''],
  [/privacypolicy/g, 'privacy-policy'],
  [/termsandconditions/g, 'terms-and-conditions'],
];

const SMS_TERMS_HTML = `<h2>SMS Messaging Terms</h2><p><strong>Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program</strong> — waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. The academy is not yet launched; these messages do not include course delivery or enrollment funnels.</p><p><strong>Opt-Out.</strong> Text STOP to unsubscribe. <strong>Help.</strong> Text HELP or contact support@lawnmastersacademy.com or 888.559.5296. <strong>Carrier Liability.</strong> Carriers are not liable for delayed or undelivered messages. <strong>Message Frequency and Rates.</strong> Message frequency varies. Message and data rates may apply. <strong>Privacy.</strong> https://lawnmastersacademy.com/privacy-policy <strong>Age Restriction.</strong> You must be 18 years of age or older to use this SMS service.</p>`;

const SMS_PRIVACY_HTML = `<h2>SMS / Text Messaging</h2><p>No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.</p><p>Information collected via opt-in/waitlist forms: phone, name, optional email — for waiting list updates and launch announcements only (academy not yet launched). Reply STOP to opt out. Small Ideas LLC DBA Lawn Masters Academy, 1762 N 280 W, Orem, UT 84057.</p>`;

const CONSENT_HTML = `<h2>CONSENT</h2><p>By joining our waiting list or submitting an inquiry, you may consent to receive emails about launch updates and academy news. Email consent is separate from SMS consent. SMS consent is not required to join the waiting list. The academy is not yet launched; no course content or enrollment funnels will be sent until launch.</p>`;

const OPTIN_DISCLOSURE = `<p>I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. Academy not yet launched; no course delivery or enrollment funnels. Message frequency may vary. Message &amp; data rates may apply. Text HELP for help, reply STOP to opt-out.</p><p>Lawn Masters Academy is operated by <strong>Small Ideas LLC</strong> (EIN 03-0508894). <a href="https://lawnmastersacademy.com/privacy-policy">Privacy Policy</a> | <a href="https://lawnmastersacademy.com/terms-and-conditions">Terms &amp; Conditions</a></p>`;

function patchObject(obj, label) {
  let str = JSON.stringify(obj);
  for (const [re, rep] of REPLACEMENTS) str = str.replace(re, rep);

  if (label === 'terms') {
    if (!str.includes('SMS Messaging Terms')) {
      str = str.replace(/(<\/c-custom-code>|<\/div>)(\s*"metaData")/g, (m, a, b) => a + SMS_TERMS_HTML + b);
      // append to last text element value if possible
      str = str.replace(/"html":"([^"]*© 2023[^"]*)"/, (m, html) => `"html":"${html.replace(/© 2023.*$/, '')}${SMS_TERMS_HTML.replace(/"/g, '\\"')}"`);
    }
    str = str.replace(/Upon purchasing a course[^"]{0,500}/g, CONSENT_HTML.replace(/"/g, '\\"').replace(/\n/g, ' '));
  }
  if (label === 'privacy' && !str.includes('No mobile information')) {
    str = str.replace(/"html":"([^"]*Policy Last Updated[^"]*)"/, (m, html) => `"html":"${html}${SMS_PRIVACY_HTML.replace(/"/g, '\\"')}"`);
  }

  return JSON.parse(str);
}

async function getPageData(request, pageId) {
  const r = await request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${pageId}`);
  if (!r.ok()) throw new Error(`GET data failed ${pageId}: ${r.status()}`);
  return r.json();
}

async function autosavePage(request, pageId, data, capturedTemplate) {
  // Use captured autosave body structure if available
  const body = capturedTemplate ? { ...capturedTemplate, ...data, pageId } : data;
  const r = await request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${pageId}`, {
    data: body,
    headers: { 'content-type': 'application/json' },
  });
  return r.status();
}

async function publishPageUI(page, pageId) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 100) {
      const pub = f.locator('button').filter({ hasText: /^Publish$/ }).first();
      if (await pub.isVisible({ timeout: 3000 }).catch(() => false)) {
        await pub.click();
        await page.waitForTimeout(3000);
        for (const fr of page.frames()) {
          const b = fr.locator('button').filter({ hasText: /^(Publish|Confirm|Yes)$/ }).last();
          if (await b.isVisible({ timeout: 2000 }).catch(() => false)) {
            await b.click();
            await page.waitForTimeout(8000);
            return true;
          }
        }
        return true;
      }
    }
  }
  return false;
}

async function mapSitePagesUI(page, siteId) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(4000);
  const lines = (await page.locator('body').innerText()).split('\n').map(s => s.trim()).filter(Boolean);
  const names = [];
  for (let i = 0; i < lines.length; i++) if (lines[i] === 'Edit' && i > 0) names.push(lines[i - 1]);

  const map = {};
  const count = await page.locator('text=Edit').count();
  for (let i = 0; i < count; i++) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${siteId}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.locator('text=Edit').nth(i).scrollIntoViewIfNeeded();
    await page.locator('text=Edit').nth(i).click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    if (id && names[i]) map[names[i]] = id;
  }
  return map;
}

async function updatePageViaUI(page, pageId, label, patches) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  let f;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 100) break;
  }
  if (!f) return false;

  for (const [search, replace] of patches) {
    const el = f.getByText(search, { exact: false }).first();
    if (await el.isVisible({ timeout: 3000 }).catch(() => false)) {
      await el.click({ force: true });
      await page.waitForTimeout(1000);
      await el.dblclick({ force: true }).catch(() => {});
      await page.waitForTimeout(1000);
      for (const fr of page.frames()) {
        const ok = await fr.evaluate(({ search, replace }) => {
          for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, .ProseMirror, textarea')) {
            const cur = ed.innerText || ed.textContent || ed.value || '';
            if (cur.includes(search.slice(0, Math.min(15, search.length))) || search === 'APPEND') {
              ed.focus();
              const val = search === 'APPEND' ? replace : cur.replace(new RegExp(search, 'g'), replace);
              if (ed.tagName === 'TEXTAREA') ed.value = val;
              else ed.innerHTML = val.split('\n').map(l => `<p>${l}</p>`).join('');
              ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
              return true;
            }
          }
          return false;
        }, { search, replace });
        if (ok) { console.log(`Patched ${label}: ${search.slice(0, 30)}`); break; }
      }
      await page.waitForTimeout(3000);
    }
  }
  return publishPageUI(page, pageId);
}

async function verify() {
  const checks = {
    home: ['https://lawnmastersacademy.com/', ['noSkeleton', 'privacyLink', 'termsLink', 'c2026']],
    shop: ['https://lawnmastersacademy.com/shop', ['noMyStore', 'noHeyThere', 'lma', 'c2026']],
    privacy: ['https://lawnmastersacademy.com/privacy-policy', ['noSkeleton', 'sms', 'smallIdeas', 'c2026']],
    terms: ['https://lawnmastersacademy.com/terms-and-conditions', ['noFTFM', 'noSkeleton', 'smsTerms', 'c2026']],
    optin: ['https://lawnmastersacademy.com/optin', ['help', 'smallIdeas', 'waitlist', 'privacyLink']],
    contact: ['https://lawnmastersacademy.com/contact', ['noSkeleton', 'c2026']],
    book: ['https://lawnmastersacademy.com/book-a-call', ['noSkeleton', 'c2026']],
  };
  const fns = {
    noSkeleton: h => !/Site Skeleton/i.test(h),
    noFTFM: h => !/FTFM/i.test(h),
    noMyStore: h => !/My Store/i.test(h),
    noHeyThere: h => !/Hey there/i.test(h),
    lma: h => /Lawn Masters Academy/i.test(h),
    privacyLink: h => /privacy-policy/i.test(h),
    termsLink: h => /terms-and-conditions/i.test(h),
    c2026: h => /2026/i.test(h),
    sms: h => /No mobile information|SMS \/ Text Messaging/i.test(h),
    smallIdeas: h => /Small Ideas LLC/i.test(h),
    smsTerms: h => /SMS Messaging Terms/i.test(h),
    help: h => /HELP/i.test(h),
    waitlist: h => /waiting list|not yet launched|launch announcement/i.test(h),
  };
  const r = {};
  for (const [name, [url, keys]] of Object.entries(checks)) {
    const h = await fetch(url).then(x => x.text()).catch(() => '');
    const fail = keys.filter(k => !fns[k](h));
    r[name] = { url, status: fail.length ? 'FAIL' : 'PASS', fail };
  }
  fs.writeFileSync('/workspace/verification-live.json', JSON.stringify(r, null, 2));
  return r;
}

async function main() {
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const results = {};

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    // Map sites
    const skeletonMap = await mapSitePagesUI(page, '4iC90PgvD052KRnGi3oP');
    const shopMap = await mapSitePagesUI(page, '3b6F2GenH1hGFORyM9Tj');
    fs.writeFileSync(path.join(OUT, 'skeleton-map.json'), JSON.stringify(skeletonMap, null, 2));
    fs.writeFileSync(path.join(OUT, 'shop-map.json'), JSON.stringify(shopMap, null, 2));
    console.log('Skeleton:', Object.keys(skeletonMap).join(', '));
    console.log('Shop:', Object.keys(shopMap).join(', '));

    // Global nav + footer
    for (const key of ['Nav Bars', 'Footer']) {
      if (skeletonMap[key]) {
        results[key] = await updatePageViaUI(page, skeletonMap[key], key, [
          ['Site Skeleton', 'Lawn Masters Academy'],
          ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
        ]);
      }
    }

    // Terms
    results.terms = await updatePageViaUI(page, PAGES.terms, 'terms', [
      ['Site Skeleton', 'Lawn Masters Academy'],
      ['Upon purchasing a course', CONSENT_HTML.replace(/<[^>]+>/g, ' ').trim()],
      ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
      ['APPEND', SMS_TERMS_HTML],
    ]);

    // Privacy
    results.privacy = await updatePageViaUI(page, PAGES.privacy, 'privacy', [
      ['Site Skeleton', 'Lawn Masters Academy'],
      ['9/06/2023', 'August 2026'],
      ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
      ['APPEND', SMS_PRIVACY_HTML],
    ]);

    // Shop pages
    for (const [name, id] of Object.entries(shopMap)) {
      results[`shop_${name}`] = await updatePageViaUI(page, id, name, [
        ['My Store', 'Lawn Masters Academy'],
        ['Hey there', 'Welcome to Lawn Masters Academy'],
        ['2023', '2026'],
        ['Site Skeleton', 'Lawn Masters Academy'],
      ]);
    }

    // Other skeleton pages with Site Skeleton branding
    for (const [name, id] of Object.entries(skeletonMap)) {
      if (/contact|book|privacy|terms|footer|nav/i.test(name)) continue;
      if (/contact|book/i.test(name)) {
        results[name] = await updatePageViaUI(page, id, name, [
          ['Site Skeleton', 'Lawn Masters Academy'],
          ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
        ]);
      }
    }
    for (const name of ['Contact', 'Book A Call', 'Book A Call in progress']) {
      if (skeletonMap[name]) {
        results[name] = await updatePageViaUI(page, skeletonMap[name], name, [
          ['Site Skeleton', 'Lawn Masters Academy'],
          ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
        ]);
      }
    }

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
    if (optinId) {
      results.optin = await updatePageViaUI(page, optinId, 'optin', [
        ['Reply STOP to unsubscribe', OPTIN_DISCLOSURE.replace(/<[^>]+>/g, ' ').trim()],
        ['Your Privacy is our priority', ''],
        ['2023 Lawn Masters', '© 2026 Lawn Masters Academy'],
      ]);
    }

    console.log('Waiting 60s for CDN...');
    await page.waitForTimeout(60000);
    results.verify = await verify();
  } catch (e) {
    console.error('ERROR:', e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'v6-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }
  console.log(JSON.stringify(results, null, 2));
}

main();
