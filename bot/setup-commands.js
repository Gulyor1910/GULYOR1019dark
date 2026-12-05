const { config } = require('../src/config');
const commands = require('./commands');

async function main() {
  if (!config.TELEGRAM_BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan.');
  const baseUrl = `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}`;
  const response = await fetch(`${baseUrl}/setMyCommands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ commands }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.description || 'Bot buyruqlari o‘rnatilmadi.');

  const verification = await fetch(`${baseUrl}/getMyCommands`, { signal: AbortSignal.timeout(20000) });
  const current = await verification.json().catch(() => ({}));
  const expected = commands.map((item) => item.command).join(',');
  const actual = (current.result || []).map((item) => item.command).join(',');
  if (!verification.ok || !current.ok || actual !== expected) throw new Error('Bot buyruqlari qayta o‘qilganda mos kelmadi.');
  console.log(`Telegram buyruqlari o‘rnatildi va tekshirildi: ${actual}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
