#!/usr/bin/env node
/**
 * Strip Lawn Masters Shop pages to Printful plugin embeds only.
 * Shop page: keep ONE products-list/store-products embed
 * Product details: keep ONE store-product-detail embed
 */
import { chromium } from 'playwright';
import fs from 'fs';

const LOCATION = 'alOLqcX9l96UBB4cGfjF';
const STORE = '3b6F2GenH1hGFORyM9Tj';
const PAGES_URL = `https://app.coursecreator360.com/v2/location/${LOCATION}/funnels-websites/stores/${STORE}/pages`;
const PDP_ID = '7D6g5JRWipsBF2mIZW0T';
const SHOP_ID = 'fp6deVKVqmFHxRsgyLf6';
const PDP_LIVE = 'https://lawnmastersacademy.com/product-details/product/6903a6f97e8ace0e3a2bbb34';
const SHOP_LIVE = 'https://lawnmastersacademy.com/shop';
const SS = '/opt/cursor/artifacts/screenshots';
const PROFILE = '/tmp/chrome-lma-profile2';

const KEEP_PDP = new Set(['store-product-detail']);
const KEEP_SHOP = new Set([
  'store-products',
  'store-product-list',
  'products-list',
  'product-list',
  'store-product-collection',
  'ecommerce-products',
]);

// Structural elements needed for a single column layout around the plugin
const KEEP_STRUCTURE = new Set(['section', 'row', 'col', 'column']);

const report = {
  timestamp: new Date().toISOString(),
  shop: {},
  pdp: {},
  liveBefore: {},
  liveAfter: {},
  steps: [],
  failures: [],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isPluginMeta(meta, keepSet) {
  if (!meta) return false;
  const m = String(meta).toLowerCase();
  if (keepSet.has(m)) return true;
  for (const k of keepSet) {
    if (m.includes(k) || k.includes(m)) return true;
  }
  // Printful/store product list heuristics
  if (/store.*product|product.*list|products-list|product-collection|ec-product/i.test(m)) return true;
  return false;
}

function elementMeta(el) {
  return el?.meta || el?.metaData?.meta || el?.tagName || el?.type || '';
}

function collectPluginIds(sections, keepSet) {
  const ids = [];
  for (const sec of sections || []) {
    for (const el of sec.elements || []) {
      if (isPluginMeta(elementMeta(el), keepSet) || isPluginMeta(el.tagName, keepSet)) {
        ids.push(el.id);
      }
    }
  }
  return ids;
}

/**
 * Keep only sections that contain a keep-plugin element (or ancestors of it),
 * and within those sections keep only structure + the first plugin.
 */
function stripToPluginOnly(payload, keepSet, label) {
  const root = payload.pageData ? payload : { pageData: payload };
  const pageData = root.pageData || root;
  const sections = pageData.sections || [];
  const pluginIds = collectPluginIds(sections, keepSet);
  const keepPluginId = pluginIds[0] || null;
  report.steps.push(`${label}: found plugin ids ${JSON.stringify(pluginIds)}; keeping ${keepPluginId}`);

  const removed = [];
  const newSections = [];

  for (const sec of sections) {
    const els = sec.elements || [];
    const hasKeepPlugin = els.some((el) => el.id === keepPluginId);
    const hasAnyPlugin = els.some((el) => isPluginMeta(elementMeta(el), keepSet));

    if (!hasKeepPlugin) {
      // Drop entire section if it has no kept plugin (nav/footer/marketing/upsell/featured)
      for (const el of els) removed.push(el.id || elementMeta(el));
      removed.push(`section:${sec.id}`);
      continue;
    }

    // Keep this section; filter elements
    const keptEls = [];
    let pluginKept = false;
    for (const el of els) {
      const meta = String(elementMeta(el)).toLowerCase();
      const tag = String(el.tagName || '').toLowerCase();
      const type = String(el.type || '').toLowerCase();
      const isStruct =
        KEEP_STRUCTURE.has(meta) ||
        KEEP_STRUCTURE.has(type) ||
        /^(c-)?(section|row|col|column)$/i.test(tag) ||
        type === 'row' ||
        type === 'col' ||
        type === 'section';

      if (el.id === keepPluginId && !pluginKept) {
        keptEls.push(el);
        pluginKept = true;
        continue;
      }
      if (isPluginMeta(meta, keepSet) || isPluginMeta(tag, keepSet)) {
        // Extra plugin duplicate — drop
        removed.push(el.id || meta);
        continue;
      }
      if (isStruct) {
        // Fix child refs to only kept children
        if (Array.isArray(el.child)) {
          el.child = el.child.filter((cid) => cid === keepPluginId || keptEls.some((k) => k.id === cid) || true);
        }
        keptEls.push(el);
        continue;
      }
      // Drop marketing: heading, sub-heading, searchbar, nav, upsell, featured-product, form, paragraph, etc.
      removed.push(el.id || meta);
    }

    // Tighten column children to only keepPluginId where possible
    for (const el of keptEls) {
      if (Array.isArray(el.child)) {
        const filtered = el.child.filter((cid) => {
          if (cid === keepPluginId) return true;
          const childEl = keptEls.find((k) => k.id === cid);
          if (!childEl) return false;
          const m = String(elementMeta(childEl)).toLowerCase();
          const t = String(childEl.type || '').toLowerCase();
          return KEEP_STRUCTURE.has(m) || KEEP_STRUCTURE.has(t) || cid === keepPluginId;
        });
        // Prefer pointing column directly at plugin if column previously held many kids
        if (el.type === 'col' || elementMeta(el) === 'col') {
          el.child = keepPluginId ? [keepPluginId] : filtered;
        } else {
          el.child = filtered.length ? filtered : el.child;
        }
      }
    }

    sec.elements = keptEls;
    if (sec.metaData?.child && keepPluginId) {
      // leave row id chain
    }
    newSections.push(sec);
  }

  // If somehow no section kept, create nothing — report failure
  pageData.sections = newSections;
  if (root.pageData) root.pageData = pageData;

  report.steps.push(`${label}: removed ${removed.length} items; sections ${sections.length} -> ${newSections.length}`);
  return { payload: root.pageData && payload.pageData ? payload : root, removed, keepPluginId, pluginIds };
}

function cleanGlobalSections(globalPayload, keepSet, keepPluginId) {
  if (!globalPayload?.sectionData) return globalPayload;
  const removed = [];
  const newSections = [];
  for (const sec of globalPayload.sectionData) {
    const els = sec.elements || [];
    const hasKeep = els.some((el) => el.id === keepPluginId) ||
      els.some((el) => isPluginMeta(elementMeta(el), keepSet));
    if (!hasKeep && keepPluginId) {
      removed.push(sec.id);
      continue;
    }
    if (!hasKeep && !keepPluginId) {
      // keep nothing marketing-related
      const onlyStruct = els.every((el) => KEEP_STRUCTURE.has(String(elementMeta(el)).toLowerCase()) || KEEP_STRUCTURE.has(String(el.type || '').toLowerCase()));
      if (!onlyStruct) {
        removed.push(sec.id);
        continue;
      }
    }
    let pluginKept = false;
    sec.elements = els.filter((el) => {
      const meta = String(elementMeta(el)).toLowerCase();
      const type = String(el.type || '').toLowerCase();
      const isStruct = KEEP_STRUCTURE.has(meta) || KEEP_STRUCTURE.has(type);
      if (keepPluginId && el.id === keepPluginId && !pluginKept) {
        pluginKept = true;
        return true;
      }
      if (isPluginMeta(meta, keepSet)) {
        if (!pluginKept && !keepPluginId) {
          pluginKept = true;
          return true;
        }
        return false;
      }
      if (isStruct) return true;
      removed.push(el.id || meta);
      return false;
    });
    for (const el of sec.elements) {
      if ((el.type === 'col' || elementMeta(el) === 'col') && keepPluginId) {
        el.child = [keepPluginId];
      }
    }
    if (sec.elements.some((el) => el.id === keepPluginId) || sec.elements.some((el) => isPluginMeta(elementMeta(el), keepSet))) {
      newSections.push(sec);
    } else {
      removed.push('empty-section:' + sec.id);
    }
  }
  globalPayload.sectionData = newSections;
  return { globalPayload, removed };
}

async function liveSnapshot(page) {
  await page.goto(SHOP_LIVE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  const shop = await page.evaluate(() => {
    const t = document.body.innerText;
    return {
      welcome: t.includes('Hey there'),
      notFound404: (t.match(/404 Page Not Found/g) || []).length,
      upsell: /Upsell Product|\$200/.test(t),
      footerJunk: t.includes('Add Subtext'),
      productNames: document.querySelectorAll('.hl-product-list-product-name, [class*="product-name"]').length,
      countText: document.querySelector('.products-count, .ec-mobile-product-count')?.textContent?.trim() || null,
    };
  });
  await page.screenshot({ path: `${SS}/live-shop-plugin-only.png`, fullPage: true });

  await page.goto(PDP_LIVE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(4000);
  const pdp = await page.evaluate(() => ({
    carts: [...document.querySelectorAll('button, a')].filter((e) => /add to cart/i.test(e.textContent || '')).length,
    featured: document.querySelectorAll('.c-featured-product').length,
    store: document.querySelectorAll('.c-store-product-detail').length,
    titleHits: (document.body.innerText.match(/LMA Short-sleeve/g) || []).length,
  }));
  await page.screenshot({ path: `${SS}/live-pdp-plugin-only.png`, fullPage: true });
  return { shop, pdp };
}

async function openPage(page, name) {
  await page.goto(PAGES_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await sleep(5000);
  const edit = page
    .locator(`xpath=//*[normalize-space()="${name}"]/ancestor::*[.//button[contains(.,"Edit")]][1]//button[contains(.,"Edit")]`)
    .first();
  await edit.click({ timeout: 15000 });
  await sleep(20000);
  const bf = page.frames().find((f) => f.url().includes('page-builder.leadconnectorhq.com'));
  if (!bf) throw new Error('builder frame missing for ' + name);
  return bf;
}

async function inventory(bf) {
  return bf.evaluate(() => {
    const nodes = [...document.querySelectorAll('[id^="featured-product"],[id^="store-product"],[class*="c-store"],[class*="c-featured"],[class*="upsell"]')];
    const ids = [...new Set(nodes.map((n) => n.id || n.className?.toString?.().slice(0, 60)).filter(Boolean))];
    const carts = [...document.querySelectorAll('button,a,span')].filter((e) => /add to cart/i.test(e.textContent || '')).length;
    const buyNow = [...document.querySelectorAll('button,a')].filter((e) => /buy now/i.test(e.textContent || '')).length;
    const text = document.body.innerText.slice(0, 500);
    return { ids, carts, buyNow, hasWelcome: /Hey there/i.test(text), hasUpsell: /Upsell/i.test(text) };
  });
}

async function publish(bf, page) {
  await bf.locator('button').filter({ hasText: /^Publish$/ }).first().click({ timeout: 10000 });
  await sleep(2500);
  const pubs = bf.locator('button').filter({ hasText: /^Publish$/ });
  const n = await pubs.count();
  if (n > 0) await pubs.last().click().catch(() => {});
  await sleep(12000);
}

const browser = await chromium.launchPersistentContext(PROFILE, {
  headless: true,
  channel: 'chrome',
  args: ['--no-sandbox'],
  viewport: { width: 1920, height: 1080 },
});
const page = browser.pages()[0] || (await browser.newPage());

let authHeader = null;
let channelHeader = null;
const captured = { autosave: {}, global: {} };

page.on('request', (req) => {
  if (!/leadconnectorhq\.com\/funnels/i.test(req.url())) return;
  const h = req.headers();
  if (h.authorization) authHeader = h.authorization;
  if (h.channel) channelHeader = h.channel;
  const url = req.url();
  if (req.method() === 'POST' && req.postData()) {
    try {
      const body = JSON.parse(req.postData());
      const m = url.match(/autosave\/([^/?]+)/);
      if (m) captured.autosave[m[1]] = body;
      if (url.includes('/global-sections/')) captured.global[STORE] = body;
    } catch {}
  }
});

try {
  fs.mkdirSync(SS, { recursive: true });
  report.liveBefore = await liveSnapshot(page);
  report.steps.push('Live before recorded');

  // ========== PRODUCT DETAILS ==========
  let bf = await openPage(page, 'Product details');
  report.pdp.before = await inventory(bf);
  await page.screenshot({ path: `${SS}/pdp-before-strip.png`, fullPage: true });

  await bf.locator('#featured-product-E6J0v1TRn9, #store-product-detail-h2blfqkGSM').first().click({ force: true });
  await sleep(400);
  await bf.locator('button').filter({ hasText: /^Publish$/ }).first().click();
  await sleep(4000);
  await page.keyboard.press('Escape');
  await sleep(500);

  if (!captured.autosave[PDP_ID]) throw new Error('No PDP autosave captured');
  if (!authHeader) throw new Error('No auth header');

  const pdpStrip = stripToPluginOnly(structuredClone(captured.autosave[PDP_ID]), KEEP_PDP, 'PDP');
  // Prefer store-product-detail specifically
  report.pdp.keepPluginId = pdpStrip.keepPluginId;
  report.pdp.removed = pdpStrip.removed.slice(0, 50);

  let globalBody = captured.global[STORE] || null;
  // Force another publish attempt to capture global if missing — use cached api-5 shape
  if (!globalBody && fs.existsSync('/tmp/api-5.json')) {
    globalBody = JSON.parse(fs.readFileSync('/tmp/api-5.json', 'utf8'));
    report.steps.push('Using cached global-sections template');
  }

  const headers = {
    'content-type': 'application/json',
    version: '2021-07-28',
    source: 'WEB_USER',
    authorization: authHeader,
  };
  if (channelHeader) headers.channel = channelHeader;

  // Clean global for PDP: sectionData may be shared store-wide — filter by keep plugin ids for PDP
  if (globalBody) {
    const g = cleanGlobalSections(structuredClone(globalBody), KEEP_PDP, pdpStrip.keepPluginId);
    report.steps.push(`PDP global removed sections/els: ${g.removed.length}`);
    const gRes = await page.request.post(
      `https://backend.leadconnectorhq.com/funnels/builder/global-sections/${STORE}`,
      { headers, data: g.globalPayload }
    );
    report.steps.push(`PDP global-sections: ${gRes.status()}`);
  }

  const autoRes = await page.request.post(
    `https://backend.leadconnectorhq.com/funnels/builder/autosave/${PDP_ID}`,
    { headers, data: pdpStrip.payload }
  );
  report.steps.push(`PDP autosave: ${autoRes.status()} ${(await autoRes.text()).slice(0, 120)}`);

  // Reload PDP builder
  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${PDP_ID}?source=store`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await sleep(20000);
  bf = page.frames().find((f) => f.url().includes('page-builder.leadconnectorhq.com'));
  report.pdp.afterReload = await inventory(bf);
  await page.screenshot({ path: `${SS}/pdp-after-strip-reload.png`, fullPage: true });
  await publish(bf, page);
  report.steps.push('PDP published');

  // ========== PRODUCTS LIST (SHOP) ==========
  bf = await openPage(page, 'Products List');
  report.shop.before = await inventory(bf);
  await page.screenshot({ path: `${SS}/shop-before-strip.png`, fullPage: true });

  // Capture shop autosave
  captured.autosave[SHOP_ID] = null;
  await bf.locator('body').click({ position: { x: 400, y: 300 } }).catch(() => {});
  await sleep(300);
  await bf.locator('button').filter({ hasText: /^Publish$/ }).first().click();
  await sleep(4000);
  await page.keyboard.press('Escape');
  await sleep(500);

  // Also dump page data via response interception if autosave missing
  if (!captured.autosave[SHOP_ID]) {
    // fetch page data from network by reloading
    let shopPageData = null;
    page.on('response', async (resp) => {
      if (resp.url().includes(`page/data?pageId=${SHOP_ID}`) && resp.status() === 200) {
        try {
          shopPageData = await resp.json();
        } catch {}
      }
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await sleep(20000);
    bf = page.frames().find((f) => f.url().includes('page-builder.leadconnectorhq.com'));
    if (shopPageData) {
      captured.autosave[SHOP_ID] = {
        funnelId: STORE,
        pageData: shopPageData,
        pageVersion: 2,
        pageType: 'live',
        integrations: captured.autosave[PDP_ID]?.integrations || {},
      };
      report.steps.push('Shop pageData captured via page/data');
    }
  }

  if (!captured.autosave[SHOP_ID]) {
    // Build from builder evaluate of? fail soft
    report.failures.push('Shop autosave not captured — listing element metas from DOM');
    const metas = await bf.evaluate(() => {
      return [...document.querySelectorAll('[class*="c-"][id]')].map((el) => ({
        id: el.id,
        cls: el.className?.toString().slice(0, 80),
      }));
    });
    report.shop.domElements = metas;
  } else {
    // Discover shop plugin metas from payload before strip
    const secs = captured.autosave[SHOP_ID].pageData?.sections || [];
    const allMetas = [];
    for (const s of secs) for (const el of s.elements || []) allMetas.push({ id: el.id, meta: elementMeta(el), tag: el.tagName });
    report.shop.allMetas = allMetas;
    report.steps.push('Shop metas: ' + JSON.stringify(allMetas));

    // Expand keep set with any store product list like meta found
    const dynamicKeep = new Set(KEEP_SHOP);
    for (const m of allMetas) {
      if (/product.?list|store.?product|products|collection|catalog/i.test(String(m.meta) + m.tag) && !/detail|featured|upsell/i.test(String(m.meta))) {
        dynamicKeep.add(String(m.meta).toLowerCase());
      }
    }

    const shopStrip = stripToPluginOnly(structuredClone(captured.autosave[SHOP_ID]), dynamicKeep, 'SHOP');
    report.shop.keepPluginId = shopStrip.keepPluginId;
    report.shop.removed = shopStrip.removed.slice(0, 80);

    if (globalBody || captured.global[STORE]) {
      const gb = structuredClone(captured.global[STORE] || globalBody);
      // For shop, re-clean global with shop keep — BUT global-sections is store-wide.
      // Safer: merge keep both PDP store-product-detail AND shop list plugin.
      const combinedKeep = new Set([...KEEP_PDP, ...dynamicKeep]);
      const keepIds = [pdpStrip.keepPluginId, shopStrip.keepPluginId].filter(Boolean);
      // Custom filter: keep sections that contain either plugin
      if (gb.sectionData) {
        const removedG = [];
        gb.sectionData = gb.sectionData.filter((sec) => {
          const els = sec.elements || [];
          const hit = els.some((el) => keepIds.includes(el.id) || isPluginMeta(elementMeta(el), combinedKeep));
          if (!hit) {
            removedG.push(sec.id);
            return false;
          }
          let keptPlugin = null;
          sec.elements = els.filter((el) => {
            if (keepIds.includes(el.id)) {
              keptPlugin = el.id;
              return true;
            }
            const meta = String(elementMeta(el)).toLowerCase();
            const type = String(el.type || '').toLowerCase();
            if (KEEP_STRUCTURE.has(meta) || KEEP_STRUCTURE.has(type)) return true;
            if (isPluginMeta(meta, combinedKeep) && !keptPlugin) {
              keptPlugin = el.id;
              return true;
            }
            removedG.push(el.id || meta);
            return false;
          });
          for (const el of sec.elements) {
            if ((el.type === 'col' || elementMeta(el) === 'col') && keptPlugin) el.child = [keptPlugin];
          }
          return sec.elements.some((el) => keepIds.includes(el.id) || isPluginMeta(elementMeta(el), combinedKeep));
        });
        report.steps.push(`Combined global removed: ${removedG.length}`);
      }
      const gRes = await page.request.post(
        `https://backend.leadconnectorhq.com/funnels/builder/global-sections/${STORE}`,
        { headers, data: gb }
      );
      report.steps.push(`Shop/combined global-sections: ${gRes.status()}`);
    }

    const shopAuto = await page.request.post(
      `https://backend.leadconnectorhq.com/funnels/builder/autosave/${SHOP_ID}`,
      { headers, data: shopStrip.payload }
    );
    report.steps.push(`Shop autosave: ${shopAuto.status()} ${(await shopAuto.text()).slice(0, 120)}`);
  }

  await page.goto(`https://app.coursecreator360.com/location/${LOCATION}/page-builder/${SHOP_ID}?source=store`, {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  });
  await sleep(20000);
  bf = page.frames().find((f) => f.url().includes('page-builder.leadconnectorhq.com'));
  report.shop.afterReload = await inventory(bf);
  await page.screenshot({ path: `${SS}/shop-after-strip-reload.png`, fullPage: true });
  await publish(bf, page);
  report.steps.push('Shop published');

  // Wait for CDN/propagate
  await sleep(20000);
  report.liveAfter = await liveSnapshot(page);

  fs.writeFileSync('/tmp/printful-plugin-only-report.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (e) {
  report.error = e.message;
  report.stack = e.stack;
  fs.writeFileSync('/tmp/printful-plugin-only-report.json', JSON.stringify(report, null, 2));
  await page.screenshot({ path: `${SS}/plugin-only-error.png`, fullPage: true }).catch(() => {});
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
}
