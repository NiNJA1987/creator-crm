/**
 * CC360 login with 2FA handling - step 1: send security code
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const EMAIL = 'Jared@lawnmastersacademy.com';
const PASSWORD = '1Righteous**';
const SCREENSHOT_DIR = '/workspace/screenshots';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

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

  await page.goto('https://app.coursecreator360.com/', { waitUntil: 'networkidle', timeout: 60000 });
  
  // Login
  await page.locator('input[type="email"], input[name="email"]').first().fill(EMAIL);
  await page.locator('input[type="password"]').first().fill(PASSWORD);
  await page.locator('button:has-text("Sign in")').first().click();
  await page.waitForTimeout(5000);
  await screenshot(page, 'step1-after-signin');

  // 2FA - click send security code (email is default selected)
  const sendBtn = page.locator('button:has-text("Send Security Code")');
  if (await sendBtn.isVisible({ timeout: 10000 }).catch(() => false)) {
    console.log('2FA screen detected - clicking Send Security Code');
    await sendBtn.click();
    await page.waitForTimeout(3000);
    await screenshot(page, 'step2-code-sent');
    
    // Check if code input appeared
    const codeInput = page.locator('input[type="text"], input[name*="code" i], input[placeholder*="code" i]').first();
    if (await codeInput.isVisible({ timeout: 5000 }).catch(() => false)) {
      console.log('Code input visible - waiting 120s for manual 2FA completion or code entry');
      // Save state for potential code entry
      fs.writeFileSync('/workspace/screenshots/2fa-state.txt', 'AWAITING_CODE');
    }
  }

  // Wait up to 3 minutes for 2FA completion
  console.log('Waiting up to 180s for 2FA completion...');
  for (let i = 0; i < 36; i++) {
    await page.waitForTimeout(5000);
    const url = page.url();
    const bodyText = await page.locator('body').innerText().catch(() => '');
    console.log(`[${(i+1)*5}s] URL: ${url}`);
    
    if (!bodyText.includes('Verify Security Code') && !bodyText.includes('Sign into your account')) {
      console.log('2FA appears complete!');
      await screenshot(page, 'step3-logged-in');
      fs.writeFileSync('/workspace/screenshots/page-text-after-2fa.txt', bodyText);
      break;
    }
  }

  console.log('Final URL:', page.url());
  await screenshot(page, 'final-state');
  
  const bodyText = await page.locator('body').innerText().catch(() => '');
  fs.writeFileSync('/workspace/screenshots/final-page-text.txt', bodyText);
  
  await browser.close();
}

main().catch(console.error);
