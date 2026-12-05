const fs = require('node:fs');
const path = require('node:path');

function loadEnvFileIfExists(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFileIfExists(path.join(__dirname, '..', '.env'));

const config = {
  PORT: Number(process.env.PORT) || 3000,
  TRUST_PROXY: String(process.env.TRUST_PROXY || 'false').toLowerCase() === 'true',
  DB_PATH: process.env.EDUPATH_DB || path.join(__dirname, '..', 'data', 'edupath.db'),
  APP_BASE_URL: (process.env.APP_BASE_URL || '').trim(),
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || '').trim(),
  GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
  GEMINI_MODEL: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  GEMINI_API_BASE: 'https://generativelanguage.googleapis.com/v1beta',
  TELEGRAM_BOT_TOKEN: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
  TELEGRAM_BOT_USERNAME: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim(),
  TELEGRAM_WEBHOOK_SECRET: (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim(),
  BOT_INTERNAL_SECRET: (process.env.BOT_INTERNAL_SECRET || '').trim(),
  // Email yuborish sozlamalari (Resend API yoki SMTP)
  RESEND_API_KEY: (process.env.RESEND_API_KEY || '').trim(),
  EMAIL_FROM: (process.env.EMAIL_FROM || process.env.SMTP_FROM || '').trim(),
  SMTP_HOST: (process.env.SMTP_HOST || '').trim(),
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_SECURE: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  SMTP_USER: (process.env.SMTP_USER || '').trim(),
  SMTP_PASS: (process.env.SMTP_PASS || '').trim(),
};

module.exports = { config, loadEnvFileIfExists };
