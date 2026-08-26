# Creator CRM

Local secretary for a **YouTube + Amazon influencer** workflow. Lawn Masters Academy is intentionally out of scope.

Data stays in this browser until you connect Google, GitHub, Cloudflare, and Firebase. Nothing sends email or publishes videos unless you click an explicit action later.

**First-time connections:** follow [SETUP.md](SETUP.md) (plugins, MCP, GitHub, Cloudflare, Firebase, YouTube/Gmail OAuth).

## Open it

1. Double-click `index.html` (Chrome or Edge).
2. Bookmark the page.
3. On **Today**, set your channel name.
4. Use **Download backup JSON** weekly so a browser reset does not wipe the board.

## Daily loop

| Tab | Use it for |
|-----|------------|
| **Today** | Next actions from stalled deals, new emails, high-priority scripts, unpublished films |
| **YouTube** | Idea → script → film → edit → publish |
| **Analytics** | Drop a YouTube Studio CSV; rank what worked; generate “make more like this” ideas |
| **Email** | Paste inbound pitches; yard-care fit suggestion; you still reply in your inbox |
| **Amazon** | Who sent what, received date, installed / filmed / published |
| **Shorts** | Hooks cut from long-form pipeline or imported titles |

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
