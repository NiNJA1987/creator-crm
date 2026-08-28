/**
 * Diagnose CC360 shop builder session + iframe loading
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const PAGE_ID = 'fp6deVKVqmFHxRsgyLf6';
const OUT = '/workspace/screenshots';

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const log = [];

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, {
      waitUntil: 'domcontentloaded', timeout: 60000,
    });
    await page.waitForTimeout(3000);
    const dash = await page.locator('body').innerText();
    log.push('Dashboard: ' + (dash.includes('Sign into your account') ? 'NOT LOGGED IN' : 'LOGGED IN'));
    log.push('Dashboard snippet: ' + dash.slice(0, 200).replace(/\n/g, ' '));

    const dataPromise = page.waitForResponse(
      r => r.url().includes(`page/data?pageId=${PAGE_ID}`) && r.status() === 200,
      { timeout: 120000 },
    );

    await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${PAGE_ID}?source=website`, {
      waitUntil: 'networkidle', timeout: 120000,
    }).catch(() => {});

    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.join(OUT, 'shop-diagnose-main.png'), fullPage: true });

    const frames = page.frames();
    log.push(`Frames: ${frames.length}`);
    for (const f of frames) {
      const url = f.url();
      const len = await f.locator('body').innerText().catch(() => '').then(t => t.length);
      log.push(`  ${url.slice(0, 100)} | bodyLen=${len}`);
    }

    let pageData = null;
    try {
      pageData = await dataPromise;
      const json = await pageData.json();
      log.push('page/data OK, keys: ' + Object.keys(json).join(','));
      const s = JSON.stringify(json);
      log.push('Hey there in data: ' + s.includes('Hey there'));
      log.push('hideDesktop for pbRFnNx2ez: ' + /section-pbRFnNx2ez[\s\S]{0,500}hideDesktop":true/.test(s));
      fs.writeFileSync(path.join(OUT, 'shop-page-data-sample.json'), s.slice(0, 50000));
    } catch (e) {
      log.push('page/data FAIL: ' + e.message);
    }

    // Find builder iframe with relaxed criteria
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(1000);
      for (const f of page.frames()) {
        const u = f.url();
        if (!u.includes('leadconnectorhq') && !u.includes('page-builder')) continue;
        const txt = await f.locator('body').innerText().catch(() => '');
        if (txt.includes('Hey there') || txt.includes('Lawn Masters') || txt.includes('Publish')) {
          log.push(`Found content frame at ${i}s: ${u.slice(0, 80)}`);
          await page.screenshot({ path: path.join(OUT, 'shop-diagnose-frame.png'), fullPage: true });
          break;
        }
      }
    }

    const autosaveStatus = await page.evaluate(async ({ pageId }) => {
      const r = await fetch(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${pageId}`, {
        credentials: 'include',
      });
      return { status: r.status, ok: r.ok };
    }, { pageId: PAGE_ID });
    log.push('In-page fetch page/data: ' + JSON.stringify(autosaveStatus));

  } catch (e) {
    log.push('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'shop-diagnose-log.txt'), log.join('\n'));
    console.log(log.join('\n'));
    await context.close();
  }
}

main();
