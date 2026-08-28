#!/usr/bin/env node
import { chromium } from 'playwright';
import { execSync } from 'child_process';
import fs from 'fs';

const L = 'alOLqcX9l96UBB4cGfjF';
const STORE = '3b6F2GenH1hGFORyM9Tj';
const SHOP = 'fp6deVKVqmFHxRsgyLf6';
const PDP = '7D6g5JRWipsBF2mIZW0T';
const SS = '/opt/cursor/artifacts/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);

const NAV = [
  { id: 'm1', title: 'Return Home', goTo: 'url', url: 'https://lawnmastersacademy.com/', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'm2', title: 'Shop', goTo: 'url', url: 'https://lawnmastersacademy.com/shop', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'm3', title: 'Book A Call', goTo: 'url', url: 'https://lawnmastersacademy.com/book-a-call', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'm4', title: 'Privacy', goTo: 'url', url: 'https://lawnmastersacademy.com/privacypolicy', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'm5', title: 'Terms', goTo: 'url', url: 'https://lawnmastersacademy.com/termsandconditions', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'm6', title: 'Contact', goTo: 'url', url: 'https://lawnmastersacademy.com/contact', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
];

function footer() {
  const r = uid('row'), c = uid('col'), p1 = uid('p'), p2 = uid('p');
  return {
    id: 'section-footer-lma',
    metaData: { id: 'section-footer-lma', type: 'section', child: [r], styles: { backgroundColor: { value: '#000' }, paddingTop: { value: '48px' }, paddingBottom: { value: '48px' } }, sortedElements: [r] },
    elements: [
      { id: r, meta: 'row', type: 'element', tagName: 'div', child: [c], extra: { visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: c, meta: 'col', type: 'element', tagName: 'div', child: [p1, p2], extra: { width: { value: 12 }, visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p1, meta: 'paragraph', type: 'element', tagName: 'div', child: [], extra: { text: { value: '<p style="text-align:center"><a href="https://lawnmastersacademy.com/" style="color:#fff;margin:0 8px">Home</a><a href="https://lawnmastersacademy.com/shop" style="color:#fff;margin:0 8px">Shop</a><a href="https://lawnmastersacademy.com/book-a-call" style="color:#fff;margin:0 8px">Book A Call</a><a href="https://lawnmastersacademy.com/privacypolicy" style="color:#fff;margin:0 8px">Privacy</a><a href="https://lawnmastersacademy.com/termsandconditions" style="color:#fff;margin:0 8px">Terms</a><a href="https://lawnmastersacademy.com/contact" style="color:#fff;margin:0 8px">Contact</a></p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p2, meta: 'paragraph', type: 'element', tagName: 'div', child: [], extra: { text: { value: '<p style="text-align:center;color:#fff">© Lawn Masters Academy</p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
    ],
  };
}

function build(raw, mode) {
  const km = mode === 'shop' ? 'store-product-list' : 'store-product-detail';
  const kid = mode === 'shop' ? 'store-product-list-ZGEkzefx6u' : 'store-product-detail-h2blfqkGSM';
  const out = [];
  for (const sec of raw.sections || []) {
    const els = sec.elements || [];
    if (els.some((e) => e.meta === 'nav-menu-v2')) {
      const nav = structuredClone(sec);
      for (const el of nav.elements) if (el.meta === 'nav-menu-v2') {
        el.extra.menuItems = { value: NAV.map((x) => ({ ...x })) };
        el.extra.text = { value: '<p><strong>Lawn Masters Academy</strong></p>' };
        el.styles = { backgroundColor: { value: '#000' } };
      }
      nav.metaData = nav.metaData || {};
      nav.metaData.styles = { backgroundColor: { value: '#000' } };
      out.push(nav);
      continue;
    }
    const plug = els.find((e) => e.id === kid) || els.find((e) => e.meta === km);
    if (plug && !out.some((s) => (s.elements || []).some((e) => e.meta === km))) {
      out.push({ ...structuredClone(sec), elements: els.filter((e) => e.meta === 'row' || e.meta === 'col' || e.id === plug.id) });
    }
  }
  out.push(footer());
  raw.sections = out;
  return { funnelId: STORE, pageData: raw, pageVersion: 2, pageType: 'live', integrations: { popup: false, videoBackground: false, blogMeta: { categoryNavigationList: [], selectedBlogCategories: [] } } };
}

async function publish(page, pageId, payload, globalData) {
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
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch {}
      b.sectionData = globalData;
      return route.continue({ postData: JSON.stringify(b), headers: { ...req.headers(), 'content-type': 'application/json' } });
    }
    return route.continue();
  });
  await page.goto(`https://app.coursecreator360.com/location/${L}/page-builder/${pageId}?source=store`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await sleep(14000);
  let clicked = false;
  for (const f of page.frames()) {
    if (!f.url().includes('page-builder')) continue;
    clicked = await f.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent?.trim() === 'Publish'); if (!b.length) return false; b[0].click(); return true; }).catch(() => false);
    if (clicked) { await sleep(2500); await f.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent?.trim() === 'Publish'); if (b.length > 1) b[b.length - 1].click(); }).catch(() => {}); break; }
  }
  await sleep(10000);
  await page.screenshot({ path: `${SS}/publish-confirm-${pageId}.png` });
  await page.unroute('**/*').catch(() => {});
  return clicked;
}

const result = { publish: { shop: false, pdp: false }, templates: [], products: [], blocker: null };

// xdotool: focus Try Live Chrome
try {
  execSync('DISPLAY=:1 xdotool search --class google-chrome windowactivate 2>/dev/null || true', { stdio: 'pipe' });
} catch {}

const cc = await chromium.launchPersistentContext('/tmp/lma-cc360', { headless: true, channel: 'chrome', args: ['--no-sandbox'], viewport: { width: 1600, height: 1000 } });
const pg = cc.pages()[0] || await cc.newPage();
let auth = null, ch = null;
pg.on('request', (r) => { const h = r.headers(); if (h.authorization?.startsWith('Bearer')) auth = h.authorization; if (h.channel) ch = h.channel; });
await pg.goto(`https://app.coursecreator360.com/location/${L}/page-builder/${SHOP}?source=store`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(12000);
if (!auth) { result.blocker = 'CC360 login expired — re-login Tab 1'; await pg.screenshot({ path: `${SS}/blocker-cc360.png` }); console.log(JSON.stringify(result)); process.exit(2); }

const H = { authorization: auth, version: '2021-07-28', source: 'WEB_USER', 'content-type': 'application/json', ...(ch ? { channel: ch } : {}) };
const funnel = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/funnel/${STORE}`, { headers: H })).json();
const fdata = funnel._data || funnel;
const maxVer = funnel._maxGlobalSectionVersion || fdata.global_section_version || 5;
let sectionData;
const gsUrl = fdata.global_sections_url || `https://firebasestorage.googleapis.com/v0/b/highlevel-backend.appspot.com/o/${encodeURIComponent(fdata.global_sections_path || `funnel/${STORE}/global-sections-${maxVer}`)}?alt=media`;
const gsRes = await pg.request.get(gsUrl);
if (gsRes.status() === 200) { const j = await gsRes.json(); sectionData = Array.isArray(j) ? j : j.sectionData || j; }
else { const s = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json(); sectionData = (s.sections || []).filter((x) => (x.elements || []).some((e) => e.meta === 'nav-menu-v2')); }

const foot = footer();
for (const sec of sectionData) for (const el of sec.elements || []) if (el.meta === 'nav-menu-v2') {
  el.extra.menuItems = { value: NAV.map((x) => ({ ...x })) };
  el.extra.text = { value: '<p><strong>Lawn Masters Academy</strong></p>' };
}
sectionData = sectionData.filter((s) => !(s.elements || []).some((e) => /store-product|featured-product/.test(e.meta || '')));
sectionData = sectionData.filter((s) => s.id !== 'section-footer-lma');
sectionData.push(foot);
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/global-sections/${STORE}`, { headers: H, data: { version: maxVer + 1, sectionData } });

const shopRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json();
const pdpRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${PDP}`, { headers: H })).json();
const shopP = build(structuredClone(shopRaw), 'shop');
const pdpP = build(structuredClone(pdpRaw), 'pdp');
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${SHOP}`, { headers: H, data: shopP });
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${PDP}`, { headers: H, data: pdpP });

result.publish.shop = await publish(pg, SHOP, shopP, sectionData);
result.publish.pdp = await publish(pg, PDP, pdpP, sectionData);

// Products
const pr = await pg.request.get(`https://backend.leadconnectorhq.com/products/?locationId=${L}&limit=100`, { headers: H });
for (const p of ((await pr.json()).products || [])) {
  const name = p.name || '';
  const isOld = /LMA Short-sleeve|Short-sleeve LMA/i.test(name);
  const isNew = /Unisex t-shirt|Unisex Hoodie|Unisex Long Sleeve|Long Sleeve Fitted Crew/i.test(name);
  if (!isOld && !isNew) continue;
  const want = isNew && !isOld;
  const body = { ...p, availableInStore: want, isAvailableInStore: want };
  delete body.createdAt; delete body.updatedAt;
  const r = await pg.request.put(`https://backend.leadconnectorhq.com/products/${p._id || p.id}`, { headers: H, data: body });
  result.products.push({ name, want, status: r.status() });
}
await cc.close();

// Printful
const pf = await chromium.launchPersistentContext('/tmp/lma-printful', { headless: true, channel: 'chrome', args: ['--no-sandbox'], viewport: { width: 1440, height: 900 } });
const pp = pf.pages()[0] || await pf.newPage();
for (const id of ['460337294', '460337251', '460341630']) {
  await pp.goto(`https://www.printful.com/dashboard/sync/update?id=${id}&filter[store]=13823594`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await sleep(4000);
  const d = await pp.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find((e) => /Delete|Remove from store/i.test(e.textContent || '')); if (b) { b.click(); return true; } return false; });
  if (d) { await sleep(2000); await pp.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Delete|Remove|Confirm/i.test(b.textContent || ''))?.click()); await sleep(2000); }
}
for (const tid of [95166639, 95166638, 106766168]) {
  await pp.goto(`https://www.printful.com/dashboard/product-templates/${tid}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(5000);
  if (/log in|sign in/i.test(await pp.evaluate(() => document.body.innerText.slice(0, 800)))) { result.blocker = 'Printful login expired — re-login Tab 2'; break; }
  await pp.evaluate(() => [...document.querySelectorAll('button,a')].find((e) => /Add to store/i.test(e.textContent || ''))?.click());
  await sleep(2500);
  await pp.evaluate(() => [...document.querySelectorAll('button,a,li,span')].find((e) => /LeadConnector/i.test(e.textContent || ''))?.click());
  await sleep(1500);
  await pp.evaluate(() => { for (const el of document.querySelectorAll('label,button,span')) { const t = (el.textContent || '').trim(); if (/front|back|side/i.test(t) && t.length < 35) try { el.click(); } catch {} } });
  for (let i = 0; i < 4; i++) { await pp.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Continue|Save|Add product|Confirm|Done/i.test(b.textContent || ''))?.click()); await sleep(2000); }
  await pp.screenshot({ path: `${SS}/printful-${tid}.png` });
  result.templates.push(tid);
}
await pf.close();

// Verify live
await sleep(12000);
const vb = await chromium.launch({ headless: true, channel: 'chrome', args: ['--no-sandbox'] });
const vp = await vb.newPage();
await vp.goto('https://lawnmastersacademy.com/shop?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
await sleep(5000);
result.liveShop = await vp.evaluate(() => ({
  listDom: document.querySelectorAll('[id*=store-product-list]').length,
  nav: [...document.querySelectorAll('a')].filter((a) => /return home|shop|book|privacy|terms|contact|home/i.test(a.textContent?.trim() || '')).map((a) => a.textContent.trim()).filter((v, i, a) => a.indexOf(v) === i),
  footer: /Privacy|Terms|© Lawn Masters/i.test(document.body.innerText),
  products: document.body.innerText.match(/\d+ products/g),
}));
await vp.screenshot({ path: `${SS}/live-shop-now.png`, fullPage: true });

await vp.goto('https://lawnmastersacademy.com/product-details/product/6903a71a9b56610820c00a1c?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
await sleep(5000);
result.livePdp = await vp.evaluate(() => ({
  detailDom: document.querySelectorAll('[id*=store-product-detail]').length,
  mockupCount: [...new Set([...document.querySelectorAll('img')].map((i) => i.src).filter((s) => /printful.*preview|cdn\.printful/i.test(s)))].length,
}));
await vp.screenshot({ path: `${SS}/live-pdp-now.png`, fullPage: true });
await vb.close();

fs.writeFileSync('/tmp/execute-now.json', JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
