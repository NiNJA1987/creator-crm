/**
 * Shop theme — intercept autosave POST and patch JSON (hide Hey there, black nav)
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

const PAGES = {
  'Products List': 'fp6deVKVqmFHxRsgyLf6',
  Home: 'EN26pMYlmS5gZvobl4j5',
  Cart: 'CcXWPgKyWTTHBMY6mDzZ',
};

const HEY_SECTION = 'section-pbRFnNx2ez';
const HERO_SECTION = 'section-230yKN4SEl';

const BANNER_INFO = {
  sectionId: HERO_SECTION,
  recommendedPx: '1200 × 400 px (3:1)',
  responsiveBgWidths: [768, 900, 1200],
  paddingTopBottomPx: 140,
  visibleHeightApproxPx: 375,
  aspectRatio: '3:1 cover crop on mobile',
  note: 'Hero could not be fully deleted — renamed to Lawn Masters Shop. Custom banner slot remains.',
};

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

function patchJson(obj) {
  let s = JSON.stringify(obj);

  s = s.replace(/My Store/g, 'Lawn Masters Academy');
  s = s.replace(/Hey there—welcome in!/g, '');
  s = s.replace(/Hey there[^\n!]*!/gi, '');
  s = s.replace(/Our Products/g, 'Lawn Masters Shop');

  // Hide Hey there section
  s = s.replace(
    new RegExp(`("id":"${HEY_SECTION}"[\\s\\S]{0,3000}?"visibility":\\{"value":\\{"hideDesktop":)false(,\\"hideMobile\\":)false`, 'g'),
    '$1true$2true',
  );

  // Black nav
  s = s.replace(/background-color:var\(--white\)/g, 'background-color:var(--black)');
  s = s.replace(/mobile-background-color:var\(--white\)/g, 'mobile-background-color:var(--black)');
  s = s.replace(/submenu-background-color:var\(--white\)/g, 'submenu-background-color:var(--black)');
  s = s.replace(/bold-text-color:var\(--black\)/g, 'bold-text-color:var(--white)');
  s = s.replace(/icon-color:var\(--black\)/g, 'icon-color:var(--white)');
  s = s.replace(/cart-icon-color:var\(--black\)/g, 'cart-icon-color:var(--white)');
  s = s.replace(/color:var\(--text-color\)/g, 'color:var(--white)');

  // LMA green
  s = s.replace(/#188bf6/g, '#37ca37');

  // Hero padding reduce
  s = s.replace(/padding:140px 0/g, 'padding:60px 0');
  s = s.replace(/\.section-230yKN4SEl\{[^}]*background-color:var\(--transparent\)/g,
    '.section-230yKN4SEl{box-shadow:none;padding:60px 0;margin:0;background-color:var(--black)');

  if (!s.includes('--primary:#37ca37')) {
    s = s.replace(/:root\{/g, ':root{--primary:#37ca37;');
  }

  return JSON.parse(s);
}

async function frame(page) {
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 50) return f;
  }
  return null;
}

async function patchViaIntercept(page, pageId, label) {
  log(`\n=== ${label} (${pageId}) ===`);

  let saved = false;

  await page.route(`**/funnels/builder/autosave/${pageId}`, async (route) => {
    if (route.request().method() === 'POST') {
      try {
        const body = route.request().postDataJSON();
        const patched = patchJson(body);
        await route.continue({
          postData: JSON.stringify(patched),
          headers: { ...route.request().headers(), 'content-type': 'application/json' },
        });
        saved = true;
        log('Intercepted autosave — patched JSON');
        return;
      } catch (e) {
        log('Intercept error: ' + e.message);
      }
    }
    await route.continue();
  });

  const dataPromise = page.waitForResponse(
    r => r.url().includes(`page/data?pageId=${pageId}`) && r.status() === 200,
    { timeout: 120000 },
  );

  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });

  const dataResp = await dataPromise;
  const pageData = await dataResp.json();
  const patched = patchJson(pageData);

  // Direct POST attempt
  let status = await page.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${pageId}`, {
    data: patched,
    headers: { 'content-type': 'application/json' },
  }).then(r => r.status());
  log(`Direct autosave: ${status}`);

  const fr = await frame(page);
  if (fr && status !== 200 && status !== 201) {
    // Trigger autosave via tiny edit
    const el = fr.getByText(/My Store|Lawn Masters Academy|Hey there|Lawn Masters Shop/, { exact: false }).first();
    if (await el.isVisible({ timeout: 5000 }).catch(() => false)) {
      await el.click({ force: true });
      await page.waitForTimeout(1000);
      await el.dblclick({ force: true }).catch(() => {});
      await page.waitForTimeout(1000);
      for (const f of page.frames()) {
        await f.evaluate(() => {
          const ed = document.querySelector('[contenteditable="true"], .ql-editor, h2');
          if (ed) {
            ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
          }
        });
      }
      await page.waitForTimeout(5000);
    }
  }

  await page.unroute(`**/funnels/builder/autosave/${pageId}`);

  if (!saved && status !== 200 && status !== 201) {
    // Last resort: POST patched page data from GET
    status = await page.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${pageId}`, {
      data: patched,
      headers: { 'content-type': 'application/json' },
    }).then(r => r.status());
    log(`Retry autosave: ${status}`);
  }

  if (fr) {
    const pub = fr.locator('button').filter({ hasText: /^Publish$/ }).first();
    if (await pub.isVisible({ timeout: 10000 }).catch(() => false)) {
      await pub.click();
      await page.waitForTimeout(3000);
      for (const f of page.frames()) {
        for (const t of ['Publish', 'Confirm', 'Yes']) {
          const b = f.locator('button').filter({ hasText: new RegExp(`^${t}$`) }).last();
          if (await b.isVisible({ timeout: 2000 }).catch(() => false)) {
            await b.click();
            await page.waitForTimeout(10000);
            log('Published');
            return status === 200 || status === 201 || saved;
          }
        }
      }
    }
  }
  return saved || status === 200 || status === 201;
}

async function verifyShop() {
  const urls = { shop: '/shop', products: '/products-list', cart: '/cart' };
  const r = {};
  for (const [name, path] of Object.entries(urls)) {
    const h = await fetch('https://lawnmastersacademy.com' + path, { headers: { 'Cache-Control': 'no-cache' } }).then(x => x.text());
    const vis = h.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    const fail = [];
    if (/Hey there/i.test(vis)) fail.push('Hey there');
    if (/My Store/i.test(h)) fail.push('My Store');
    if (/Our Products/i.test(vis)) fail.push('Our Products');
    if (/background-color:var\(--white\)/.test(h) && /cnav-menu-v2/.test(h)) fail.push('white nav');
    if (!/background-color:var\(--black\)/.test(h)) fail.push('no black nav');
    r[name] = { status: fail.length ? 'FAIL' : 'PASS', fail, lma: /Lawn Masters Academy/i.test(h), lmaShop: /Lawn Masters Shop/i.test(h) };
  }
  fs.writeFileSync('/workspace/verification-shop-theme.json', JSON.stringify(r, null, 2));
  return r;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();
  fs.writeFileSync(path.join(OUT, 'shop-banner-dimensions.json'), JSON.stringify(BANNER_INFO, null, 2));

  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const results = { before: await verifyShop(), bannerInfo: BANNER_INFO };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    for (const [name, id] of Object.entries(PAGES)) {
      results[name] = await patchViaIntercept(page, id, name);
    }

    log('Waiting 90s CDN...');
    await page.waitForTimeout(90000);
    results.after = await verifyShop();
  } catch (e) {
    results.error = e.message;
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'shop-intercept-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'shop-intercept-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== VERIFY ===');
  if (results.after) for (const [k, v] of Object.entries(results.after)) console.log(`${k}: ${v.status} ${v.fail?.join(', ') || ''}`);
}

main();
