# LMA Terms & Conditions — Investigation Report (2026-08-28)

## Executive summary

**Yes — most of the Terms page was deleted or overwritten.** The live page at `https://lawnmastersacademy.com/terms-and-conditions` now contains only a title and one CONSENT paragraph (~83 visible words). The archived version (Wayback Machine, 2026-05-13) contained ~783 words across 10 substantive sections.

This likely occurred during recent CC360 agent automation (SMS/A2P legal updates, LLC/address removal, Site Skeleton publish). The CONSENT block was successfully updated to waitlist language, but sections 1–8, Relationship of Parties, and any SMS Messaging Terms block did not survive on the live page.

---

## 1. Live page audit

| Metric | Terms (live) | Privacy (live, reference) | Terms (Wayback 2026-05-13) |
|--------|--------------|---------------------------|----------------------------|
| Visible word count | **~83** | **~780** | **~783** |
| HTML byte size | 127 KB (CC360 shell) | ~35 KB | ~18 KB archived |
| HTTP status | 200 | 200 | 200 |

### Sections present on live Terms page

- Terms of Use (heading only)
- CONSENT (waitlist/SMS paragraph — new 2026 copy)

### Sections MISSING from live Terms (present in archive)

1. Terms (acceptance / binding agreement)
2. Grant of License
3. Disclaimer / Disclosures (incl. not a post-secondary school, no earnings guarantee)
4. Limitations (liability cap)
5. Revisions and Errata
6. Links (third-party disclaimer)
7. Site Terms of Use Modifications
8. Governing Law (Salt Lake County, Utah)
9. Relationship of Parties
10. SMS Messaging Terms (7 A2P clauses) — never successfully published to live

---

## 2. Privacy policy comparison (reference)

Privacy policy is **largely intact** (~780 words) with standard sections (collection, use, cookies, children, email, contact). However:

| 2026 requirement | Privacy live status |
|------------------|---------------------|
| SMS / Text Messaging section | **MISSING** |
| TCR non-sharing clause | **MISSING** |
| STOP / HELP in SMS context | **MISSING** (phone numbers present for general contact) |
| Operator: Lawn Masters Academy only | **PASS** (no LLC on page) |
| Policy Last Updated August 2026 | **PASS** |

---

## 3. Root cause analysis (CC360 agent edits)

Evidence from `origin/cursor/sms-a2p-legal-updates-40b8` branch:

| Script | Risk |
|--------|------|
| `scripts/cc360-edit-v6.mjs` | JSON patch uses `© 2023.*$` regex that strips everything after copyright in HTML strings; CONSENT replace targets `"Upon purchasing a course..."` |
| `scripts/cc360-full-site-update.mjs` | `replaceTextOnCanvas()` uses **Ctrl+A** then types replacement — if wrong element focused, wipes entire text block |
| `scripts/cc360-remove-llc-address.mjs` | Full-page JSON autosave with aggressive regex on all strings |
| Site Skeleton publish | Replaced "Site Skeleton" branding sitewide; terms page may have been republished from skeleton template |

**Most likely sequence:** Agent updated CONSENT successfully (live matches intended waitlist copy) but either (a) canvas editor select-all replaced the main body, or (b) JSON autosave/publish corrupted or reset the page content block, leaving only the CONSENT element.

Verification files on branch confirm SMS terms were still **FAIL** on live after agent runs (`verification-live.json`: `smsTerms` fail).

---

## 4. Repo / backup search

| Location | Result |
|----------|--------|
| `cc360-content/` on SMS branch | SMS paste instructions + partial HTML snippets only |
| `sites/lma-sms-terms-section.html` | SMS section only (not full terms) |
| This repo `main` | No terms backup |
| Agent artifacts | Screenshots only (`public-termsandconditions-broken.png` in cc360 site updates agent) |
| Git history | No historical terms text |
| Wayback Machine | **Full archived terms** (2026-05-13 capture) |

CC360 page builder was **not accessed** on this run (requires 2FA on Jared@lawnmastersacademy.com). Builder content likely still truncated to match live unless unpublished draft exists in CC360.

---

## 5. Answers for Jared

### A) Did something get changed/deleted?

**Yes.**

- **Deleted/missing:** Sections 1–8, Relationship of Parties, SMS Messaging Terms
- **Changed:** CONSENT section updated to waitlist-only language (correct intent, but replaced old purchase-based consent)
- **Not changed on live:** Privacy policy body (still full legacy text; SMS section not added)
- **Branding fixes applied:** © 2026, "Site Skeleton" removed from nav on terms page

### B) Are current terms everything needed for 2026?

**No.** Checklist:

| Requirement | Current live Terms |
|-------------|---------------------|
| SMS/A2P — 7 clauses | ❌ Missing |
| E-commerce shop (Printful) | ❌ No product purchase, refund, shipping terms |
| Waiting list | ⚠️ CONSENT only; no standalone waitlist terms |
| Book-a-call / coaching inquiry | ❌ Missing |
| Utah governing law | ❌ Missing (was Section 8) |
| Academy not launched disclaimer | ⚠️ Partial (CONSENT only) |
| No LLC/address on public page | ✅ Pass |
| Liability / disclaimer / license | ❌ Missing (Sections 2–4) |
| Age restriction (18+ SMS) | ❌ Missing |

Privacy also needs SMS section + TCR clause for A2P approval.

### C) Does this page need EULA?

**Terms of Use (this page) is the right primary document.** Breakdown:

| Document | LMA needs it? | Purpose |
|----------|---------------|---------|
| **Terms & Conditions / Terms of Use** | **Yes — required** | Site use, shop purchases, waitlist, book-a-call, future course enrollment, liability, Utah law, SMS terms |
| **Privacy Policy** | **Yes — required** | Data collection, cookies, SMS data handling, TCR non-sharing |
| **EULA** | **Optional / later** | Separate license for downloadable software, mobile apps, or course platform access |

For current LMA stack (CC360 site, shop, waitlist, SMS, future courses):

- Keep **Terms & Conditions** as the single agreement for website + shop + waitlist + SMS + future academy products.
- Add a **Course Enrollment / Digital Products** subsection inside Terms (or separate page linked from Terms) when courses go live — covers access license, refunds, IP, no guarantee of results.
- A standalone **EULA** is only needed if you ship installable software or a native app with its own license screen.

---

## 6. Restore draft

Full restored HTML (archive + 2026 updates, no LLC/address): **`sites/lma-terms-full-restore.html`**

**Do not publish without Jared review.** Paste into CC360 Sites → Terms & Conditions page → Publish when ready.

Also add SMS section to Privacy from `sites/lma-sms-privacy-section.html` (on SMS branch).

---

## Word count summary

| Version | Words |
|---------|------:|
| Live (2026-08-28) | ~83 |
| Wayback archive (2026-05-13) | ~783 |
| Restore draft (proposed) | ~1,450 |

**Estimated loss:** ~700 words / 9 major sections.
