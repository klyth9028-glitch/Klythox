'use strict';
/**
 * ClipBox — видеолента в стиле TikTok без внешних зависимостей.
 * Аккаунты: только логин + пароль (без почты и телефона).
 * Восстановление: одноразовый ключ, который выдаётся при регистрации.
 *
 * Запуск: node server.js   (Node.js 18+)
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { URL } = require('node:url');

// ───────────────────────── Настройки ─────────────────────────
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const VIDEO_DIR = path.join(DATA_DIR, 'videos');
const PUBLIC_DIR = __dirname;
const STATIC_FILES = new Set(['index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']);
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_UPLOAD = Number(process.env.MAX_UPLOAD_MB || 100) * 1024 * 1024;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1';
const SESSION_TTL = 60 * 24 * 3600 * 1000; // 60 дней
const REPORTS_TO_HIDE = 5;

fs.mkdirSync(VIDEO_DIR, { recursive: true });

// ───────────────────────── Хранилище (JSON) ─────────────────────────
let db = { users: {}, videos: {}, sessions: {}, seq: 0 };
try {
  db = Object.assign(db, JSON.parse(fs.readFileSync(DB_FILE, 'utf8')));
} catch (e) { /* первый запуск */ }

let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const tmp = DB_FILE + '.tmp';
    fs.writeFile(tmp, JSON.stringify(db), (err) => {
      if (!err) fs.rename(tmp, DB_FILE, () => {});
    });
  }, 400);
}
function saveNow() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}
process.on('SIGINT', () => { saveNow(); process.exit(0); });
process.on('SIGTERM', () => { saveNow(); process.exit(0); });

const rid = (n = 8) => crypto.randomBytes(n).toString('base64url');

// ───────────────────────── Криптография ─────────────────────────
function hashSecret(secret, saltB64) {
  const salt = saltB64 ? Buffer.from(saltB64, 'base64') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(secret, salt, 32, { N: 16384, r: 8, p: 1 });
  return { salt: salt.toString('base64'), hash: hash.toString('base64') };
}
function verifySecret(secret, rec) {
  if (!rec) return false;
  const h = hashSecret(secret, rec.salt).hash;
  const a = Buffer.from(h), b = Buffer.from(rec.hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function makeRecoveryKey() {
  // 20 символов без похожих (0/O, 1/I) в 4 группах: XXXXX-XXXXX-XXXXX-XXXXX
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(20);
  let s = '';
  for (let i = 0; i < 20; i++) {
    s += alphabet[bytes[i] % alphabet.length];
    if (i % 5 === 4 && i < 19) s += '-';
  }
  return s;
}

// ───────────────────────── Лимиты запросов ─────────────────────────
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const b = buckets.get(key) || { n: 0, reset: now + windowMs };
  if (now > b.reset) { b.n = 0; b.reset = now + windowMs; }
  b.n++;
  buckets.set(key, b);
  return b.n <= max;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k);
  for (const [k, s] of Object.entries(db.sessions)) if (now > s.expires) delete db.sessions[k];
}, 10 * 60 * 1000).unref();

function clientIp(req) {
  if (TRUST_PROXY) {
    const x = req.headers['x-forwarded-for'];
    if (x) return String(x).split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

// ───────────────────────── Утилиты HTTP ─────────────────────────
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function sendJson(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(body);
}
function readJson(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'Слишком большой запрос')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Некорректный JSON')); }
    });
    req.on('error', reject);
  });
}
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function setSessionCookie(token, maxAgeSec) {
  return `sid=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}` +
    (COOKIE_SECURE ? '; Secure' : '');
}

// ───────────────────────── Сессии и пользователи ─────────────────────────
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.sessions[sha(token)] = { userId, created: Date.now(), expires: Date.now() + SESSION_TTL };
  save();
  return token;
}
function getUser(req) {
  const tok = parseCookies(req).sid;
  if (!tok) return null;
  const s = db.sessions[sha(tok)];
  if (!s || Date.now() > s.expires) return null;
  return db.users[s.userId] || null;
}
function requireUser(req) {
  const u = getUser(req);
  if (!u) throw new HttpError(401, 'Войдите в аккаунт');
  return u;
}
function validUsername(name) {
  return typeof name === 'string' && /^[a-zA-Z0-9_.]{3,20}$/.test(name);
}
function validPassword(pw) {
  return typeof pw === 'string' && pw.length >= 8 && pw.length <= 200;
}
function findUserByName(name) {
  const l = String(name || '').toLowerCase();
  return Object.values(db.users).find((u) => u.nameLower === l) || null;
}
function dropSessionsOf(userId) {
  for (const [k, s] of Object.entries(db.sessions)) if (s.userId === userId) delete db.sessions[k];
}

// ───────────────────────── Представления ─────────────────────────
function publicUser(u, viewer) {
  const videos = Object.values(db.videos).filter((v) => v.userId === u.id && !v.hidden);
  return {
    id: u.id,
    username: u.name,
    bio: u.bio || '',
    created: u.created,
    followers: Object.keys(u.followers || {}).length,
    following: Object.keys(u.following || {}).length,
    videos: videos.length,
    likes: videos.reduce((a, v) => a + Object.keys(v.likes).length, 0),
    isFollowing: !!(viewer && viewer.following[u.id]),
    isMe: !!(viewer && viewer.id === u.id),
  };
}
function publicVideo(v, viewer) {
  const author = db.users[v.userId];
  return {
    id: v.id,
    url: `/media/${v.id}`,
    caption: v.caption,
    tags: v.tags,
    created: v.created,
    views: v.views,
    likes: Object.keys(v.likes).length,
    comments: v.comments.length,
    liked: !!(viewer && v.likes[viewer.id]),
    author: author
      ? { id: author.id, username: author.name, isFollowing: !!(viewer && viewer.following[author.id]), isMe: !!(viewer && viewer.id === author.id) }
      : { id: '', username: 'удалён' },
  };
}

// ───────────────────────── Рекомендации ─────────────────────────
function extractTags(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/#([\p{L}\p{N}_]{2,30})/gu)) out.add(m[1].toLowerCase());
  return [...out].slice(0, 10);
}
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function bumpInterest(user, video, delta) {
  user.interests = user.interests || {};
  user.creators = user.creators || {};
  for (const t of video.tags) {
    user.interests[t] = clamp((user.interests[t] || 0) + delta, -3, 6);
  }
  user.creators[video.userId] = clamp((user.creators[video.userId] || 0) + delta, -3, 6);
  // мягкое затухание, чтобы вкусы могли меняться
  const keys = Object.keys(user.interests);
  if (keys.length > 300) {
    keys.sort((a, b) => Math.abs(user.interests[a]) - Math.abs(user.interests[b]));
    for (const k of keys.slice(0, keys.length - 300)) delete user.interests[k];
  }
}

function scoreVideo(v, user, now) {
  const ageH = (now - v.created) / 3600e3;
  const fresh = Math.exp(-ageH / 72);                                    // свежесть: полураспад ~2 дня
  const likes = Object.keys(v.likes).length;
  const quality = (likes * 3 + v.completes * 2 + 1) / (v.views + 10);    // сглаженная «качественность»
  let s = 0.9 * fresh + 1.6 * quality;
  if (user) {
    const tagAff = v.tags.length
      ? v.tags.reduce((a, t) => a + (user.interests[t] || 0), 0) / Math.sqrt(v.tags.length)
      : 0;
    const creatorAff = (user.creators && user.creators[v.userId]) || 0;
    const follows = user.following[v.userId] ? 0.7 : 0;
    s += 0.55 * tagAff + 0.4 * creatorAff + follows;
    const seenAt = user.seen && user.seen[v.id];
    if (seenAt) s -= 3 * Math.exp(-(now - seenAt) / (6 * 3600e3)) + 0.8; // недавно смотрел → вниз
  }
  s += Math.random() * 0.45;                                              // исследование: сюрпризы
  return s;
}

function buildFeed(user, { tab = 'foryou', exclude = [], limit = 6 }) {
  const now = Date.now();
  const ex = new Set(exclude);
  let pool = Object.values(db.videos).filter((v) => !v.hidden && !ex.has(v.id));
  if (tab === 'following') {
    pool = pool.filter((v) => user && user.following[v.userId]);
    pool.sort((a, b) => b.created - a.created);
    return pool.slice(0, limit);
  }
  if (user) pool = pool.filter((v) => v.userId !== user.id);
  const scored = pool.map((v) => ({ v, s: scoreVideo(v, user, now) })).sort((a, b) => b.s - a.s);
  // разнообразие: не больше двух подряд от одного автора
  const out = [];
  const rest = [];
  for (const { v } of scored) {
    const n = out.length;
    if (n >= 2 && out[n - 1].userId === v.userId && out[n - 2].userId === v.userId) rest.push(v);
    else out.push(v);
    if (out.length >= limit) break;
  }
  return out.length ? out.slice(0, limit) : rest.slice(0, limit);
}

// ───────────────────────── Загрузка видео ─────────────────────────
function sniffVideo(head) {
  if (head.length >= 12 && head.slice(4, 8).toString('latin1') === 'ftyp') return { ext: 'mp4', mime: 'video/mp4' };
  if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) return { ext: 'webm', mime: 'video/webm' };
  return null;
}
async function handleUpload(req, res, user, url) {
  if (!rateLimit('up:' + user.id, 20, 3600e3)) throw new HttpError(429, 'Лимит загрузок: 20 в час');
  const len = Number(req.headers['content-length'] || 0);
  if (!len) throw new HttpError(411, 'Нужен Content-Length');
  if (len > MAX_UPLOAD) throw new HttpError(413, `Максимум ${MAX_UPLOAD / 1048576} МБ`);

  const id = rid(6);
  const tmp = path.join(VIDEO_DIR, id + '.part');
  const out = fs.createWriteStream(tmp);
  let received = 0; let head = Buffer.alloc(0); let tooBig = false;
  req.on('data', (c) => {
    received += c.length;
    if (head.length < 16) head = Buffer.concat([head, c]).subarray(0, 16);
    if (received > MAX_UPLOAD && !tooBig) { tooBig = true; req.destroy(new HttpError(413, 'Файл слишком большой')); }
  });
  try {
    await pipeline(req, out);
  } catch (e) {
    fs.unlink(tmp, () => {});
    throw e.status ? e : new HttpError(400, 'Загрузка прервана');
  }
  const kind = sniffVideo(head);
  if (!kind) { fs.unlink(tmp, () => {}); throw new HttpError(415, 'Нужен видеофайл MP4/MOV или WebM'); }
  const file = `${id}.${kind.ext}`;
  fs.renameSync(tmp, path.join(VIDEO_DIR, file));

  const caption = String(url.searchParams.get('caption') || '').slice(0, 300).trim();
  const video = {
    id, userId: user.id, caption, tags: extractTags(caption),
    file, mime: kind.mime, size: received, created: Date.now(),
    views: 0, completes: 0, watchMs: 0, likes: {}, comments: [], reports: {}, hidden: false,
  };
  db.videos[id] = video;
  save();
  return video;
}

// ───────────────────────── Раздача видео (Range) ─────────────────────────
function serveVideo(req, res, v) {
  const file = path.join(VIDEO_DIR, v.file);
  fs.stat(file, (err, st) => {
    if (err) { res.writeHead(404); return res.end(); }
    const size = st.size;
    const base = {
      'Content-Type': v.mime, 'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff',
    };
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!m) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
      let start = m[1] === '' ? size - Number(m[2]) : Number(m[1]);
      let end = m[1] !== '' && m[2] !== '' ? Number(m[2]) : size - 1;
      if (m[1] === '' && m[2] === '') { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
      start = Math.max(0, start); end = Math.min(end, size - 1);
      if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); }
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
    } else {
      res.writeHead(200, { ...base, 'Content-Length': size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    }
  });
}

// ───────────────────────── Статика ─────────────────────────
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};
function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  let file;
  try { file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(rel))); } catch { res.writeHead(400); return res.end(); }
  if (path.dirname(file) !== PUBLIC_DIR || !STATIC_FILES.has(path.basename(file))) {
    if (path.extname(rel)) { res.writeHead(404); return res.end('Not found'); }
    file = path.join(PUBLIC_DIR, 'index.html');
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      // SPA: неизвестные пути без расширения → index.html
      if (!path.extname(rel)) return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, b2) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] }); res.end(b2);
      });
      res.writeHead(404); return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(buf);
  });
}

// ───────────────────────── API ─────────────────────────
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;
  const ip = clientIp(req);

  // защита от CSRF: Origin обязан совпадать с Host
  if (m !== 'GET' && m !== 'HEAD') {
    const origin = req.headers.origin;
    if (origin) {
      let ok = false;
      try { ok = new URL(origin).host === req.headers.host; } catch {}
      if (!ok) throw new HttpError(403, 'Запрещённый источник запроса');
    }
  }

  // ── аккаунты ──
  if (p === '/api/register' && m === 'POST') {
    if (!rateLimit('reg:' + ip, 5, 3600e3)) throw new HttpError(429, 'Слишком много регистраций, попробуйте позже');
    const { username, password } = await readJson(req);
    if (!validUsername(username)) throw new HttpError(400, 'Логин: 3–20 символов, латиница, цифры, _ и .');
    if (!validPassword(password)) throw new HttpError(400, 'Пароль: минимум 8 символов');
    if (findUserByName(username)) throw new HttpError(409, 'Этот логин занят');
    const id = rid(6);
    const recoveryKey = makeRecoveryKey();
    db.users[id] = {
      id, name: username, nameLower: username.toLowerCase(), bio: '',
      pass: hashSecret(password), recovery: hashSecret(recoveryKey.replace(/-/g, '')),
      created: Date.now(), following: {}, followers: {}, interests: {}, creators: {}, seen: {},
    };
    const token = createSession(id);
    save();
    return sendJson(res, 200, { user: publicUser(db.users[id], db.users[id]), recoveryKey },
      { 'Set-Cookie': setSessionCookie(token, SESSION_TTL / 1000) });
  }

  if (p === '/api/login' && m === 'POST') {
    if (!rateLimit('login:' + ip, 15, 600e3)) throw new HttpError(429, 'Слишком много попыток входа');
    const { username, password } = await readJson(req);
    const u = findUserByName(username);
    // одинаковое время ответа и сообщение — не выдаём, существует ли логин
    const ok = u ? verifySecret(String(password || ''), u.pass) : (hashSecret('x'), false);
    if (!ok) throw new HttpError(401, 'Неверный логин или пароль');
    const token = createSession(u.id);
    return sendJson(res, 200, { user: publicUser(u, u) }, { 'Set-Cookie': setSessionCookie(token, SESSION_TTL / 1000) });
  }

  if (p === '/api/recover' && m === 'POST') {
    if (!rateLimit('rec:' + ip, 8, 3600e3)) throw new HttpError(429, 'Слишком много попыток');
    const { username, recoveryKey, newPassword } = await readJson(req);
    if (!validPassword(newPassword)) throw new HttpError(400, 'Пароль: минимум 8 символов');
    const u = findUserByName(username);
    const key = String(recoveryKey || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const ok = u ? verifySecret(key, u.recovery) : (hashSecret('x'), false);
    if (!ok) throw new HttpError(401, 'Неверный логин или ключ восстановления');
    const newKey = makeRecoveryKey();
    u.pass = hashSecret(newPassword);
    u.recovery = hashSecret(newKey.replace(/-/g, ''));
    dropSessionsOf(u.id);
    const token = createSession(u.id);
    save();
    return sendJson(res, 200, { user: publicUser(u, u), recoveryKey: newKey },
      { 'Set-Cookie': setSessionCookie(token, SESSION_TTL / 1000) });
  }

  if (p === '/api/logout' && m === 'POST') {
    const tok = parseCookies(req).sid;
    if (tok) { delete db.sessions[sha(tok)]; save(); }
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': setSessionCookie('', 0) });
  }

  if (p === '/api/me' && m === 'GET') {
    const u = getUser(req);
    return sendJson(res, 200, { user: u ? publicUser(u, u) : null });
  }

  if (p === '/api/profile' && m === 'POST') {
    const u = requireUser(req);
    const { bio } = await readJson(req);
    u.bio = String(bio || '').slice(0, 150);
    save();
    return sendJson(res, 200, { user: publicUser(u, u) });
  }

  if (p === '/api/password' && m === 'POST') {
    const u = requireUser(req);
    const { password, newPassword } = await readJson(req);
    if (!rateLimit('pw:' + u.id, 10, 3600e3)) throw new HttpError(429, 'Слишком много попыток');
    if (!verifySecret(String(password || ''), u.pass)) throw new HttpError(401, 'Неверный текущий пароль');
    if (!validPassword(newPassword)) throw new HttpError(400, 'Пароль: минимум 8 символов');
    u.pass = hashSecret(newPassword);
    const cur = parseCookies(req).sid;
    for (const [k, s] of Object.entries(db.sessions)) if (s.userId === u.id && k !== sha(cur || '')) delete db.sessions[k];
    save();
    return sendJson(res, 200, { ok: true });
  }

  if (p === '/api/account/delete' && m === 'POST') {
    const u = requireUser(req);
    const { password } = await readJson(req);
    if (!verifySecret(String(password || ''), u.pass)) throw new HttpError(401, 'Неверный пароль');
    for (const v of Object.values(db.videos)) {
      if (v.userId === u.id) { fs.unlink(path.join(VIDEO_DIR, v.file), () => {}); delete db.videos[v.id]; }
      else {
        delete v.likes[u.id];
        v.comments = v.comments.filter((c) => c.userId !== u.id);
      }
    }
    for (const o of Object.values(db.users)) { delete o.following[u.id]; delete o.followers[u.id]; }
    dropSessionsOf(u.id);
    delete db.users[u.id];
    save();
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': setSessionCookie('', 0) });
  }

  // ── лента ──
  if (p === '/api/feed' && m === 'POST') {
    const u = getUser(req);
    const { tab, exclude } = await readJson(req);
    const list = buildFeed(u, { tab, exclude: Array.isArray(exclude) ? exclude.slice(-300) : [] });
    return sendJson(res, 200, { videos: list.map((v) => publicVideo(v, u)) });
  }

  if (p === '/api/event' && m === 'POST') {
    const u = getUser(req);
    const { videoId, watchMs, durationMs } = await readJson(req);
    const v = db.videos[videoId];
    if (!v) throw new HttpError(404, 'Видео не найдено');
    const w = clamp(Number(watchMs) || 0, 0, 3600e3);
    const d = clamp(Number(durationMs) || 0, 0, 3600e3);
    if (w < 800) { // мгновенный скролл — это сигнал «не интересно»
      if (u && w >= 0) { bumpInterest(u, v, -0.15); u.seen[v.id] = Date.now(); save(); }
      return sendJson(res, 200, { ok: true });
    }
    v.views++; v.watchMs += w;
    const ratio = d ? Math.min(1, w / d) : 0.5;
    if (ratio >= 0.85) v.completes++;
    if (u) {
      bumpInterest(u, v, (ratio - 0.4) * 0.6);
      u.seen[v.id] = Date.now();
      const keys = Object.keys(u.seen);
      if (keys.length > 500) { keys.sort((a, b) => u.seen[a] - u.seen[b]); for (const k of keys.slice(0, 100)) delete u.seen[k]; }
    }
    save();
    return sendJson(res, 200, { ok: true });
  }

  // ── загрузка ──
  if (p === '/api/upload' && m === 'POST') {
    const u = requireUser(req);
    const v = await handleUpload(req, res, u, url);
    return sendJson(res, 200, { video: publicVideo(v, u) });
  }

  let mm;
  if ((mm = /^\/api\/video\/([\w-]+)$/.exec(p)) && m === 'GET') {
    const v = db.videos[mm[1]];
    if (!v || v.hidden) throw new HttpError(404, 'Видео не найдено');
    return sendJson(res, 200, { video: publicVideo(v, getUser(req)) });
  }
  if ((mm = /^\/api\/video\/([\w-]+)\/delete$/.exec(p)) && m === 'POST') {
    const u = requireUser(req);
    const v = db.videos[mm[1]];
    if (!v || v.userId !== u.id) throw new HttpError(404, 'Видео не найдено');
    fs.unlink(path.join(VIDEO_DIR, v.file), () => {});
    delete db.videos[v.id];
    save();
    return sendJson(res, 200, { ok: true });
  }
  if ((mm = /^\/api\/video\/([\w-]+)\/like$/.exec(p)) && m === 'POST') {
    const u = requireUser(req);
    const v = db.videos[mm[1]];
    if (!v || v.hidden) throw new HttpError(404, 'Видео не найдено');
    const { on } = await readJson(req);
    const want = on === undefined ? !v.likes[u.id] : !!on;
    if (want && !v.likes[u.id]) { v.likes[u.id] = 1; bumpInterest(u, v, 1.2); }
    else if (!want && v.likes[u.id]) { delete v.likes[u.id]; bumpInterest(u, v, -1.2); }
    save();
    return sendJson(res, 200, { liked: !!v.likes[u.id], likes: Object.keys(v.likes).length });
  }
  if ((mm = /^\/api\/video\/([\w-]+)\/comments$/.exec(p))) {
    const v = db.videos[mm[1]];
    if (!v || v.hidden) throw new HttpError(404, 'Видео не найдено');
    if (m === 'GET') {
      const list = v.comments.slice(-200).map((c) => ({
        id: c.id, text: c.text, created: c.created,
        username: db.users[c.userId] ? db.users[c.userId].name : 'удалён',
      }));
      return sendJson(res, 200, { comments: list });
    }
    if (m === 'POST') {
      const u = requireUser(req);
      if (!rateLimit('cm:' + u.id, 30, 600e3)) throw new HttpError(429, 'Слишком часто комментируете');
      const { text } = await readJson(req);
      const t = String(text || '').trim().slice(0, 300);
      if (!t) throw new HttpError(400, 'Пустой комментарий');
      const c = { id: rid(5), userId: u.id, text: t, created: Date.now() };
      v.comments.push(c);
      save();
      return sendJson(res, 200, { comment: { id: c.id, text: c.text, created: c.created, username: u.name }, count: v.comments.length });
    }
  }
  if ((mm = /^\/api\/video\/([\w-]+)\/report$/.exec(p)) && m === 'POST') {
    const u = requireUser(req);
    const v = db.videos[mm[1]];
    if (!v) throw new HttpError(404, 'Видео не найдено');
    v.reports[u.id] = 1;
    if (Object.keys(v.reports).length >= REPORTS_TO_HIDE) v.hidden = true;
    save();
    return sendJson(res, 200, { ok: true });
  }

  // ── люди ──
  if ((mm = /^\/api\/user\/([\w.]+)$/.exec(p)) && m === 'GET') {
    const viewer = getUser(req);
    const u = findUserByName(mm[1]);
    if (!u) throw new HttpError(404, 'Пользователь не найден');
    const vids = Object.values(db.videos).filter((v) => v.userId === u.id && !v.hidden).sort((a, b) => b.created - a.created);
    return sendJson(res, 200, { user: publicUser(u, viewer), videos: vids.map((v) => publicVideo(v, viewer)) });
  }
  if ((mm = /^\/api\/user\/([\w.]+)\/follow$/.exec(p)) && m === 'POST') {
    const me = requireUser(req);
    const u = findUserByName(mm[1]);
    if (!u || u.id === me.id) throw new HttpError(400, 'Нельзя подписаться');
    const { on } = await readJson(req);
    const want = on === undefined ? !me.following[u.id] : !!on;
    if (want) { me.following[u.id] = 1; u.followers[me.id] = 1; }
    else { delete me.following[u.id]; delete u.followers[me.id]; }
    save();
    return sendJson(res, 200, { following: want, followers: Object.keys(u.followers).length });
  }

  if (p === '/api/search' && m === 'GET') {
    const viewer = getUser(req);
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase().replace(/^#/, '').slice(0, 40);
    if (!q) return sendJson(res, 200, { users: [], videos: [], tags: [] });
    const users = Object.values(db.users).filter((u) => u.nameLower.includes(q)).slice(0, 10).map((u) => publicUser(u, viewer));
    const videos = Object.values(db.videos)
      .filter((v) => !v.hidden && (v.tags.some((t) => t.includes(q)) || v.caption.toLowerCase().includes(q)))
      .sort((a, b) => Object.keys(b.likes).length - Object.keys(a.likes).length || b.created - a.created)
      .slice(0, 30).map((v) => publicVideo(v, viewer));
    return sendJson(res, 200, { users, videos });
  }

  if (p === '/api/trending' && m === 'GET') {
    const counts = {};
    const now = Date.now();
    for (const v of Object.values(db.videos)) {
      if (v.hidden) continue;
      const w = 1 + Object.keys(v.likes).length + v.views * 0.2;
      for (const t of v.tags) counts[t] = (counts[t] || 0) + w * Math.exp(-(now - v.created) / (7 * 86400e3));
    }
    const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
    return sendJson(res, 200, { tags });
  }

  throw new HttpError(404, 'Не найдено');
}

// ───────────────────────── Сервер ─────────────────────────
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy',
    "default-src 'self'; media-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  try {
    const url = new URL(req.url, 'http://x');
    const mediaM = /^\/media\/([\w-]+)$/.exec(url.pathname);
    if (mediaM && (req.method === 'GET' || req.method === 'HEAD')) {
      const v = db.videos[mediaM[1]];
      if (!v || v.hidden) { res.writeHead(404); return res.end(); }
      return serveVideo(req, res, v);
    }
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    if (res.headersSent) return res.destroy();
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.message });
    console.error(e);
    return sendJson(res, 500, { error: 'Внутренняя ошибка сервера' });
  }
});
server.requestTimeout = 0;           // большие загрузки
server.headersTimeout = 20000;

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`ClipBox запущен: http://localhost:${PORT}  (данные: ${DATA_DIR})`);
    const lan = [];
    for (const list of Object.values(require('node:os').networkInterfaces()))
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) lan.push(a.address);
    if (lan.length) {
      console.log('\nОткрыть на iPhone (телефон и компьютер в одной Wi‑Fi сети):');
      for (const ip of lan) console.log(`  http://${ip}:${PORT}`);
      console.log('В Safari: «Поделиться» → «На экран “Домой”» — приложение встанет на главный экран.');
      console.log('Из интернета: cloudflared tunnel --url http://localhost:' + PORT + '  (даёт https-ссылку)\n');
    }
  });
}
module.exports = { server, db, saveNow };
