# Creator CRM

Local secretary for a **YouTube + Amazon influencer** workflow, plus **email and Instagram DMs**. Lawn Masters Academy is intentionally out of scope.

Data stays in this browser until you connect Google, GitHub, Cloudflare, and Firebase. Nothing sends email, Instagram DMs, or publishes videos unless you click an explicit action later.

**First-time connections:** follow [SETUP.md](SETUP.md) (plugins, MCP, GitHub, Cloudflare, Firebase, YouTube/Gmail OAuth).

## Open it

1. `npm start` then open [http://127.0.0.1:3456](http://127.0.0.1:3456) (needed for Gmail, YouTube Analytics, and disk backup).
2. Or double-click `index.html` for the boards only (no Google pull).
3. On **Today**, connect Gmail (pestandlawnginja, read-only) when you have `.env` OAuth keys.
4. Saves write `data/crm-backup.json` so clearing the browser cache does not wipe the board.

## Daily loop

| Tab | Use it for |
|-----|------------|
| **Today** | Next actions, weekly digest, Google connect, disk/Drive backup |
| **Inbox** | Email + Instagram DMs + project follow-ups, sorted by due date and yard-care fit |
| **YouTube** | Idea → script (hook/proof/CTA/length) → film → edit → publish |
| **Analytics** | Studio CSV or OAuth pull; rank CTR / impressions / retention |
| **Email** | Paste or pull Gmail (read-only); **draft replies** (never sends) |
| **Instagram** | Paste DMs to @ginjahq; draft replies; copy into Instagram (never sends) |
| **Projects** | Packet: contact, arrival, stage, follow-ups, linked video, invoice |
| **Invoices** | Line items, tax, PayPal/Venmo, numbered history; unpaid → follow-up |
| **Shorts** | 3 hooks + cut list from high-CTR longs; you still upload in Studio |

## YouTube Studio CSV

1. YouTube Studio → **Analytics** → **Advanced mode** (content table).
2. Export / download as CSV.
3. Drop the file on the Analytics tab.

Useful columns if present: Video title, Video ID, Views, Impressions, Impressions click-through rate, Average percentage viewed.

CTR and impressions are Studio-only. A public channel scan cannot see them. Live API access later would be **read-only** OAuth in a Google Cloud project you own — not a bot that posts.

## Safety

- Fit scoring on email is keyword-based for a yard care channel. It is not spam legal advice.
- Do not put passwords in Notes fields.
- Backup JSON can contain pitch emails you pasted — treat it like private mail.
