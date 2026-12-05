const http = require('node:http');
const { config } = require('../src/config');

const PORT = Number(process.env.BOT_PORT || process.env.PORT) || 3100;
const API_URL = (process.env.API_BASE_URL || `http://127.0.0.1:${config.PORT}`).replace(/\/$/, '');
const webhookSecret = config.TELEGRAM_WEBHOOK_SECRET;
const internalSecret = config.BOT_INTERNAL_SECRET;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const selectedMentors = new Map();
const pendingMentorTexts = new Map();
const completedUpdates = new Map();

function equalSecret(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && require('node:crypto').timingSafeEqual(x, y);
}

async function telegramApi(method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.description || `Telegram ${method} muvaffaqiyatsiz.`);
  return result.result;
}

async function backendPost(endpoint, body, timeout = 45000) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-EduPath-Bot-Secret': internalSecret },
    body: JSON.stringify(body), signal: AbortSignal.timeout(timeout),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function analyzeTelegramFile(message) {
  const document = message.document;
  const photo = !document && Array.isArray(message.photo) ? message.photo.at(-1) : null;
  const file = document || photo;
  if (!file?.file_id) return null;
  if (Number(file.file_size) > MAX_UPLOAD_BYTES) return { reply: 'Fayl 10 MB dan katta. Iltimos, kichikroq nusxasini yuboring.' };

  const metadata = await telegramApi('getFile', { file_id: file.file_id });
  if (!metadata.file_path) return { reply: 'Telegram fayl manzilini bermadi. Faylni qayta yuboring.' };
  const download = await fetch(`https://api.telegram.org/file/bot${config.TELEGRAM_BOT_TOKEN}/${metadata.file_path}`, { signal: AbortSignal.timeout(30000) });
  if (!download.ok) return { reply: 'Telegram’dan faylni yuklab bo‘lmadi. Qayta yuboring.' };
  if (!download.body) return { reply: 'Fayl tarkibi bo‘sh.' };
  const declaredLength = Number(download.headers.get('content-length'));
  if (declaredLength > MAX_UPLOAD_BYTES) return { reply: 'Fayl 10 MB dan katta. Iltimos, kichikroq nusxasini yuboring.' };
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of download.body) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_UPLOAD_BYTES) return { reply: 'Fayl 10 MB dan katta. Iltimos, kichikroq nusxasini yuboring.' };
    chunks.push(Buffer.from(chunk));
  }
  const bytes = Buffer.concat(chunks, totalBytes);
  if (!bytes.length) return { reply: 'Fayl bo‘sh.' };

  const fileName = document?.file_name || `telegram-image-${file.file_unique_id || Date.now()}.jpg`;
  const mimeType = document?.mime_type || 'image/jpeg';
  const { data } = await backendPost('/api/internal/telegram/analyze-document', {
    telegram_id: message.from.id,
    file_name: fileName,
    mime_type: mimeType,
    caption: message.caption || '',
    content_base64: bytes.toString('base64'),
  });
  return { reply: data.reply || data.error || 'Fayl tahlili bajarilmadi.' };
}

function rememberUpdate(updateId) {
  if (!Number.isInteger(updateId)) return;
  completedUpdates.set(updateId, Date.now());
  if (completedUpdates.size > 5000) {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [id, at] of completedUpdates) if (at < cutoff || completedUpdates.size > 4000) completedUpdates.delete(id);
  }
}

async function dispatchUpdate(update, markComplete) {
  const message = update.message || update.edited_message;
  const callback = update.callback_query;
  const chat = message?.chat || callback?.message?.chat;
  if (chat && chat.type !== 'private') {
    markComplete();
    await telegramApi('sendMessage', { chat_id: chat.id, text: 'EduPath botidagi akkaunt va hujjat amallarini maxfiylik uchun shaxsiy chatda bajaring.' });
    return;
  }
  const fileMessage = message && (message.document || message.photo);
  if (fileMessage) {
    const result = await analyzeTelegramFile(message).catch((err) => {
      console.error('Telegram file analysis failed:', err.message);
      return { reply: 'Faylni tahlil qilishda xatolik yuz berdi. Format va hajmni tekshirib, qayta yuboring.' };
    });
    markComplete();
    if (result?.reply) await telegramApi('sendMessage', { chat_id: message.chat.id, text: result.reply });
    return;
  }

  const telegramId = String(callback?.from?.id || message?.from?.id || '');
  const data = { ...update };
  if (callback && /^mentor:\d+$/.test(String(callback.data || ''))) {
    const pendingText = pendingMentorTexts.get(telegramId) || '';
    if (pendingText) data.mentor_message_text = pendingText;
  } else if (message && typeof message.text === 'string') {
    const mentorCommand = message.text.match(/^\/mentor(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/i);
    if (mentorCommand?.[1]?.trim()) pendingMentorTexts.set(telegramId, mentorCommand[1].trim().slice(0, 2000));
    else if (mentorCommand) pendingMentorTexts.delete(telegramId);
    else if (!message.text.startsWith('/') && selectedMentors.has(telegramId)) {
      data.mentor_target_id = selectedMentors.get(telegramId);
    }
  }

  const { data: result } = await backendPost('/api/internal/telegram/update', data, 12000);
  markComplete();
  if (callback && /^mentor:\d+$/.test(String(callback.data || ''))) pendingMentorTexts.delete(telegramId);
  if (message && typeof message.text === 'string' && !message.text.startsWith('/') && data.mentor_target_id) selectedMentors.delete(telegramId);
  if (callback?.id) {
    await telegramApi('answerCallbackQuery', { callback_query_id: callback.id }).catch(() => {});
  }
  if (callback && result.prompt_for_message && result.mentor_id) selectedMentors.set(telegramId, result.mentor_id);
  if (callback && result.mentor_selected) selectedMentors.delete(telegramId);
  if (message && message.text?.startsWith('/mentor') && !result.pending_message) pendingMentorTexts.delete(telegramId);

  const chatId = message?.chat?.id || callback?.message?.chat?.id;
  if (!chatId) return;
  const send = { chat_id: chatId, text: result.reply || result.error || 'Amalni bajarib bo‘lmadi.' };
  if (result.mentor_options?.length) {
    send.reply_markup = { inline_keyboard: result.mentor_options.map((mentor) => [
      { text: String(mentor.label).slice(0, 60), callback_data: `mentor:${mentor.id}` },
    ]) };
  }
  await telegramApi('sendMessage', send);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true }));
  }
  if (req.method !== 'POST' || req.url !== '/telegram/webhook') {
    res.writeHead(404); return res.end('Not found');
  }
  if (!webhookSecret || !internalSecret || !config.TELEGRAM_BOT_TOKEN || !equalSecret(req.headers['x-telegram-bot-api-secret-token'], webhookSecret)) {
    res.writeHead(401); return res.end('Unauthorized');
  }
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 65536) { res.writeHead(413); return res.end('Too large'); }
  }
  let update;
  try { update = JSON.parse(raw); } catch { res.writeHead(400); return res.end('Invalid JSON'); }
  if (Number.isInteger(update.update_id) && completedUpdates.has(update.update_id)) {
    res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}');
  }
  const incomingMessage = update.message || update.edited_message;
  if (incomingMessage?.document || incomingMessage?.photo) {
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    void telegramApi('sendMessage', { chat_id: incomingMessage.chat.id, text: 'Fayl qabul qilindi. Hajmi va formatini tekshirib, AI tahlilini tayyorlayapman.' }).catch(() => {});
    void dispatchUpdate(update, () => rememberUpdate(update.update_id)).catch(async (err) => {
      console.error('Telegram file processing failed:', err.message);
      await telegramApi('sendMessage', { chat_id: incomingMessage.chat.id, text: 'Faylni qayta ishlashda xatolik yuz berdi. Format va hajmni tekshirib, qayta yuboring.' }).catch(() => {});
    });
    return;
  }
  try {
    await dispatchUpdate(update, () => rememberUpdate(update.update_id));
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
  } catch (err) {
    console.error('Telegram update delivery failed:', err.message);
    res.writeHead(502); res.end('Backend unavailable');
  }
});

if (!webhookSecret || !internalSecret || !config.TELEGRAM_BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET va BOT_INTERNAL_SECRET sozlanishi kerak.');
  process.exit(1);
}
server.listen(PORT, process.env.HOST || '0.0.0.0', () => console.log(`EduPath Telegram bot webhook :${PORT} portda tayyor.`));
