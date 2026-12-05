const crypto = require('node:crypto');

const SESSION_COOKIE = 'edupath_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 kun
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 soat

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function validateEmail(email) {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 160;
}

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Parol kamida bitta harf va bitta raqamni o‘z ichiga olishi kerak.';
  }
  return null;
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  db.prepare(`
    INSERT INTO sessions (user_id, token, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(userId, token, expiresAt, now.toISOString());
  return { token, expiresAt };
}

function buildSessionCookie(token, maxAgeSec = Math.floor(SESSION_TTL_MS / 1000)) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

function clearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

function getAuthenticatedUser(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const row = db.prepare(`
    SELECT s.id AS session_id, s.expires_at,
           u.id, u.email, u.full_name, u.role, u.account_type_requested,
           u.email_verified, u.is_restricted, u.restriction_reason, u.is_demo, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  const mentorApp = db.prepare(`
    SELECT id, status, admin_note, admitted_university, admitted_major, updated_at
    FROM mentor_applications WHERE user_id = ?
  `).get(row.id);

  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role,
    account_type_requested: row.account_type_requested,
    email_verified: Boolean(row.email_verified),
    is_restricted: Boolean(row.is_restricted),
    restriction_reason: row.restriction_reason || '',
    is_demo: Boolean(row.is_demo),
    created_at: row.created_at,
    mentor_application: mentorApp || null,
    is_approved_mentor: row.role === 'mentor' && mentorApp?.status === 'approved',
    session_token: token,
  };
}

function createAuthToken(db, userId, type) {
  const token = crypto.randomBytes(24).toString('hex');
  const code = String(crypto.randomInt(100000, 999999));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS).toISOString();
  db.prepare(`
    INSERT INTO auth_tokens (user_id, token, code, type, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, token, code, type, expiresAt, now.toISOString());
  return { token, code };
}

function recordDemoEmail(db, { recipientEmail, subject, body, actionUrl, tokenType }) {
  db.prepare(`
    INSERT INTO demo_emails (recipient_email, subject, body, action_url, token_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(recipientEmail, subject, body, actionUrl, tokenType, new Date().toISOString());
}

module.exports = {
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
  validateEmail,
  validatePassword,
  parseCookies,
  createSession,
  buildSessionCookie,
  clearSessionCookie,
  getAuthenticatedUser,
  createAuthToken,
  recordDemoEmail,
};
