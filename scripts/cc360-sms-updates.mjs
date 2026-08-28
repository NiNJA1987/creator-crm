/**
 * CC360 Sites editor - SMS/A2P legal page updates for Lawn Masters Academy
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION_ID = 'alOLqcX9l96UBB4cGfjF';
const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';
const SCREENSHOT_DIR = '/workspace/screenshots';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const OPTIN_DISCLOSURE = `☐ I consent to receive text messages from Lawn Masters Academy about promotional offers, course updates, cart reminders, and occasional marketing communications at the phone number provided. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out.`;

const OPTIN_FOOTER = `Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894). See our Privacy Policy (https://lawnmastersacademy.com/privacy-policy) and Terms & Conditions (https://lawnmastersacademy.com/terms-and-conditions).`;

const PRIVACY_SMS_SECTION = `## SMS / Text Messaging

No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties.

**Information We Collect.** When you opt in to receive SMS messages from Lawn Masters Academy, we collect the following information through our opt-in form:

- Phone number (required for messaging)
- First and last name (used for personalized messaging)
- Email address (optional, for account communications)
- Any additional information you voluntarily provide on the opt-in form

This information is collected solely to deliver the SMS messages you have consented to receive and to maintain a record of your consent. We retain this information for as long as you remain opted in, plus a reasonable period afterward to respond to support requests or comply with legal record-keeping requirements.

**Data Security.** We protect user information through the following measures:

- Encryption in transit (TLS / HTTPS for all data transmission between user devices, our website, and our service providers)
- Access controls limiting data to authorized personnel on a need-to-know basis
- Secure third-party processors including GoHighLevel (CRM and messaging platform), Twilio (SMS delivery), and Stripe (payment processing), each of which maintains industry-standard security certifications
- Regular review of access logs and data handling practices

No system is perfectly secure, but we treat user information with the same care we would expect for our own.

**Opt-Out.** You may opt out of SMS messages at any time by replying STOP to any message. You will receive one final confirmation message and will not receive further SMS messages from us. To opt out by other means or if you have questions about opting out, contact us at support@lawnmastersacademy.com or 888.559.5296.

**Contact.** For privacy questions related to our SMS program, contact us at support@lawnmastersacademy.com or 888.559.5296. Our mailing address is 1762 N 280 W, Orem, UT 84057.`;

const TERMS_SMS_SECTION = `## SMS Messaging Terms

**Lawn Masters Academy SMS Alerts Program** — promotional offers, course updates, cart reminders, account notifications, and occasional marketing communications.

**Opt-Out.** You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.

**Help.** If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.

**Carrier Liability.** Carriers are not liable for delayed or undelivered messages.

**Message Frequency and Rates.** Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.

**Privacy.** If you have any questions regarding privacy, please read our privacy policy: https://lawnmastersacademy.com/privacy-policy

**Age Restriction.** You must be 18 years of age or older to use this SMS service.`;

const CONSENT_SECTION = `## CONSENT

Upon purchasing a course, virtual lawn assessment, or on-site assessment from LMA, you consent to receive emails about content updates, promotions, and various other newsletters. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at https://lawnmastersacademy.com/optin. SMS consent is not required to purchase any product or service.`;

async function screenshot(page, name) {
  const p = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: true });
  console.log(`Screenshot: ${p}`);
}

async function main() {
  const browser = await chromium.launch({
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();

  try {
    // Try CC360 / GHL login URLs
    const loginUrls = [
      'https://app.coursecreator360.com/',
      'https://app.gohighlevel.com/',
      'https://app.leadconnectorhq.com/',
    ];

    let loggedIn = false;
    for (const url of loginUrls) {
      console.log(`Trying login at ${url}`);
      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      await screenshot(page, `login-attempt-${url.replace(/[^a-z]/gi, '-')}`);

      const emailField = page.locator('input[type="email"], input[name="email"], input[placeholder*="email" i]').first();
      if (await emailField.isVisible({ timeout: 5000 }).catch(() => false)) {
        await emailField.fill(EMAIL);
        const passField = page.locator('input[type="password"]').first();
        await passField.fill(PASSWORD);
        await page.locator('button[type="submit"], button:has-text("Sign in"), button:has-text("Log in")').first().click();
        await page.waitForTimeout(5000);
        await screenshot(page, 'after-login-submit');
        loggedIn = true;
        break;
      }
    }

    if (!loggedIn) {
      console.log('Could not find login form. Current URL:', page.url());
      await screenshot(page, 'login-failed');
    }

    // Wait for potential 2FA
    console.log('Waiting 30s for 2FA if needed...');
    await page.waitForTimeout(30000);
    await screenshot(page, 'after-2fa-wait');
    console.log('Current URL after login:', page.url());

    // Navigate to sites/funnels for location
    const sitesUrls = [
      `https://app.gohighlevel.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
      `https://app.gohighlevel.com/v2/location/${LOCATION_ID}/sites`,
      `https://app.leadconnectorhq.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
      `https://app.coursecreator360.com/v2/location/${LOCATION_ID}/funnels-websites/websites`,
    ];

    for (const sitesUrl of sitesUrls) {
      console.log(`Trying sites URL: ${sitesUrl}`);
      await page.goto(sitesUrl, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(3000);
      await screenshot(page, `sites-${sitesUrl.split('/')[2]}`);
      if (!page.url().includes('login') && !page.url().includes('signin')) {
        console.log('Reached:', page.url());
        break;
      }
    }

    console.log('Final URL:', page.url());
    console.log('Page title:', await page.title());

    // Dump page text for analysis
    const bodyText = await page.locator('body').innerText().catch(() => '');
    fs.writeFileSync('/workspace/screenshots/page-text.txt', bodyText);
    console.log('Page text saved to screenshots/page-text.txt');

  } catch (err) {
    console.error('Error:', err);
    await screenshot(page, 'error');
  } finally {
    // Keep browser open briefly for inspection
    await page.waitForTimeout(5000);
    await browser.close();
  }
}

main();
