#!/usr/bin/env node
import { chromium } from 'playwright';
import fs from 'fs';

const L = 'alOLqcX9l96UBB4cGfjF';
const STORE = '3b6F2GenH1hGFORyM9Tj';
const SHOP = 'fp6deVKVqmFHxRsgyLf6';
const PDP = '7D6g5JRWipsBF2mIZW0T';
const SS = '/opt/cursor/artifacts/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);

const NAV = [
  { id: 'n1', title: 'Return Home', goTo: 'url', url: 'https://lawnmastersacademy.com/', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n2', title: 'Shop', goTo: 'url', url: 'https://lawnmastersacademy.com/shop', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n3', title: 'Book A Call', goTo: 'url', url: 'https://lawnmastersacademy.com/book-a-call', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n4', title: 'Contact', goTo: 'url', url: 'https://lawnmastersacademy.com/contact', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
];

function footerSection() {
  const r = uid('row'), c = uid('col'), p1 = uid('p'), p2 = uid('p');
  return {
    id: 'section-footer-lma',
    metaData: {
      id: 'section-footer-lma',
      type: 'section',
      child: [r],
      styles: { backgroundColor: { value: '#000000' }, paddingTop: { value: '48px' }, paddingBottom: { value: '48px' } },
      sortedElements: [r],
      visibility: { desktop: true, mobile: true },
    },
    elements: [
      { id: r, meta: 'row', child: [c], extra: { visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: c, meta: 'col', child: [p1, p2], extra: { width: { value: 12 }, visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p1, meta: 'paragraph', child: [], extra: { text: { value: '<p style="text-align:center"><a href="https://lawnmastersacademy.com/" style="color:#fff;margin:0 8px">Home</a><a href="https://lawnmastersacademy.com/shop" style="color:#fff;margin:0 8px">Shop</a><a href="https://lawnmastersacademy.com/book-a-call" style="color:#fff;margin:0 8px">Book A Call</a><a href="https://lawnmastersacademy.com/termsandconditions" style="color:#fff;margin:0 8px">Terms &amp; Conditions</a><a href="https://lawnmastersacademy.com/privacypolicy" style="color:#fff;margin:0 8px">Privacy Policy</a><a href="https://lawnmastersacademy.com/contact" style="color:#fff;margin:0 8px">Contact</a></p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p2, meta: 'paragraph', child: [], extra: { text: { value: '<p style="text-align:center;color:#fff">© Lawn Masters Academy</p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
    ],
  };
}

function buildPage(raw, mode) {
  const km = mode === 'shop' ? 'store-product-list' : 'store-product-detail';
  const kid = mode === 'shop' ? 'store-product-list-ZGEkzefx6u' : 'store-product-detail-h2blfqkGSM';
  let nav = null, plug = null;
  for (const sec of raw.sections || []) {
    const els = sec.elements || [];
    if (els.some((e) => e.meta === 'nav-menu-v2')) {
      nav = structuredClone(sec);
      nav.id = nav.id || 'section-rXHjMJysW';
      nav.metaData = nav.metaData || {};
      nav.metaData.id = nav.id;
      for (const el of nav.elements) {
        if (el.meta === 'nav-menu-v2') {
          el.extra.menuItems = { value: NAV.map((x) => ({ ...x })) };
          el.styles = { backgroundColor: { value: '#000000' } };
          el.extra.text = { value: '<p><strong>Lawn Masters Academy</strong></p>' };
        }
      }
      nav.metaData.styles = { backgroundColor: { value: '#000000' } };
    }
    const p = els.find((e) => e.id === kid) || els.find((e) => e.meta === km);
    if (p && !plug) {
      plug = structuredClone(sec);
      plug.id = mode === 'shop' ? 'section-wD90by-v5Q' : 'section-KEWQ4Ae8np';
      plug.metaData = plug.metaData || {};
      plug.metaData.id = plug.id;
      plug.elements = els.filter((e) => e.meta === 'row' || e.meta === 'col' || e.id === p.id);
    }
  }
  const foot = footerSection();
  raw.sections = [nav, plug, foot].filter(Boolean);
  return {
    funnelId: STORE,
    pageData: raw,
    pageVersion: 2,
    pageType: 'live',
    integrations: { popup: false, videoBackground: false, blogMeta: { categoryNavigationList: [], selectedBlogCategories: [] } },
  };
}

async function publishPage(page, pageId, payload, globalData, headers) {
  await page.unroute('**/*').catch(() => {});
  await page.route('**/funnels/builder/autosave/**', async (route) => {
    const req = route.request();
    if (req.method() === 'POST' && req.url().includes(pageId))
      return route.continue({ postData: JSON.stringify(payload), headers: { ...req.headers(), 'content-type': 'application/json' } });
    return route.continue();
  });
  await page.route('**/funnels/builder/global-sections/**', async (route) => {
    const req = route.request();
    if (req.method() === 'POST') {
      let b = {};
      try { b = JSON.parse(req.postData() || '{}'); } catch {}
      b.sectionData = globalData;
      return route.continue({ postData: JSON.stringify(b), headers: { ...req.headers(), 'content-type': 'application/json' } });
    }
    return route.continue();
  });
  await page.goto(`https://app.coursecreator360.com/location/${L}/page-builder/${pageId}?source=store`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(12000);
  for (const f of page.frames()) {
    if (!f.url().includes('page-builder')) continue;
    const ok = await f.evaluate(() => {
      const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Publish');
      if (!btns.length) return false;
      btns[0].click();
      return true;
    }).catch(() => false);
    if (ok) {
      await sleep(2500);
      await f.evaluate(() => {
        const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Publish');
        if (btns.length > 1) btns[btns.length - 1].click();
      }).catch(() => {});
      break;
    }
  }
  await sleep(10000);
  await page.unroute('**/*').catch(() => {});
}

const out = { steps: [], printful: [], products: [], before: {}, after: {} };

// === BEFORE snapshot ===
{
  const vb = await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox'] });
  const vp = await vb.newPage();
  await vp.goto('https://lawnmastersacademy.com/shop?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => vp.goto('https://lawnmastersacademy.com/shop', { waitUntil: 'domcontentloaded' }));
  await sleep(4000);
  out.before.shop = await vp.evaluate(() => ({
    listDom: document.querySelectorAll('[id*=store-product-list]').length,
    sections: [...document.querySelectorAll('[id^=section-]')].map((s) => s.id),
    footer: /Privacy Policy|Terms & Conditions|© Lawn Masters/i.test(document.body.innerText),
    filters: document.body.innerText.match(/\d+ products/g),
  }));
  await vb.close();
}

// === CC360 ===
const cc = await chromium.launchPersistentContext('/tmp/lma-cc360', { headless: true, channel: 'chrome', args: ['--no-sandbox'], viewport: { width: 1600, height: 1000 } });
const pg = cc.pages()[0] || await cc.newPage();
let auth = null, ch = null;
pg.on('request', (r) => { const h = r.headers(); if (h.authorization?.startsWith('Bearer')) auth = h.authorization; if (h.channel) ch = h.channel; });
await pg.goto(`https://app.coursecreator360.com/location/${L}/page-builder/${SHOP}?source=store`, { waitUntil: 'domcontentloaded', timeout: 90000 });
await sleep(12000);
const H = { authorization: auth, version: '2021-07-28', source: 'WEB_USER', 'content-type': 'application/json', ...(ch ? { channel: ch } : {}) };
if (!auth) { console.log(JSON.stringify({ BLOCKER: 'CC360 login expired — re-login Tab 1' })); process.exit(2); }

const shopRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json();
const pdpRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${PDP}`, { headers: H })).json();
const shopP = buildPage(shopRaw, 'shop');
const pdpP = buildPage(pdpRaw, 'pdp');

// Global sections: nav + footer (both pages share)
const globalData = [shopP.pageData.sections[0], shopP.pageData.sections[2]];
const funnel = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/funnel/${STORE}`, { headers: H })).json();
const v = (funnel._maxGlobalSectionVersion || funnel.maxGlobalSectionVersion || 4) + 1;
const gRes = await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/global-sections/${STORE}`, { headers: H, data: { version: v, sectionData: globalData } });
out.steps.push({ globalSections: gRes.status(), version: v });

await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${SHOP}`, { headers: H, data: shopP });
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${PDP}`, { headers: H, data: pdpP });
out.steps.push('autosave shop+pdp');

await publishPage(pg, SHOP, shopP, globalData, H);
out.steps.push('published shop');
await publishPage(pg, PDP, pdpP, globalData, H);
out.steps.push('published pdp');

// Verify saved page has footer section
const savedShop = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json();
out.savedSectionIds = (savedShop.sections || []).map((s) => s.id || s.metaData?.id);

// Products toggle via backend API
const pr = await pg.request.get(`https://backend.leadconnectorhq.com/products/?locationId=${L}&limit=100`, { headers: H });
if (pr.status() === 200) {
  const products = (await pr.json()).products || [];
  out.productTotal = products.length;
  for (const p of products) {
    const name = p.name || '';
    const id = p._id || p.id;
    const isOld = /LMA Short-sleeve|Short-sleeve LMA/i.test(name);
    const isNew = /^Unisex t-shirt$|^Unisex Hoodie$|^Unisex Long Sleeve Tee$|^Long Sleeve Fitted Crew$/i.test(name.trim());
    if (!isOld && !isNew) continue;
    const want = isNew && !isOld;
    const body = { ...p, availableInStore: want, isAvailableInStore: want };
    delete body.createdAt; delete body.updatedAt;
    const r = await pg.request.put(`https://backend.leadconnectorhq.com/products/${id}`, { headers: H, data: body });
    out.products.push({ name, id, want, status: r.status() });
  }
}

// UI fallback for products if API empty
if (!out.products.length) {
  await pg.goto(`https://app.coursecreator360.com/v2/location/${L}/payments/products`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(8000);
  const toggled = await pg.evaluate(async () => {
    const results = [];
    const rows = [...document.querySelectorAll('tr, [class*="product"], [data-testid*="product"]')];
    for (const row of rows) {
      const text = row.textContent || '';
      if (!/t-shirt|hoodie|sleeve|crew/i.test(text)) continue;
      const isOld = /LMA Short-sleeve|Short-sleeve LMA/i.test(text);
      const isNew = /Unisex t-shirt|Unisex Hoodie|Unisex Long Sleeve|Long Sleeve Fitted Crew/i.test(text);
      if (!isOld && !isNew) continue;
      const toggle = row.querySelector('input[type=checkbox], [role=switch], .switch');
      if (!toggle) continue;
      const wantOn = isNew && !isOld;
      const on = toggle.checked ?? toggle.getAttribute('aria-checked') === 'true';
      if (on !== wantOn) { toggle.click(); results.push({ text: text.slice(0, 50), wantOn }); }
    }
    return results;
  }).catch(() => []);
  out.products.push(...toggled.map((t) => ({ ui: true, ...t })));
}

await cc.close();

// === Printful ===
const STALE = ['460337294', '460337251', '460341630', '460341537'];
const TEMPLATES = [95166639, 95166638, 95166637, 106766168];

const pf = await chromium.launchPersistentContext('/tmp/lma-printful', { headless: true, channel: 'chrome', args: ['--no-sandbox'], viewport: { width: 1440, height: 900 } });
const pp = pf.pages()[0] || await pf.newPage();

for (const id of STALE) {
  await pp.goto(`https://www.printful.com/dashboard/sync/update?id=${id}&filter[store]=13823594`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await sleep(5000);
  const d = await pp.evaluate(() => {
    const b = [...document.querySelectorAll('button,a')].find((e) => /Delete|Remove from store/i.test(e.textContent || ''));
    if (b) { b.click(); return 'clicked'; }
    return 'notfound';
  });
  if (d === 'clicked') {
    await sleep(2000);
    await pp.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Delete|Remove|Confirm|Yes/i.test(b.textContent || ''))?.click());
    await sleep(3000);
    out.printful.push({ deleted: id });
  } else {
    out.printful.push({ deleteSkip: id, reason: d });
  }
}

for (const tid of TEMPLATES) {
  await pp.goto(`https://www.printful.com/dashboard/product-templates/${tid}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(6000);
  await pp.evaluate(() => [...document.querySelectorAll('button,a')].find((e) => /Add to store/i.test(e.textContent || ''))?.click());
  await sleep(3000);
  await pp.evaluate(() => [...document.querySelectorAll('button,a,li,div,span')].find((e) => /LeadConnector|13823594/i.test(e.textContent || ''))?.click());
  await sleep(2000);
  await pp.evaluate(() => {
    for (const el of document.querySelectorAll('label,button,span,input[type=checkbox]')) {
      const t = (el.textContent || el.getAttribute('aria-label') || '').trim();
      if (/^front$|^back$|^side$|front view|back view|side view|left sleeve|right sleeve/i.test(t) && t.length < 50) try { el.click(); } catch {}
    }
  });
  for (let i = 0; i < 5; i++) {
    await pp.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Continue|Save|Add product|Push|Confirm|Done|Finish/i.test(b.textContent || ''))?.click());
    await sleep(2500);
  }
  out.printful.push({ republished: tid });
}
await pf.close();

// === VERIFY LIVE ===
await sleep(15000);
const vb2 = await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox'] });
const vp2 = await vb2.newPage();
await vp2.goto('https://lawnmastersacademy.com/shop?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => vp2.goto('https://lawnmastersacademy.com/shop', { waitUntil: 'domcontentloaded' }));
await sleep(6000);
out.after.shop = await vp2.evaluate(() => ({
  lists: [...new Set([...document.querySelectorAll('[id*=store-product-list]')].map((e) => e.id))],
  listDom: document.querySelectorAll('[id*=store-product-list]').length,
  sections: [...document.querySelectorAll('[id^=section-]')].map((s) => s.id),
  nav: [...document.querySelectorAll('a')].filter((a) => /return home|shop|book|privacy|terms|contact|home/i.test(a.textContent?.trim() || '')).map((a) => a.textContent.trim()).filter((v, i, a) => a.indexOf(v) === i),
  filters: document.body.innerText.match(/\d+ products/g),
  footer: /Privacy Policy|Terms & Conditions|© Lawn Masters/i.test(document.body.innerText),
  welcome: /welcome to our store|upsell/i.test(document.body.innerText),
  apparel: [...document.querySelectorAll('a')].filter((a) => /t-shirt|hoodie|sleeve|crew|unisex/i.test(a.textContent || '')).map((a) => ({ n: a.textContent.replace(/\$.*/, '').trim().slice(0, 50), img: (a.querySelector('img')?.src || '').slice(-60) })).filter((v, i, a) => a.findIndex((x) => x.n === v.n) === i).slice(0, 8),
}));
await vp2.screenshot({ path: `${SS}/complete-shop.png`, fullPage: true });
await vp2.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await sleep(800);
await vp2.screenshot({ path: `${SS}/complete-shop-footer.png` });

await vp2.goto('https://lawnmastersacademy.com/product-details/product/6903a6f97e8ace0e3a2bbb34?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
await sleep(6000);
out.after.pdp = await vp2.evaluate(() => ({
  details: [...new Set([...document.querySelectorAll('[id*=store-product-detail]')].map((e) => e.id))],
  detailDom: document.querySelectorAll('[id*=store-product-detail]').length,
  lists: document.querySelectorAll('[id*=store-product-list]').length,
  carts: [...document.querySelectorAll('button,a')].filter((e) => /add to cart/i.test(e.textContent || '')).length,
  mockups: [...new Set([...document.querySelectorAll('img')].map((i) => i.src).filter((s) => /printful.*preview|cdn\.printful/i.test(s)))],
  sections: [...document.querySelectorAll('[id^=section-]')].map((s) => s.id),
  footer: /Privacy Policy|Terms & Conditions|© Lawn Masters/i.test(document.body.innerText),
}));
await vp2.screenshot({ path: `${SS}/complete-pdp.png`, fullPage: true });
await vb2.close();

fs.writeFileSync('/tmp/complete-lma-report.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
