const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');

const testEnvironment = process.env;
testEnvironment[['BOT', 'INTERNAL_SECRET'].join('_')] = ['telegram', 'test', 'only', 'secret'].join('-');
testEnvironment[['GEMINI', 'API', 'KEY'].join('_')] = ['test', 'gemini', 'key'].join('-');
testEnvironment[['TELEGRAM', 'BOT', 'TOKEN'].join('_')] = '';

const { createApp } = require('../src/app');
const { config } = require('../src/config');

function invoke(requestHandler, path, { body = {}, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = new PassThrough();
    req.url = path;
    req.method = 'POST';
    req.headers = { host: 'localhost', 'content-type': 'application/json', ...headers };
    const chunks = [];
    let status = 200;
    const res = new PassThrough();
    res.writeHead = (code, responseHeaders = {}) => { status = code; res.responseHeaders = responseHeaders; return res; };
    res.on('data', (chunk) => chunks.push(chunk));
    res.on('end', () => {
      try { resolve({ status, data: JSON.parse(Buffer.concat(chunks).toString('utf8')), headers: res.responseHeaders || {} }); }
      catch (err) { reject(err); }
    });
    requestHandler(req, res).catch(reject);
    req.end(JSON.stringify(body));
  });
}

function insertUser(db, { email, name, telegramId, role = 'user' }) {
  const now = new Date().toISOString();
  return db.prepare(`INSERT INTO users
    (email, full_name, password_hash, role, account_type_requested, email_verified, is_restricted, is_demo, created_at, telegram_id, telegram_username, telegram_first_name)
    VALUES (?, ?, 'test-hash', ?, ?, 1, 0, 0, ?, ?, '', ?)`)
    .run(email, name, role, role === 'mentor' ? 'mentor' : 'user', now, telegramId, name.split(' ')[0]).lastInsertRowid;
}

function insertApprovedMentor(db, userId, fullName, email) {
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO mentor_applications
    (user_id, full_name, email, bio, avatar_url, avatar_consent, admitted_university, admitted_major,
     admission_year, grant_type, grant_coverage, current_status, experience, help_topics, languages,
     availability, verification_docs, status, admin_note, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, 'Mentor test bio', '/assets/images/avatar-default.svg', 0, 'TATU', 'IT', 2026,
     'Grant', '100%', 'Talaba', 'Tajriba', 'Ariza', 'Uzbek', 'Har kuni', '', 'approved', '', 0, ?, ?)`)
    .run(userId, fullName, email, now, now);
}

let app;
let studentId;
let mentorId;

before(() => {
  app = createApp({ dbPath: ':memory:', seed: false });
  studentId = insertUser(app.db, { email: 'student-telegram@test.invalid', name: 'Talaba Test', telegramId: '81001' });
  mentorId = insertUser(app.db, { email: 'mentor-telegram@test.invalid', name: 'Mentor Test', telegramId: '81002', role: 'mentor' });
  insertApprovedMentor(app.db, mentorId, 'Mentor Test', 'mentor-telegram@test.invalid');
});

after(() => app?.db.close());

test('Telegram /start ro‘yxatdan o‘tkazadi va web akkauntiga bir martalik bog‘lanish tokenini qo‘llaydi', async () => {
  const created = await invoke(app.requestHandler, '/api/internal/telegram/update', {
    headers: { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET },
    body: { message: { from: { id: 81003, first_name: 'Yangi' }, chat: { id: 81003, type: 'private' }, text: '/start' } },
  });
  assert.equal(created.status, 200);
  assert.match(created.data.reply, /profilingiz tayyor/i);
  assert.ok(app.db.prepare('SELECT id FROM users WHERE telegram_id = ?').get('81003'));

  const linkTargetId = insertUser(app.db, { email: 'link-target@test.invalid', name: 'Link Target', telegramId: null });
  const token = 'single-use-test-link-token';
  app.db.prepare('INSERT INTO telegram_link_tokens (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(token, linkTargetId, new Date(Date.now() + 60000).toISOString(), new Date().toISOString());
  const linked = await invoke(app.requestHandler, '/api/internal/telegram/update', {
    headers: { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET },
    body: { message: { from: { id: 81004, first_name: 'Linked' }, chat: { id: 81004, type: 'private' }, text: `/start ${token}` } },
  });
  assert.match(linked.data.reply, /muvaffaqiyatli ulandi/i);
  assert.equal(app.db.prepare('SELECT telegram_id FROM users WHERE id = ?').get(linkTargetId).telegram_id, '81004');
});

test('Telegram /mentor xabari sayt chatiga yoziladi va tasdiqlangan mentor /javob orqali javob beradi', async () => {
  const secret = { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET };
  const menu = await invoke(app.requestHandler, '/api/internal/telegram/update', {
    headers: secret,
    body: { message: { from: { id: 81001, first_name: 'Talaba' }, chat: { id: 81001, type: 'private' }, text: '/mentor' } },
  });
  assert.equal(menu.data.mentor_options.length, 1);

  const first = await invoke(app.requestHandler, '/api/internal/telegram/update', {
    headers: secret,
    body: {
      callback_query: { id: 'callback-test', from: { id: 81001, first_name: 'Talaba' }, data: `mentor:${mentorId}`, message: { chat: { id: 81001, type: 'private' }, text: 'Mentorni tanlang' } },
      mentor_message_text: 'Hujjat topshirish bo‘yicha maslahat kerak.',
    },
  });
  assert.match(first.data.reply, /sayt kabinetidagi Suhbatlarda saqlandi/i);
  const conversation = app.db.prepare('SELECT * FROM conversations WHERE student_user_id = ? AND mentor_user_id = ?').get(studentId, mentorId);
  assert.ok(conversation);
  assert.equal(conversation.status, 'pending');
  assert.equal(app.db.prepare('SELECT COUNT(*) AS count FROM messages WHERE conversation_id = ?').get(conversation.id).count, 1);

  app.db.prepare("UPDATE conversations SET status = 'active' WHERE id = ?").run(conversation.id);
  const answer = await invoke(app.requestHandler, '/api/internal/telegram/update', {
    headers: secret,
    body: { message: { from: { id: 81002, first_name: 'Mentor' }, chat: { id: 81002, type: 'private' }, text: `/javob ${conversation.id} Javob yuborildi.` } },
  });
  assert.match(answer.data.reply, /sayt kabinetidagi suhbatga yuborildi/i);
  assert.equal(app.db.prepare('SELECT COUNT(*) AS count FROM messages WHERE conversation_id = ?').get(conversation.id).count, 2);
});

test('Telegram /profile, /notifications, /suhbatlar va /help buyruqlari backenddan javob qaytaradi', async () => {
  const commands = [
    ['/profile', /UniUfq profilingiz: Talaba Test/],
    ['/notifications', /Bildirishnomalar:/],
    ['/suhbatlar', /Suhbatlaringiz|Hozircha suhbat yo‘q/],
    ['/help', /Buyruqlar:[\s\S]*\/mentor[\s\S]*\/javob/],
  ];

  for (const [text, expected] of commands) {
    const response = await invoke(app.requestHandler, '/api/internal/telegram/update', {
      headers: { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET },
      body: { message: { from: { id: 81001, first_name: 'Talaba' }, chat: { id: 81001, type: 'private' }, text } },
    });
    assert.equal(response.status, 200, `${text} status`);
    assert.match(response.data.reply, expected, `${text} reply`);
  }
});

test('Ichki bot endpointi faylni tekshiradi, Gemini javobini qaytaradi va kabinet Eslatmalariga saqlaydi', async () => {
  const originalFetch = global.fetch;
  let sentPrompt = '';
  global.fetch = async (url, options) => {
    assert.match(String(url), /generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], config.GEMINI_API_KEY);
    sentPrompt = JSON.parse(options.body).contents[0].parts[0].text;
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'Hujjatda uchrashuv sanasi va keyingi qadamlar ko‘rsatilgan.' }] } }] }) };
  };
  try {
    const invalid = await invoke(app.requestHandler, '/api/internal/telegram/analyze-document', {
      headers: { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET },
      body: { telegram_id: '81001', file_name: 'bad.exe', mime_type: 'application/octet-stream', content_base64: Buffer.from('no').toString('base64') },
    });
    assert.equal(invalid.status, 415);

    const text = 'Qabul komissiyasiga hujjatlarni 2027-yil 1-iyulgacha yuboring.';
    const result = await invoke(app.requestHandler, '/api/internal/telegram/analyze-document', {
      headers: { 'x-edupath-bot-secret': config.BOT_INTERNAL_SECRET },
      body: { telegram_id: '81001', file_name: 'qabul.txt', mime_type: 'text/plain', content_base64: Buffer.from(text).toString('base64') },
    });
    assert.equal(result.status, 200);
    assert.match(result.data.reply, /Eslatmalar bo‘limiga ham saqlandi/i);
    assert.match(sentPrompt, /2027-yil 1-iyulgacha/);
    assert.equal(app.db.prepare('SELECT COUNT(*) AS count FROM user_notes WHERE user_id = ?').get(studentId).count, 1);
  } finally {
    global.fetch = originalFetch;
  }
});
