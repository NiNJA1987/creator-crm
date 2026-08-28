#!/usr/bin/env node
import { chromium } from 'playwright';

const attempts = [
  { email: 'Jared@lawnmastersacademy.com', password: '1Righteous**', label: 'original' },
  { email: 'jared@lawnmastersacademy.com', password: '1Righteous**', label: 'lowercase-email' },
];

async function testPrintful(email, password) {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('https://www.printful.com/auth/login', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const cookieBtn = page.locator('button:has-text("Continue to Site")');
  if (await cookieBtn.isVisible({ timeout: 2000 }).catch(() => false)) await cookieBtn.click();
  await page.fill('#login-email', email);
  await page.fill('#login-password', password);
  await page.press('#login-password', 'Enter');
  await page.waitForTimeout(5000);
  const url = page.url();
  const error = await page.evaluate(() => document.body.innerText.includes('incorrect'));
  await browser.close();
  return { url, error, success: !url.includes('/auth/login') && !error };
}

async function testCC360(email, password) {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('https://app.coursecreator360.com/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3000);
  const url = page.url();
  console.log('CC360 initial URL:', url);

  if (url.includes('login') || url.includes('signin') || await page.locator('input[type="email"]').isVisible({ timeout: 3000 }).catch(() => false)) {
    await page.fill('input[type="email"], input[name="email"]', email);
    await page.fill('input[type="password"], input[name="password"]', password);
    await page.screenshot({ path: '/workspace/scripts/cc360-before-login.png' });
    
    const submit = page.locator('button[type="submit"], button:has-text("Sign in"), button:has-text("Log in")').first();
    await submit.click();
    await page.waitForTimeout(8000);
  }

  const finalUrl = page.url();
  const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 800));
  await page.screenshot({ path: '/workspace/scripts/cc360-after-login.png', fullPage: true });
  await browser.close();
  return { finalUrl, bodyText, success: !finalUrl.includes('login') && !finalUrl.includes('signin') };
}

for (const a of attempts) {
  console.log(`\n=== Printful ${a.label} ===`);
  const pf = await testPrintful(a.email, a.password);
  console.log(pf);

  console.log(`\n=== CC360 ${a.label} ===`);
  const cc = await testCC360(a.email, a.password);
  console.log(cc);
}
