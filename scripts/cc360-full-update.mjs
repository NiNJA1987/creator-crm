/**
 * CC360 full site update script - runs after 2FA code is provided via env OTP_CODE
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION_ID = 'alOLqcX9l96UBB4cGfjF';
const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';
const OTP_CODE = process.env.OTP_CODE || process.argv[2] || '';
const SCREENSHOT_DIR = '/workspace/screenshots';
const ARTIFACT_DIR = '/workspace/cc360-content';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACT_DIR, { recursive: true });

// === SECTION C: Opt-in disclosure ===
const OPTIN_CHECKBOX_LABEL = 'Opt in to Receive SMS Notifications, Alerts & Occasional Marketing Communication.';

const OPTIN_DISCLOSURE_HTML = `<p><strong>SMS Consent (Optional):</strong></p>
<p>☐ I consent to receive text messages from Lawn Masters Academy about promotional offers, course updates, cart reminders, and occasional marketing communications at the phone number provided. Message frequency may vary. Message &amp; data rates may apply. Text HELP for help, reply STOP to opt-out.</p>
<p>Lawn Masters Academy is operated by <strong>Small Ideas LLC</strong> (EIN 03-0508894). See our <a href="https://lawnmastersacademy.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a> and <a href="https://lawnmastersacademy.com/terms-and-conditions" target="_blank" rel="noopener">Terms &amp; Conditions</a>.</p>`;

// === SECTION A: Privacy Policy SMS section ===
const PRIVACY_SMS_SECTION = `
<h2>SMS / Text Messaging</h2>
<p>No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.</p>
<p><strong>Information We Collect.</strong> When you opt in to receive SMS messages from Lawn Masters Academy, we collect the following information through our opt-in form:</p>
<ul>
<li>Phone number (required for messaging)</li>
<li>First and last name (used for personalized messaging)</li>
<li>Email address (optional, for account communications)</li>
<li>Any additional information you voluntarily provide on the opt-in form</li>
</ul>
<p>This information is collected solely to deliver the SMS messages you have consented to receive and to maintain a record of your consent. We retain this information for as long as you remain opted in, plus a reasonable period afterward to respond to support requests or comply with legal record-keeping requirements.</p>
<p><strong>Data Security.</strong> We protect user information through the following measures:</p>
<ul>
<li>Encryption in transit (TLS / HTTPS for all data transmission between user devices, our website, and our service providers)</li>
<li>Access controls limiting data to authorized personnel on a need-to-know basis</li>
<li>Secure third-party processors including GoHighLevel (CRM and messaging platform), Twilio (SMS delivery), and Stripe (payment processing), each of which maintains industry-standard security certifications</li>
<li>Regular review of access logs and data handling practices</li>
</ul>
<p>No system is perfectly secure, but we treat user information with the same care we would expect for our own.</p>
<p><strong>Opt-Out.</strong> You may opt out of SMS messages at any time by replying STOP to any message. You will receive one final confirmation message and will not receive further SMS messages from us. To opt out by other means or if you have questions about opting out, contact us at support@lawnmastersacademy.com or 888.559.5296.</p>
<p><strong>Contact.</strong> For privacy questions related to our SMS program, contact us at support@lawnmastersacademy.com or 888.559.5296. Our mailing address is 1762 N 280 W, Orem, UT 84057.</p>
`;

// === SECTION B: Terms SMS Messaging Terms (7 clauses) ===
const TERMS_SMS_SECTION = `
<h2>SMS Messaging Terms</h2>
<p><strong>Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program</strong> — promotional offers, course updates, cart reminders, account notifications, and occasional marketing communications.</p>
<p><strong>Opt-Out.</strong> You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.</p>
<p><strong>Help.</strong> If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.</p>
<p><strong>Carrier Liability.</strong> Carriers are not liable for delayed or undelivered messages.</p>
<p><strong>Message Frequency and Rates.</strong> Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.</p>
<p><strong>Privacy.</strong> If you have any questions regarding privacy, please read our privacy policy: <a href="https://lawnmastersacademy.com/privacy-policy">https://lawnmastersacademy.com/privacy-policy</a></p>
<p><strong>Age Restriction.</strong> You must be 18 years of age or older to use this SMS service.</p>
`;

const CONSENT_SECTION = `<h2>CONSENT</h2>
<p>Upon purchasing a course, virtual lawn assessment, or on-site assessment from LMA, you consent to receive emails about content updates, promotions, and various other newsletters. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at <a href="https://lawnmastersacademy.com/optin">https://lawnmastersacademy.com/optin</a>. SMS consent is not required to purchase any product or service.</p>`;

// Save content artifacts
fs.writeFileSync(path.join(ARTIFACT_DIR, 'optin-disclosure.html'), OPTIN_DISCLOSURE_HTML);
fs.writeFileSync(path.join(ARTIFACT_DIR, 'privacy-sms-section.html'), PRIVACY_SMS_SECTION);
fs.writeFileSync(path.join(ARTIFACT_DIR, 'terms-sms-section.html'), TERMS_SMS_SECTION);
fs.writeFileSync(path.join(ARTIFACT_DIR, 'consent-section.html'), CONSENT_SECTION);

async function screenshot(page, name) {
  const p = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: true });
  console.log(`Screenshot: ${p}`);
}

async function login(page) {
  await page.goto('https://app.coursecreator360.com/', { waitUntil: 'networkidle', timeout: 60000 });
  
  const bodyText = await page.locator('body').innerText();
  if (bodyText.includes('Sign into your account')) {
    await page.locator('input[type="email"]').first().fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('button:has-text("Sign in")').first().click();
    await page.waitForTimeout(5000);
  }

  if (await page.locator('text=Verify Security Code').isVisible({ timeout: 5000 }).catch(() => false)) {
    if (!OTP_CODE) {
      // Try phone 2FA
      const phoneOption = page.locator('text=Send code to phone');
      if (await phoneOption.isVisible().catch(() => false)) {
        await phoneOption.click();
        await page.waitForTimeout(1000);
      }
      await page.locator('button:has-text("Send Security Code")').click();
      await page.waitForTimeout(3000);
      throw new Error('OTP_CODE required. Pass as env var or argument.');
    }

    // Enter OTP
    const digits = OTP_CODE.replace(/\D/g, '').split('');
    const inputs = page.locator('input[type="text"], input[inputmode="numeric"]');
    const count = await inputs.count();
    console.log(`Found ${count} OTP inputs, code length ${digits.length}`);
    
    for (let i = 0; i < Math.min(digits.length, count); i++) {
      await inputs.nth(i).fill(digits[i]);
    }
    await page.waitForTimeout(5000);
    await screenshot(page, 'after-otp-entry');
  }

  // Wait for dashboard
  for (let i = 0; i < 24; i++) {
    const text = await page.locator('body').innerText();
    if (!text.includes('Verify Security Code') && !text.includes('Sign into your account')) {
      console.log('Login successful');
      return true;
    }
    await page.waitForTimeout(5000);
  }
  return false;
}

async function navigateToSites(page) {
  const urls = [
    `https://app.coursecreator360.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
    `https://app.gohighlevel.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
    `https://app.leadconnectorhq.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
  ];
  for (const url of urls) {
    console.log(`Navigating to ${url}`);
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await screenshot(page, 'sites-page');
    const text = await page.locator('body').innerText();
    if (!text.includes('Sign into your account') && !text.includes('Verify Security Code')) {
      return true;
    }
  }
  return false;
}

async function main() {
  const browser = await chromium.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await context.newPage();

  try {
    const loggedIn = await login(page);
    if (!loggedIn) {
      await screenshot(page, 'login-failed');
      throw new Error('Login failed');
    }
    await screenshot(page, 'dashboard');

    const sitesOk = await navigateToSites(page);
    if (!sitesOk) throw new Error('Could not reach sites editor');

    const bodyText = await page.locator('body').innerText();
    fs.writeFileSync('/workspace/screenshots/sites-text.txt', bodyText);
    console.log('Sites page text saved');

    // Look for website/funnel entries
    const links = await page.locator('a, button, [role="button"]').allTextContents();
    console.log('Clickable elements:', links.filter(t => t.trim()).slice(0, 30).join(' | '));

  } catch (err) {
    console.error('Error:', err.message);
    await screenshot(page, 'error-final');
  } finally {
    await browser.close();
  }
}

main();
