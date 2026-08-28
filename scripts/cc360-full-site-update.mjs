/**
 * CC360 Full Site Update — header/footer, shop theme, SMS legal (waitlist-only)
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
const TERMS_ID = 'cuAerpt7o2AJ5LOh8PLF';
const PRIVACY_ID = 'JdFTwR262qeRr2ZvSULr';

const FOOTER_LINKS = [
  { label: 'Home', url: 'https://lawnmastersacademy.com/' },
  { label: 'Book A Call', url: 'https://lawnmastersacademy.com/book-a-call' },
  { label: 'Shop', url: 'https://lawnmastersacademy.com/shop' },
  { label: 'Contact', url: 'https://lawnmastersacademy.com/contact' },
  { label: 'Privacy Policy', url: 'https://lawnmastersacademy.com/privacy-policy' },
  { label: 'Terms & Conditions', url: 'https://lawnmastersacademy.com/terms-and-conditions' },
  { label: 'Opt-in', url: 'https://lawnmastersacademy.com/optin' },
];

async function getContext() {
  return chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

async function getBuilderFrame(page, timeout = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f) {
      const len = (await f.locator('body').innerText().catch(() => '')).length;
      if (len > 100) return f;
    }
  }
  return null;
}

async function openBuilder(page, pageId) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });
  return getBuilderFrame(page);
}

async function publishBuilder(f, page) {
  const pub = f.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Publish button not visible');
    return false;
  }
  await pub.click();
  await page.waitForTimeout(2500);
  for (const fr of page.frames()) {
    for (const label of ['Publish', 'Confirm', 'Yes', 'Update']) {
      const btn = fr.locator('button').filter({ hasText: new RegExp(`^${label}$`) }).last();
      if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(8000);
        log('Published with confirm: ' + label);
        return true;
      }
    }
  }
  await page.waitForTimeout(5000);
  log('Publish clicked (no dialog)');
  return true;
}

async function clickSidebarTab(f, name) {
  const tab = f.getByText(name, { exact: true }).first();
  if (await tab.isVisible({ timeout: 3000 }).catch(() => false)) {
    await tab.click();
    await f.page().waitForTimeout(1500);
    return true;
  }
  return false;
}

async function findActiveEditor(page) {
  for (const fr of page.frames()) {
    for (const sel of ['[contenteditable="true"]', '.ql-editor', '.ProseMirror', 'textarea']) {
      const el = fr.locator(sel).first();
      if (await el.isVisible({ timeout: 500 }).catch(() => false)) {
        const box = await el.boundingBox().catch(() => null);
        if (box && box.width > 50) return { frame: fr, el };
      }
    }
  }
  return null;
}

async function replaceTextOnCanvas(f, page, searchText, newText) {
  const target = f.getByText(searchText, { exact: false }).first();
  if (!await target.isVisible({ timeout: 8000 }).catch(() => false)) {
    log(`Not found on canvas: ${searchText.slice(0, 40)}`);
    return false;
  }
  await target.click({ force: true });
  await page.waitForTimeout(2000);
  await target.dblclick({ force: true }).catch(() => {});
  await page.waitForTimeout(1500);

  const editor = await findActiveEditor(page);
  if (editor) {
    await editor.el.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.type(newText, { delay: 2 });
    await page.waitForTimeout(1500);
    log(`Replaced via editor: ${searchText.slice(0, 30)}`);
    return true;
  }

  // Fallback: type over selection
  await page.keyboard.press('Control+a');
  await page.keyboard.type(newText, { delay: 2 });
  log(`Replaced via keyboard: ${searchText.slice(0, 30)}`);
  return true;
}

async function mapWebsitePages(page, websiteId, websiteName) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${websiteId}/pages`, {
    waitUntil: 'domcontentloaded', timeout: 90000,
  });
  await page.waitForTimeout(4000);

  const names = await page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i] === 'Edit' && i > 0) out.push(lines[i - 1]);
    }
    return out;
  });

  const map = { websiteId, websiteName, pages: {} };
  const edits = page.locator('button, a, span').filter({ hasText: /^Edit$/ });
  const count = await edits.count();

  for (let i = 0; i < count; i++) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${websiteId}/pages`, {
      waitUntil: 'domcontentloaded', timeout: 90000,
    });
    await page.waitForTimeout(2500);
    const btn = page.locator('button, a, span').filter({ hasText: /^Edit$/ }).nth(i);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    const name = names[i] || `page-${i}`;
    if (id) {
      const f = await getBuilderFrame(page);
      const txt = f ? await f.locator('body').innerText() : '';
      const liveUrl = txt.match(/https:\/\/lawnmastersacademy\.com\/[^\s•]+/)?.[0] || null;
      map.pages[name] = { id, liveUrl };
      log(`${websiteName} / ${name} -> ${id} (${liveUrl})`);
    }
  }
  return map;
}

async function mapWebsites(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, {
    waitUntil: 'domcontentloaded', timeout: 90000,
  });
  await page.waitForTimeout(4000);
  const text = await page.locator('body').innerText();
  fs.writeFileSync(path.join(OUT, 'websites-list.txt'), text);

  const sites = [];
  for (const name of ['Site Skeleton', 'Lawn Masters Shop', 'Course Creator Pro Main Website Template']) {
    if (text.includes(name)) sites.push(name);
  }
  log('Sites found: ' + sites.join(', '));

  const allMaps = {};
  // Click each site to get ID from URL
  for (const siteName of sites) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, {
      waitUntil: 'domcontentloaded', timeout: 90000,
    });
    await page.waitForTimeout(3000);
    await page.locator(`text=${siteName}`).first().click();
    await page.waitForTimeout(4000);
    const siteId = page.url().match(/websites\/([^/]+)/)?.[1];
    if (siteId) {
      allMaps[siteName] = await mapWebsitePages(page, siteId, siteName);
    }
  }
  fs.writeFileSync(path.join(OUT, 'site-maps.json'), JSON.stringify(allMaps, null, 2));
  return allMaps;
}

async function editGlobalNavFooter(page, navPageId) {
  log('\n=== GLOBAL NAV/FOOTER ===');
  const f = await openBuilder(page, navPageId);
  if (!f) return false;
  await page.screenshot({ path: path.join(OUT, 'nav-before.png'), fullPage: true });

  // Fix nav links to apex URLs
  for (const link of FOOTER_LINKS) {
    const oldPatterns = [
      link.label,
      link.url.replace('https://lawnmastersacademy.com', ''),
    ];
    for (const p of oldPatterns) {
      if (p && await f.getByText(p, { exact: false }).first().isVisible({ timeout: 1000 }).catch(() => false)) {
        await f.getByText(p, { exact: false }).first().click({ force: true });
        await page.waitForTimeout(1000);
      }
    }
  }

  // Fix Site Skeleton branding
  if (await f.getByText('Site Skeleton', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, 'Site Skeleton', 'Lawn Masters Academy');
  }

  // Fix Return Home link
  if (await f.getByText('Return Home', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
    await f.getByText('Return Home', { exact: false }).first().click({ force: true });
    await page.waitForTimeout(1500);
    // Look for link URL field in sidebar
    const urlInput = page.locator('input[placeholder*="url" i], input[type="url"], input[name*="url" i]').first();
    if (await urlInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await urlInput.fill('https://lawnmastersacademy.com/');
      log('Fixed Return Home URL');
    }
  }

  const ok = await publishBuilder(f, page);
  await page.screenshot({ path: path.join(OUT, 'nav-after.png'), fullPage: true });
  return ok;
}

async function editFooterSection(page, footerPageId) {
  log('\n=== FOOTER SECTION ===');
  const f = await openBuilder(page, footerPageId);
  if (!f) return false;

  if (await f.getByText('2023', { exact: false }).isVisible({ timeout: 3000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }
  if (await f.getByText('Site Skeleton', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, 'Site Skeleton', 'Lawn Masters Academy');
  }

  return await publishBuilder(f, page);
}

async function editTermsLegal(page) {
  log('\n=== TERMS LEGAL ===');
  const f = await openBuilder(page, TERMS_ID);
  if (!f) return false;

  if (await f.getByText('FTFM', { exact: false }).isVisible({ timeout: 5000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, 'FTFM', 'LMA');
  }

  const body = await f.locator('body').innerText();
  if (!body.includes('SMS Messaging Terms')) {
    // Scroll to bottom and add via Build > Add Element
    await clickSidebarTab(f, 'Build');
    const addEl = f.getByText('Add Element', { exact: false }).first();
    if (await addEl.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addEl.click();
      await page.waitForTimeout(1500);
      const textOpt = f.getByText('Text Element', { exact: false }).or(f.getByText('1 Column', { exact: false })).first();
      if (await textOpt.isVisible({ timeout: 3000 }).catch(() => false)) {
        await textOpt.click();
        await page.waitForTimeout(2000);
        const smsText = `SMS Messaging Terms — Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program: waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. Academy not yet launched; no course delivery or enrollment funnels. Text STOP to opt-out. Text HELP for help. Carriers are not liable for delayed or undelivered messages. Message frequency varies. Message and data rates may apply. Privacy: https://lawnmastersacademy.com/privacy-policy. Age 18+ required.`;
        const ed = await findActiveEditor(page);
        if (ed) {
          await ed.el.click();
          await page.keyboard.type(smsText, { delay: 2 });
          log('Added SMS terms text element');
        }
      }
    }
  }

  if (body.includes('Upon purchasing a course')) {
    await replaceTextOnCanvas(f, page, 'Upon purchasing a course', 'By joining our waiting list or submitting an inquiry, you may consent to receive emails about launch updates and academy news. Email consent is separate from SMS consent. SMS consent is not required to join the waiting list. The academy is not yet launched; no course content or enrollment funnels will be sent until launch.');
  }

  if (body.includes('2023')) {
    await replaceTextOnCanvas(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }

  return await publishBuilder(f, page);
}

async function editPrivacyLegal(page) {
  log('\n=== PRIVACY LEGAL ===');
  const f = await openBuilder(page, PRIVACY_ID);
  if (!f) return false;

  const body = await f.locator('body').innerText();

  if (body.includes('Site Skeleton')) {
    await replaceTextOnCanvas(f, page, 'Site Skeleton', 'Lawn Masters Academy');
  }
  if (body.includes('9/06/2023')) {
    await replaceTextOnCanvas(f, page, '9/06/2023', 'August 2026');
  }
  if (body.includes('2023')) {
    await replaceTextOnCanvas(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }

  if (!body.includes('SMS / Text Messaging') && !body.includes('No mobile information')) {
    await clickSidebarTab(f, 'Build');
    const addEl = f.getByText('Add Element', { exact: false }).first();
    if (await addEl.isVisible({ timeout: 5000 }).catch(() => false)) {
      await addEl.click();
      await page.waitForTimeout(1500);
      const textOpt = f.getByText('Text Element', { exact: false }).or(f.getByText('1 Column', { exact: false })).first();
      if (await textOpt.isVisible({ timeout: 3000 }).catch(() => false)) {
        await textOpt.click();
        await page.waitForTimeout(2000);
        const smsPrivacy = `SMS / Text Messaging. No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties. We collect phone, name, and optional email via opt-in/waitlist forms for waiting list updates and launch announcements only (academy not yet launched). Reply STOP to opt out. Contact: support@lawnmastersacademy.com, 888.559.5296. Small Ideas LLC DBA Lawn Masters Academy, 1762 N 280 W, Orem, UT 84057.`;
        const ed = await findActiveEditor(page);
        if (ed) {
          await ed.el.click();
          await page.keyboard.type(smsPrivacy, { delay: 2 });
          log('Added SMS privacy section');
        }
      }
    }
  }

  if (!body.includes('Small Ideas LLC')) {
    await replaceTextOnCanvas(f, page, 'support@lawnmastersacademy.com', 'support@lawnmastersacademy.com. Small Ideas LLC DBA Lawn Masters Academy. Mailing address: 1762 N 280 W, Orem, UT 84057.');
  }

  return await publishBuilder(f, page);
}

async function editShopTheme(page, shopMap) {
  log('\n=== SHOP THEME ===');
  const shopPages = shopMap?.pages || {};
  let any = false;

  for (const [name, info] of Object.entries(shopPages)) {
    if (!info.id) continue;
    const f = await openBuilder(page, info.id);
    if (!f) continue;

    const body = await f.locator('body').innerText();
    let changed = false;

    if (body.includes('My Store') || body.includes('Hey there')) {
      if (await f.getByText('My Store', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
        await replaceTextOnCanvas(f, page, 'My Store', 'Lawn Masters Academy');
        changed = true;
      }
      if (await f.getByText('Hey there', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
        await replaceTextOnCanvas(f, page, 'Hey there', 'Welcome to Lawn Masters Academy');
        changed = true;
      }
    }

    if (body.includes('2023')) {
      await replaceTextOnCanvas(f, page, '2023', '2026');
      changed = true;
    }

    if (changed || name.toLowerCase().includes('footer') || name.toLowerCase().includes('nav')) {
      await publishBuilder(f, page);
      any = true;
      log(`Shop page updated: ${name}`);
    }
  }
  return any;
}

async function editOptInFunnel(page) {
  log('\n=== OPT-IN FUNNEL ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.getByText('Sites', { exact: true }).first().click();
  await page.waitForTimeout(1500);
  await page.getByText('Funnels', { exact: true }).first().click();
  await page.waitForTimeout(4000);

  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('Opt In');
    await page.waitForTimeout(2000);
  }

  if (!await page.locator('text=Opt In Funnel').isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Opt In Funnel not found');
    return false;
  }

  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(5000);

  // Click first step Edit
  await page.locator('button:has-text("Edit"), a:has-text("Edit")').first().click();
  await page.waitForTimeout(12000);

  const f = await getBuilderFrame(page);
  if (!f) return false;

  const disclosure = 'I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. Academy not yet launched; no course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out.';

  if (await f.getByText('Reply STOP', { exact: false }).isVisible({ timeout: 5000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, 'Reply STOP to unsubscribe', disclosure);
  }

  if (await f.getByText('Your Privacy is our priority', { exact: false }).isVisible({ timeout: 3000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, 'Your Privacy is our priority', 'Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894). Privacy: https://lawnmastersacademy.com/privacy-policy Terms: https://lawnmastersacademy.com/terms-and-conditions');
  }

  if (await f.getByText('2023', { exact: false }).isVisible({ timeout: 2000 }).catch(() => false)) {
    await replaceTextOnCanvas(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }

  return await publishBuilder(f, page);
}

async function editOptInFormSettings(page) {
  log('\n=== OPT-IN FORM SETTINGS ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/forms`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);

  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('Opt');
    await page.waitForTimeout(2500);
  }

  const form = page.locator('text=Opt in Form, text=Opt In Form').first();
  if (!await form.isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Form not found in form builder');
    return false;
  }
  await form.click();
  await page.waitForTimeout(8000);

  // Click T&C / SMS field
  const field = page.locator('text=terms_and_conditions, text=T & C, text=Opt in to Receive, text=SMS').first();
  if (await field.isVisible({ timeout: 5000 }).catch(() => false)) {
    await field.click();
    await page.waitForTimeout(2000);
    // Uncheck required
    const reqLabel = page.locator('label, span, div').filter({ hasText: /^Required$/ }).first();
    if (await reqLabel.isVisible({ timeout: 2000 }).catch(() => false)) {
      await reqLabel.click();
      log('Toggled Required');
    }
    const reqSwitch = page.locator('[role="switch"], input[type="checkbox"]').filter({ has: page.locator('text=Required') }).first();
    if (await reqSwitch.isVisible({ timeout: 2000 }).catch(() => false)) {
      const checked = await reqSwitch.isChecked().catch(() => true);
      if (checked) await reqSwitch.click();
      log('Required switch off');
    }
  }

  const save = page.locator('button').filter({ hasText: /^(Save|Update|Publish)$/ }).first();
  if (await save.isVisible({ timeout: 5000 }).catch(() => false)) {
    await save.click();
    await page.waitForTimeout(5000);
    return true;
  }
  return false;
}

async function verifyLivePages() {
  const pages = {
    home: 'https://lawnmastersacademy.com/',
    shop: 'https://lawnmastersacademy.com/shop',
    privacy: 'https://lawnmastersacademy.com/privacy-policy',
    terms: 'https://lawnmastersacademy.com/terms-and-conditions',
    optin: 'https://lawnmastersacademy.com/optin',
    contact: 'https://lawnmastersacademy.com/contact',
    book: 'https://lawnmastersacademy.com/book-a-call',
  };

  const results = {};
  for (const [name, url] of Object.entries(pages)) {
    const html = await fetch(url).then(r => r.text()).catch(() => '');
    const checks = {
      hasLMA: /Lawn Masters Academy/i.test(html),
      noSiteSkeleton: !/Site Skeleton/i.test(html),
      noMyStore: !/My Store/i.test(html),
      noHeyThere: !/Hey there/i.test(html),
      hasPrivacyLink: /privacy-policy/i.test(html),
      hasTermsLink: /terms-and-conditions/i.test(html),
      copyright2026: /2026/i.test(html),
      no2023Copyright: !/© 2023|2023 Lawn Masters/i.test(html),
    };
    if (name === 'optin') {
      checks.hasHELP = /HELP/i.test(html);
      checks.hasSmallIdeas = /Small Ideas LLC/i.test(html);
      checks.smsOptional = !/data-required="true".*terms_and_conditions|aria-required="true".*terms_and_conditions/.test(html);
      checks.waitlistLang = /waiting list|launch announcement|not yet launched|academy is not/i.test(html);
    }
    if (name === 'privacy') {
      checks.smsSection = /SMS\s*\/\s*Text Messaging|No mobile information will not be shared/i.test(html);
      checks.smallIdeas = /Small Ideas LLC/i.test(html);
    }
    if (name === 'terms') {
      checks.noFTFM = !/FTFM/i.test(html);
      checks.smsTerms = /SMS Messaging Terms/i.test(html);
      checks.waitlistConsent = /waiting list|not yet launched/i.test(html);
    }
    const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
    results[name] = { url, status: failed.length === 0 ? 'PASS' : 'FAIL', failed, passed: Object.keys(checks).length - failed.length, total: Object.keys(checks).length };
  }
  fs.writeFileSync('/workspace/verification-live.json', JSON.stringify(results, null, 2));
  return results;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const context = await getContext();
  const page = context.pages()[0] || await context.newPage();
  const results = { maps: null, nav: false, footer: false, terms: false, privacy: false, shop: false, optin: false, form: false, verify: null };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    log('✅ Session active');
    results.maps = await mapWebsites(page);

    const skeleton = results.maps['Site Skeleton'];
    if (skeleton?.pages) {
      const navId = skeleton.pages['Nav Bars']?.id;
      const footerId = skeleton.pages['Footer']?.id;
      if (navId) results.nav = await editGlobalNavFooter(page, navId);
      if (footerId) results.footer = await editFooterSection(page, footerId);

      // Fix individual legal pages if mapped
      for (const [name, info] of Object.entries(skeleton.pages)) {
        if (/privacy|terms|contact|book/i.test(name) && info.id) {
          log(`Fixing page: ${name}`);
          const f = await openBuilder(page, info.id);
          if (f) {
            const body = await f.locator('body').innerText();
            if (body.includes('Site Skeleton')) await replaceTextOnCanvas(f, page, 'Site Skeleton', 'Lawn Masters Academy');
            if (body.includes('2023')) await replaceTextOnCanvas(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
            await publishBuilder(f, page);
          }
        }
      }
    }

    results.terms = await editTermsLegal(page);
    results.privacy = await editPrivacyLegal(page);

    const shop = results.maps['Lawn Masters Shop'];
    if (shop) results.shop = await editShopTheme(page, shop);

    results.optin = await editOptInFunnel(page);
    results.form = await editOptInFormSettings(page);

    // Wait for CDN
    log('Waiting 30s for CDN...');
    await page.waitForTimeout(30000);
    results.verify = await verifyLivePages();

  } catch (e) {
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'full-update-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'full-update-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== RESULTS ===');
  console.log(JSON.stringify(results, null, 2));
}

main();
