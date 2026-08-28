/**
 * Find and fix calendar with 1762 address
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

  const routes = [
    `/v2/location/${LOCATION}/calendars/calendar-settings`,
    `/v2/location/${LOCATION}/calendars/settings`,
    `/v2/location/${LOCATION}/settings/calendars`,
    `/v2/location/${LOCATION}/calendars`,
  ];

  for (const r of routes) {
    await page.goto(`https://app.coursecreator360.com${r}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4000);
    const body = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT, `cal-route-${r.split('/').pop()}.txt`), body.slice(0, 5000));
    log.push(`Route ${r}: ${body.slice(0, 200).replace(/\n/g, ' ')}`);

    if (body.includes('Calendar settings') || body.includes('Manage Calendars') || /Book|Coaching|Discovery/i.test(body)) {
      // Click Calendar settings tab if present
      const settingsTab = page.locator('text=Calendar settings').first();
      if (await settingsTab.isVisible({ timeout: 2000 }).catch(() => false)) {
        await settingsTab.click();
        await page.waitForTimeout(3000);
      }

      // List all clickable calendar names
      const items = await page.locator('tr, [class*="calendar"], [class*="list"] >> text=/./').allTextContents().catch(() => []);
      fs.writeFileSync(path.join(OUT, 'cal-items.json'), JSON.stringify(items.slice(0, 50), null, 2));

      for (const name of ['Book A Call', 'Book a Call', 'Coaching Call', 'Discovery Call', 'Strategy Call', 'Lawn Masters', 'Free Call']) {
        const el = page.locator(`text=${name}`).first();
        if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
          await el.click();
          await page.waitForTimeout(5000);
          log.push('Clicked: ' + name);
          await page.screenshot({ path: path.join(OUT, 'cal-edit.png'), fullPage: true });

          const detail = await page.locator('body').innerText();
          fs.writeFileSync(path.join(OUT, 'cal-edit-body.txt'), detail);

          // Meeting location section
          for (const label of ['Meeting Location', 'Location', 'Physical', 'In-person', 'Custom Location']) {
            const l = page.locator(`text=${label}`).first();
            if (await l.isVisible({ timeout: 1500 }).catch(() => false)) {
              await l.click();
              await page.waitForTimeout(1000);
            }
          }

          // Uncheck physical / select phone or zoom
          for (const label of ['Phone call', 'Google Meet', 'Zoom', 'Ask invitee', 'Custom']) {
            const opt = page.locator(`label:has-text("${label}"), text=${label}`).first();
            if (await opt.isVisible({ timeout: 1500 }).catch(() => false)) {
              await opt.click();
              await page.waitForTimeout(1000);
              log.push('Location type: ' + label);
            }
          }

          // Clear all address-like inputs
          await page.evaluate(() => {
            for (const el of document.querySelectorAll('input, textarea')) {
              if (/1762|84057|Orem|address/i.test(el.value) || /1762|84057|Orem/i.test(el.placeholder || '')) {
                el.value = '';
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
              }
              if (/1762|84057|Orem/i.test(el.value)) {
                el.value = el.value.replace(/1762[^,]*/gi, '').replace(/84057/gi, '').replace(/Orem[^,]*/gi, '').trim();
                el.dispatchEvent(new Event('input', { bubbles: true }));
              }
            }
          });

          // Toggle off physical location checkbox
          await page.evaluate(() => {
            for (const cb of document.querySelectorAll('input[type="checkbox"]')) {
              const label = cb.closest('label')?.innerText || cb.parentElement?.innerText || '';
              if (/physical|in-person|address/i.test(label) && cb.checked) cb.click();
            }
          });

          for (const btn of ['Save', 'Update', 'Save Calendar', 'Apply']) {
            const b = page.locator('button').filter({ hasText: new RegExp(`^${btn}$`, 'i') }).first();
            if (await b.isVisible({ timeout: 3000 }).catch(() => false)) {
              await b.click();
              await page.waitForTimeout(5000);
              log.push('Saved: ' + btn);
              break;
            }
          }
          break;
        }
      }
    }
  }

  // Try API to list calendars
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);

  const apiResult = await page.evaluate(async (locationId) => {
    const endpoints = [
      `https://services.leadconnectorhq.com/calendars/?locationId=${locationId}`,
      `https://backend.leadconnectorhq.com/calendars/location/${locationId}`,
    ];
    const results = {};
    for (const url of endpoints) {
      try {
        const r = await fetch(url, { credentials: 'include' });
        results[url] = { status: r.status, body: (await r.text()).slice(0, 3000) };
      } catch (e) {
        results[url] = { error: e.message };
      }
    }
    return results;
  }, LOCATION);
  fs.writeFileSync(path.join(OUT, 'cal-api.json'), JSON.stringify(apiResult, null, 2));
  log.push('API checked');

  await page.waitForTimeout(60000);
  const h = await fetch('https://lawnmastersacademy.com/book-a-call', { headers: { 'Cache-Control': 'no-cache' } }).then(r => r.text());
  console.log('book-a-call has address:', /1762 N 280|84057/i.test(h));
  fs.writeFileSync(path.join(OUT, 'calendar-explore-log.txt'), log.join('\n'));
  await ctx.close();
}

main();
