/**
 * Remove address from CC360 Business Profile (Settings > Business Profile)
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function main() {
  rmLock();
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  const log = [];

  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/settings/company`, {
    waitUntil: 'domcontentloaded', timeout: 60000,
  });
  await page.waitForTimeout(5000);

  // Also try business profile route
  const routes = [
    `/v2/location/${LOCATION}/settings/company`,
    `/v2/location/${LOCATION}/settings/business-profile`,
    `/v2/location/${LOCATION}/settings/profile`,
  ];

  for (const r of routes) {
    await page.goto(`https://app.coursecreator360.com${r}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);
    const body = await page.locator('body').innerText();
    if (!/1762|Business Profile|Company/i.test(body)) continue;
    fs.writeFileSync(path.join(OUT, 'biz-profile.txt'), body);
    log.push('Opened: ' + r);

    // Clear address fields
    for (const sel of ['input', 'textarea']) {
      const fields = page.locator(sel);
      for (let i = 0; i < await fields.count(); i++) {
        const f = fields.nth(i);
        const val = await f.inputValue().catch(() => '');
        const ph = await f.getAttribute('placeholder').catch(() => '') || '';
        const name = await f.getAttribute('name').catch(() => '') || '';
        if (/1762|84057|Orem/i.test(val) || /address|street|city|zip|postal/i.test(ph + name)) {
          if (/1762|84057|Orem/i.test(val)) {
            await f.fill('');
            log.push('Cleared field: ' + (name || ph || val.slice(0, 20)));
          }
        }
      }
    }

    for (const btn of ['Save', 'Update', 'Save Changes']) {
      const b = page.locator('button').filter({ hasText: new RegExp(btn, 'i') }).first();
      if (await b.isVisible({ timeout: 3000 }).catch(() => false)) {
        await b.click();
        await page.waitForTimeout(5000);
        log.push('Saved business profile');
        break;
      }
    }
  }

  fs.writeFileSync(path.join(OUT, 'biz-profile-log.txt'), log.join('\n'));
  console.log(log.join('\n'));
  await ctx.close();
}

main();
