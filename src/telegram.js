const { config } = require('./config');

async function sendTelegramNotification(db, userId, text) {
  if (!config.TELEGRAM_BOT_TOKEN || !userId) return;
  const row = db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(userId);
  if (!row?.telegram_id) return;
  try {
    await fetch(`https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: row.telegram_id, text: String(text).slice(0, 3500) }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn('Telegram notification failed:', err.message);
  }
}

module.exports = { sendTelegramNotification };
