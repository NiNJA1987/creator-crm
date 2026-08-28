#!/usr/bin/env node
import { chromium } from 'playwright';

const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';

const browser = await chromium.launch({
  headless: false,
  args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
});
const context = await browser.newContext({
  viewport: { width: 1400, height: 900 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
});
await context.addInitScript(() => {
  Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
});
const page = await context.newPage();

await page.goto('https://www.printful.com/auth/login', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(2000);

const cookieBtn = page.locator('button:has-text("Continue to Site")');
if (await cookieBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
  await cookieBtn.click();
  await page.waitForTimeout(1000);
}

// Dismiss promo banner if present
const learnMore = page.locator('button:has-text("Learn more")').locator('..').locator('button').last();
try {
  const closeBanner = page.locator('[class*="close"], button[aria-label="Close"]').first();
  if (await closeBanner.isVisible({ timeout: 2000 })) await closeBanner.click();
} catch {}

await page.fill('#login-email', EMAIL);
await page.waitForTimeout(500);
await page.fill('#login-password', PASSWORD);
await page.waitForTimeout(500);

// Check for errors before submit
const beforeSubmit = await page.evaluate(() => document.body.innerText);
console.log('Before submit:', beforeSubmit.slice(0, 500));

await page.press('#login-password', 'Enter');
await page.waitForTimeout(8000);

console.log('After login URL:', page.url());
const afterLogin = await page.evaluate(() => document.body.innerText);
console.log('After submit text:', afterLogin.slice(0, 1000));

// Check for error messages
const errors = await page.evaluate(() => {
  return [...document.querySelectorAll('.alert, .error, [class*="error"], [class*="invalid"]')].map(e => e.textContent?.trim());
});
console.log('Errors:', errors);

await page.screenshot({ path: '/workspace/scripts/printful-login-attempt.png', fullPage: true });

await browser.close();
