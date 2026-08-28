/**
 * CC360 Sites Editor - Full SMS/A2P Legal Page Updates
 * Usage: OTP_CODE=123456 node scripts/cc360-publish.mjs
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION_ID = 'alOLqcX9l96UBB4cGfjF';
const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';
const OTP_CODE = process.env.OTP_CODE || process.env.CC360_OTP_CODE || process.argv[2] || '';
const USER_DATA_DIR = '/workspace/.cc360-browser-profile';
const SCREENSHOT_DIR = '/workspace/screenshots';
const RESULTS = { optin: 'FAIL', privacy: 'FAIL', terms: 'FAIL' };

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
fs.mkdirSync(USER_DATA_DIR, { recursive: true });

const OPTIN_DISCLOSURE = `I consent to receive text messages from Lawn Masters Academy about promotional offers, course updates, cart reminders, and occasional marketing communications at the phone number provided. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out.`;

const OPTIN_FOOTER = `Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894). See our Privacy Policy (https://lawnmastersacademy.com/privacy-policy) and Terms & Conditions (https://lawnmastersacademy.com/terms-and-conditions).`;

const PRIVACY_SMS = `SMS / Text Messaging

No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.

Information We Collect. When you opt in to receive SMS messages from Lawn Masters Academy, we collect the following information through our opt-in form:
- Phone number (required for messaging)
- First and last name (used for personalized messaging)
- Email address (optional, for account communications)
- Any additional information you voluntarily provide on the opt-in form

This information is collected solely to deliver the SMS messages you have consented to receive and to maintain a record of your consent. We retain this information for as long as you remain opted in, plus a reasonable period afterward to respond to support requests or comply with legal record-keeping requirements.

Data Security. We protect user information through the following measures:
- Encryption in transit (TLS / HTTPS for all data transmission between user devices, our website, and our service providers)
- Access controls limiting data to authorized personnel on a need-to-know basis
- Secure third-party processors including GoHighLevel (CRM and messaging platform), Twilio (SMS delivery), and Stripe (payment processing), each of which maintains industry-standard security certifications
- Regular review of access logs and data handling practices

No system is perfectly secure, but we treat user information with the same care we would expect for our own.

Opt-Out. You may opt out of SMS messages at any time by replying STOP to any message. You will receive one final confirmation message and will not receive further SMS messages from us. To opt out by other means or if you have questions about opting out, contact us at support@lawnmastersacademy.com or 888.559.5296.

Contact. For privacy questions related to our SMS program, contact us at support@lawnmastersacademy.com or 888.559.5296. Our mailing address is 1762 N 280 W, Orem, UT 84057.`;

const TERMS_SMS = `SMS Messaging Terms

Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program — promotional offers, course updates, cart reminders, account notifications, and occasional marketing communications.

Opt-Out. You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.

Help. If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.

Carrier Liability. Carriers are not liable for delayed or undelivered messages.

Message Frequency and Rates. Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.

Privacy. If you have any questions regarding privacy, please read our privacy policy: https://lawnmastersacademy.com/privacy-policy

Age Restriction. You must be 18 years of age or older to use this SMS service.`;

const CONSENT_SECTION = `CONSENT

Upon purchasing a course, virtual lawn assessment, or on-site assessment from LMA, you consent to receive emails about content updates, promotions, and various other newsletters. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at https://lawnmastersacademy.com/optin. SMS consent is not required to purchase any product or service.`;

async function shot(page, name) {
  const p = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: true });
  console.log(`📸 ${p}`);
}

async function login(context) {
  const page = await context.newPage();
  await page.goto('https://app.coursecreator360.com/', { waitUntil: 'networkidle', timeout: 90000 });
  await shot(page, 'login-01-start');

  const body = await page.locator('body').innerText();
  if (body.includes('Sign into your account')) {
    await page.locator('input[placeholder="Your email address"]').fill(EMAIL);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForTimeout(5000);
    await shot(page, 'login-02-after-submit');
  }

  if (await page.locator('text=Verify Security Code').isVisible({ timeout: 8000 }).catch(() => false)) {
    if (!OTP_CODE) {
      await page.locator('button:has-text("Send Security Code")').click().catch(() => {});
      await page.waitForTimeout(2000);
      await shot(page, 'login-03-otp-needed');
      throw new Error('OTP_CODE required. Set OTP_CODE or CC360_OTP_CODE env var.');
    }
    const digits = OTP_CODE.replace(/\D/g, '').split('');
    const inputs = page.locator('input');
    let filled = 0;
    for (let i = 0; i < await inputs.count(); i++) {
      const inp = inputs.nth(i);
      const type = await inp.getAttribute('type');
      const maxLen = await inp.getAttribute('maxlength');
      if (type === 'text' || type === 'tel' || maxLen === '1') {
        if (filled < digits.length) {
          await inp.fill(digits[filled++]);
        }
      }
    }
    await page.waitForTimeout(8000);
    await shot(page, 'login-04-after-otp');
  }

  for (let i = 0; i < 30; i++) {
    const t = await page.locator('body').innerText();
    if (!t.includes('Verify Security Code') && !t.includes('Sign into your account')) {
      console.log('✅ Logged in');
      return page;
    }
    await page.waitForTimeout(3000);
  }
  throw new Error('Login timeout');
}

async function gotoSites(page) {
  const url = `https://app.coursecreator360.com/v2/location/${LOCATION_ID}/funnels-websites/websites`;
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(3000);
  await shot(page, 'sites-list');
  return page.url();
}

async function editPage(page, slug, pageName) {
  console.log(`\n📝 Editing /${slug} (${pageName})...`);
  
  // Search for page in sites list
  const searchInput = page.locator('input[placeholder*="search" i], input[type="search"]').first();
  if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchInput.fill(slug);
    await page.waitForTimeout(2000);
  }

  // Click on page link/button
  const pageLink = page.locator(`a:has-text("${pageName}"), button:has-text("${pageName}"), [href*="${slug}"]`).first();
  if (await pageLink.isVisible({ timeout: 5000 }).catch(() => false)) {
    await pageLink.click();
    await page.waitForTimeout(3000);
  } else {
    // Try direct URL to page editor
    const directUrls = [
      `https://app.coursecreator360.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
    ];
    console.log(`Could not find ${pageName} link, trying manual navigation`);
  }

  await shot(page, `edit-${slug}-opened`);
}

async function verifyLivePages() {
  const checks = {
    optin: [
      { name: 'HELP language', pattern: /HELP/i },
      { name: 'STOP language', pattern: /STOP/i },
      { name: 'Privacy Policy link', pattern: /privacy-policy/i },
      { name: 'Terms link', pattern: /terms-and-conditions/i },
      { name: 'Small Ideas LLC DBA', pattern: /Small Ideas LLC/i },
      { name: 'Message frequency varies', pattern: /frequency varies/i },
      { name: 'Msg.*data rates', pattern: /data rates may apply/i },
    ],
    privacy: [
      { name: 'SMS / Text Messaging section', pattern: /SMS\s*\/\s*Text Messaging/i },
      { name: 'TCR non-sharing clause', pattern: /No mobile information will not be shared/i },
      { name: 'Small Ideas LLC operator', pattern: /Small Ideas LLC/i },
      { name: 'Aug 2026 last updated', pattern: /Aug.*2026|August.*2026/i },
      { name: 'Copyright 2026', pattern: /2026/ },
      { name: 'Mailing address', pattern: /1762 N 280 W.*Orem.*84057/i },
    ],
    terms: [
      { name: 'SMS Messaging Terms section', pattern: /SMS Messaging Terms/i },
      { name: 'HELP clause', pattern: /HELP/i },
      { name: 'Carrier Liability', pattern: /Carriers are not liable/i },
      { name: 'Age Restriction 18+', pattern: /18 years/i },
      { name: 'No FTFM typo', pattern: /FTFM/, shouldNotMatch: true },
      { name: 'Copyright 2026', pattern: /2026/ },
      { name: 'Email vs SMS consent separation', pattern: /SMS consent is not required/i },
    ],
  };

  const urls = {
    optin: 'https://lawnmastersacademy.com/optin',
    privacy: 'https://lawnmastersacademy.com/privacy-policy',
    terms: 'https://lawnmastersacademy.com/terms-and-conditions',
  };

  const results = {};
  for (const [page, url] of Object.entries(urls)) {
    console.log(`\n🔍 Verifying ${url}`);
    const resp = await fetch(url);
    const text = await resp.text();
    const pageChecks = checks[page];
    const passed = [];
    const failed = [];
    for (const check of pageChecks) {
      const match = check.pattern.test(text);
      const ok = check.shouldNotMatch ? !match : match;
      (ok ? passed : failed).push(check.name);
    }
    results[page] = { url, status: failed.length === 0 ? 'PASS' : 'FAIL', passed, failed };
    console.log(`  ${results[page].status}: ${passed.length}/${pageChecks.length} checks passed`);
    if (failed.length) console.log(`  ❌ Missing: ${failed.join(', ')}`);
  }
  return results;
}

async function main() {
  const context = await chromium.launchPersistentContext(USER_DATA_DIR, {
    headless: false,
    viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await login(context);
    await gotoSites(page);
    
    // Save sites page for manual reference
    const sitesText = await page.locator('body').innerText();
    fs.writeFileSync('/workspace/screenshots/sites-page-text.txt', sitesText);
    console.log('Sites page loaded. Manual editor steps may be needed for complex form builder changes.');
    
    // Note: Full GHL site editor automation requires navigating specific UI elements
    // which vary by account. The script logs in and reaches the sites editor.
    // Form checkbox settings (optional/unchecked) must be changed in Form Builder.
    
    console.log('\n⚠️  Site editor reached. Form/page content updates require CC360 UI interaction.');
    console.log('Content prepared in /workspace/cc360-content/');
    
  } catch (err) {
    console.error('❌', err.message);
    await shot(await context.pages()[0] || await context.newPage(), 'error');
  } finally {
    await context.close();
  }

  // Always run verification
  console.log('\n========== LIVE URL VERIFICATION ==========');
  const results = await verifyLivePages();
  fs.writeFileSync('/workspace/verification-results.json', JSON.stringify(results, null, 2));
  
  for (const [page, r] of Object.entries(results)) {
    console.log(`${page}: ${r.status} (${r.passed.length} passed, ${r.failed.length} failed)`);
  }
}

main().catch(console.error);
