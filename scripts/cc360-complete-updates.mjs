/**
 * CC360 SMS/A2P Legal Pages + P2 Polish - uses copied Chrome profile session
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SCREENSHOT_DIR = '/workspace/screenshots';
const LOG = [];

function log(msg) { console.log(msg); LOG.push(msg); }

async function shot(page, name) {
  const p = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({ path: p, fullPage: true });
  log(`📸 ${name}`);
}

async function wait(page, ms = 2000) {
  await page.waitForTimeout(ms);
}

async function getContext() {
  return chromium.launchPersistentContext(PROFILE, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

// Content blocks
const OPTIN_DISCLOSURE = `<p>I consent to receive text messages from Lawn Masters Academy about promotional offers, course updates, cart reminders, and occasional marketing communications at the phone number provided. Message frequency may vary. Message &amp; data rates may apply. Text HELP for help, reply STOP to opt-out.</p>`;

const OPTIN_DBA = `<p>Lawn Masters Academy is operated by <strong>Small Ideas LLC</strong> (EIN 03-0508894). See our <a href="https://lawnmastersacademy.com/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a> and <a href="https://lawnmastersacademy.com/terms-and-conditions" target="_blank" rel="noopener">Terms &amp; Conditions</a>.</p>`;

const PRIVACY_SMS = `<h2>SMS / Text Messaging</h2>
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
<p><strong>Contact.</strong> For privacy questions related to our SMS program, contact us at support@lawnmastersacademy.com or 888.559.5296. Our mailing address is 1762 N 280 W, Orem, UT 84057.</p>`;

const TERMS_SMS = `<h2>SMS Messaging Terms</h2>
<p><strong>Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program</strong> — promotional offers, course updates, cart reminders, account notifications, and occasional marketing communications.</p>
<p><strong>Opt-Out.</strong> You can cancel the SMS service at any time. Just text "STOP" to the number from which you received messages. After you send the SMS message "STOP" to us, we will send you an SMS message to confirm that you have been unsubscribed. After this, you will no longer receive SMS messages from us. If you want to join again, just sign up as you did the first time and we will start sending SMS messages to you again.</p>
<p><strong>Help.</strong> If you are experiencing issues with the messaging program you can reply with the keyword HELP for more assistance, or you can get help directly at support@lawnmastersacademy.com or 888.559.5296.</p>
<p><strong>Carrier Liability.</strong> Carriers are not liable for delayed or undelivered messages.</p>
<p><strong>Message Frequency and Rates.</strong> Message and data rates may apply. Message frequency varies. If you have any questions about your text plan or data plan, it is best to contact your wireless provider.</p>
<p><strong>Privacy.</strong> If you have any questions regarding privacy, please read our privacy policy: <a href="https://lawnmastersacademy.com/privacy-policy">https://lawnmastersacademy.com/privacy-policy</a></p>
<p><strong>Age Restriction.</strong> You must be 18 years of age or older to use this SMS service.</p>`;

const CONSENT_HTML = `<h2>CONSENT</h2>
<p>Upon purchasing a course, virtual lawn assessment, or on-site assessment from LMA, you consent to receive emails about content updates, promotions, and various other newsletters. Email consent is separate from SMS consent. To receive text messages, you must separately opt in by checking the SMS consent box on our opt-in form at <a href="https://lawnmastersacademy.com/optin">https://lawnmastersacademy.com/optin</a>. SMS consent is not required to purchase any product or service.</p>`;

async function navigateToSites(page) {
  // Click Sites in sidebar
  const sitesLink = page.locator('a, span, div').filter({ hasText: /^Sites$/ }).first();
  if (await sitesLink.isVisible({ timeout: 5000 }).catch(() => false)) {
    await sitesLink.click();
    await wait(page, 3000);
  } else {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await wait(page, 5000);
  }
  await shot(page, 'sites-list');
  log('Sites URL: ' + page.url());
}

async function openWebsiteBuilder(page) {
  // Look for website/funnel entries
  const text = await page.locator('body').innerText();
  fs.writeFileSync(path.join(SCREENSHOT_DIR, 'sites-text.txt'), text);
  
  // Try clicking on main website
  const websiteSelectors = [
    'text=Lawn Masters Academy',
    'text=lawnmastersacademy',
    'text=Website',
    'a:has-text("Edit")',
    'button:has-text("Edit")',
  ];
  
  for (const sel of websiteSelectors) {
    const el = page.locator(sel).first();
    if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
      log(`Clicking: ${sel}`);
      await el.click();
      await wait(page, 3000);
      break;
    }
  }
  await shot(page, 'website-opened');
}

async function findAndOpenPage(page, slug, pageName) {
  log(`\n=== Opening page: /${slug} ===`);
  
  // Search for page
  const searchInput = page.locator('input[placeholder*="search" i], input[type="search"]').first();
  if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchInput.fill(slug);
    await wait(page, 2000);
  }

  // Click page link
  const pageLink = page.locator(`a:has-text("${pageName}"), button:has-text("${pageName}"), [href*="${slug}"]`).first();
  if (await pageLink.isVisible({ timeout: 5000 }).catch(() => false)) {
    await pageLink.click();
    await wait(page, 3000);
  } else {
    // Try pages tab
    const pagesTab = page.locator('text=Pages').first();
    if (await pagesTab.isVisible({ timeout: 2000 }).catch(() => false)) {
      await pagesTab.click();
      await wait(page, 2000);
    }
    const link2 = page.locator(`text=${slug}`).first();
    if (await link2.isVisible({ timeout: 3000 }).catch(() => false)) {
      await link2.click();
      await wait(page, 3000);
    }
  }
  
  // Click Edit button if on page list
  const editBtn = page.locator('button:has-text("Edit"), a:has-text("Edit")').first();
  if (await editBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await editBtn.click();
    await wait(page, 5000);
  }
  
  await shot(page, `page-${slug}-editor`);
  log('Editor URL: ' + page.url());
}

async function publishPage(page) {
  log('Publishing page...');
  const publishSelectors = [
    'button:has-text("Publish")',
    'button:has-text("Update")',
    'button:has-text("Save")',
    '[data-testid*="publish"]',
  ];
  for (const sel of publishSelectors) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await btn.click();
      await wait(page, 2000);
      // Confirm publish dialog
      const confirm = page.locator('button:has-text("Publish"), button:has-text("Confirm"), button:has-text("Yes")').last();
      if (await confirm.isVisible({ timeout: 3000 }).catch(() => false)) {
        await confirm.click();
        await wait(page, 3000);
      }
      log('Published');
      return true;
    }
  }
  log('Publish button not found');
  return false;
}

async function exploreSitesUI(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(page, 5000);
  await shot(page, 'sites-websites');
  
  const text = await page.locator('body').innerText();
  fs.writeFileSync(path.join(SCREENSHOT_DIR, 'sites-websites-text.txt'), text);
  log('Sites page text saved');
  
  // List all clickable elements with relevant text
  const links = await page.locator('a, button').allTextContents();
  const relevant = links.filter(t => /edit|page|site|funnel|optin|privacy|terms|lawn/i.test(t)).map(t => t.trim()).filter(Boolean);
  log('Relevant UI elements: ' + relevant.slice(0, 30).join(' | '));
  
  return text;
}

async function main() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const context = await getContext();
  const page = context.pages()[0] || await context.newPage();

  try {
    // Verify logged in
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await wait(page, 5000);
    
    const dashText = await page.locator('body').innerText();
    if (dashText.includes('Sign into your account')) throw new Error('Not logged in');

    log('✅ Session active');

    // Explore sites UI
    await exploreSitesUI(page);

    // Try funnels route too
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await wait(page, 5000);
    await shot(page, 'funnels-list');
    const funnelText = await page.locator('body').innerText();
    fs.writeFileSync(path.join(SCREENSHOT_DIR, 'funnels-text.txt'), funnelText);
    log('Funnels text saved');

    // Try sites/funnels builder direct URLs
    const builderUrls = [
      `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites`,
      `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels/list`,
      `https://app.coursecreator360.com/v2/location/${LOCATION}/sites`,
    ];
    for (const url of builderUrls) {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await wait(page, 3000);
      log(`URL ${url}: ${(await page.locator('body').innerText()).slice(0, 200)}`);
    }

  } catch (err) {
    log('❌ Error: ' + err.message);
    await shot(page, 'error');
  } finally {
    fs.writeFileSync('/workspace/screenshots/automation-log.txt', LOG.join('\n'));
    await context.close();
  }
}

main();
