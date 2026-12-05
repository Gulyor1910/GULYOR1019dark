const { config } = require('../src/config');
const commands = require('./commands');

async function main() {
  const webhookUrl = (process.env.TELEGRAM_WEBHOOK_URL || '').trim();
  if (!config.TELEGRAM_BOT_TOKEN || !config.TELEGRAM_WEBHOOK_SECRET || !webhookUrl.startsWith('https://')) {
    throw new Error('TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET va HTTPS TELEGRAM_WEBHOOK_URL kerak.');
  }
  const response = await fetch(`https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/setWebhook`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: webhookUrl, secret_token: config.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'] }),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error(result.description || 'Telegram webhook sozlanmadi.');
  const commandsResponse = await fetch(`https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/setMyCommands`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commands }),
  });
  const commandsResult = await commandsResponse.json();
  if (!commandsResponse.ok || !commandsResult.ok) throw new Error(commandsResult.description || 'Telegram bot buyruqlari sozlanmadi.');
  console.log('Telegram webhook muvaffaqiyatli sozlandi.');
  console.log('BotFather menyusidagi buyruqlar yangilandi.');
}
main().catch((err) => { console.error(err.message); process.exitCode = 1; });
