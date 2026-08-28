/**
 * Shop theme UI v2 — setContentEditable + autosave wait + section hide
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

const PAGES = {
  'Products List': 'fp6deVKVqmFHxRsgyLf6',
  Home: 'EN26pMYlmS5gZvobl4j5',
  Cart: 'CcXWPgKyWTTHBMY6mDzZ',
};

const BANNER_INFO = {
  sectionId: 'section-230yKN4SEl',
  recommendedPx: '1200 × 400 px (3:1 wide hero)',
  responsiveBgWidths: [768, 900, 1200],
  paddingTopBottomPx: 140,
  visibleHeightApproxPx: 375,
  aspectRatio: '3:1 with background-size: cover; mobile crops sides',
  couldDelete: 'Attempted via builder — ecommerce may require hero slot',
};

function rmLock() {
  for (const f of ['SingletonLock', 'SingletonCookie', 'SingletonSocket']) {
    try { fs.unlinkSync(path.join(PROFILE, f)); } catch {}
  }
}

async function frame(page) {
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(1000);
    const f = page.frames().find(x => x.url().includes('page-builder.leadconnectorhq.com'));
    if (f && (await f.locator('body').innerText().catch(() => '')).length > 50) return f;
  }
  return null;
}

async function open(page, id) {
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${id}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });
  return frame(page);
}

async function waitAutosave(page, pageId, timeout = 20000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), timeout);
    const handler = (req) => {
      if (req.url().includes(`autosave/${pageId}`) && req.method() === 'POST') {
        clearTimeout(timer);
        page.off('request', handler);
        resolve(true);
      }
    };
    page.on('request', handler);
  });
}

async function editText(page, fr, pageId, search, replace) {
  const autosaveP = waitAutosave(page, pageId);
  const el = fr.getByText(search, { exact: false }).first();
  if (!await el.isVisible({ timeout: 8000 }).catch(() => false)) {
    log(`Not found: ${search}`);
    return false;
  }
  await el.click({ force: true });
  await page.waitForTimeout(1200);
  await el.dblclick({ force: true }).catch(() => {});
  await page.waitForTimeout(1200);

  let ok = false;
  for (const f of page.frames()) {
    ok = await f.evaluate(({ search, replace }) => {
      for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, .ProseMirror, textarea, h1, h2')) {
        const cur = ed.innerText || ed.textContent || ed.value || '';
        if (!cur.includes(search.slice(0, Math.min(12, search.length)))) continue;
        ed.focus();
        const val = replace === '__DELETE__' ? '' : cur.split(search).join(replace);
        if (ed.tagName === 'TEXTAREA' || ed.tagName === 'INPUT') ed.value = val;
        else if (ed.tagName === 'H1' || ed.tagName === 'H2') ed.textContent = val;
        else ed.innerHTML = val ? val.split('\n').filter(Boolean).map(l => `<p>${l}</p>`).join('') : '<p><br></p>';
        ed.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
        return true;
      }
      return false;
    }, { search, replace });
    if (ok) break;
  }
  await page.waitForTimeout(2500);
  await autosaveP.catch(() => {});
  if (ok) log(`Edited "${search.slice(0, 30)}" → "${(replace || '(removed)').slice(0, 30)}"`);
  return ok;
}

async function hideElementViaSettings(page, fr, text) {
  const el = fr.getByText(text, { exact: false }).first();
  if (!await el.isVisible({ timeout: 5000 }).catch(() => false)) return false;
  await el.click({ force: true });
  await page.waitForTimeout(1500);

  // Try to select parent section
  for (const label of ['Section', 'Row', 'Column']) {
    const crumb = page.locator(`text=${label}`).first();
    if (await crumb.isVisible({ timeout: 1500 }).catch(() => false)) {
      await crumb.click();
      await page.waitForTimeout(1000);
      break;
    }
  }

  // Visibility / hide toggles
  for (const label of ['Hide', 'Visibility', 'Display']) {
    const tab = page.locator(`text=${label}`).first();
    if (await tab.isVisible({ timeout: 1500 }).catch(() => false)) {
      await tab.click();
      await page.waitForTimeout(800);
    }
  }

  for (const label of ['Hide on desktop', 'Hide Desktop', 'Hide element']) {
    const t = page.locator(`text=${label}`).first();
    if (await t.isVisible({ timeout: 1500 }).catch(() => false)) {
      await t.click();
      log(`Hide toggle: ${label}`);
    }
  }

  // Delete key
  await page.keyboard.press('Delete');
  await page.waitForTimeout(1500);

  // Toolbar delete
  for (const sel of ['[aria-label*="Delete"]', '[title*="Delete"]', 'button:has-text("Delete")']) {
    const btn = page.locator(sel).first();
    if (await btn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(1500);
      const yes = page.locator('button').filter({ hasText: /^(Delete|Confirm|Yes)$/ }).last();
      if (await yes.isVisible({ timeout: 2000 }).catch(() => false)) await yes.click();
      log(`Deleted via toolbar: ${text}`);
      return true;
    }
  }
  return false;
}

async function setNavBlack(page, fr) {
  // Click nav / store name area
  for (const t of ['My Store', 'Lawn Masters Academy', 'Home', 'Shop']) {
    const nav = fr.getByText(t, { exact: false }).first();
    if (await nav.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nav.click({ force: true });
      await page.waitForTimeout(1200);
      break;
    }
  }

  // Click nav bar container
  const navBar = fr.locator('[class*="nav-menu"], [id*="nav-menu"]').first();
  if (await navBar.isVisible({ timeout: 2000 }).catch(() => false)) {
    await navBar.click({ force: true });
    await page.waitForTimeout(1200);
  }

  for (const label of ['Background', 'Background Color', 'Style']) {
    const l = page.locator(`text=${label}`).first();
    if (await l.isVisible({ timeout: 1500 }).catch(() => false)) {
      await l.click();
      await page.waitForTimeout(600);
    }
  }

  // Color input
  for (const sel of ['input[type="color"]', 'input[placeholder="#"]', 'input[value="#"]']) {
    const inp = page.locator(sel).first();
    if (await inp.isVisible({ timeout: 1500 }).catch(() => false)) {
      await inp.fill('#000000');
      log('Nav color set #000000');
      break;
    }
  }

  const black = page.locator('[title="#000000"], text=Black, text=#000000').first();
  if (await black.isVisible({ timeout: 1500 }).catch(() => false)) {
    await black.click();
    log('Nav black swatch clicked');
  }
}

async function publish(page, fr, pageId) {
  await page.waitForTimeout(2000);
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

async function editShopPage(page, pageId, label) {
  log(`\n=== ${label} ===`);
  const fr = await open(page, pageId);
  if (!fr) return false;

  await fr.getByText('Build', { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(1000);

  // 1. Remove Hey there section
  await hideElementViaSettings(page, fr, 'Hey there');
  await editText(page, fr, pageId, 'Hey there—welcome in!', '__DELETE__');

  // 2. Replace Our Products hero text (or hide)
  const heroHidden = await hideElementViaSettings(page, fr, 'Our Products');
  if (!heroHidden) {
    await editText(page, fr, pageId, 'Our Products', 'Lawn Masters Shop');
  }

  // 3. My Store → LMA
  await editText(page, fr, pageId, 'My Store', 'Lawn Masters Academy');

  // 4. Black nav
  await setNavBlack(page, fr);

  // 5. Footer copyright
  await editText(page, fr, pageId, '© My Store', '© 2026 Lawn Masters Academy');

  await page.waitForTimeout(3000);
  return publish(page, fr, pageId);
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
    if (/Our Products/i.test(vis)) fail.push('Our Products');
    const navWhite = /cnav-menu-v2[^}]*background-color:var\(--white\)/.test(h);
    if (navWhite) fail.push('white nav');
    r[name] = { status: fail.length ? 'FAIL' : 'PASS', fail, hasLMA: /Lawn Masters Academy/i.test(h), hasBlackNav: /background-color:var\(--black\)/.test(h) };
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
      results[name] = await editShopPage(page, id, name);
    }

    log('Waiting 90s CDN...');
    await page.waitForTimeout(90000);
    results.after = await verifyShop();
  } catch (e) {
    results.error = e.message;
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'shop-ui-v2-log.txt'), LOG.join('\n'));
    fs.writeFileSync(path.join(OUT, 'shop-ui-v2-results.json'), JSON.stringify(results, null, 2));
    await context.close();
  }

  console.log('\n=== VERIFY ===');
  if (results.after) for (const [k, v] of Object.entries(results.after)) console.log(`${k}: ${v.status} ${v.fail?.join(', ') || ''}`);
}

main();
