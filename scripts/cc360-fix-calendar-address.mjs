/**
 * Remove physical address from Book A Call calendar settings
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

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);

    // Calendars section
    await page.getByText('Calendars', { exact: true }).first().click();
    await page.waitForTimeout(4000);

    let body = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT, 'calendars-list.txt'), body);
    log.push('Calendars page loaded');

    // Search for calendar with address
    const search = page.locator('input[placeholder*="Search" i]').first();
    if (await search.isVisible().catch(() => false)) {
      for (const q of ['Book', 'Call', 'Coaching', 'Lawn']) {
        await search.fill(q);
        await page.waitForTimeout(2000);
        body = await page.locator('body').innerText();
        if (/1762|Book A Call|book/i.test(body)) break;
      }
    }

    // Click first calendar row
    for (const label of ['Book A Call', 'Book a Call', 'Coaching', 'Discovery', 'Calendar']) {
      const row = page.locator(`text=${label}`).first();
      if (await row.isVisible({ timeout: 2000 }).catch(() => false)) {
        await row.click();
        await page.waitForTimeout(5000);
        log.push('Opened calendar: ' + label);
        break;
      }
    }

    body = await page.locator('body').innerText();
    fs.writeFileSync(path.join(OUT, 'calendar-detail.txt'), body);
    await page.screenshot({ path: path.join(OUT, 'calendar-detail.png'), fullPage: true });

    // Look for Meeting Location / Physical location settings
    for (const tab of ['Settings', 'Meeting Details', 'Location', 'Advanced', 'Edit']) {
      const t = page.locator(`text=${tab}`).first();
      if (await t.isVisible({ timeout: 1500 }).catch(() => false)) {
        await t.click();
        await page.waitForTimeout(2000);
      }
    }

    // Remove/clear address fields
    for (const sel of [
      'input[placeholder*="address" i]',
      'input[placeholder*="Address" i]',
      'input[name*="address" i]',
      'textarea[placeholder*="address" i]',
    ]) {
      const inp = page.locator(sel);
      const count = await inp.count();
      for (let i = 0; i < count; i++) {
        const val = await inp.nth(i).inputValue().catch(() => '');
        if (/1762|84057|Orem/i.test(val)) {
          await inp.nth(i).fill('');
          log.push('Cleared address field');
        }
      }
    }

    // Try to switch from physical to phone/custom
    for (const label of ['Phone call', 'Google Meet', 'Zoom', 'Custom', 'No location', 'Remove location']) {
      const opt = page.locator(`text=${label}`).first();
      if (await opt.isVisible({ timeout: 1500 }).catch(() => false)) {
        await opt.click();
        await page.waitForTimeout(1500);
        log.push('Selected location type: ' + label);
        break;
      }
    }

    // Replace address text anywhere on page
    await page.evaluate(() => {
      for (const inp of document.querySelectorAll('input, textarea')) {
        if (/1762|84057|Orem/i.test(inp.value)) inp.value = '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });

    for (const btn of ['Save', 'Update', 'Save Calendar']) {
      const b = page.locator('button').filter({ hasText: new RegExp(btn, 'i') }).first();
      if (await b.isVisible({ timeout: 3000 }).catch(() => false)) {
        await b.click();
        await page.waitForTimeout(5000);
        log.push('Saved calendar');
        break;
      }
    }

    // Also check book-a-call page builder for embedded address text
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/4iC90PgvD052KRnGi3oP/pages`, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForTimeout(3000);
    const edits = page.locator('text=Edit');
    const names = await page.evaluate(() => {
      const lines = document.body.innerText.split('\n').map(s => s.trim());
      const out = [];
      for (let i = 0; i < lines.length; i++) if (lines[i] === 'Edit' && i > 0) out.push(lines[i - 1]);
      return out;
    });
    for (let i = 0; i < await edits.count(); i++) {
      if (!/book a call/i.test(names[i] || '')) continue;
      await edits.nth(i).click();
      await page.waitForTimeout(10000);
      const fr = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
      if (fr) {
        for (const fr2 of page.frames()) {
          await fr2.evaluate(() => {
            for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, textarea, input')) {
              const c = ed.innerText || ed.textContent || ed.value || '';
              if (/1762|84057|Orem/i.test(c)) {
                if (ed.tagName === 'INPUT' || ed.tagName === 'TEXTAREA') ed.value = c.replace(/1762[^.]*/g, '').replace(/84057/g, '');
                else ed.innerHTML = c.replace(/1762[^.]*/g, '').replace(/84057/g, '');
                ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
              }
            }
          });
        }
        const pub = fr.locator('button').filter({ hasText: /^Publish$/ }).first();
        if (await pub.isVisible().catch(() => false)) {
          await pub.click();
          await page.waitForTimeout(3000);
          for (const f of page.frames()) {
            const b = f.locator('button').filter({ hasText: /^(Publish|Confirm|Yes)$/ }).last();
            if (await b.isVisible({ timeout: 2000 }).catch(() => false)) { await b.click(); await page.waitForTimeout(10000); }
          }
          log.push('Published Book A Call page');
        }
      }
      break;
    }

    await page.waitForTimeout(60000);
    const h = await fetch('https://lawnmastersacademy.com/book-a-call', { headers: { 'Cache-Control': 'no-cache' } }).then(r => r.text());
    const pass = !/1762 N 280|84057/i.test(h);
    console.log('book-a-call address removed:', pass);
    log.push('Verify: ' + (pass ? 'PASS' : 'FAIL'));
  } catch (e) {
    console.error('ERROR:', e.message);
    log.push('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'calendar-fix-log.txt'), log.join('\n'));
    await ctx.close();
  }
}

main();
