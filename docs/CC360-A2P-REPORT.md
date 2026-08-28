# CC360 / HighLevel A2P 10DLC Compliance Report

**Location ID:** `alOLqcX9l96UBB4cGfjF`  
**Account:** Jared@lawnmastersacademy.com  
**Brand entity (expected):** Small Ideas LLC  
**Report date:** 2026-08-28

## Executive summary

CC360 login succeeds with the provided password but **blocks on 2FA** (email `ja***@lawnmastersacademy.com` or phone `+1*******624`). Without completing 2FA on this cloud session, I could not read the live Trust Center panel, verify campaign URL fields, or publish Sites changes inside CC360.

A **live public-site audit** shows privacy/terms pages exist on the apex domain but are **missing required SMS/A2P clauses**, and **`www` URLs return 404** — a common campaign rejection cause if registered incorrectly.

Paste-ready SMS sections are in `sites/lma-sms-privacy-section.html` and `sites/lma-sms-terms-section.html`. Run `node scripts/audit-live-pages.mjs` to re-check after publish.

---

## 1. CC360 SMS checklist (from GHL Trust Center / A2P Wizard guidance)

Based on GoHighLevel Trust Center, Phone System → A2P Registration, and current TCR/Twilio requirements (mid-2026):

### Brand registration

| Step | Requirement |
|------|-------------|
| Business identity | Legal name (Small Ideas LLC), EIN, business type, address matching registration |
| Website | Public URL on apex domain; must match brand name/DBA |
| Authorized representative | Name, email, phone; may require email OTP during submission |
| Industry / use case | Select accurate vertical (education/training vs marketing) |
| Brand vetting | TCR reviews business; status shows Pending → Verified (or Failed with reason) |

### Campaign registration (after brand approved or while pending for some paths)

| Step | Requirement |
|------|-------------|
| Campaign use case | Match actual messages (e.g. MARKETING, MIXED, CUSTOMER_CARE) |
| Sample messages | 2–5 examples matching real send patterns; include brand name |
| **Privacy Policy URL** | Required field (Twilio API mandatory June 2026); must be public, no login |
| **Terms & Conditions URL** | Required field; must be public |
| Opt-in description | How consent is collected (web form, checkbox, keyword, etc.) |
| Opt-in URL / screenshot | Public form showing consent language if web opt-in |
| Message flow | End-to-end description from opt-in → message types → opt-out |
| Phone numbers | Assign approved campaign to sending number(s) |

### Website / compliance content (automated screening)

**Privacy Policy** must include:

- Dedicated SMS / text messaging section
- TCR **non-sharing clause** (verbatim recommended)
- Information collected for SMS
- Data security statement
- Opt-out instructions (STOP)
- Contact information

**Terms of Service** must include **all seven** SMS clauses:

1. Business identity / program description  
2. STOP opt-out (unconditional — all message types)  
3. HELP support with real contact  
4. Carrier liability disclaimer  
5. Message frequency and rates (`Message frequency varies. Message and data rates may apply.`)  
6. Link to Privacy Policy URL  
7. Age restriction (18+)

**Opt-in forms** (any phone collection):

- Unchecked, optional SMS consent checkbox (not required to submit form)
- Explicit consent language near phone field
- Links to Privacy Policy and Terms adjacent to consent
- STOP opt-out keyword shown
- Marketing vs transactional consent separated if both collected

### In-app paths (CC360)

- **Settings → Phone System → Trust Center** (or A2P Registration / A2P Wizard)
- **Settings → Phone System → Numbers** — attach campaign to number after approval
- **Sites** — edit Privacy Policy and Terms pages, then **Publish**

Help: [HighLevel Phone System docs](https://help.gohighlevel.com/) (search “A2P 10DLC”)

---

## 2. Brand / campaign status (could not verify live — prior desktop session)

| Item | Expected / inferred status | Notes |
|------|---------------------------|-------|
| Brand **Small Ideas LLC** | **PENDING** (per your note) | Desktop agent `bc-bf3f908e` captured brand/campaign screenshots after 2FA; artifacts not on this VM |
| Campaign draft | Likely **draft / not submitted** | Cannot confirm URL fields without panel access |
| Sending numbers | Unknown | Check Phone System → Numbers after campaign approved |

**To confirm:** Complete 2FA → Settings → Phone System → Trust Center → Brands / Campaigns.

---

## 3. Privacy / Terms URLs — live audit results

### Correct URLs (apex domain — **use these in campaign registration**)

| Page | URL | HTTP | Footer links |
|------|-----|------|--------------|
| Privacy Policy | `https://lawnmastersacademy.com/privacy-policy` | 200 | Contact page ✓ |
| Terms | `https://lawnmastersacademy.com/terms-and-conditions` | 200 | Contact page ✓ |
| Shop | `https://lawnmastersacademy.com/shop` | 200 | **No** privacy/terms in footer |
| Contact | `https://lawnmastersacademy.com/contact` | 200 | Privacy + Terms ✓ |

### Broken / wrong URLs

| URL | Status | Risk |
|-----|--------|------|
| `https://www.lawnmastersacademy.com/privacy-policy` | **404** | Campaign rejection if `www` registered |
| `https://www.lawnmastersacademy.com/terms-and-conditions` | **404** | Same |
| `/privacypolicy`, `/termsandconditions`, `/terms` | 404 on apex | Wrong slug if used in CC360 |

### SMS clause audit (automated — `scripts/audit-live-pages.mjs`)

| Check | Privacy Policy | Terms |
|-------|----------------|-------|
| TCR non-sharing clause | **FAIL** | — |
| SMS section | **FAIL** | **FAIL** |
| STOP | partial (email context) | **FAIL** |
| HELP | partial | **FAIL** |
| Carrier liability | **FAIL** | **FAIL** |
| Message frequency / rates | **FAIL** | **FAIL** |
| Age 18+ | **FAIL** | **FAIL** |
| Privacy link in terms | — | partial (site nav only) |

### Opt-in page

No dedicated `/sms-opt-in` page found. Waiting-list homepage collects email only (no phone/SMS opt-in). **Campaign opt-in URL** may need to be Contact page, a form with phone + consent, or a new SMS opt-in page.

---

## 4. What still blocks approval

1. **CC360 2FA** — agent cannot access Trust Center to read exact campaign URLs or publish Sites  
2. **Privacy Policy** — missing SMS section + TCR non-sharing clause  
3. **Terms** — missing all 7 required SMS clauses  
4. **`www` vs apex** — if campaign uses `www.lawnmastersacademy.com/...`, URLs 404  
5. **Shop footer** — no privacy/terms links (A2P reviewers check site-wide footer)  
6. **Brand PENDING** — campaign cannot fully activate until brand vetting completes  
7. **Opt-in proof** — need documented web opt-in with optional unchecked checkbox if collecting phones on forms  
8. **Twilio console** — not accessible without separate login / 2FA on this session  

---

## 5. Publish instructions (manual in CC360 Sites)

1. Log in to [app.coursecreator360.com](https://app.coursecreator360.com) → location `alOLqcX9l96UBB4cGfjF`
2. **Sites** → open **Privacy Policy** page → add content from `sites/lma-sms-privacy-section.html` → **Publish**
3. **Sites** → open **Terms & Conditions** page → add content from `sites/lma-sms-terms-section.html` → **Publish**
4. **Sites** → edit **Shop** (and homepage) footer → add links:
   - Privacy: `https://lawnmastersacademy.com/privacy-policy`
   - Terms: `https://lawnmastersacademy.com/terms-and-conditions`
5. **Publish all** affected site/funnel pages
6. Trust Center → Campaign → set URLs exactly:
   - Privacy: `https://lawnmastersacademy.com/privacy-policy`
   - Terms: `https://lawnmastersacademy.com/terms-and-conditions`
7. Fix DNS/hosting so `www` redirects to apex OR duplicate pages on `www` (redirect preferred)

Automated attempt (after 2FA code in env):

```bash
CC360_EMAIL=Jared@lawnmastersacademy.com \
CC360_PASSWORD='...' \
CC360_2FA_CODE='123456' \
CC360_LOCATION_ID=alOLqcX9l96UBB4cGfjF \
node scripts/cc360-publish-legal-pages.mjs
```

---

## 6. Credentials for `.env` (Jared adds — not committed)

```bash
# CC360 / LeadConnector API (Settings → Business Profile → API Key, or sub-account token)
HIGHLEVEL_API_KEY=
CC360_LOCATION_ID=alOLqcX9l96UBB4cGfjF

# Login automation (optional; 2FA code is one-time per session)
CC360_EMAIL=Jared@lawnmastersacademy.com
CC360_PASSWORD=
CC360_2FA_CODE=          # one-time OTP when script prompts

# Twilio (if using direct console/API — subaccount under GHL may differ)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=       # or API key SID + secret
# Twilio: invite team member read-only rather than sharing master auth token
```

**Do not** create new Twilio/Cloudflare accounts with SSN. For Twilio: log in at [console.twilio.com](https://console.twilio.com) with Jared's existing account or invite a team member with Messaging Read access.

---

## 7. Re-verify after changes

```bash
node scripts/audit-live-pages.mjs
# Report: /opt/cursor/artifacts/lma-a2p-audit/audit-report.json
```

All `smsChecks` should be `true` on privacy and terms URLs before resubmitting campaign.
