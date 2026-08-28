#!/usr/bin/env node
/** Headed Try Live execution — visible on DISPLAY=:1 */
import { chromium } from 'playwright';
import fs from 'fs';

const L = 'alOLqcX9l96UBB4cGfjF';
const STORE = '3b6F2GenH1hGFORyM9Tj';
const SHOP = 'fp6deVKVqmFHxRsgyLf6';
const PDP = '7D6g5JRWipsBF2mIZW0T';
const SS = '/opt/cursor/artifacts/screenshots';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const out = { executed: true, publishClicked: false, templates: [], live: {}, blocker: null };

function footer() {
  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8);
  const r = uid('row'), c = uid('col'), p1 = uid('p'), p2 = uid('p');
  const secId = 'section-footer-lma';
  return {
    id: secId,
    metaData: {
      id: secId, type: 'section', child: [r],
      class: { width: { value: 'fullSection' } },
      styles: { backgroundColor: { value: '#000000' }, paddingTop: { value: '48px' }, paddingBottom: { value: '48px' } },
      sortedElements: [r],
    },
    elements: [
      { id: r, meta: 'row', type: 'element', tagName: 'div', child: [c], extra: { visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: c, meta: 'col', type: 'element', tagName: 'div', child: [p1, p2], extra: { width: { value: 12 }, visibility: { desktop: true, mobile: true } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p1, meta: 'paragraph', type: 'element', tagName: 'div', child: [], extra: { text: { value: '<p style="text-align:center"><a href="https://lawnmastersacademy.com/" style="color:#fff;margin:0 8px">Home</a><a href="https://lawnmastersacademy.com/shop" style="color:#fff;margin:0 8px">Shop</a><a href="https://lawnmastersacademy.com/book-a-call" style="color:#fff;margin:0 8px">Book A Call</a><a href="https://lawnmastersacademy.com/termsandconditions" style="color:#fff;margin:0 8px">Terms</a><a href="https://lawnmastersacademy.com/privacypolicy" style="color:#fff;margin:0 8px">Privacy</a><a href="https://lawnmastersacademy.com/contact" style="color:#fff;margin:0 8px">Contact</a></p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
      { id: p2, meta: 'paragraph', type: 'element', tagName: 'div', child: [], extra: { text: { value: '<p style="text-align:center;color:#fff">© Lawn Masters Academy</p>' } }, styles: {}, class: [], wrapper: {}, customCss: '' },
    ],
  };
}

const NAV = [
  { id: 'n1', title: 'Return Home', goTo: 'url', url: 'https://lawnmastersacademy.com/', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n2', title: 'Shop', goTo: 'url', url: 'https://lawnmastersacademy.com/shop', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n3', title: 'Book A Call', goTo: 'url', url: 'https://lawnmastersacademy.com/book-a-call', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
  { id: 'n4', title: 'Contact', goTo: 'url', url: 'https://lawnmastersacademy.com/contact', goToId: '', openInNewTab: false, childs: [], megaMenu: false, edit: false },
];

function build(raw, mode) {
  const km = mode === 'shop' ? 'store-product-list' : 'store-product-detail';
  const kid = mode === 'shop' ? 'store-product-list-ZGEkzefx6u' : 'store-product-detail-h2blfqkGSM';
  const secs = [];
  for (const sec of raw.sections || []) {
    const els = sec.elements || [];
    if (els.some((e) => e.meta === 'nav-menu-v2')) {
      const nav = structuredClone(sec);
      for (const el of nav.elements) if (el.meta === 'nav-menu-v2') {
        el.extra.menuItems = { value: NAV.map((x) => ({ ...x })) };
        el.extra.text = { value: '<p><strong>Lawn Masters Academy</strong></p>' };
      }
      secs.push(nav);
      continue;
    }
    const plug = els.find((e) => e.id === kid) || els.find((e) => e.meta === km);
    if (plug && !secs.some((s) => (s.elements || []).some((e) => e.meta === km))) {
      secs.push({ ...structuredClone(sec), elements: els.filter((e) => e.meta === 'row' || e.meta === 'col' || e.id === plug.id) });
    }
  }
  secs.push(footer());
  raw.sections = secs;
  return { funnelId: STORE, pageData: raw, pageVersion: 2, pageType: 'live', integrations: { popup: false, videoBackground: false, blogMeta: { categoryNavigationList: [], selectedBlogCategories: [] } } };
}

async function publish(page, pageId, payload, globalData, H) {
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
  await page.screenshot({ path: `${SS}/headed-builder-${pageId}.png` });
  let clicked = false;
  for (const f of page.frames()) {
    if (!f.url().includes('page-builder')) continue;
    clicked = await f.evaluate(() => {
      const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Publish');
      if (!btns.length) return false;
      btns[0].click();
      return true;
    }).catch(() => false);
    if (clicked) {
      await sleep(2500);
      await f.evaluate(() => {
        const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim() === 'Publish');
        if (btns.length > 1) btns[btns.length - 1].click();
      }).catch(() => {});
      break;
    }
  }
  await sleep(10000);
  await page.screenshot({ path: `${SS}/headed-publish-${pageId}.png` });
  await page.unroute('**/*').catch(() => {});
  return clicked;
}

// === CC360 headed on Try Live display ===
const cc = await chromium.launchPersistentContext('/tmp/lma-live-profile', {
  headless: false,
  channel: 'chrome',
  args: ['--no-sandbox', '--window-position=100,80', '--window-size=1600,900'],
  viewport: { width: 1600, height: 900 },
});
const pg = cc.pages()[0] || await cc.newPage();
let auth = null, ch = null;
pg.on('request', (r) => { const h = r.headers(); if (h.authorization?.startsWith('Bearer')) auth = h.authorization; if (h.channel) ch = h.channel; });
await pg.goto(`https://app.coursecreator360.com/location/${L}/page-builder/${SHOP}?source=store`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await sleep(12000);

if (!auth) {
  await pg.screenshot({ path: `${SS}/blocker-cc360-login.png` });
  out.executed = false;
  out.blocker = 'CC360 login expired — click Sign In on Tab 1';
  fs.writeFileSync('/tmp/jared-result.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(2);
}

const H = { authorization: auth, version: '2021-07-28', source: 'WEB_USER', 'content-type': 'application/json', ...(ch ? { channel: ch } : {}) };
const funnel = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/funnel/${STORE}`, { headers: H })).json();
const fdata = funnel._data || funnel;
const maxVer = funnel._maxGlobalSectionVersion || fdata.global_section_version || 5;

let sectionData;
const gsUrl = fdata.global_sections_url || `https://firebasestorage.googleapis.com/v0/b/highlevel-backend.appspot.com/o/${encodeURIComponent(fdata.global_sections_path || `funnel/${STORE}/global-sections-${maxVer}`)}?alt=media`;
const gsRes = await pg.request.get(gsUrl);
if (gsRes.status() === 200) {
  const j = await gsRes.json();
  sectionData = Array.isArray(j) ? j : j.sectionData || j;
} else {
  const shopRaw0 = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json();
  sectionData = (shopRaw0.sections || []).filter((s) => (s.elements || []).some((e) => e.meta === 'nav-menu-v2'));
}

const foot = footer();
for (const sec of sectionData) {
  for (const el of sec.elements || []) if (el.meta === 'nav-menu-v2') {
    el.extra.menuItems = { value: NAV.map((x) => ({ ...x })) };
    el.extra.text = { value: '<p><strong>Lawn Masters Academy</strong></p>' };
  }
}
sectionData = sectionData.filter((s) => !(s.elements || []).some((e) => /store-product|featured-product/.test(e.meta || '')));
sectionData = sectionData.filter((s) => s.id !== 'section-footer-lma');
sectionData.push(foot);

const nextVer = maxVer + 1;
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/global-sections/${STORE}`, { headers: H, data: { version: nextVer, sectionData } });

const shopRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${SHOP}`, { headers: H })).json();
const pdpRaw = await (await pg.request.get(`https://backend.leadconnectorhq.com/funnels/builder/page/data?pageId=${PDP}`, { headers: H })).json();
const shopP = build(structuredClone(shopRaw), 'shop');
const pdpP = build(structuredClone(pdpRaw), 'pdp');

await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${SHOP}`, { headers: H, data: shopP });
await pg.request.post(`https://backend.leadconnectorhq.com/funnels/builder/autosave/${PDP}`, { headers: H, data: pdpP });

const shopPub = await publish(pg, SHOP, shopP, sectionData, H);
const pdpPub = await publish(pg, PDP, pdpP, sectionData, H);
out.publishClicked = shopPub && pdpPub;

// Printful — new tab in same context if logged in
const pfPage = await cc.newPage();
for (const tid of [95166639, 95166638]) {
  await pfPage.goto(`https://www.printful.com/dashboard/product-templates/${tid}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(5000);
  const loginNeeded = await pfPage.evaluate(() => /log in|sign in/i.test(document.body.innerText.slice(0, 500)));
  if (loginNeeded) { out.blocker = 'Printful login expired — click Sign In on Tab 2'; break; }
  await pfPage.evaluate(() => [...document.querySelectorAll('button,a')].find((e) => /Add to store/i.test(e.textContent || ''))?.click());
  await sleep(2500);
  await pfPage.evaluate(() => [...document.querySelectorAll('button,a,li,span')].find((e) => /LeadConnector/i.test(e.textContent || ''))?.click());
  await sleep(1500);
  await pfPage.evaluate(() => { for (const el of document.querySelectorAll('label,button,span')) { const t = el.textContent?.trim() || ''; if (/front|back|side/i.test(t) && t.length < 30) try { el.click(); } catch {} } });
  for (let i = 0; i < 4; i++) {
    await pfPage.evaluate(() => [...document.querySelectorAll('button')].find((b) => /Continue|Save|Add product|Confirm|Done/i.test(b.textContent || ''))?.click());
    await sleep(2000);
  }
  await pfPage.screenshot({ path: `${SS}/printful-template-${tid}.png` });
  out.templates.push(tid);
}
await pfPage.close();

// Live verify
await sleep(12000);
const vp = await cc.newPage();
await vp.goto('https://lawnmastersacademy.com/shop?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
await sleep(5000);
out.live.shop = await vp.evaluate(() => ({
  listDom: document.querySelectorAll('[id*=store-product-list]').length,
  sections: [...document.querySelectorAll('[id^=section-]')].map((s) => s.id),
  nav: [...document.querySelectorAll('a')].filter((a) => /return home|shop|book|privacy|terms|contact/i.test(a.textContent?.trim() || '')).map((a) => a.textContent.trim()).filter((v, i, a) => a.indexOf(v) === i),
  footer: /Privacy|Terms|© Lawn Masters/i.test(document.body.innerText),
  products: document.body.innerText.match(/\d+ products/g),
}));
await vp.screenshot({ path: `${SS}/live-shop-final.png`, fullPage: true });

await vp.goto('https://lawnmastersacademy.com/product-details/product/6903a71a9b56610820c00a1c?cb=' + Date.now(), { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
await sleep(5000);
out.live.pdp = await vp.evaluate(() => ({
  detailDom: document.querySelectorAll('[id*=store-product-detail]').length,
  mockupCount: [...new Set([...document.querySelectorAll('img')].map((i) => i.src).filter((s) => /printful.*preview|cdn\.printful/i.test(s)))].length,
  mockups: [...new Set([...document.querySelectorAll('img')].map((i) => i.src).filter((s) => /printful.*preview|cdn\.printful/i.test(s)))],
  footer: /Privacy|Terms|© Lawn Masters/i.test(document.body.innerText),
}));
await vp.screenshot({ path: `${SS}/live-pdp-final.png`, fullPage: true });

await cc.close();
fs.writeFileSync('/tmp/jared-result.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
