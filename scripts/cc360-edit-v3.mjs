/**
 * CC360 direct page builder editor — waitlist-only legal copy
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

const TERMS_ID = 'cuAerpt7o2AJ5LOh8PLF'; // confirmed Terms page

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

Information We Collect. When you opt in to receive SMS messages from Lawn Masters Academy, we collect phone number, name, email (optional), and any information you voluntarily provide on our opt-in or waiting list form. This is used solely for waiting list updates, launch announcements when available, inquiry follow-ups, and shop/merch reminders where applicable.

Data Security. We protect user information through encryption in transit (TLS/HTTPS), access controls, and secure processors including GoHighLevel, Twilio, and Stripe.

Opt-Out. Reply STOP to any message to opt out. Contact support@lawnmastersacademy.com or 888.559.5296.

Contact. Small Ideas LLC DBA Lawn Masters Academy. Mailing address: 1762 N 280 W, Orem, UT 84057.`;

async function getFrame(page) {
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 100) return f;
  }
  return null;
}

async function openBuilder(page, pageId) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  return getFrame(page);
}

async function publish(f, page) {
  const pub = f.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 8000 }).catch(() => false)) return false;
  await pub.click();
  await page.waitForTimeout(3000);
  for (const fr of page.frames()) {
    for (const label of ['Publish', 'Confirm', 'Yes', 'Update']) {
      const b = fr.locator('button').filter({ hasText: new RegExp(`^${label}$`) }).last();
      if (await b.isVisible({ timeout: 1500 }).catch(() => false)) {
        await b.click();
        await page.waitForTimeout(6000);
        log(`Published (confirmed ${label})`);
        return true;
      }
    }
  }
  log('Publish clicked');
  return true;
}

async function findEditor(f) {
  for (const sel of ['[contenteditable="true"]', '.ql-editor', '.ProseMirror', 'textarea', '[role="textbox"]']) {
    const el = f.locator(sel).first();
    if (await el.isVisible({ timeout: 1500 }).catch(() => false)) return el;
  }
  return null;
}

async function replaceInEditor(f, page, searchSnippet, newContent) {
  const hit = f.getByText(searchSnippet, { exact: false }).first();
  if (!await hit.isVisible({ timeout: 8000 }).catch(() => false)) {
    log(`Text not found: ${searchSnippet.slice(0, 40)}`);
    return false;
  }
  await hit.click({ force: true });
  await page.waitForTimeout(2000);
  const ed = await findEditor(f);
  if (!ed) { log('No editor after click'); return false; }
  await ed.click();
  const current = await ed.innerText().catch(() => '');
  if (current.includes(searchSnippet.slice(0, 20)) || searchSnippet === 'FTFM') {
    const updated = current.replace(/FTFM/g, 'LMA').replace(/Upon purchasing a course[\s\S]*?newsletters\./, newContent.replace('CONSENT\n\n', ''));
    if (searchSnippet.includes('Upon purchasing')) {
      await page.keyboard.press('Control+a');
      await page.keyboard.type(newContent, { delay: 3 });
    } else if (searchSnippet === 'FTFM') {
      await page.keyboard.press('Control+a');
      await page.keyboard.type(current.replace(/FTFM/g, 'LMA'), { delay: 3 });
    } else {
      await page.keyboard.press('Control+a');
      await page.keyboard.type(newContent, { delay: 3 });
    }
    await page.waitForTimeout(1500);
    log(`Updated: ${searchSnippet.slice(0, 30)}`);
    return true;
  }
  return false;
}

async function addTextElement(f, page, content) {
  // Click last section area then Add Element
  await f.locator('body').click({ position: { x: 400, y: 600 } });
  await page.waitForTimeout(1000);

  const buildBtn = f.getByText('Build', { exact: true }).first();
  if (await buildBtn.isVisible({ timeout: 2000 }).catch(() => false)) await buildBtn.click();

  const addEl = f.getByText('Add Element', { exact: false }).first();
  if (await addEl.isVisible({ timeout: 3000 }).catch(() => false)) {
    await addEl.click();
    await page.waitForTimeout(1500);
    for (const label of ['Text', 'Paragraph', 'Rich Text', '1 Column']) {
      const opt = f.getByText(label, { exact: false }).first();
      if (await opt.isVisible({ timeout: 1500 }).catch(() => false)) {
        await opt.click();
        await page.waitForTimeout(2000);
        break;
      }
    }
    const ed = await findEditor(f);
    if (ed) {
      await ed.click();
      await page.keyboard.type(content, { delay: 2 });
      log('Added new text element');
      return true;
    }
  }
  log('Could not add text element');
  return false;
}

async function discoverPageIds(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);

  const names = await page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      if (lines[i] === 'Edit' && i > 0) out.push(lines[i - 1]);
    }
    return out;
  });
  log('Page names: ' + names.join(', '));

  const map = {};
  const edits = page.locator('button, a, span').filter({ hasText: /^Edit$/ });
  const count = await edits.count();
  log('Edit buttons: ' + count);

  for (let i = 0; i < count; i++) {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(4000);
    const btn = page.locator('button, a, span').filter({ hasText: /^Edit$/ }).nth(i);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    if (id) {
      const f = await getFrame(page);
      const title = f ? (await f.locator('body').innerText()).split('\n').find(l => l.includes('Policy') || l.includes('Terms') || l.includes('Opt')) : names[i];
      const live = f ? (await f.locator('body').innerText()).match(/lawnmastersacademy\.com\/[^\s•]+/)?.[0] : null;
      map[names[i] || `page-${i}`] = { id, live };
      log(`[${i}] ${names[i]} -> ${id} (${live})`);
      if (/Privacy Policy/i.test(names[i] || '') || live?.includes('privacy')) map.privacyId = id;
    }
  }
  fs.writeFileSync(path.join(OUT, 'discovered-pages.json'), JSON.stringify(map, null, 2));
  return map;
}

async function editTerms(page) {
  log('\n=== EDIT TERMS ===');
  const f = await openBuilder(page, TERMS_ID);
  if (!f) return false;
  await page.screenshot({ path: path.join(OUT, 'terms-edit-before.png'), fullPage: true });

  await replaceInEditor(f, page, 'FTFM', 'LMA');
  await replaceInEditor(f, page, 'Upon purchasing a course', CONSENT);

  const body = await f.locator('body').innerText();
  if (!body.includes('SMS Messaging Terms')) {
    await addTextElement(f, page, TERMS_SMS);
  }

  if (body.includes('2023')) {
    await replaceInEditor(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }

  const ok = await publish(f, page);
  await page.screenshot({ path: path.join(OUT, 'terms-edit-after.png'), fullPage: true });
  return ok;
}

async function editPrivacy(page, privacyId) {
  log('\n=== EDIT PRIVACY ===');
  const f = await openBuilder(page, privacyId);
  if (!f) return false;
  await page.screenshot({ path: path.join(OUT, 'privacy-edit-before.png'), fullPage: true });

  const body = await f.locator('body').innerText();
  log('Privacy builder preview: ' + body.slice(0, 200));

  if (body.includes('9/06/2023')) {
    await replaceInEditor(f, page, '9/06/2023', 'August 2026');
  }
  if (body.includes('2023')) {
    await replaceInEditor(f, page, '2023 Lawn Masters', '© 2026 Lawn Masters Academy');
  }
  if (!body.includes('SMS / Text Messaging')) {
    await addTextElement(f, page, PRIVACY_SMS);
  }
  if (!body.includes('Small Ideas LLC')) {
    await replaceInEditor(f, page, 'support@lawnmastersacademy.com', 'support@lawnmastersacademy.com\n\nSmall Ideas LLC DBA Lawn Masters Academy\n1762 N 280 W, Orem, UT 84057');
  }

  const ok = await publish(f, page);
  return ok;
}

async function editOptIn(page) {
  log('\n=== EDIT OPT-IN ===');
  // Opt In Funnel - search in funnels
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/funnels/list`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);
  const body = await page.locator('body').innerText();
  fs.writeFileSync(path.join(OUT, 'funnels-full.txt'), body);

  if (!body.includes('Opt In Funnel')) {
    // Try forms
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/form-builder/forms`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);
    fs.writeFileSync(path.join(OUT, 'forms-full.txt'), await page.locator('body').innerText());
    log('Opt In Funnel not in list — check forms');
    return false;
  }

  await page.locator('text=Opt In Funnel').first().click();
  await page.waitForTimeout(6000);

  // Click into funnel step editor
  const stepEdit = page.locator('button:has-text("Edit"), a:has-text("Edit")').first();
  await stepEdit.click();
  await page.waitForTimeout(12000);

  const f = await getFrame(page);
  if (!f) { log('No optin builder frame'); return false; }

  await page.screenshot({ path: path.join(OUT, 'optin-edit-before.png'), fullPage: true });

  // Update form disclosure text on canvas
  const disclosure = 'I consent to receive text messages from Lawn Masters Academy about waiting list updates, academy launch announcements (when available), book-a-call and coaching inquiry follow-ups, and shop/merch cart reminders at the phone number provided. The academy is not yet launched; these messages do not include course delivery or enrollment funnels. Message frequency may vary. Message & data rates may apply. Text HELP for help, reply STOP to opt-out.';

  if (await f.getByText('Reply STOP to unsubscribe').isVisible({ timeout: 5000 }).catch(() => false)) {
    await replaceInEditor(f, page, 'Reply STOP to unsubscribe', disclosure);
  }

  return await publish(f, page);
}

async function checkTrustCenter(page) {
  log('\n=== TRUST CENTER ===');
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/settings/phone_system?tab=trustCenter`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForTimeout(5000);
  const t = await page.locator('body').innerText();
  fs.writeFileSync(path.join(OUT, 'trust-center-full.txt'), t);

  const brandStatus = t.match(/Small Ideas[\s\S]{0,200}/)?.[0] || 'not found';
  log('Brand snippet: ' + brandStatus.slice(0, 150));

  await page.screenshot({ path: path.join(OUT, 'trust-center-check.png'), fullPage: true });
  return {
    found: /Trust Center|A2P|Brand/i.test(t),
    brandPending: /pending|PENDING/i.test(t),
    brandApproved: /approved|APPROVED|Verified/i.test(t),
    hasSmallIdeas: /Small Ideas/i.test(t),
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const results = { terms: false, privacy: false, optin: false, trustCenter: null, privacyId: null };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    // Discover privacy page ID (only scan last few edits for speed)
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(4000);
    const edits = page.locator('button, a, span').filter({ hasText: /^Edit$/ });
    const count = await edits.count();
    for (let i = Math.max(0, count - 5); i < count; i++) {
      await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SITE_ID}/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForTimeout(3000);
      await edits.nth(i).scrollIntoViewIfNeeded();
      await edits.nth(i).click();
      await page.waitForTimeout(10000);
      const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
      const f = await getFrame(page);
      const txt = f ? await f.locator('body').innerText() : '';
      if (txt.includes('Privacy Policy') || txt.includes('privacy-policy')) {
        results.privacyId = id;
        log('Privacy ID: ' + id);
        break;
      }
    }

    results.terms = await editTerms(page);
    if (results.privacyId) results.privacy = await editPrivacy(page, results.privacyId);
    results.optin = await editOptIn(page);
    results.trustCenter = await checkTrustCenter(page);

  } catch (e) {
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'edit-v3-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'edit-v3-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\nRESULTS:', JSON.stringify(results, null, 2));
}

main();
