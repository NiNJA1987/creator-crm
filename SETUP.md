# Setup: plugins, MCP, GitHub, Cloudflare, Firebase, Google

This repo is the local Creator CRM. **You** must sign into Google, GitHub, Cloudflare, and Firebase in the browser. I cannot complete those logins for you, and I will not ask you to paste passwords.

## What is already in this folder

- Local CRM: open `index.html` in Chrome or Edge
- Cursor MCP config: `.cursor/mcp.json` (GitHub, Cloudflare, Firebase)
- Firebase hosting stub: `firebase.json`
- Cloudflare Workers/assets stub: `wrangler.toml`
- Env template: copy `.env.example` to `.env` after you have client IDs

Lawn Masters Academy stays **out of this CRM** for now (website/calendar/apps are a later project). Amazon deals, YouTube pipeline, email opportunities, and shorts stay in.

## Tools that must be on this PC

Install these if they are missing (Windows):

```powershell
winget install --id Git.Git -e --accept-package-agreements --accept-source-agreements
winget install --id OpenJS.NodeJS.LTS -e --accept-package-agreements --accept-source-agreements
winget install --id GitHub.cli -e --accept-package-agreements --accept-source-agreements
```

Close and reopen the terminal (and Cursor) after install so `git`, `node`, `npx`, and `gh` are on PATH.

## Cursor plugins (confirm the install trays)

Install from **Customize → Plugins** or accept the in-chat install prompts:

| Plugin | Why |
|--------|-----|
| **GitHub** | Repos, PRs, Actions |
| **Firebase** | Auth, Firestore, Hosting |
| **Cloudflare** | DNS, Workers, Pages |

There is **no official YouTube or Gmail Cursor plugin**. Those connections go through a Google Cloud OAuth app you own (below). Do not install random “Gmail sender” community MCPs — they can send mail as you.

## Connect MCP (after plugins)

1. Open **Cursor Settings → MCP** (or Customize).
2. **GitHub** — first tool use should open GitHub OAuth. Sign in with the GitHub account that will own `creator-crm`.
3. **Cloudflare** — first tool use opens Cloudflare OAuth. Approve the account that will host the CRM later.
4. **Firebase** — needs Node. Then in a terminal:

```powershell
npx -y firebase-tools@latest login
npx -y firebase-tools@latest init hosting
```

Use a new Firebase project such as `pestandlawnginja-crm` (name can vary if taken).

## GitHub repo (local + remote)

Cursor-hosted Origin git is **not supported on native Windows**. Use GitHub.

After Git is installed:

```powershell
cd C:\Users\pestc\creator-crm
git init -b main
git add .
git commit -m "Initial creator CRM and MCP setup"
gh auth login
gh repo create creator-crm --private --source=. --remote=origin --push
```

## Google: YouTube Studio + three Gmail inboxes

Sign into Google Cloud as **pestcontrolsales@gmail.com** (the account that owns [youtube.com/pestandlawnginja](https://www.youtube.com/pestandlawnginja)).

1. Create a Google Cloud project (example name: `pestandlawnginja-crm`).
2. Enable APIs:
   - YouTube Data API v3
   - YouTube Analytics API
   - Gmail API
3. OAuth consent screen: External (or Internal if Workspace). Add yourself as a test user.
4. Create OAuth client: **Desktop app** (simplest for local). Download JSON to `tokens/` locally — that folder is gitignored. Never commit it.
5. Scopes to request **read-first** (safe v1):
   - `youtube.readonly`
   - `yt-analytics.readonly`
   - `gmail.readonly`
   - `gmail.compose` (creates **drafts** in Gmail when we wire OAuth later)
6. Do **not** enable `gmail.send`. The CRM may write drafts. Sending stays off until you explicitly authorize it in a later add-on, and even then it will require a click from you.

### Three mailboxes

Google OAuth is **one Google user per login**. Connect them one at a time and keep three token files:

| Mailbox | Role |
|---------|------|
| `pestandlawnginja@gmail.com` | Primary creator / brand inbox (default for drafts) |
| `pestcontrolsales@gmail.com` | YouTube owner + sales inbox |
| `jared@lawnmastersacademy.com` | Academy inbox (track only; not Academy website) |

When the consent screen opens, switch Google account before you click Allow.

YouTube Analytics (CTR, impressions) is **not** available from a public scrape. It requires this OAuth. Until tokens exist, use YouTube Studio CSV import on the Analytics tab.

## Instagram (@ginjahq)

Account: **ginjahq**, run through Facebook login **allgreenkoz@gmail.com**.

v1 is paste-and-draft only. Do not install unofficial Instagram scrapers or session stealers.

When you want live DMs later: Meta Business / Instagram Messaging API on a Facebook Page you own, **read + draft** first. The CRM still will not send a DM until you authorize it.

## Safety rules this CRM follows

- Nothing auto-sends email. Drafts can be written in the CRM and copied into Gmail. Marking “sent” requires typing AUTHORIZE SEND on the Today tab.
- Nothing auto-sends Instagram DMs. Copy the draft into Instagram yourself.
- Nothing auto-publishes to YouTube or Amazon
- Email “fit” is a suggestion for a yard-care channel, not legal advice
- Secrets stay in `.env` and `tokens/`, never in git

## Daily use until APIs are live

1. Open `index.html`
2. Today tab → set channel name
3. Drop a Studio CSV on Analytics
4. Track **Projects** (contact email, arrival, due, stage) and **Invoices** (print or draft email; no auto-send)
5. Drop an invoice CSV/JSON or paste payment terms on Invoices — Drive is not connected yet
5. Paste pitches on Email; reply in Gmail yourself
6. Paste Instagram DMs on Instagram; reply in the Instagram app yourself
