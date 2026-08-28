/**
 * CC360 editor v4 — Ask AI + sidebar nav + form builder for opt-in
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

const TERMS_ID = 'cuAerpt7o2AJ5LOh8PLF';
const PRIVACY_ID = 'JdFTwR262qeRr2ZvSULr';

const TERMS_AI_PROMPT = `Add a new section at the bottom of this page titled "SMS Messaging Terms" with these exact clauses:

1. Small Ideas LLC DBA Lawn Masters Academy SMS Alerts Program — waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders. The academy is not yet launched; these messages do not include course delivery or enrollment funnels.

2. Opt-Out: Text STOP to unsubscribe with full confirmation flow.

3. Help: Reply HELP or contact support@lawnmastersacademy.com or 888.559.5296.

4. Carrier Liability: Carriers are not liable for delayed or undelivered messages.

5. Message Frequency and Rates: Message and data rates may apply. Message frequency varies.

6. Privacy link: https://lawnmastersacademy.com/privacy-policy

7. Age Restriction: You must be 18 years of age or older to use this SMS service.

Also fix: replace all "FTFM" with "LMA". Replace the CONSENT section to say waiting list/inquiry email consent is separate from SMS, academy not yet launched, no course funnels until launch. Update copyright to © 2026 Lawn Masters Academy.`;

const PRIVACY_AI_PROMPT = `Add a section titled "SMS / Text Messaging" with this exact TCR non-sharing clause verbatim:

"No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. Information sharing to subcontractors in support services, such as customer service, is permitted. All other use case categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties."

Also add Information We Collect for waitlist/opt-in SMS (phone, name, email optional) for waiting list updates and launch announcements only — academy not launched yet. Add Data Security, Opt-Out (STOP), and Contact with mailing address 1762 N 280 W, Orem, UT 84057. Add operator line Small Ideas LLC DBA Lawn Masters Academy. Update Policy Last Updated to August 2026 and copyright to © 2026 Lawn Masters Academy.`;

async function ctx() {
  return chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
}

async function frame(page) {
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 100) return f;
  }
  return null;
}

async function askAI(f, page, prompt) {
  log('Using Ask AI...');
  const input = f.locator('textarea, input[type="text"]').filter({ has: f.locator('xpath=..') }).last();
  // Try AI chat input
  const aiInput = f.locator('textarea[placeholder*="request" i], textarea[placeholder*="help" i], input[placeholder*="request" i]').first();
  if (!await aiInput.isVisible({ timeout: 5000 }).catch(() => false)) {
    const assist = f.getByText('Assist', { exact: false }).first();
    if (await assist.isVisible({ timeout: 3000 }).catch(() => false)) await assist.click();
    await page.waitForTimeout(1500);
  }
  const chat = f.locator('textarea').last();
  if (await chat.isVisible({ timeout: 5000 }).catch(() => false)) {
    await chat.fill(prompt);
    await page.waitForTimeout(1000);
    const gen = f.locator('button').filter({ hasText: /Generate|Send|Submit|Ask/i }).first();
    if (await gen.isVisible({ timeout: 3000 }).catch(() => false)) {
      await gen.click();
      log('AI prompt submitted, waiting 60s...');
      await page.waitForTimeout(60000);
      return true;
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60000);
    return true;
  }
  log('AI input not found');
  return false;
}

async function publish(f, page) {
  const pub = f.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 8000 }).catch(() => false)) return false;
  await pub.click();
  await page.waitForTimeout(3000);
  for (const fr of page.frames()) {
    const b = fr.locator('button').filter({ hasText: /^(Publish|Confirm|Yes|Update)$/ }).last();
    if (await b.isVisible({ timeout: 2000 }).catch(() => false)) {
      await b.click();
      await page.waitForTimeout(8000);
      return true;
    }
  }
  return true;
}

async function editPageWithAI(page, pageId, prompt, label) {
  log(`\n=== ${label} ===`);
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const f = await frame(page);
  if (!f) { log('No frame'); return false; }
  await askAI(f, page, prompt);
  const ok = await publish(f, page);
  log(`Published ${label}: ${ok}`);
  await page.screenshot({ path: path.join(OUT, `${label.toLowerCase().replace(/\s/g, '-')}-ai.png`), fullPage: true });
  return ok;
}

async function editOptInForm(page) {
  log('\n=== OPT-IN FORM ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/forms`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);

  // Ensure location context
  const text = await page.locator('body').innerText();
  if (text.includes('Agency Dashboard') || !text.includes('Lawn Masters')) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.getByText('Sites', { exact: true }).first().click();
    await page.waitForTimeout(2000);
    await page.getByText('Forms', { exact: true }).first().click();
    await page.waitForTimeout(4000);
  }

  fs.writeFileSync(path.join(OUT, 'forms-v4.txt'), await page.locator('body').innerText());

  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('Opt');
    await page.waitForTimeout(2500);
  }

  const formLink = page.locator('text=Opt in Form, text=Opt In Form, text=Opt In').first();
  if (!await formLink.isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Opt in form not found');
    return false;
  }
  await formLink.click();
  await page.waitForTimeout(8000);
  log('Form editor: ' + page.url());
  await page.screenshot({ path: path.join(OUT, 'form-editor.png'), fullPage: true });

  // Find terms_and_conditions field - make optional
  const tncField = page.locator('text=terms_and_conditions, text=T & C, text=SMS, text=Opt in to Receive').first();
  if (await tncField.isVisible({ timeout: 5000 }).catch(() => false)) {
    await tncField.click();
    await page.waitForTimeout(2000);
    // Toggle required off
    const reqToggle = page.locator('text=Required, label:has-text("Required")').first();
    if (await reqToggle.isVisible({ timeout: 3000 }).catch(() => false)) {
      await reqToggle.click();
      log('Toggled Required off');
    }
  }

  // Save form
  const save = page.locator('button').filter({ hasText: /^(Save|Update|Publish)$/ }).first();
  if (await save.isVisible({ timeout: 5000 }).catch(() => false)) {
    await save.click();
    await page.waitForTimeout(5000);
    log('Form saved');
    return true;
  }
  return false;
}

async function navToOptInFunnel(page) {
  log('\n=== OPT-IN FUNNEL PAGE ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.getByText('Sites', { exact: true }).first().click();
  await page.waitForTimeout(2000);
  await page.getByText('Funnels', { exact: true }).first().click();
  await page.waitForTimeout(4000);

  const search = page.locator('input[placeholder*="Search" i]').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('Opt In');
    await page.waitForTimeout(2500);
  }

  fs.writeFileSync(path.join(OUT, 'funnels-v4.txt'), await page.locator('body').innerText());

  if (!await page.locator('text=Opt In Funnel').isVisible({ timeout: 8000 }).catch(() => false)) {
    log('Opt In Funnel not found via sidebar nav');
    return false;
  }
  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(6000);

  // Open step 1 editor
  await page.locator('button:has-text("Edit"), a:has-text("Edit")').first().click();
  await page.waitForTimeout(12000);

  const f = await frame(page);
  if (!f) return false;

  const optInPrompt = `Update the SMS opt-in disclosure text to: "I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders at the phone number provided. The academy is not yet launched; these messages do not include course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out." Add footer: "Lawn Masters Academy is operated by Small Ideas LLC (EIN 03-0508894)." Add clickable links to https://lawnmastersacademy.com/privacy-policy and https://lawnmastersacademy.com/terms-and-conditions. Make SMS checkbox optional and unchecked by default.`;

  await askAI(f, page, optInPrompt);
  return await publish(f, page);
}

async function trustCenter(page) {
  log('\n=== TRUST CENTER ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/settings/phone_system`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(4000);
  await page.getByText('Trust Center', { exact: false }).first().click().catch(() => {});
  await page.waitForTimeout(5000);
  const t = await page.locator('body').innerText();
  fs.writeFileSync(path.join(OUT, 'trust-v4.txt'), t);
  await page.screenshot({ path: path.join(OUT, 'trust-v4.png'), fullPage: true });
  return {
    hasSmallIdeas: /Small Ideas/i.test(t),
    brandStatus: t.match(/(PENDING|APPROVED|Verified|Rejected|Draft)[^\n]*/gi)?.slice(0, 5) || [],
    campaignDraft: /campaign|draft/i.test(t),
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const context = await ctx();
  const page = context.pages()[0] || await context.newPage();
  const results = {};

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    results.terms = await editPageWithAI(page, TERMS_ID, TERMS_AI_PROMPT, 'Terms');
    results.privacy = await editPageWithAI(page, PRIVACY_ID, PRIVACY_AI_PROMPT, 'Privacy');
    results.optinForm = await editOptInForm(page);
    results.optinFunnel = await navToOptInFunnel(page);
    results.trustCenter = await trustCenter(page);

  } catch (e) {
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'edit-v4-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'edit-v4-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\nRESULTS:', JSON.stringify(results, null, 2));
}

main();
