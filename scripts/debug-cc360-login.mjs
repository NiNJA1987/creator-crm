#!/usr/bin/env node
import { chromium } from 'playwright';

const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';
const LOCATION = 'alOLqcX9l96UBB4cGfjF';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();

await page.goto('https://app.coursecreator360.com/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3000);

await page.fill('#email', EMAIL);
await page.fill('#password', PASSWORD);
await page.click('button:has-text("Sign in")');
await page.waitForTimeout(10000);

console.log('URL after login:', page.url());
const text = await page.evaluate(() => document.body.innerText.slice(0, 1500));
console.log('Body:', text);
await page.screenshot({ path: '/workspace/scripts/cc360-post-login.png', fullPage: true });

await browser.close();
