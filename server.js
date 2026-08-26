/**
 * Local CRM server: static files, disk backup, read-only Google OAuth.
 * Does not send Gmail. Does not publish YouTube.
 * Copy .env.example to .env and add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.
 */
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3456);
const DATA = path.join(ROOT, "data");
const BACKUP = path.join(DATA, "crm-backup.json");
const TOKENS = path.join(DATA, "google-tokens.json");
const REDIRECT = process.env.GOOGLE_REDIRECT_URI || `http://127.0.0.1:${PORT}/auth/google/callback`;

function loadEnv() {
  const p = path.join(ROOT, ".env");
  if (!fs.existsSync(p)) return;
  fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) return;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  });
}
loadEnv();
if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
  "https://www.googleapis.com/auth/drive.file"
].join(" ");

function send(res, code, body, type) {
  const buf = Buffer.from(typeof body === "string" ? body : JSON.stringify(body));
  res.writeHead(code, { "Content-Type": type || "application/json; charset=utf-8", "Content-Length": buf.length });
  res.end(buf);
}
function mime(f) {
  if (f.endsWith(".html")) return "text/html; charset=utf-8";
  if (f.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (f.endsWith(".css")) return "text/css; charset=utf-8";
  if (f.endsWith(".json")) return "application/json";
  if (f.endsWith(".csv")) return "text/csv";
  return "application/octet-stream";
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
function httpsReq(url, opts, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = https.request({
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: opts.method || "GET",
      headers: opts.headers || {}
    }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let json = null;
        try { json = JSON.parse(text); } catch (e) {}
        resolve({ status: res.statusCode, text, json });
      });
    });
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}
function readTokens() {
  try { return JSON.parse(fs.readFileSync(TOKENS, "utf8")); } catch (e) { return {}; }
}
function writeTokens(t) {
  fs.writeFileSync(TOKENS, JSON.stringify(t, null, 2));
}
async function refreshIfNeeded(account) {
  const all = readTokens();
  const t = all[account];
  if (!t || !t.refresh_token) return null;
  const exp = Number(t.obtained) + Number(t.expires_in || 3600) * 1000;
  if (Date.now() < exp - 60000 && t.access_token) return t.access_token;
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID || "",
    client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
    refresh_token: t.refresh_token,
    grant_type: "refresh_token"
  }).toString();
  const r = await httpsReq("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) }
  }, body);
  if (!r.json || !r.json.access_token) return null;
  all[account] = { ...t, ...r.json, obtained: Date.now() };
  writeTokens(all);
  return r.json.access_token;
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://127.0.0.1:${PORT}`);
  try {
    if (u.pathname === "/api/status") {
      const tokens = readTokens();
      return send(res, 200, {
        ok: true,
        googleClient: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        accounts: Object.keys(tokens),
        backup: fs.existsSync(BACKUP)
      });
    }
    if (u.pathname === "/api/backup" && req.method === "POST") {
      const raw = await readBody(req);
      JSON.parse(raw);
      fs.writeFileSync(BACKUP, raw);
      return send(res, 200, { ok: true, path: "data/crm-backup.json" });
    }
    if (u.pathname === "/api/backup" && req.method === "GET") {
      if (!fs.existsSync(BACKUP)) return send(res, 404, { ok: false, error: "No disk backup yet" });
      return send(res, 200, fs.readFileSync(BACKUP, "utf8"), "application/json; charset=utf-8");
    }
    if (u.pathname === "/auth/google") {
      const account = u.searchParams.get("account") || "pestandlawnginja@gmail.com";
      const id = process.env.GOOGLE_CLIENT_ID;
      if (!id) return send(res, 400, "Set GOOGLE_CLIENT_ID in .env", "text/plain");
      const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      auth.searchParams.set("client_id", id);
      auth.searchParams.set("redirect_uri", REDIRECT);
      auth.searchParams.set("response_type", "code");
      auth.searchParams.set("access_type", "offline");
      auth.searchParams.set("prompt", "consent");
      auth.searchParams.set("scope", SCOPES);
      auth.searchParams.set("state", account);
      auth.searchParams.set("login_hint", account);
      res.writeHead(302, { Location: auth.toString() });
      return res.end();
    }
    if (u.pathname === "/auth/google/callback") {
      const code = u.searchParams.get("code");
      const account = u.searchParams.get("state") || "pestandlawnginja@gmail.com";
      const body = new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: REDIRECT,
        grant_type: "authorization_code"
      }).toString();
      const r = await httpsReq("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) }
      }, body);
      if (!r.json || !r.json.access_token) return send(res, 400, r.json || r.text);
      const all = readTokens();
      all[account] = { ...r.json, obtained: Date.now() };
      writeTokens(all);
      res.writeHead(302, { Location: "/?connected=" + encodeURIComponent(account) });
      return res.end();
    }
    if (u.pathname === "/api/gmail" && req.method === "GET") {
      const account = u.searchParams.get("account") || "pestandlawnginja@gmail.com";
      const token = await refreshIfNeeded(account);
      if (!token) return send(res, 401, { ok: false, error: "Connect Gmail first", account });
      const list = await httpsReq("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=25&q=" + encodeURIComponent("in:inbox newer_than:21d"), {
        headers: { Authorization: "Bearer " + token }
      });
      const ids = ((list.json && list.json.messages) || []).slice(0, 20);
      const messages = [];
      for (const m of ids) {
        const d = await httpsReq("https://gmail.googleapis.com/gmail/v1/users/me/messages/" + m.id + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date", {
          headers: { Authorization: "Bearer " + token }
        });
        const headers = {};
        (((d.json && d.json.payload && d.json.payload.headers) || [])).forEach((h) => { headers[h.name] = h.value; });
        messages.push({
          id: m.id,
          from: headers.From || "",
          subject: headers.Subject || "",
          date: headers.Date || "",
          snippet: (d.json && d.json.snippet) || ""
        });
      }
      return send(res, 200, { ok: true, account, messages });
    }
    if (u.pathname === "/api/youtube" && req.method === "GET") {
      const account = u.searchParams.get("account") || "pestcontrolsales@gmail.com";
      const token = await refreshIfNeeded(account);
      if (!token) return send(res, 401, { ok: false, error: "Connect YouTube first", account });
      const ch = await httpsReq("https://www.googleapis.com/youtube/v3/channels?part=contentDetails,statistics&mine=true", {
        headers: { Authorization: "Bearer " + token }
      });
      const channel = ch.json && ch.json.items && ch.json.items[0];
      if (!channel) return send(res, 400, { ok: false, error: "No channel on this Google account", detail: ch.json });
      const uploads = channel.contentDetails.relatedPlaylists.uploads;
      const pl = await httpsReq("https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails,snippet&maxResults=25&playlistId=" + encodeURIComponent(uploads), {
        headers: { Authorization: "Bearer " + token }
      });
      const videoIds = ((pl.json && pl.json.items) || []).map((i) => i.contentDetails.videoId).join(",");
      const vids = await httpsReq("https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=" + encodeURIComponent(videoIds), {
        headers: { Authorization: "Bearer " + token }
      });
      const end = new Date();
      const start = new Date();
      start.setUTCDate(start.getUTCDate() - 28);
      const startDate = start.toISOString().slice(0, 10);
      const endDate = end.toISOString().slice(0, 10);
      const idList = videoIds.split(",").filter(Boolean).slice(0, 20);
      const metrics = {};
      if (idList.length) {
        const q = new URL("https://youtubeanalytics.googleapis.com/v2/reports");
        q.searchParams.set("ids", "channel==MINE");
        q.searchParams.set("startDate", startDate);
        q.searchParams.set("endDate", endDate);
        q.searchParams.set("metrics", "views,impressions,impressionClickThroughRate,averageViewPercentage");
        q.searchParams.set("dimensions", "video");
        q.searchParams.set("filters", "video==" + idList.join(","));
        q.searchParams.set("maxResults", "25");
        const an = await httpsReq(q.toString(), { headers: { Authorization: "Bearer " + token } });
        const cols = (an.json && an.json.columnHeaders) || [];
        const idx = {};
        cols.forEach((c, i) => { idx[c.name] = i; });
        ((an.json && an.json.rows) || []).forEach((row) => {
          const vid = row[idx.video];
          metrics[vid] = {
            impressions: Number(row[idx.impressions] || 0),
            ctr: Number(row[idx.impressionClickThroughRate] || 0),
            avgPctViewed: Number(row[idx.averageViewPercentage] || 0)
          };
        });
      }
      const rows = ((vids.json && vids.json.items) || []).map((v) => ({
        id: v.id,
        title: v.snippet.title,
        views: Number(v.statistics.viewCount || 0),
        likes: Number(v.statistics.likeCount || 0),
        comments: Number(v.statistics.commentCount || 0),
        published: v.snippet.publishedAt,
        impressions: (metrics[v.id] && metrics[v.id].impressions) || 0,
        ctr: (metrics[v.id] && metrics[v.id].ctr) || 0,
        avgPctViewed: (metrics[v.id] && metrics[v.id].avgPctViewed) || 0
      }));
      return send(res, 200, { ok: true, account, channelId: channel.id, rows });
    }
    if (u.pathname === "/api/drive-backup" && req.method === "POST") {
      const account = u.searchParams.get("account") || "pestandlawnginja@gmail.com";
      const token = await refreshIfNeeded(account);
      if (!token) return send(res, 401, { ok: false, error: "Connect Google first", account });
      if (!fs.existsSync(BACKUP)) return send(res, 400, { ok: false, error: "Save the board once first (disk backup is empty)" });
      const content = fs.readFileSync(BACKUP, "utf8");
      const all = readTokens();
      const fileId = all[account] && all[account].driveFileId;
      const metadata = JSON.stringify({ name: "creator-crm-backup.json", mimeType: "application/json" });
      const boundary = "crmbound" + Date.now();
      const body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + metadata + "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n" + content + "\r\n--" + boundary + "--";
      const url = fileId
        ? "https://www.googleapis.com/upload/drive/v3/files/" + fileId + "?uploadType=multipart"
        : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
      const r = await httpsReq(url, {
        method: fileId ? "PATCH" : "POST",
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "multipart/related; boundary=" + boundary,
          "Content-Length": Buffer.byteLength(body)
        }
      }, body);
      if (!r.json || !r.json.id) return send(res, 400, { ok: false, detail: r.json || r.text });
      all[account] = { ...all[account], driveFileId: r.json.id };
      writeTokens(all);
      return send(res, 200, { ok: true, fileId: r.json.id });
    }
    let file = decodeURIComponent(u.pathname);
    if (file === "/") file = "/index.html";
    const full = path.normalize(path.join(ROOT, file.replace(/^\/+/, "")));
    if (!full.startsWith(ROOT)) return send(res, 403, "no");
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return send(res, 404, "not found", "text/plain");
    const buf = fs.readFileSync(full);
    res.writeHead(200, { "Content-Type": mime(full) });
    res.end(buf);
  } catch (err) {
    send(res, 500, { ok: false, error: String(err && err.message ? err.message : err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Creator CRM at http://127.0.0.1:" + PORT + "/");
});
