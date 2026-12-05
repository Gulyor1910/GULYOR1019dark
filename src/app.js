const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { URL } = require('node:url');

const { createDatabase } = require('./db');
const { seedDatabase, syncExpandedCatalog, syncTenDiversifiedUniversities, syncFullCatalog } = require('./seed');
const { getAuthenticatedUser } = require('./auth');
const { sendJson, serveStaticFile, getClientIp, SseHub } = require('./httpHelpers');
const { config } = require('./config');

const { handleAuthRoutes } = require('./routes/authRoutes');
const { handlePublicRoutes } = require('./routes/publicRoutes');
const { handleUserRoutes } = require('./routes/userRoutes');
const { handleMentorRoutes } = require('./routes/mentorRoutes');
const { handleChatRoutes } = require('./routes/chatRoutes');
const { handleAdminRoutes } = require('./routes/adminRoutes');
const { handleAiRoutes } = require('./routes/aiRoutes');
const { handleTelegramRoutes } = require('./routes/telegramRoutes');

function createApp({ dbPath = path.join(__dirname, '..', 'data', 'edupath.db'), seed = true, fetchImpl, aiConfig, sendMailImpl } = {}) {
  const db = createDatabase(dbPath);
  if (seed) {
    seedDatabase(db);
    syncExpandedCatalog(db);
    syncTenDiversifiedUniversities(db);
    syncFullCatalog(db);
  }

  const sseHub = new SseHub();
  const apiRateBuckets = new Map();
  const publicDir = path.join(__dirname, '..', 'public');
  const indexHtmlPath = path.join(publicDir, 'index.html');
  const allowedOrigins = new Set([config.APP_BASE_URL, ...config.ALLOWED_ORIGINS.split(',')]
    .map((value) => {
      try {
        const parsed = new URL(value.trim());
        return ['https:', 'http:'].includes(parsed.protocol) ? parsed.origin : '';
      } catch {
        return '';
      }
    })
    .filter(Boolean));

  const requestHandler = async (req, res) => {
    try {
      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(url.pathname);

      const setHeader = (name, value) => {
        if (typeof res.setHeader === 'function') res.setHeader(name, value);
      };
      setHeader('X-Content-Type-Options', 'nosniff');
      setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      setHeader('X-Frame-Options', 'DENY');
      const origin = req.headers.origin;
      if (origin && !allowedOrigins.has(origin)) return sendJson(res, 403, { error: 'Bu manbadan so‘rovga ruxsat berilmagan.' });
      if (origin) {
        setHeader('Access-Control-Allow-Origin', origin);
        setHeader('Vary', 'Origin');
        setHeader('Access-Control-Allow-Credentials', 'true');
      }
      if (req.method === 'OPTIONS' && pathname.startsWith('/api/')) {
        res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-EduPath-Bot-Secret' });
        return res.end();
      }

      if (pathname.startsWith('/api/')) {
        const ip = getClientIp(req, config.TRUST_PROXY);
        const now = Date.now();
        let bucket = apiRateBuckets.get(ip);
        if (!bucket || now > bucket.resetAt) {
          bucket = { count: 0, resetAt: now + 15 * 60 * 1000 };
          apiRateBuckets.set(ip, bucket);
        }
        if (++bucket.count > 300) {
          setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
          return sendJson(res, 429, { error: 'So‘rovlar limiti oshdi. Birozdan keyin qayta urinib ko‘ring.' });
        }
        const currentUser = getAuthenticatedUser(db, req);

        const handlers = [
          () => handleTelegramRoutes(req, res, pathname, url, db, currentUser, sseHub),
          () => handleAuthRoutes(req, res, pathname, url, db, currentUser, { sendMailImpl }),
          () => handlePublicRoutes(req, res, pathname, url, db, currentUser),
          () => handleUserRoutes(req, res, pathname, url, db, currentUser),
          () => handleMentorRoutes(req, res, pathname, url, db, currentUser, sseHub),
          () => handleChatRoutes(req, res, pathname, url, db, currentUser, sseHub),
          () => handleAdminRoutes(req, res, pathname, url, db, currentUser, sseHub),
          () => handleAiRoutes(req, res, pathname, url, db, currentUser, { fetchImpl, aiConfig }),
        ];

        for (const fn of handlers) {
          const handled = await fn();
          if (handled !== false) return;
        }

        return sendJson(res, 404, { error: 'So‘ralgan API manzili topilmadi.' });
      }

      // Statik fayllar (/assets/..., /styles/..., /js/...)
      if (pathname !== '/' && serveStaticFile(publicDir, pathname.slice(1), res)) {
        return;
      }

      // SPA fallback: barcha frontend marshrutlar index.html ga yo'naltiriladi
      if (fs.existsSync(indexHtmlPath)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexHtmlPath).pipe(res);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Sahifa topilmadi');
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(res, status, {
        error: status === 500 ? 'Serverda ichki xatolik yuz berdi.' : err.message,
      });
    }
  };

  const server = http.createServer(requestHandler);

  return { server, requestHandler, db, sseHub };
}

module.exports = { createApp };
