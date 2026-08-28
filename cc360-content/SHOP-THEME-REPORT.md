# Lawn Masters Shop Theme — Status Report

**Location:** `alOLqcX9l96UBB4cGfjF`  
**Website:** Lawn Masters Shop (`3b6F2GenH1hGFORyM9Tj`)  
**Verified:** 2026-08-28

## Live verification (PASS/FAIL)

| Check | `/shop` | `/products-list` | `/cart` |
|-------|---------|------------------|---------|
| "Hey there—welcome in!" removed | **FAIL** | **FAIL** | PASS |
| "Our Products" removed / renamed | PASS (→ Lawn Masters Shop) | PASS | PASS |
| "My Store" → LMA branding | PASS | PASS | PASS |
| Black top nav (not white store template) | **FAIL** (18× white, 4× black) | **FAIL** | **FAIL** (17× white) |
| LMA green `#37ca37` present | PASS | PASS | PASS |
| Default store blue `#188bf6` still present | YES (mixed) | YES | YES |

## What changed (from prior publishes)

- Footer / store name: **My Store → Lawn Masters Academy**
- Hero heading: **Our Products → Lawn Masters Shop**
- LMA branding text present on all three shop pages

## Still required (blocked on CC360 builder access)

1. **Remove section `section-pbRFnNx2ez`** — "Hey there—welcome in!" (`sub-heading-T7Go5T8JQ1`)
2. **Nav `cnav-menu-v2-kGQGLU1NVX`** — set background `#000000`, link/text `#ffffff` (match privacy/contact/home)
3. **Buttons** — primary `#37ca37` (homepage green), remove default `#188bf6` store blue where possible
4. **Typography** — Roboto headline font to match homepage funnel

## Hero / banner — could not fully delete

The ecommerce template **requires** a hero section (`section-230yKN4SEl`). Text was renamed to **Lawn Masters Shop**; the background image slot remains.

### Custom banner specs for Jared

| Spec | Value |
|------|-------|
| **Recommended size** | **1200 × 400 px** |
| **Aspect ratio** | **3:1** (wide hero) |
| **Responsive bg widths** | 768, 900, 1200 px |
| **Section padding** | 140px top + 140px bottom (desktop) |
| **Visible height (approx.)** | ~375px desktop with `background-size: cover` |
| **Mobile** | Crops sides/top with `cover`; keep key text/logo centered |
| **Colors** | Black `#000000` bg + LMA green `#37ca37` accents (match homepage) |

Upload via Page Builder → select hero section → Background → Image.

## CC360 page IDs

| Page | ID |
|------|-----|
| Products List (`/shop`, `/products-list`) | `fp6deVKVqmFHxRsgyLf6` |
| Shop Home | `EN26pMYlmS5gZvobl4j5` |
| Cart | `CcXWPgKyWTTHBMY6mDzZ` |
| Hey-there section | `section-pbRFnNx2ez` |
| Nav section | `section-rXHjMJysW` |
| Hero section | `section-230yKN4SEl` |

## Manual builder steps (when logged in)

1. **Sites → Lawn Masters Shop → Products List** (repeat for Home + Cart)
2. Select **"Hey there—welcome in!"** section → Delete (or Visibility → Hide desktop + mobile)
3. Select **nav bar** → Background `#000000`, menu text/icons `#ffffff`
4. Hero: upload **1200×400** LMA banner or set solid black bg + white "Lawn Masters Shop" heading
5. **Publish** each page; wait ~90s CDN
6. Verify: https://lawnmastersacademy.com/shop and /products-list

## Custom CSS fallback (if section can't be deleted)

Add a **Custom Code** element with:

```html
<style>
#section-pbRFnNx2ez { display: none !important; height: 0 !important; overflow: hidden !important; }
.cnav-menu-v2-kGQGLU1NVX { background-color: #000000 !important; }
.cnav-menu-v2-kGQGLU1NVX a, .cnav-menu-v2-kGQGLU1NVX span { color: #ffffff !important; }
.section-230yKN4SEl { background-color: #000000 !important; padding: 60px 0 !important; }
</style>
```

## Automation blocker

Cloud agent CC360 session is stuck on **"Loading fresh data / Initializing"** — dashboard and page-builder routes return **404** from the SPA shell. **Try Live re-login required** before further automated edits.

Scripts ready: `scripts/cc360-shop-ui-v2.mjs`, `scripts/cc360-shop-css.mjs`, `scripts/cc360-shop-intercept.mjs`
