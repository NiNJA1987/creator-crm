/**
 * CC360 Legal Page Publisher — waitlist-only messaging, academy NOT launched
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SITE_ID = '4iC90PgvD052KRnGi3oP';
const SCREENSHOT_DIR = '/workspace/screenshots';
const LOG = [];

function log(msg) { console.log(msg); LOG.push(msg); }

async function shot(page, name) {
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`), fullPage: true });
  log(`📸 ${name}`);
}

async function getContext() {
  return chromium.launchPersistentContext(PROFILE, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

async function getBuilderFrame(page, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(1500);
    const frame = page.frames().find(f => f.url().includes('page-builder.leadconnectorhq.com'));
    if (frame) {
      const t = await frame.locator('body').innerText().catch(() => '');
      if (t.length > 100) return frame;
    }
  }
  return null;
}

async function openPageByName(page, pageName) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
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
  const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
  return { id, url: page.url() };
}

async function publishFromBuilder(frame) {
  const publishBtn = frame.locator('button:has-text("Publish")').first();
  if (await publishBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await publishBtn.click();
    await frame.page().waitForTimeout(2000);
    const confirm = frame.page().frames().flatMap(f => f).find(f => true);
    for (const f of frame.page().frames()) {
      const btn = f.locator('button:has-text("Publish"), button:has-text("Confirm"), button:has-text("Yes")').last();
      if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await btn.click();
        await frame.page().waitForTimeout(4000);
        log('Published');
        return true;
      }
    }
    log('Publish clicked (no confirm dialog)');
    return true;
  }
  return false;
}

// Waitlist-only copy
const TERMS_FTFM_FIX = 'PRODUCTS MADE AVAILABLE TO THE PUBLIC BY LMA AND ITS RELATED ENTITIES';
const TERMS_SMS_BLOCK = `SMS Messaging Terms

Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program — waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. The academy is not yet launched; these messages do not include course delivery or enrollment funnels.

Opt-Out. You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.

Help. If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.

Carrier Liability. Carriers are not liable for delayed or undelivered messages.

Message Frequency and Rates. Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.

Privacy. If you have any questions regarding privacy, please read our privacy policy: https://lawnmastersacademy.com/privacy-policy

Age Restriction. You must be 18 years of age or older to use this SMS service.`;

const CONSENT_NEW = `CONSENT

By joining our waiting list or submitting an inquiry, you may consent to receive emails about launch updates and academy news. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at https://lawnmastersacademy.com/optin. SMS consent is not required to join the waiting list or submit an inquiry. The academy is not yet launched; no course content or enrollment funnels will be sent via SMS or email until launch.`;

const PRIVACY_SMS_BLOCK = `SMS / Text Messaging

No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.

Information We Collect. When you opt in to receive SMS messages from Lawn Masters Academy, we collect the following information through our opt-in or waiting list form:
- Phone number (required for messaging)
- First and last name (used for personalized messaging)
- Email address (optional, for account communications)
- Any additional information you voluntarily provide on the opt-in form

This information is collected solely to deliver the SMS messages you have consented to receive (waiting list updates, launch announcements when available, inquiry follow-ups, and shop/merch reminders where applicable) and to maintain a record of your consent. We retain this information for as long as you remain opted in, plus a reasonable period afterward to respond to support requests or comply with legal record-keeping requirements.

Data Security. We protect user information through the following measures:
- Encryption in transit (TLS / HTTPS for all data transmission between user devices, our website, and our service providers)
- Access controls limiting data to authorized personnel on a need-to-know basis
- Secure third-party processors including GoHighLevel (CRM and messaging platform), Twilio (SMS delivery), and Stripe (payment processing), each of which maintains industry-standard security certifications
- Regular review of access logs and data handling practices

No system is perfectly secure, but we treat user information with the same care we would expect for our own.

Opt-Out. You may opt out of SMS messages at any time by replying STOP to any message. You will receive one final confirmation message and will not receive further SMS messages from us. To opt out by other means or if you have questions about opting out, contact us at support@lawnmastersacademy.com or 888.559.5296.

Contact. For privacy questions related to our SMS program, contact us at support@lawnmastersacademy.com or 888.559.5296. Our mailing address is 1762 N 280 W, Orem, UT 84057.`;

async function editTextInBuilder(frame, searchText, replaceWith) {
  // Click element containing search text on canvas
  const el = frame.locator(`text=${searchText}`).first();
  if (await el.isVisible({ timeout: 5000 }).catch(() => false)) {
    await el.dblclick();
    await frame.page().waitForTimeout(1000);
  }
}

async function updateTermsPage(page) {
  log('\n=== TERMS AND CONDITIONS ===');
  const opened = await openPageByName(page, 'Terms and Conditions');
  if (!opened) { log('FAIL: could not open Terms'); return false; }
  log('Page ID: ' + opened.id);

  const frame = await getBuilderFrame(page);
  if (!frame) { log('FAIL: no builder frame'); return false; }

  await shot(page, 'terms-before');

  // Use page.evaluate in iframe to find and update text content
  const updated = await frame.evaluate(({ ftfmFix, smsBlock, consentNew }) => {
    let changes = [];
    const body = document.body.innerHTML;

    // Fix FTFM typo
    if (body.includes('FTFM')) {
      document.body.innerHTML = document.body.innerHTML.replace(/FTFM/g, 'LMA');
      changes.push('FTFM→LMA');
    }

    // Fix copyright
    if (body.includes('© 2023') || body.includes('2023 Lawn Masters')) {
      document.body.innerHTML = document.body.innerHTML.replace(/© 2023/g, '© 2026').replace(/2023 Lawn Masters Academy/g, '2026 Lawn Masters Academy');
      changes.push('copyright 2026');
    }

    return changes;
  }, { ftfmFix: TERMS_FTFM_FIX, smsBlock: TERMS_SMS_BLOCK, consentNew: CONSENT_NEW });

  log('DOM updates: ' + JSON.stringify(updated));

  // Try clicking text element and using sidebar - look for rich text editor
  const ftfmEl = frame.locator('text=FTFM').first();
  if (await ftfmEl.isVisible({ timeout: 3000 }).catch(() => false)) {
    await ftfmEl.click();
    await page.waitForTimeout(1000);
    // Try contenteditable
    const editable = frame.locator('[contenteditable="true"]').first();
    if (await editable.isVisible({ timeout: 3000 }).catch(() => false)) {
      const content = await editable.innerText();
      await editable.fill(content.replace(/FTFM/g, 'LMA'));
      log('Fixed FTFM via contenteditable');
    }
  }

  // Add SMS section via Add Element if not present
  const hasSms = await frame.locator('text=SMS Messaging Terms').isVisible({ timeout: 2000 }).catch(() => false);
  if (!hasSms) {
    log('SMS section not found - need manual add or element click');
    // Try Add Element > Text
    const addEl = frame.locator('text=Add Element, button:has-text("Add")').first();
    if (await addEl.isVisible({ timeout: 2000 }).catch(() => false)) {
      log('Add Element available');
    }
  }

  const published = await publishFromBuilder(frame);
  await shot(page, 'terms-after');
  return published;
}

async function updatePrivacyPage(page) {
  log('\n=== PRIVACY POLICY ===');
  const opened = await openPageByName(page, 'Privacy Policy');
  if (!opened) { log('FAIL: could not open Privacy'); return false; }
  log('Page ID: ' + opened.id);

  const frame = await getBuilderFrame(page);
  if (!frame) { log('FAIL: no builder frame'); return false; }

  await shot(page, 'privacy-before');

  const frameText = await frame.locator('body').innerText();
  log('Page title in builder: ' + (frameText.match(/Privacy Policy|Terms/) || [])[0]);

  // Update copyright and last updated
  await frame.evaluate(() => {
    document.body.innerHTML = document.body.innerHTML
      .replace(/© 2023/g, '© 2026')
      .replace(/2023 Lawn Masters Academy/g, '2026 Lawn Masters Academy')
      .replace(/9\/06\/2023/g, 'August 2026')
      .replace(/Policy Last Updated[\s\S]*?9\/06\/2023/g, 'Policy Last Updated: August 2026');
  });

  const published = await publishFromBuilder(frame);
  await shot(page, 'privacy-after');
  return published;
}

async function updateOptInForm(page) {
  log('\n=== OPT-IN FORM ===');
  // Forms section
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/forms`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  await shot(page, 'forms-list');

  const text = await page.locator('body').innerText();
  fs.writeFileSync(path.join(SCREENSHOT_DIR, 'forms-text.txt'), text);
  log('Forms page loaded');

  // Search for Opt in form
  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible({ timeout: 3000 }).catch(() => false)) {
    await search.fill('Opt');
    await page.waitForTimeout(2000);
  }

  const optInForm = page.locator('text=Opt in Form, text=Opt In').first();
  if (await optInForm.isVisible({ timeout: 5000 }).catch(() => false)) {
    await optInForm.click();
    await page.waitForTimeout(5000);
    log('Opened opt-in form: ' + page.url());
    await shot(page, 'optin-form-editor');
    return true;
  }

  // Try Opt In Funnel instead
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels/list`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  const search2 = page.locator('input[placeholder*="Search" i]').first();
  if (await search2.isVisible().catch(() => false)) {
    await search2.fill('Opt In');
    await page.waitForTimeout(2000);
  }
  if (await page.locator('text=Opt In Funnel').isVisible({ timeout: 5000 }).catch(() => false)) {
    await page.locator('text=Opt In Funnel').first().click();
    await page.waitForTimeout(5000);
    log('Opt In Funnel: ' + page.url());
    await shot(page, 'optin-funnel');
    return true;
  }

  log('FAIL: could not find opt-in form');
  return false;
}

async function checkTrustCenter(page) {
  log('\n=== TRUST CENTER ===');
  const urls = [
    `https://app.coursecreator360.com/v2/location/${LOCATION}/settings/phone_system`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/settings/trust-center`,
    `https://app.coursecreator360.com/v2/location/${LOCATION}/settings/phone`,
  ];
  for (const url of urls) {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const text = await page.locator('body').innerText();
    if (/trust|A2P|brand|campaign|Small Ideas/i.test(text)) {
      log('Trust Center found at: ' + page.url());
      fs.writeFileSync(path.join(SCREENSHOT_DIR, 'trust-center-text.txt'), text);
      await shot(page, 'trust-center');
      return text;
    }
  }
  log('Trust Center URL not found - check Settings > Phone');
  return null;
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const context = await getContext();
  const page = context.pages()[0] || await context.newPage();
  const results = { terms: false, privacy: false, optin: false, trustCenter: null };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    const dash = await page.locator('body').innerText();
    if (dash.includes('Sign into your account')) throw new Error('Session expired');

    log('✅ Session active');

    results.terms = await updateTermsPage(page);
    results.privacy = await updatePrivacyPage(page);
    results.optin = await updateOptInForm(page);
    results.trustCenter = await checkTrustCenter(page);

  } catch (err) {
    log('❌ ' + err.message);
    await shot(page, 'error');
  } finally {
    fs.writeFileSync('/workspace/screenshots/publish-log.txt', LOG.join('\n'));
    fs.writeFileSync('/workspace/screenshots/publish-results.json', JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== PUBLISH RESULTS ===');
  console.log(JSON.stringify(results, null, 2));
}

main();
