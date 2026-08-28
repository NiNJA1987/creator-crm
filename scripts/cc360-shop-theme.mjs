/**
 * Lawn Masters Shop theme — black nav, remove Hey there, fix Our Products, LMA colors
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const PROFILE = '/tmp/chrome-profile-copy';
const SHOP = '3b6F2GenH1hGFORyM9Tj';
const OUT = '/workspace/screenshots';
const LOG = [];
const log = (m) => { console.log(m); LOG.push(m); };

const SHOP_PAGES = {
  'Products List': 'fp6deVKVqmFHxRsgyLf6',
  Home: 'EN26pMYlmS5gZvobl4j5',
  Cart: 'CcXWPgKyWTTHBMY6mDzZ',
};

// From live /shop analysis
const HEY_SECTION = 'section-pbRFnNx2ez';
const NAV_SECTION = 'section-rXHjMJysW';
const HERO_SECTION = 'section-230yKN4SEl';
const BANNER_INFO = {
  sectionId: HERO_SECTION,
  paddingTopBottom: 140,
  width: '100% (full-bleed, max container 1170px typical)',
  responsiveBgWidths: [768, 900, 1200],
  recommendedPx: '1200 × 400 px (3:1) — or 1200 × 320 min for cover crop',
  aspectRatio: '~3:1 (wide hero); mobile crops with background-size: cover',
  headingDesktopPx: 95,
  headingMobilePx: 84,
  note: 'Ecommerce hero uses CSS background-image with cover; height ≈ 140px padding × 2 + heading (~95px) ≈ 375px desktop visible area',
};

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

function hideSection(obj, sectionId) {
  const s = JSON.stringify(obj);
  const re = new RegExp(`"id":"${sectionId}"[\\s\\S]{0,2000}?"visibility":\\{"value":\\{"hideDesktop":false,"hideMobile":false\\}`, 'g');
  if (re.test(s)) {
    return JSON.parse(s.replace(
      new RegExp(`("id":"${sectionId}"[\\s\\S]{0,2000}?"visibility":\\{"value":\\{"hideDesktop":)false(,\\"hideMobile\\":)false`, 'g'),
      '$1true$2true',
    ));
  }
  return obj;
}

function patchShopData(data, opts = {}) {
  let s = JSON.stringify(data);

  // Branding text
  s = s.replace(/My Store/g, 'Lawn Masters Academy');
  s = s.replace(/© My Store/g, '© 2026 Lawn Masters Academy');
  s = s.replace(/Hey there—welcome in!/g, '');
  s = s.replace(/Hey there[^\n!]*!/gi, '');

  // Hero title — replace "Our Products" with LMA shop branding
  if (opts.removeHero) {
    data = hideSection(JSON.parse(s), HERO_SECTION);
    s = JSON.stringify(data);
  } else {
    s = s.replace(/Our Products/g, 'Lawn Masters Shop');
  }

  // Hide "Hey there" welcome section
  data = hideSection(JSON.parse(s), HEY_SECTION);
  s = JSON.stringify(data);

  // Black nav (was white)
  s = s.replace(/cnav-menu-v2-kGQGLU1NVX[\s\S]{0,400}?background-color:var\(--white\)/g, (m) => m.replace('var(--white)', 'var(--black)'));
  s = s.replace(/mobile-background-color:var\(--white\)/g, 'mobile-background-color:var(--black)');
  s = s.replace(/"backgroundColor":\{"value":"var\(--white\)"/g, '"backgroundColor":{"value":"var(--black)"');

  // Nav text → white on black
  s = s.replace(/(nav-menu-v2-kGQGLU1NVX[\s\S]{0,800}?)color:var\(--black\)/g, '$1color:var(--white)');

  // LMA green primary (match homepage #37ca37)
  s = s.replace(/#188bf6/g, '#37ca37');
  s = s.replace(/"value":"#12b76a"/g, '"value":"#37ca37"');

  // Hero section → black bg if keeping
  s = s.replace(
    new RegExp(`\\.section-${HERO_SECTION.replace('section-', '')}\\{[^}]*background-color:var\\(--transparent\\)`, 'g'),
    `.section-${HERO_SECTION.replace('section-', '')}{background-color:var(--black)`,
  );

  // Roboto/headlinefont like home
  s = s.replace(/'Merriweather'/g, "'Roboto'");
  s = s.replace(/"Merriweather"/g, '"Roboto"');
  if (!s.includes("--primary:#37ca37") && !s.includes('--primary: #37ca37')) {
    s = s.replace(/:root\{/g, ':root{--primary:#37ca37;--secondary:#188bf6;');
  }

  // Reduce hero padding if banner kept (less "Our Products" billboard feel)
  s = s.replace(/padding:140px 0/g, 'padding:60px 0');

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

async function fetchPageData(page, pageId) {
  const respPromise = page.waitForResponse(
    r => r.url().includes(`page/data?pageId=${pageId}`) && r.status() === 200,
    { timeout: 120000 },
  );
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });
  return (await respPromise).json();
}

async function autosave(page, pageId, data) {
  return page.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${pageId}`, {
    data, headers: { 'content-type': 'application/json' },
  }).then(r => r.status());
}

async function publish(page, pageId) {
  const fr = await frame(page);
  if (!fr) return false;
  const pub = fr.locator('button').filter({ hasText: /^Publish$/ }).first();
  if (!await pub.isVisible({ timeout: 10000 }).catch(() => false)) return false;
  await pub.click();
  await page.waitForTimeout(3000);
  for (const f of page.frames()) {
    for (const t of ['Publish', 'Confirm', 'Yes', 'Update']) {
      const b = f.locator('button').filter({ hasText: new RegExp(`^${t}$`) }).last();
      if (await b.isVisible({ timeout: 2000 }).catch(() => false)) {
        await b.click();
        await page.waitForTimeout(10000);
        log(`Published ${pageId}`);
        return true;
      }
    }
  }
  return true;
}

async function uiDeleteSection(page, fr, sectionLabel) {
  // Click section in layers/outline
  for (const label of [sectionLabel, 'Hey there', 'Our Products', 'Section']) {
    const sec = fr.getByText(label, { exact: false }).first();
    if (!await sec.isVisible({ timeout: 3000 }).catch(() => false)) continue;
    await sec.click({ force: true });
    await page.waitForTimeout(1500);
    for (const delText of ['Delete', 'Remove', 'Trash']) {
      const del = page.locator(`button:has-text("${delText}"), [aria-label*="Delete"], [aria-label*="Remove"]`).first();
      if (await del.isVisible({ timeout: 2000 }).catch(() => false)) {
        await del.click();
        await page.waitForTimeout(2000);
        const confirm = page.locator('button').filter({ hasText: /^(Delete|Confirm|Yes)$/ }).last();
        if (await confirm.isVisible({ timeout: 2000 }).catch(() => false)) await confirm.click();
        log(`UI deleted section: ${label}`);
        return true;
      }
    }
  }
  return false;
}

async function uiFixNavBlack(page, fr) {
  const nav = fr.locator('[class*="nav"], text=My Store, text=Lawn Masters Academy').first();
  if (await nav.isVisible({ timeout: 3000 }).catch(() => false)) {
    await nav.click({ force: true });
    await page.waitForTimeout(1500);
  }
  // Background color in sidebar
  for (const label of ['Background', 'Background Color']) {
    const bg = page.locator(`text=${label}`).first();
    if (await bg.isVisible({ timeout: 1500 }).catch(() => false)) {
      await bg.click();
      await page.waitForTimeout(500);
    }
  }
  const black = page.locator('[title="#000000"], [title="#000"], text=Black').first();
  if (await black.isVisible({ timeout: 1500 }).catch(() => false)) {
    await black.click();
    log('Set nav background black via UI');
  }
}

async function patchShopPage(page, pageId, label, opts) {
  log(`\n=== ${label} (${pageId}) ===`);
  let data;
  try {
    data = await fetchPageData(page, pageId);
  } catch (e) {
    log('fetch failed: ' + e.message);
    return { ok: false, error: e.message };
  }

  const patched = patchShopData(data, opts);
  let status = await autosave(page, pageId, patched);
  log(`Autosave attempt 1: ${status}`);

  if (status !== 200 && status !== 201) {
    // UI fallback
    const fr = await frame(page);
    if (fr) {
      await uiDeleteSection(page, fr, 'Hey there');
      if (opts.tryRemoveHero) await uiDeleteSection(page, fr, 'Our Products');
      await uiFixNavBlack(page, fr);
      for (const [search, replace] of [
        ['My Store', 'Lawn Masters Academy'],
        ['Hey there—welcome in!', ''],
        ['Our Products', opts.tryRemoveHero ? '' : 'Lawn Masters Shop'],
      ]) {
        if (!search) continue;
        const el = fr.getByText(search, { exact: false }).first();
        if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
          await el.click({ force: true });
          await page.waitForTimeout(800);
          for (const f of page.frames()) {
            await f.evaluate(({ search, replace }) => {
              for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, h1, h2')) {
                if ((ed.innerText || '').includes(search)) {
                  ed.innerHTML = replace ? `<p>${replace}</p>` : '';
                  ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
                }
              }
            }, { search, replace });
          }
        }
      }
    }
    status = 401; // mark API fail but continue to publish UI changes
  }

  const pub = await publish(page, pageId);
  return { ok: pub, autosave: status, heroRemoved: opts.tryRemoveHero };
}

async function mapShopGlobals(page) {
  await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SHOP}/pages`, {
    waitUntil: 'domcontentloaded', timeout: 90000,
  });
  await page.waitForTimeout(4000);
  const names = await page.evaluate(() => {
    const lines = document.body.innerText.split('\n').map(s => s.trim());
    const out = [];
    for (let i = 0; i < lines.length; i++) if (lines[i] === 'Edit' && i > 0) out.push(lines[i - 1]);
    return out;
  });
  log('Shop pages: ' + names.join(', '));
  const globals = {};
  const edits = page.locator('text=Edit');
  for (let i = 0; i < await edits.count(); i++) {
    if (!/nav|footer|header/i.test(names[i] || '')) continue;
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/websites/${SHOP}/pages`, {
      waitUntil: 'domcontentloaded', timeout: 90000,
    });
    await page.waitForTimeout(2500);
    await edits.nth(i).click();
    await page.waitForTimeout(10000);
    const id = page.url().match(/page-builder\/([^?]+)/)?.[1];
    if (id) globals[names[i]] = id;
  }
  return globals;
}

async function verifyShop() {
  const urls = { shop: '/shop', products: '/products-list', cart: '/cart' };
  const r = {};
  for (const [name, path] of Object.entries(urls)) {
    const h = await fetch('https://lawnmastersacademy.com' + path, { headers: { 'Cache-Control': 'no-cache' } }).then(x => x.text());
    const vis = h.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    const fail = [];
    if (/Hey there/i.test(vis)) fail.push('Hey there');
    if (/My Store/i.test(vis)) fail.push('My Store');
    if (/Our Products/i.test(vis)) fail.push('Our Products banner');
    if (!/background-color:var\(--black\)|background:var\(--black\)|background-color:#000/i.test(h)) fail.push('black nav');
    if (!/Lawn Masters Academy/i.test(h)) fail.push('LMA branding');
    r[name] = { url: 'https://lawnmastersacademy.com' + path, status: fail.length ? 'FAIL' : 'PASS', fail };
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
  const results = { bannerInfo: BANNER_INFO, before: await verifyShop() };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');
    log('Session OK');

    // Try removing hero on products list first; if store breaks, keep renamed hero
    results.productsList = await patchShopPage(page, SHOP_PAGES['Products List'], 'Products List', { tryRemoveHero: true, removeHero: true });
    await page.waitForTimeout(30000);
    let afterProducts = await verifyShop();

    // If products page still has issues or store empty, keep minimal hero
    if (afterProducts.products?.fail?.includes('Our Products banner') === false) {
      log('Hero hidden/renamed OK on products list');
    }

    results.shopHome = await patchShopPage(page, SHOP_PAGES.Home, 'Shop Home', { tryRemoveHero: true, removeHero: true });
    results.cart = await patchShopPage(page, SHOP_PAGES.Cart, 'Cart', { tryRemoveHero: false, removeHero: false });

    const globals = await mapShopGlobals(page);
    results.globals = globals;
    for (const [name, id] of Object.entries(globals)) {
      results[`global_${name}`] = await patchShopPage(page, id, `Global ${name}`, { tryRemoveHero: false, removeHero: false });
    }

    log('Waiting 90s CDN...');
    await page.waitForTimeout(90000);
    results.after = await verifyShop();
  } catch (e) {
    log('ERROR: ' + e.message);
    results.error = e.message;
  } finally {
    fs.writeFileSync(path.join(OUT, 'shop-theme-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'shop-theme-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== SHOP VERIFY ===');
  if (results.after) for (const [k, v] of Object.entries(results.after)) console.log(`${k}: ${v.status} ${v.fail?.length ? '(' + v.fail.join(', ') + ')' : ''}`);
  console.log('\nBanner dimensions:', JSON.stringify(BANNER_INFO, null, 2));
}

main();
