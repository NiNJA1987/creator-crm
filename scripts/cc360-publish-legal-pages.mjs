/**
 * CC360 Sites: append SMS/A2P legal sections and publish (requires 2FA).
 *
 * Usage:
 *   CC360_EMAIL=... CC360_PASSWORD=... CC360_2FA_CODE=... \
 *   CC360_LOCATION_ID=alOLqcX9l96UBB4cGfjF \
 *   node scripts/cc360-publish-legal-pages.mjs
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = process.env.CC360_LOCATION_ID || 'alOLqcX9l96UBB4cGfjF';
const EMAIL = process.env.CC360_EMAIL;
const PASSWORD = process.env.CC360_PASSWORD;
const OTP = process.env.CC360_2FA_CODE;
const OUT = '/opt/cursor/artifacts/cc360-publish';
fs.mkdirSync(OUT, { recursive: true });

const privacyHtml = fs.readFileSync('sites/lma-sms-privacy-section.html', 'utf8');
const termsHtml = fs.readFileSync('sites/lma-sms-terms-section.html', 'utf8');

if (!EMAIL || !PASSWORD) {
  console.error('Set CC360_EMAIL and CC360_PASSWORD');
  process.exit(1);
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name), fullPage: true });
}

async function login(page) {
  await page.goto('https://app.coursecreator360.com', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('input[type="email"], input[name="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button[type="submit"], button:has-text("Sign in")').first().click();
  await page.waitForTimeout(4000);

  const body = await page.evaluate(() => document.body?.innerText || '');
  if (/Verify Security Code|Send Security Code/i.test(body)) {
    if (!OTP) {
      console.error('2FA required. Set CC360_2FA_CODE or complete Try Live 2FA manually.');
      await shot(page, 'blocked-2fa.png');
      process.exit(2);
    }
    const sendBtn = page.locator('button:has-text("Send Security Code"), button:has-text("Send code")').first();
    if (await sendBtn.count()) await sendBtn.click();
    await page.waitForTimeout(5000);
    await page.locator('input[type="text"], input[name="code"], input[autocomplete="one-time-code"]').first().fill(OTP);
    await page.locator('button:has-text("Verify"), button:has-text("Submit"), button[type="submit"]').first().click();
    await page.waitForTimeout(8000);
  }
  await shot(page, 'after-login.png');
}

async function openSitesList(page) {
  const url = `https://app.coursecreator360.com/v2/location/${LOCATION}/sites`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await shot(page, 'sites-list.png');
}

async function tryPublishPage(page, slug, html, label) {
  const result = { label, slug, status: 'unknown', note: '' };
  try {
    // Open site builder for known slugs if direct URL works
    const candidates = [
      `https://app.coursecreator360.com/v2/location/${LOCATION}/sites/pages?q=${slug}`,
      `https://app.coursecreator360.com/v2/location/${LOCATION}/sites`,
    ];
    for (const u of candidates) {
      await page.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(2000);
    }

    const link = page.locator(`a:has-text("${label}"), tr:has-text("${slug}") a, [data-testid*="page"]:has-text("${label}")`).first();
    if (await link.count()) {
      await link.click();
      await page.waitForTimeout(5000);
      await shot(page, `editor-${slug}-open.png`);

      // Attempt to find rich text / HTML editor — GHL builder varies; log body for manual follow-up
      const editor = page.locator('[contenteditable="true"], textarea, .ql-editor').first();
      if (await editor.count()) {
        await editor.click();
        await page.keyboard.type('\n' + html.replace(/<[^>]+>/g, ' ').slice(0, 500));
        result.note = 'Partial text appended via editor; verify HTML sections manually in builder';
      } else {
        result.note = 'Editor not found — append HTML from sites/*.html manually';
      }

      const publish = page.locator('button:has-text("Publish"), button:has-text("Update")').first();
      if (await publish.count()) {
        await publish.click();
        await page.waitForTimeout(3000);
        result.status = 'publish_clicked';
      }
      await shot(page, `editor-${slug}-done.png`);
    } else {
      result.status = 'page_not_found_in_ui';
      result.note = `Search Sites for "${label}" or slug "${slug}"`;
    }
  } catch (e) {
    result.status = 'error';
    result.note = e.message;
  }
  return result;
}

const browser = await chromium.launch({ headless: false, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

await login(page);
await openSitesList(page);

const report = [
  await tryPublishPage(page, 'privacy-policy', privacyHtml, 'Privacy Policy'),
  await tryPublishPage(page, 'terms-and-conditions', termsHtml, 'Terms'),
];

fs.writeFileSync(path.join(OUT, 'publish-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
