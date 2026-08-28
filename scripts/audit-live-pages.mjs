import { chromium } from 'playwright';
import fs from 'fs';

const OUT = '/opt/cursor/artifacts/lma-a2p-audit';
fs.mkdirSync(OUT, { recursive: true });

const pages = [
  'https://lawnmastersacademy.com/',
  'https://lawnmastersacademy.com/privacy-policy',
  'https://lawnmastersacademy.com/terms-and-conditions',
  'https://lawnmastersacademy.com/shop',
  'https://lawnmastersacademy.com/contact',
  'https://www.lawnmastersacademy.com/privacy-policy',
  'https://www.lawnmastersacademy.com/terms-and-conditions',
];

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const report = [];

for (const url of pages) {
  const entry = { url, status: null, textLength: 0, links: [], smsChecks: {} };
  try {
    const resp = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    entry.status = resp?.status();
    await page.waitForTimeout(2000);
    const text = await page.evaluate(() => document.body?.innerText || '');
    entry.textLength = text.length;
    entry.links = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')]
        .map((a) => ({ text: a.innerText.trim().slice(0, 80), href: a.href }))
        .filter((l) => /privacy|terms|sms|opt/i.test(l.text + l.href))
    );
    const lower = text.toLowerCase();
    entry.smsChecks = {
      tcrNonSharing: /no mobile information will be shared/i.test(text),
      smsSection: /sms|text messag/i.test(text),
      stopKeyword: /\bstop\b/i.test(text),
      helpKeyword: /\bhelp\b/i.test(text),
      carrierLiability: /carrier|not liable/i.test(lower),
      messageFrequency: /message frequency|msg\/data rates/i.test(lower),
      age18: /18\+|eighteen|age of 18/i.test(lower),
      privacyLinkInTerms: /privacy policy/i.test(lower),
    };
    const safe = url.replace(/[^a-z0-9]+/gi, '_').slice(0, 60);
    await page.screenshot({ path: `${OUT}/${safe}.png`, fullPage: true });
    fs.writeFileSync(`${OUT}/${safe}.txt`, text);
    entry.textSample = text.slice(0, 500);
  } catch (e) {
    entry.error = e.message;
  }
  report.push(entry);
  console.log(JSON.stringify(entry, null, 2));
}

fs.writeFileSync(`${OUT}/audit-report.json`, JSON.stringify(report, null, 2));
await browser.close();
console.log('Done');
