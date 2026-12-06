// Christmas Game Night: local buzzer server (no dependencies).
// Run: node server.js   then open http://localhost:3000 on the projector laptop.
// Phones on the same Wi-Fi open the "Join" address shown on screen.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = +process.env.PORT || 3000;
const HOST_TOKEN = crypto.randomBytes(16).toString('hex');
// Optional, for running on a server or in Docker (unset = laptop behaviour):
//   PUBLIC_URL  the address phones use, shown in the QR code, e.g. http://192.168.1.50:3000
//   HOST_KEY    a secret: open the host screen as http://server:3000/?key=HOST_KEY to control the game from any machine
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, '');
const HOST_KEY = process.env.HOST_KEY || '';
//   SETTINGS_PASSWORD  if set, the Settings screen (and photo upload/delete) asks for this password
const SETTINGS_PASSWORD = process.env.SETTINGS_PASSWORD || '';
const SETTINGS_TOKEN = crypto.randomBytes(16).toString('hex'); // handed out after a correct password
const safeEqual = (k, secret) => {
  if (!secret || typeof k !== 'string') return false;
  const a = Buffer.from(k), b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const keyMatches = k => safeEqual(k, HOST_KEY);
// Slow down password guessing: at most 10 wrong passwords per address per 5 minutes.
const failedLogins = new Map(); // ip -> [timestamps]
function tooManyFailures(ip) {
  const recent = (failedLogins.get(ip) || []).filter(t => Date.now() - t < 5 * 60e3);
  failedLogins.set(ip, recent);
  return recent.length >= 10;
}
const joinUrls = () => PUBLIC_URL ? [`${PUBLIC_URL}/play`] : lanAddresses().map(ip => `http://${ip}:${PORT}/play`);

const state = {
  teams: [],        // [{name, score}] pushed by the host screen
  open: false,      // are buzzers accepting presses?
  round: 0,         // increments every time buzzers are opened
  buzzes: [],       // [{team, player, ms}] in arrival order
  mode: '',         // '' = quiz/emoji question, 'wheel' = first buzz spins the wheel, 'photo' = photo puzzle
  blocked: [],      // photo puzzle: teams locked out until the next photo
  openedAt: 0,
};
const clients = new Set(); // {res, role, team}

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces()))
    for (const a of list || [])
      // skip loopback and 169.254.x (self-assigned, unreachable from phones) and virtual adapters
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.') && !/vEthernet|VirtualBox|VMware|WSL|Hyper-V/i.test(name))
        out.push({ ip: a.address, name });
  // Windows Mobile Hotspot (192.168.137.1) first, then Wi-Fi adapters, then the rest
  const rank = x => x.ip.startsWith('192.168.137.') ? 0 : /wi-?fi|wireless|wlan/i.test(x.name) ? 1 : 2;
  return out.sort((a, b) => rank(a) - rank(b)).map(x => x.ip);
}

function publicState() {
  const phones = {};
  for (const c of clients) if (c.role === 'player' && c.team != null) phones[c.team] = (phones[c.team] || 0) + 1;
  return { teams: state.teams, open: state.open, round: state.round, buzzes: state.buzzes, phones, mode: state.mode || '', answering: state.answering ?? null, steal: !!state.steal, blocked: state.blocked };
}
function broadcast() {
  const msg = `data: ${JSON.stringify(publicState())}\n\n`;
  for (const c of clients) c.res.write(msg);
}

const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

function readBody(req) {
  return new Promise(resolve => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
  });
}
const PHOTO_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
function listPhotos() {
  try {
    return fs.readdirSync(path.join(__dirname, 'photos'))
      .filter(f => PHOTO_TYPES[path.extname(f).toLowerCase()] && !f.startsWith('.'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch { return []; }
}
const MAX_UPLOAD = 20 * 1024 * 1024;
// Only accept files whose first bytes really are an image of the claimed type.
function looksLikeImage(buf, ext) {
  const hex = buf.subarray(0, 12).toString('hex');
  if (ext === '.jpg' || ext === '.jpeg') return hex.startsWith('ffd8ff');
  if (ext === '.png') return hex.startsWith('89504e470d0a1a0a');
  if (ext === '.gif') return buf.subarray(0, 4).toString('latin1') === 'GIF8';
  if (ext === '.webp') return buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP';
  return false;
}
// "../Richie: McCaw?.JPG" -> "Richie McCaw.jpg" (no folders, no odd characters, known image type)
function cleanPhotoName(raw) {
  const ext = path.extname(String(raw)).toLowerCase();
  const base = path.basename(String(raw), path.extname(String(raw)))
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ').replace(/^[.\s]+/, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return base && PHOTO_TYPES[ext] ? base + (ext === '.jpeg' ? '.jpg' : ext) : '';
}
function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { req.pause(); reject(new Error('too big')); } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}
// Settings actions need the host screen's token, plus the settings token when a password is set.
// Returns an error message, or '' when allowed.
function settingsDenied(req) {
  if (req.headers['x-host-token'] !== HOST_TOKEN) return 'Open the game screen with your ?key= link (or on the server itself) to change photos.';
  if (SETTINGS_PASSWORD && !safeEqual(req.headers['x-settings-token'], SETTINGS_TOKEN)) return 'Settings are locked. Enter the password again.';
  return '';
}
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function sendFile(res, file, type) {
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (req.method === 'GET') {
    if (p === '/' || p === '/index.html') return sendFile(res, 'index.html', 'text/html; charset=utf-8');
    if (p === '/play' || p === '/play.html') {
      console.log(`  📱 A phone opened the join page (${req.socket.remoteAddress.replace('::ffff:', '')})`);
      return sendFile(res, 'play.html', 'text/html; charset=utf-8');
    }
    if (p === '/nosleep.js') return sendFile(res, 'nosleep.min.js', 'text/javascript; charset=utf-8');
    // phone app: manifest + icons (fixed list, no path traversal)
    if (p === '/manifest.webmanifest') return sendFile(res, 'manifest.webmanifest', 'application/manifest+json');
    const ICONS = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
    if (p.startsWith('/icons/') && ICONS.includes(p.slice(7))) return sendFile(res, 'icons/' + p.slice(7), 'image/png');
    if (p === '/apple-touch-icon.png' || p === '/apple-touch-icon-precomposed.png') return sendFile(res, 'icons/apple-touch-icon.png', 'image/png');
    if (p === '/favicon.ico') return sendFile(res, 'icons/icon-192.png', 'image/png');
    // Photo puzzle: list / serve pictures from the photos folder (only files that are actually in the list)
    if (p === '/api/photos') return json(res, 200, { photos: listPhotos() });
    if (p.startsWith('/photos/')) {
      let name = ''; try { name = decodeURIComponent(p.slice(8)); } catch { /* malformed: 404 below */ }
      const ext = path.extname(name).toLowerCase();
      if (!listPhotos().includes(name)) { res.writeHead(404); return res.end('Not found'); }
      return sendFile(res, path.join('photos', name), PHOTO_TYPES[ext]);
    }
    if (p === '/api/info') {
      return json(res, 200, {
        token: isLocal(req) || keyMatches(url.searchParams.get('key')) ? HOST_TOKEN : null,
        joinUrls: joinUrls(),
        settingsLocked: !!SETTINGS_PASSWORD,
      });
    }
    if (p === '/events') {
      // long-lived stream: never time out, keep TCP alive, push small packets immediately
      req.socket.setTimeout(0);
      req.socket.setKeepAlive(true, 10000);
      req.socket.setNoDelay(true);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 2000\n\n'); // browsers reconnect after 2s instead of the default 3-5s
      const t = url.searchParams.get('team');
      const c = { res, role: url.searchParams.get('role') === 'host' ? 'host' : 'player', team: t === null || t === '' ? null : +t };
      clients.add(c);
      req.on('close', () => { clients.delete(c); broadcast(); });
      broadcast();
      return;
    }
    res.writeHead(404); return res.end('Not found');
  }

  if (req.method === 'POST') {
    // Photo upload (raw image bytes, file name in X-Filename). Handled before the JSON body reader.
    if (p === '/api/photos/upload') {
      const denied = settingsDenied(req);
      if (denied) { req.resume(); return json(res, 403, { ok: false, error: denied, locked: denied.startsWith('Settings') }); }
      let name = ''; try { name = cleanPhotoName(decodeURIComponent(req.headers['x-filename'] || '')); } catch { /* bad name */ }
      if (!name) { req.resume(); return json(res, 400, { ok: false, error: 'Use a .jpg, .png, .webp or .gif photo with a name.' }); }
      const tooBig = () => {
        // answer first, then drop the connection so the rest of the file isn't uploaded for nothing
        res.writeHead(413, { 'Content-Type': 'application/json', Connection: 'close' });
        res.end(JSON.stringify({ ok: false, error: 'Photo is too big (max 20 MB).' }), () => req.destroy());
      };
      if (+req.headers['content-length'] > MAX_UPLOAD) return tooBig();
      let data;
      try { data = await readRaw(req, MAX_UPLOAD); } catch { return tooBig(); }
      if (!looksLikeImage(data, path.extname(name))) return json(res, 400, { ok: false, error: 'That file is not a valid image.' });
      const dir = path.join(__dirname, 'photos'), dest = path.join(dir, name);
      if (fs.existsSync(dest) && req.headers['x-overwrite'] !== '1') return json(res, 409, { ok: false, exists: true, name });
      const tmp = path.join(dir, `.upload-${crypto.randomBytes(6).toString('hex')}`);
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(tmp, data); fs.renameSync(tmp, dest);
      } catch (e) {
        try { fs.unlinkSync(tmp); } catch { /* nothing to clean up */ }
        console.log('  ⚠ Could not save photo:', e.message);
        return json(res, 500, { ok: false, error: e.code === 'EACCES' || e.code === 'EROFS'
          ? 'The server is not allowed to write to the photos folder.' : 'Could not save the photo.' });
      }
      console.log(`  📸 Photo uploaded: ${name}`);
      return json(res, 200, { ok: true, name });
    }

    const body = await readBody(req);

    if (p === '/api/settings/unlock') {
      const ip = req.socket.remoteAddress;
      if (!SETTINGS_PASSWORD) return json(res, 200, { ok: true, token: SETTINGS_TOKEN });
      if (tooManyFailures(ip)) return json(res, 429, { ok: false, error: 'Too many wrong passwords. Wait 5 minutes and try again.' });
      if (safeEqual(body.password, SETTINGS_PASSWORD)) { failedLogins.delete(ip); return json(res, 200, { ok: true, token: SETTINGS_TOKEN }); }
      failedLogins.get(ip).push(Date.now());
      return json(res, 403, { ok: false, error: 'Wrong password.' });
    }
    if (p === '/api/settings/check') {
      return json(res, 200, { ok: !SETTINGS_PASSWORD || safeEqual(req.headers['x-settings-token'], SETTINGS_TOKEN) });
    }
    if (p === '/api/photos/delete') {
      const denied = settingsDenied(req);
      if (denied) return json(res, 403, { ok: false, error: denied, locked: denied.startsWith('Settings') });
      const name = String(body.name || '');
      if (!listPhotos().includes(name)) return json(res, 404, { ok: false, error: 'Photo not found.' });
      try { fs.unlinkSync(path.join(__dirname, 'photos', name)); } catch (e) {
        return json(res, 500, { ok: false, error: e.code === 'EACCES' || e.code === 'EROFS'
          ? 'The server is not allowed to change the photos folder.' : 'Could not delete the photo.' });
      }
      console.log(`  🗑 Photo deleted: ${name}`);
      return json(res, 200, { ok: true });
    }

    if (p === '/api/buzz') {
      const team = +body.team;
      const player = String(body.player || '').slice(0, 24);
      if (!state.open || !state.teams[team]) return json(res, 200, { ok: false, reason: 'closed' });
      if (state.blocked.includes(team)) return json(res, 200, { ok: false, reason: 'blocked' });
      if (state.buzzes.some(b => b.team === team)) return json(res, 200, { ok: false, reason: 'already' });
      state.buzzes.push({ team, player, ms: Date.now() - state.openedAt });
      broadcast();
      return json(res, 200, { ok: true, place: state.buzzes.length });
    }

    // Host-only actions
    if (req.headers['x-host-token'] !== HOST_TOKEN) return json(res, 403, { ok: false });
    if (p === '/api/teams') {
      state.teams = (Array.isArray(body.teams) ? body.teams : []).slice(0, 8)
        .map(t => ({ name: String(t.name || '').slice(0, 30), score: +t.score || 0 }));
    } else if (p === '/api/open') {
      // keep:true reopens for teams that haven't buzzed yet (after a wrong answer)
      if (!body.keep || !state.buzzes.length) { state.buzzes = []; state.round++; state.openedAt = Date.now(); }
      state.open = true;
      // 'wheel' = first buzz spins the prize wheel, 'photo' = photo puzzle
      state.mode = ['wheel', 'photo'].includes(body.mode) ? body.mode : '';
      // photo puzzle: teams that answered wrong can't buzz again until the next photo
      state.blocked = Array.isArray(body.blocked) ? body.blocked.filter(t => Number.isInteger(t) && state.teams[t]) : [];
      state.answering = null;
      state.steal = !!(body.keep && state.buzzes.length); // reopened after a wrong answer
    } else if (p === '/api/lock') {
      state.open = false;
      // quiz: which team now has the 10s to answer (shown on phones)
      state.answering = Number.isInteger(body.answering) && state.teams[body.answering] ? body.answering : null;
      if (Array.isArray(body.blocked)) state.blocked = body.blocked.filter(t => Number.isInteger(t) && state.teams[t]);
    } else if (p === '/api/clear') {
      state.open = false; state.buzzes = []; state.mode = ''; state.answering = null; state.steal = false; state.blocked = [];
    } else return json(res, 404, { ok: false });
    broadcast();
    return json(res, 200, { ok: true });
  }

  res.writeHead(405); res.end();
});

// Heartbeat: keeps Wi-Fi/NAT from idling the stream out, and lets phones detect a
// silently dead connection (they reconnect if no heartbeat arrives for ~25s).
// A named event, so the host page's onmessage handler ignores it.
setInterval(() => { for (const c of clients) c.res.write('event: ping\ndata: 1\n\n'); }, 10000);

server.listen(PORT, '0.0.0.0', () => {
  const urls = joinUrls();
  console.log('\n  🎄 Christmas Game Night is running!\n');
  console.log(`  Projector screen:  ${PUBLIC_URL || `http://localhost:${PORT}`}${HOST_KEY ? '/?key=<HOST_KEY>' : ''}`);
  urls.forEach(u => console.log(`  Phones join at:    ${u}`));
  console.log(SETTINGS_PASSWORD ? '  Settings:          🔒 password protected' : '  Settings:          open (set SETTINGS_PASSWORD to lock them)');
  if (!urls.length) console.log('  ⚠ No Wi-Fi network found. Connect the laptop to Wi-Fi or turn on Mobile hotspot, then restart.');
  console.log('\n  Keep this window open during the event. Press Ctrl+C to stop.');
  console.log('  When a phone scans the QR code, a "📱 A phone opened..." line appears below.');
  console.log('  No line? The phone is not reaching this laptop: check it is on the same Wi-Fi.\n');
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`\n  ⚠ Port ${PORT} is already in use. The game may already be running in another window. Close it and try again.\n`);
  else console.log('\n  ⚠ Server error:', e.message, '\n');
  process.exit(1); // don't linger as a window that looks alive but serves nothing
});
// never cut off a slow phone mid-request (Node's default requestTimeout is 5 minutes)
server.requestTimeout = 0;
server.headersTimeout = 60000;
server.keepAliveTimeout = 65000;
