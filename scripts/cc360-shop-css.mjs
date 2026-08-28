/**
 * Shop theme — inject Custom CSS to hide Hey there + black nav (workaround for autosave 401)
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

const CUSTOM_CSS = `
/* LMA Shop Theme Overrides */
#section-pbRFnNx2ez, .section-pbRFnNx2ez, [id="section-pbRFnNx2ez"] { display: none !important; height: 0 !important; overflow: hidden !important; padding: 0 !important; margin: 0 !important; }
.cnav-menu-v2-kGQGLU1NVX, #nav-menu-v2-kGQGLU1NVX, [class*="cnav-menu-v2"] {
  background-color: #000000 !important;
  color: #ffffff !important;
}
.cnav-menu-v2-kGQGLU1NVX .nav-menu-item a, .cnav-menu-v2-kGQGLU1NVX a { color: #ffffff !important; }
.cnav-menu-v2-kGQGLU1NVX .menu-item-title, .cnav-menu-v2-kGQGLU1NVX span { color: #ffffff !important; }
.section-230yKN4SEl { background-color: #000000 !important; padding: 60px 0 !important; }
.cheading-7NNGpn9G5d, .heading-7NNGpn9G5d { color: #ffffff !important; font-family: Roboto, sans-serif !important; }
.hl_page-preview--content .cbutton-Ps-MQ_fld, button[class*="button"] { background-color: #37ca37 !important; }
`.trim();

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

async function editText(page, fr, pageId, search, replace) {
  const el = fr.getByText(search, { exact: false }).first();
  if (!await el.isVisible({ timeout: 6000 }).catch(() => false)) return false;
  await el.click({ force: true });
  await page.waitForTimeout(1000);
  await el.dblclick({ force: true }).catch(() => {});
  await page.waitForTimeout(1000);
  for (const f of page.frames()) {
    const ok = await f.evaluate(({ search, replace }) => {
      for (const ed of document.querySelectorAll('[contenteditable="true"], .ql-editor, h1, h2')) {
        const cur = ed.innerText || ed.textContent || '';
        if (!cur.includes(search.slice(0, 10))) continue;
        ed.focus();
        if (ed.tagName === 'H1' || ed.tagName === 'H2') ed.textContent = replace;
        else ed.innerHTML = `<p>${replace}</p>`;
        ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
        return true;
      }
      return false;
    }, { search, replace });
    if (ok) { log(`Text: ${search} → ${replace}`); await page.waitForTimeout(2500); return true; }
  }
  return false;
}

async function addCustomCss(page, fr) {
  await fr.getByText('Build', { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(1000);

  // Check if custom code already exists with LMA Shop Theme
  const existing = fr.getByText('LMA Shop Theme', { exact: false }).first();
  if (await existing.isVisible({ timeout: 2000 }).catch(() => false)) {
    await existing.click({ force: true });
    await page.waitForTimeout(1500);
    log('Existing custom CSS block found');
  } else {
    for (const label of ['Add Element', 'Add']) {
      const add = fr.getByText(label, { exact: false }).first();
      if (await add.isVisible({ timeout: 3000 }).catch(() => false)) {
        await add.click();
        await page.waitForTimeout(1500);
        break;
      }
    }
    for (const label of ['Custom Code', 'Custom JS/HTML', 'Code', 'HTML']) {
      const opt = fr.getByText(label, { exact: false }).first();
      if (await opt.isVisible({ timeout: 2000 }).catch(() => false)) {
        await opt.click();
        await page.waitForTimeout(2000);
        log('Added Custom Code element');
        break;
      }
    }
  }

  for (const f of page.frames()) {
    const ok = await f.evaluate((css) => {
      for (const ed of document.querySelectorAll('textarea, [contenteditable="true"], .ql-editor, .CodeMirror textarea, pre')) {
        const cur = ed.value || ed.innerText || ed.textContent || '';
        if (ed.tagName === 'TEXTAREA' || ed.getAttribute('contenteditable') === 'true' || cur.includes('<style') || cur.length < 5000) {
          ed.focus();
          const html = `<style>${css}</style>`;
          if (ed.tagName === 'TEXTAREA') ed.value = html;
          else ed.textContent = html;
          ed.dispatchEvent(new InputEvent('input', { bubbles: true }));
          return true;
        }
      }
      return false;
    }, CUSTOM_CSS);
    if (ok) { log('Injected custom CSS'); await page.waitForTimeout(3000); return true; }
  }

  // Sidebar textarea fallback
  for (const sel of ['textarea', '[contenteditable="true"]']) {
    const ed = page.locator(sel);
    for (let i = 0; i < await ed.count(); i++) {
      const box = await ed.nth(i).boundingBox().catch(() => null);
      if (!box || box.height < 50) continue;
      await ed.nth(i).click();
      await page.keyboard.press('Control+a');
      await page.keyboard.type(`<style>${CUSTOM_CSS}</style>`, { delay: 1 });
      log('CSS typed in sidebar');
      await page.waitForTimeout(3000);
      return true;
    }
  }
  return false;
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

async function editPage(page, pageId, label) {
  log(`\n=== ${label} ===`);
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${pageId}?source=website`, {
    waitUntil: 'domcontentloaded', timeout: 120000,
  });
  const fr = await frame(page);
  if (!fr) return false;

  await editText(page, fr, pageId, 'Hey there—welcome in!', '');
  await editText(page, fr, pageId, 'Our Products', 'Lawn Masters Shop');
  await editText(page, fr, pageId, 'My Store', 'Lawn Masters Academy');
  await addCustomCss(page, fr);
  return publish(page, fr, pageId);
}

async function verifyShop() {
  const urls = { shop: '/shop', products: '/products-list', cart: '/cart' };
  const r = {};
  for (const [name, path] of Object.entries(urls)) {
    const h = await fetch('https://lawnmastersacademy.com' + path, { headers: { 'Cache-Control': 'no-cache' } }).then(x => x.text());
    const vis = h.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    const fail = [];
    if (/Hey there/i.test(vis)) fail.push('Hey there visible');
    if (/My Store/i.test(h)) fail.push('My Store');
    if (/Our Products/i.test(vis)) fail.push('Our Products');
    const hasCssOverride = /section-pbRFnNx2ez.*display:\s*none|LMA Shop Theme/i.test(h);
    const navBlack = /background-color:var\(--black\)|background-color:#000|background-color: #000/i.test(h);
    if (!navBlack && /cnav-menu-v2/.test(h)) fail.push('nav not black');
    r[name] = { status: fail.length ? 'FAIL' : 'PASS', fail, lma: /Lawn Masters Academy/i.test(h), lmaShop: /Lawn Masters Shop/i.test(h), cssOverride: hasCssOverride };
  }
  fs.writeFileSync('/workspace/verification-shop-theme.json', JSON.stringify(r, null, 2));
  return r;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  rmLock();
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false, channel: 'chrome', viewport: { width: 1600, height: 1000 },
    args: ['--no-sandbox'],
  });
  const page = context.pages()[0] || await context.newPage();
  const results = { before: await verifyShop() };

  try {
    await page.goto(`https://app.coursecreator360.com/v2/location/${LOCATION}/dashboard`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(3000);
    if ((await page.locator('body').innerText()).includes('Sign into your account')) throw new Error('Session dead');

    for (const [name, id] of Object.entries(PAGES)) {
      results[name] = await editPage(page, id, name);
    }

    await page.waitForTimeout(90000);
    results.after = await verifyShop();
  } catch (e) {
    results.error = e.message;
    log('ERROR: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(OUT, 'shop-css-log.txt'), LOG.join('\n'));
    await context.close();
  }

  console.log('\n=== VERIFY ===');
  if (results.after) for (const [k, v] of Object.entries(results.after)) console.log(`${k}: ${v.status}`, v.fail?.join(', ') || '');
}

main();
