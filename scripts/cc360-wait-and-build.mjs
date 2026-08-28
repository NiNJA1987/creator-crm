/**
 * Wait for CC360 SPA to fully initialize, then open shop page builder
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

async function waitForApp(page, maxSec = 600) {
  for (let i = 0; i < maxSec; i++) {
    await page.waitForTimeout(1000);
    const body = await page.locator('body').innerText().catch(() => '');
    const ready = body.length > 200
      && !body.includes('Initializing...')
      && !body.includes('Loading fresh data')
      && !body.includes('LOADING');
    if (ready) return { ok: true, body: body.slice(0, 300) };
    if (i % 30 === 29) console.log(`[${i + 1}s] still loading... len=${body.length}`);
  }
  return { ok: false, body: await page.locator('body').innerText().catch(() => '') };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();

  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
    ignoreHTTPSErrors: true,
  });
  const page = context.pages()[0] || await context.newPage();

  // Clear SW cache for app domain
  await page.goto('https://app.coursecreator360.com/v2/location/' + LOCATION + '/dashboard', {
    waitUntil: 'commit', timeout: 60000,
  });
  await context.clearPermissions();

  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.unregister();
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      for (const k of keys) await caches.delete(k);
    }
  }).catch(() => {});

  await page.reload({ waitUntil: 'domcontentloaded' });
  console.log('Waiting for dashboard...');
  let state = await waitForApp(page, 300);
  console.log('Dashboard ready:', state.ok, state.body?.replace(/\n/g, ' '));

  if (!state.ok) {
    // Try refresh link
    const refresh = page.getByText(/click here to ref/i);
    if (await refresh.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('Clicking refresh link');
      await refresh.click();
      state = await waitForApp(page, 120);
      console.log('After refresh:', state.ok);
    }
  }

  await page.screenshot({ path: path.join(OUT, 'wait-dashboard.png'), fullPage: true });

  const builderUrl = `https://app.coursecreator360.com/location/${LOCATION}/page-builder/${PAGE_ID}?source=website`;
  console.log('Opening builder:', builderUrl);
  await page.goto(builderUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });

  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(1000);
    const frames = page.frames();
    for (const f of frames) {
      const t = await f.locator('body').innerText().catch(() => '');
      if (t.includes('Hey there') || t.includes('Publish') || t.includes('Lawn Masters')) {
        console.log(`Builder loaded at ${i}s in frame:`, f.url().slice(0, 100));
        await page.screenshot({ path: path.join(OUT, 'wait-builder-loaded.png'), fullPage: true });
        fs.writeFileSync(path.join(OUT, 'builder-frame-text.txt'), t.slice(0, 2000));
        await context.close();
        return;
      }
    }
    if (i % 20 === 19) {
      const b = await page.locator('body').innerText().catch(() => '');
      console.log(`[${i}s] frames=${frames.length} body=${b.slice(0, 80).replace(/\n/g, ' ')}`);
    }
  }

  await page.screenshot({ path: path.join(OUT, 'wait-builder-timeout.png'), fullPage: true });
  console.log('Builder did not load in 120s');
  await context.close();
}

main();
