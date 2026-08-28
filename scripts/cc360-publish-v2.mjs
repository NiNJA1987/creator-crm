/**
 * CC360 Legal Publisher v2 — waitlist-only copy, uses active session profile
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SITE_ID = '4iC90PgvD052KRnGi3oP';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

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

async function openSitePage(page, pageName) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(4000);

  const clicked = await page.evaluate((pageName) => {
    const nodes = [...document.querySelectorAll('*')];
    for (const n of nodes) {
      if (n.children.length === 0 && n.textContent?.trim() === pageName) {
        let p = n.parentElement;
        for (let d = 0; d < 10 && p; d++) {
          const btn = [...p.querySelectorAll('button,a,span,div')].find(b => b.textContent?.trim() === 'Edit');
          if (btn) { btn.click(); return true; }
          p = p.parentElement;
        }
      }
    }
    return false;
  }, pageName);

  if (!clicked) return null;
  await page.waitForTimeout(10000);
  const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
  return id;
}

async function publish(f, page) {
  const btn = f.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await btn.isVisible({ timeout: 5000 }).catch(() => false)) return false;
  await btn.click();
  await page.waitForTimeout(2500);
  for (const fr of page.frames()) {
    const c = fr.locator('button').filter({ hasText: /^(Publish|Confirm|Yes)$/ }).last();
    if (await c.isVisible({ timeout: 2000 }).catch(() => false)) {
      await c.click();
      await page.waitForTimeout(5000);
      return true;
    }
  }
  await page.waitForTimeout(3000);
  return true;
}

async function clickCanvasText(f, text) {
  const el = f.getByText(text, { exact: false }).first();
  if (await el.isVisible({ timeout: 5000 }).catch(() => false)) {
    await el.click({ force: true });
    await f.page().waitForTimeout(1500);
    return true;
  }
  return false;
}

async function setSidebarText(f, newText) {
  const selectors = [
    '[contenteditable="true"]',
    'textarea',
    '.ql-editor',
    '[role="textbox"]',
    '.ProseMirror',
  ];
  for (const sel of selectors) {
    const el = f.locator(sel).first();
    if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
      await el.click();
      await f.page().keyboard.press('Control+a');
      await f.page().keyboard.type(newText, { delay: 5 });
      await f.page().waitForTimeout(1000);
      return true;
    }
  }
  return false;
}

async function appendSectionViaAddElement(f, page, heading, body) {
  // Open Add panel if collapsed
  const buildTab = f.locator('text=Build').first();
  if (await buildTab.isVisible({ timeout: 2000 }).catch(() => false)) await buildTab.click();
  await page.waitForTimeout(1000);

  const addBtn = f.locator('text=Add Element').first();
  if (await addBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await addBtn.click();
    await page.waitForTimeout(1500);
    const textEl = f.locator('text=Text, text=Paragraph, text=Rich Text').first();
    if (await textEl.isVisible({ timeout: 3000 }).catch(() => false)) {
      await textEl.click();
      await page.waitForTimeout(2000);
      return await setSidebarText(f, `${heading}\n\n${body}`);
    }
  }
  return false;
}

const TERMS_SMS = `SMS Messaging Terms

Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program — waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. The academy is not yet launched; these messages do not include course delivery or enrollment funnels.

Opt-Out. You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.

Help. If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.

Carrier Liability. Carriers are not liable for delayed or undelivered messages.

Message Frequency and Rates. Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.

Privacy. If you have any questions regarding privacy, please read our privacy policy: https://lawnmastersacademy.com/privacy-policy

Age Restriction. You must be 18 years of age or older to use this SMS service.`;

const CONSENT = `CONSENT

By joining our waiting list or submitting an inquiry, you may consent to receive emails about launch updates and academy news. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at https://lawnmastersacademy.com/optin. SMS consent is not required to join the waiting list or submit an inquiry. The academy is not yet launched; no course content or enrollment funnels will be sent via SMS or email until launch.`;

const PRIVACY_SMS = `SMS / Text Messaging

No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.

Information We Collect. When you opt in to receive SMS messages from Lawn Masters Academy, we collect the following information through our opt-in or waiting list form:
- Phone number (required for messaging)
- First and last name (used for personalized messaging)
- Email address (optional, for account communications)
- Any additional information you voluntarily provide on the opt-in form

This information is collected solely to deliver the SMS messages you have consented to receive (waiting list updates, launch announcements when available, inquiry follow-ups, and shop/merch reminders where applicable) and to maintain a record of your consent.

Data Security. We protect user information through encryption in transit (TLS/HTTPS), access controls, and secure third-party processors including GoHighLevel, Twilio, and Stripe.

Opt-Out. You may opt out of SMS messages at any time by replying STOP to any message. Contact support@lawnmastersacademy.com or 888.559.5296.

Contact. Mailing address: 1762 N 280 W, Orem, UT 84057. Operated by Small Ideas LLC DBA Lawn Masters Academy.`;

async function editTerms(page) {
  log('\n--- TERMS ---');
  const id = await openSitePage(page, 'Terms and Conditions');
  if (!id) { log('FAIL open'); return false; }
  log('ID: ' + id);
  const f = await frame(page);
  if (!f) { log('FAIL frame'); return false; }

  await f.page().screenshot({ path: path.join(OUT, 'terms-before.png'), fullPage: true });

  // Fix FTFM - click the paragraph containing FTFM
  if (await clickCanvasText(f, 'FTFM')) {
    const ed = f.locator('[contenteditable="true"], .ql-editor, .ProseMirror, textarea').first();
    if (await ed.isVisible({ timeout: 3000 }).catch(() => false)) {
      let html = await ed.innerHTML().catch(() => '');
      if (!html) html = await ed.innerText();
      const fixed = html.replace(/FTFM/g, 'LMA');
      await ed.click();
      await f.page().keyboard.press('Control+a');
      await f.page().keyboard.type(fixed.replace(/<[^>]+>/g, ''), { delay: 2 });
      log('Fixed FTFM');
    }
  }

  // Fix CONSENT section
  if (await clickCanvasText(f, 'Upon purchasing a course')) {
    await setSidebarText(f, CONSENT);
    log('Updated CONSENT');
  }

  // Add SMS section if missing
  if (!await f.locator('text=SMS Messaging Terms').isVisible({ timeout: 2000 }).catch(() => false)) {
    const ok = await appendSectionViaAddElement(f, page, 'SMS Messaging Terms', TERMS_SMS.replace('SMS Messaging Terms\n\n', ''));
    log('Added SMS section: ' + ok);
  }

  // Fix copyright in footer text element
  if (await clickCanvasText(f, '2023 Lawn Masters')) {
    await setSidebarText(f, '© 2026 Lawn Masters Academy');
    log('Updated copyright');
  }

  const pub = await publish(f, page);
  log('Published: ' + pub);
  await f.page().screenshot({ path: path.join(OUT, 'terms-after.png'), fullPage: true });
  return pub;
}

async function editPrivacy(page) {
  log('\n--- PRIVACY ---');
  const id = await openSitePage(page, 'Privacy Policy');
  if (!id) { log('FAIL open'); return false; }
  log('ID: ' + id);
  const f = await frame(page);
  if (!f) { log('FAIL frame'); return false; }

  await f.page().screenshot({ path: path.join(OUT, 'privacy-before.png'), fullPage: true });

  // Update last updated / copyright
  if (await clickCanvasText(f, '9/06/2023')) {
    await setSidebarText(f, 'August 2026');
    log('Updated date');
  }
  if (await clickCanvasText(f, '2023 Lawn Masters')) {
    await setSidebarText(f, '© 2026 Lawn Masters Academy');
    log('Updated copyright');
  }

  // Add operator line + address in contact section
  if (await clickCanvasText(f, 'support@lawnmastersacademy.com')) {
    const cur = await f.locator('[contenteditable="true"], .ql-editor').first().innerText().catch(() => '');
    if (!cur.includes('Small Ideas LLC')) {
      await setSidebarText(f, cur + '\n\nSmall Ideas LLC DBA Lawn Masters Academy\n1762 N 280 W, Orem, UT 84057');
      log('Added operator/address');
    }
  }

  if (!await f.locator('text=SMS / Text Messaging').isVisible({ timeout: 2000 }).catch(() => false)) {
    const ok = await appendSectionViaAddElement(f, page, 'SMS / Text Messaging', PRIVACY_SMS.replace('SMS / Text Messaging\n\n', ''));
    log('Added SMS section: ' + ok);
  }

  const pub = await publish(f, page);
  log('Published: ' + pub);
  return pub;
}

async function editOptInFunnel(page) {
  log('\n--- OPT-IN ---');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels/list`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(4000);

  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('Opt In');
    await page.waitForTimeout(2500);
  }

  if (!await page.locator('text=Opt In Funnel').isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Opt In Funnel not found');
    fs.writeFileSync(path.join(OUT, 'funnels-search.txt'), await page.locator('body').innerText());
    return false;
  }

  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(5000);
  log('Funnel: ' + page.url());

  // Click first step / edit page
  const editStep = page.locator('button:has-text("Edit"), a:has-text("Edit"), text=Edit Page').first();
  if (await editStep.isVisible({ timeout: 5000 }).catch(() => false)) {
    await editStep.click();
    await page.waitForTimeout(10000);
  } else {
    // Click funnel step name
    await page.locator('text=Opt In, text=optin').first().click().catch(() => {});
    await page.waitForTimeout(5000);
  }

  const f = await frame(page);
  if (f) {
    await f.page().screenshot({ path: path.join(OUT, 'optin-before.png'), fullPage: true });
    const pub = await publish(f, page);
    log('Optin published: ' + pub);
    return pub;
  }

  // Try Forms builder for checkbox settings
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/forms`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  fs.writeFileSync(path.join(OUT, 'forms-list.txt'), await page.locator('body').innerText());
  log('Checked forms list');
  return false;
}

async function checkTrustCenter(page) {
  log('\n--- TRUST CENTER ---');
  const paths = [
    `/v2/location/${LOCATION}/settings/phone_system?tab=trustCenter`,
    `/v2/location/${LOCATION}/settings/phone_system`,
    `/v2/location/${LOCATION}/settings/trust-center`,
  ];
  for (const p of paths) {
    await page.goto('https://app.coursecreator360.com' + p, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(4000);
    const t = await page.locator('body').innerText();
    if (/Trust Center|A2P|Brand Registration|Small Ideas/i.test(t)) {
      fs.writeFileSync(path.join(OUT, 'trust-center.txt'), t);
      await page.screenshot({ path: path.join(OUT, 'trust-center.png'), fullPage: true });
      log('Found Trust Center');
      return t.slice(0, 2000);
    }
  }
  log('Trust Center not located');
  return null;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const context = await ctx();
  const page = context.pages()[0] || await context.newPage();
  const results = {};

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    results.terms = await editTerms(page);
    results.privacy = await editPrivacy(page);
    results.optin = await editOptInFunnel(page);
    results.trustCenter = !!await checkTrustCenter(page);
  } catch (e) {
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'publish-v2-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'publish-v2-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\nRESULTS:', JSON.stringify(results, null, 2));
}

main();
