# Printful → LeadConnector (CC360) Product Sync Runbook
## Lawn Masters Academy — Catalog Refresh

### Research Summary

#### Product Templates vs Store Products (Printful)

| Concept | What it is | Sync behavior |
|---------|-----------|---------------|
| **Product Template** | Design + blank product saved in Printful Dashboard (not tied to any store). Contains product type, print file, color. No pricing/descriptions. | Reusable across integrations |
| **Store Product** | A template published to a specific store (e.g. "Lead Connector"). Has pricing, mockups, variants. | This is what syncs to CC360/GHL |

**Critical:** Templates and store products are **NOT synced**. If you edit a template after publishing, the live store product does **not** update. You must remove the old store product and re-publish from the updated template.

#### Printful → LeadConnector / GHL Integration

- One-way sync: **Printful Lead Connector store → CC360/GHL** only
- Sync is automatic for products in the Lead Connector store: titles, images, variants, pricing
- **Descriptions do NOT sync** — add manually in CC360 Payments → Products
- Products must be manually enabled: toggle **"Include in Online Store"** in CC360
- Deleting a product in Printful removes it from CC360
- Only the dedicated **"Lead Connector"** store syncs; templates from other stores must be re-published into Lead Connector

#### Bulk Republish?

- **No native bulk "publish all templates to store"** in Printful dashboard
- Must publish **one template at a time** (or use Printful API for automation)
- Bulk "Duplicate to templates" exists for copying store products → templates, not the reverse

### Safe Sync Order

```
1. EXPORT current product list (backup)
   └─ scripts/shop-audit.mjs → shop-audit.json (42 products as of 2026-08-28)

2. PRINTFUL: Export Lead Connector store products
   └─ Stores → Lead Connector → View Products → note all names/IDs

3. PRINTFUL: Remove old store products (NOT templates, NOT account)
   └─ Each product → ⋮ → Delete from store
   └─ This will remove them from CC360 on next sync

4. PRINTFUL: Publish ALL updated templates to Lead Connector store
   └─ Dashboard → Product Templates → hover → Publish / Add to store
   └─ Select "Lead Connector" store
   └─ Configure pricing/mockups → Publish
   └─ Repeat for each template (no bulk option)

5. CC360: Wait 1-5 min for sync propagation
   └─ Payments → Products → verify all products appear with images/variants/pricing

6. CC360: Enable products in online store
   └─ Edit each product → toggle "Include in Online Store" → Save
   └─ Add descriptions manually (not synced from Printful)

7. VERIFY: lawnmastersacademy.com/shop
   └─ node scripts/shop-audit.mjs
   └─ Compare count and product names/images to templates
```

### Current Shop State (Before Sync)

- **Count:** 42 products live at https://lawnmastersacademy.com/shop
- **Full list:** See `scripts/shop-audit.json`
- All product images served from `files.cdn.printful.com` (confirmed Printful integration active)

### Automation

Run the full automated sync once credentials are available:

```bash
PRINTFUL_EMAIL=... PRINTFUL_PASSWORD=... \
CC360_EMAIL=... CC360_PASSWORD=... CC360_2FA_CODE=... \
node scripts/printful-cc360-sync.mjs
```

Or with Printful API token (preferred for reliability):

```bash
PRINTFUL_API_TOKEN=... \
CC360_EMAIL=... CC360_PASSWORD=... CC360_2FA_CODE=... \
node scripts/printful-cc360-sync.mjs
```

### Login Paths

| Platform | URL |
|----------|-----|
| Printful | https://www.printful.com/auth/login |
| CC360 | https://app.coursecreator360.com/v2/location/alOLqcX9l96UBB4cGfjF/dashboard |
| CC360 Products | https://app.coursecreator360.com/v2/location/alOLqcX9l96UBB4cGfjF/payments/products |
| Shop | https://lawnmastersacademy.com/shop |

### Working Credentials & Session Reuse (2026-08-28)

- **Printful:** `pestcontrolsales@gmail.com` — use copied Chrome profile from Try Live tabs:
  `cp -a ~/.config/google-chrome/. /tmp/chrome-playwright-profile/`
- **CC360:** Session in same Chrome profile; location `alOLqcX9l96UBB4cGfjF`

### Publish Wizard (Add to store → LeadConnector)

1. Click **Add to store** on template detail page
2. **Proceed to mockups** → click anchor **Choose mockups** (`[data-test="mockup-type-picker"] a.pf-btn-primary`)
3. **Continue** (default 14 mockup previews selected)
4. **Continue** through Details
5. **Save product** on Pricing step (not "Publish")

### Delete Store Product

1. Row ⋮ menu → **Delete**
2. Check **Yes, I want to delete the product from Printful**
3. Click footer **Delete** link (`a.pf-btn-primary[href="javascript:"]`)

### CC360 Shop Location

- **Sites → Stores → Lawn Masters Shop** (`stores/3b6F2GenH1hGFORyM9Tj/pages`)
- **Payments → Products:** 45 products; paginate to enable **Include in Online Store**

### What NOT to Do

- Do NOT delete Printful account or Lead Connector store
- Do NOT uninstall Printful integration in CC360 (would break shipping profile)
- Only remove **store catalog products** and re-publish from **templates**
