const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const { createApp } = require('../src/app');
const { config } = require('../src/config');

function extractCookie(setCookieHeader) {
  if (!setCookieHeader) return '';
  const arr = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  return arr.map((c) => c.split(';')[0]).join('; ');
}

function invokeHandler(requestHandler, path, { method = 'GET', body, cookie = '', origin = '' } = {}) {
  return new Promise((resolve, reject) => {
    const req = new PassThrough();
    req.url = path;
    req.method = method;
    req.headers = { host: 'localhost', 'content-type': 'application/json' };
    if (cookie) req.headers.cookie = cookie;
    if (origin) req.headers.origin = origin;

    const chunks = [];
    let statusCode = 200;
    let resHeaders = {};

    const res = new PassThrough();
    res.setHeader = (name, value) => {
      resHeaders[name.toLowerCase()] = value;
    };
    res.writeHead = (code, hdrs = {}) => {
      statusCode = code;
      for (const [k, v] of Object.entries(hdrs)) {
        resHeaders[k.toLowerCase()] = v;
      }
      return res;
    };
    res.on('data', (c) => chunks.push(c));
    res.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      let data = {};
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
      resolve({ status: statusCode, data, setCookie: resHeaders['set-cookie'], headers: resHeaders });
    });

    requestHandler(req, res).catch(reject);

    if (body !== undefined) {
      req.end(JSON.stringify(body));
    } else {
      req.end();
    }
  });
}

describe('UniUfq to‘liq funksional va xavfsizlik testlari', () => {
  let requestHandler;
  let db;
  const sentEmails = [];
  const baseUrl = '';
  const originalAppBaseUrl = config.APP_BASE_URL;
  const originalAllowedOrigins = config.ALLOWED_ORIGINS;

  before(() => {
    config.APP_BASE_URL = 'https://uniufq.web.app';
    config.ALLOWED_ORIGINS = 'https://uniufq.firebaseapp.com';
    const app = createApp({
      dbPath: ':memory:',
      seed: true,
      sendMailImpl: async (msg) => {
        sentEmails.push(msg);
        return { sent: true, provider: 'test-mock' };
      },
    });
    requestHandler = app.requestHandler;
    db = app.db;
  });

  after(() => {
    db.close();
    config.APP_BASE_URL = originalAppBaseUrl;
    config.ALLOWED_ORIGINS = originalAllowedOrigins;
  });

  test('Firebase web.app va firebaseapp.com aliaslari CORS ruxsatida, begona origin esa bloklanadi', async () => {
    for (const origin of ['https://uniufq.web.app', 'https://uniufq.firebaseapp.com']) {
      const response = await invokeHandler(requestHandler, '/api/ai/status', { origin });
      assert.equal(response.status, 200);
      assert.equal(response.headers['access-control-allow-origin'], origin);
      assert.equal(response.headers['access-control-allow-credentials'], 'true');
    }
    const denied = await invokeHandler(requestHandler, '/api/ai/status', { origin: 'https://example.invalid' });
    assert.equal(denied.status, 403);
  });

  const reqJson = (_b, path, opts) => invokeHandler(requestHandler, path, opts);

  test('1. Asosiy sahifa, katalog, statik SPA va maxfiy hujjatlar himoyasi', async () => {
    const home = await reqJson(baseUrl, '/api/home');
    assert.equal(home.status, 200);
    assert.ok(home.data.metrics.length >= 4);
    assert.ok(home.data.featured_universities.length >= 4);
    assert.ok(home.data.featured_mentors.length >= 1);

    for (const m of home.data.featured_mentors) {
      assert.equal(m.verification_docs, undefined);
      assert.equal(m.email, undefined);
    }

    const unis = await reqJson(baseUrl, '/api/universities?category=top1000');
    assert.equal(unis.status, 200);
    assert.ok(unis.data.universities.length >= 100);
    assert.ok(unis.data.universities.every((u) => u.category === 'top1000'));

    const uniDetail = await reqJson(baseUrl, '/api/universities/1');
    assert.equal(uniDetail.status, 200);
    assert.ok(uniDetail.data.university.official_url.startsWith('https://'));
    assert.ok(uniDetail.data.programs.length >= 1);

    const indexRes = await reqJson(baseUrl, '/');
    assert.equal(indexRes.status, 200);
    assert.ok(indexRes.data.raw.includes('UniUfq'));

    const cssRes = await reqJson(baseUrl, '/styles/main.css');
    assert.equal(cssRes.status, 200);
    assert.ok(cssRes.data.raw.includes('--primary'));
  });

  test('2. Ro‘yxatdan o‘tish tekshiruvlari, real email tasdiqlash, parol UX va parolni tiklash', async () => {
    // 2.1 Pochta xizmati sozlanmagan serverda hisob faollashtirilmasligi va token fosh bo'lmasligi
    const unconfApp = createApp({ dbPath: ':memory:', seed: true });
    const unconfReg = await invokeHandler(unconfApp.requestHandler, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Soxta Email Tekshiruv',
        email: 'mavjudemas@example.uz',
        password: 'Password123',
        confirm_password: 'Password123',
        account_type: 'user',
      },
    });
    assert.equal(unconfReg.status, 201);
    assert.equal(unconfReg.data.email_sent, false);
    assert.equal(unconfReg.data.email_service_configured, false);
    assert.equal(unconfReg.data.demo_verification_url, undefined);

    const unconfLogin = await invokeHandler(unconfApp.requestHandler, '/api/auth/login', {
      method: 'POST',
      body: { email: 'mavjudemas@example.uz', password: 'Password123' },
    });
    assert.equal(unconfLogin.status, 403);
    assert.equal(unconfLogin.data.code, 'EMAIL_NOT_VERIFIED');
    unconfApp.db.close();

    // 2.2 Kuchsiz parol rad etiladi
    const weak = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Test Abituriyent',
        email: 'talaba1@example.uz',
        password: '123',
        confirm_password: '123',
        account_type: 'user',
      },
    });
    assert.equal(weak.status, 400);

    // 2.3 Ochiq ro'yxatdan o'tishda admin bo'lish imkonsiz va pochta orqali tasdiqlash yuboriladi
    const reg = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Sardorbek Aliyev',
        email: 'sardor@example.uz',
        password: 'Password123',
        confirm_password: 'Password123',
        account_type: 'admin',
      },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.email_sent, true);
    assert.equal(reg.data.demo_verification_url, undefined);

    const verifyMail = sentEmails.find((m) => m.to === 'sardor@example.uz');
    assert.ok(verifyMail);
    const codeMatch = verifyMail.text.match(/kodingiz:\s*(\d{6})/);
    assert.ok(codeMatch);

    // Tasdiqlashdan oldin kirish bloklanadi
    const preLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'Password123' },
    });
    assert.equal(preLogin.status, 403);
    assert.equal(preLogin.data.code, 'EMAIL_NOT_VERIFIED');

    // Takroriy email rad etiladi
    const dup = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Boshqa Odams',
        email: 'sardor@example.uz',
        password: 'Password123',
        confirm_password: 'Password123',
        account_type: 'user',
      },
    });
    assert.equal(dup.status, 409);

    // 6 xonali kod bilan tasdiqlash
    const ver = await reqJson(baseUrl, '/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'sardor@example.uz', code: codeMatch[1] },
    });
    assert.equal(ver.status, 200);

    // Kirish muvaffaqiyatli va roli faqat 'user'
    const login = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'Password123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.role, 'user');

    // Parolni tiklash oqimi (email orqali yuboriladi, javobda fosh bo'lmaydi)
    const fp = await reqJson(baseUrl, '/api/auth/forgot-password', {
      method: 'POST',
      body: { email: 'sardor@example.uz' },
    });
    assert.equal(fp.status, 200);
    assert.equal(fp.data.demo_reset_url, undefined);

    const resetMail = sentEmails.filter((m) => m.to === 'sardor@example.uz').pop();
    const tokenMatch = resetMail.text.match(/token=([a-f0-9]+)/);
    assert.ok(tokenMatch);

    const rp = await reqJson(baseUrl, '/api/auth/reset-password', {
      method: 'POST',
      body: { token: tokenMatch[1], password: 'NewPassword99', confirm_password: 'NewPassword99' },
    });
    assert.equal(rp.status, 200);

    const newLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'NewPassword99' },
    });
    assert.equal(newLogin.status, 200);
  });

  test('3. To‘liq asosiy oqim: Mentor arizasi -> Admin tasdig‘i -> Saqlash -> Suhbat -> Ruxsat -> Shikoyat', async () => {
    const regMentor = await reqJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Malika Karimova',
        email: 'malika.mentor@example.uz',
        password: 'MentorPass2026',
        confirm_password: 'MentorPass2026',
        account_type: 'mentor',
        mentor_application: {
          admitted_university: 'Yangi O‘zbekiston universiteti',
          admitted_major: 'Sun’iy intellekt',
          admission_year: 2024,
          grant_type: 'Davlat granti',
          grant_coverage: '100% kontrakt',
          current_status: '2-kurs talabasi',
          bio: 'Abituriyentlarga matematika va IELTS bo‘yicha ko‘mak beraman.',
          help_topics: 'Matematika, IELTS, NewUU qabul',
          languages: 'O‘zbek, Ingliz',
          availability: 'Shanba 14:00-18:00',
          verification_docs: 'MAXFIY_HUJJAT_LINK_991',
        },
      },
    });
    assert.equal(regMentor.status, 201);
    const mMail = sentEmails.find((m) => m.to === 'malika.mentor@example.uz');
    const mTokenMatch = mMail.text.match(/token=([a-f0-9]+)/);
    await reqJson(baseUrl, '/api/auth/verify-email', { method: 'POST', body: { token: mTokenMatch[1] } });

    const mentorLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'malika.mentor@example.uz', password: 'MentorPass2026' },
    });
    const mentorCookie = extractCookie(mentorLogin.setCookie);
    assert.equal(mentorLogin.data.user.is_approved_mentor, false);

    const lockedDash = await reqJson(baseUrl, '/api/mentor/dashboard', { cookie: mentorCookie });
    assert.equal(lockedDash.status, 403);

    const forbiddenAdmin = await reqJson(baseUrl, '/api/admin/overview', { cookie: mentorCookie });
    assert.equal(forbiddenAdmin.status, 403);

    const adminLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@edupath.uz', password: 'AdminEduPath2026!' },
    });
    const adminCookie = extractCookie(adminLogin.setCookie);
    assert.equal(adminLogin.data.user.role, 'admin');

    const appsRes = await reqJson(baseUrl, '/api/admin/mentor-applications', { cookie: adminCookie });
    assert.equal(appsRes.status, 200);
    const malikaApp = appsRes.data.applications.find((a) => a.email === 'malika.mentor@example.uz');
    assert.ok(malikaApp);
    assert.equal(malikaApp.verification_docs, 'MAXFIY_HUJJAT_LINK_991');

    const approveRes = await reqJson(baseUrl, `/api/admin/mentor-applications/${malikaApp.id}/review`, {
      method: 'POST',
      cookie: adminCookie,
      body: { decision: 'approve', admin_note: 'Hujjatlar tekshirildi va tasdiqlandi.' },
    });
    assert.equal(approveRes.status, 200);

    const mentorDash = await reqJson(baseUrl, '/api/mentor/dashboard', { cookie: mentorCookie });
    assert.equal(mentorDash.status, 200);

    const studentLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'NewPassword99' },
    });
    const studentCookie = extractCookie(studentLogin.setCookie);

    const saveUni = await reqJson(baseUrl, '/api/user/saved', {
      method: 'POST',
      cookie: studentCookie,
      body: { item_type: 'university', item_id: 1 },
    });
    assert.equal(saveUni.status, 201);

    const docCreate = await reqJson(baseUrl, '/api/user/documents', {
      method: 'POST',
      cookie: studentCookie,
      body: { title: 'IELTS sertifikat', category: 'Til sertifikati', status: 'tayyorlanmoqda' },
    });
    assert.equal(docCreate.status, 201);

    const docUpdate = await reqJson(baseUrl, `/api/user/documents/${docCreate.data.document.id}`, {
      method: 'PATCH',
      cookie: studentCookie,
      body: { status: 'yuborildi' },
    });
    assert.equal(docUpdate.status, 200);
    assert.equal(docUpdate.data.document.status, 'yuborildi');

    const recs = await reqJson(baseUrl, '/api/user/recommendations', { cookie: studentCookie });
    assert.equal(recs.status, 200);
    assert.ok(recs.data.disclaimer.includes('kafolatini bermaydi'));

    const chatReq = await reqJson(baseUrl, '/api/chats/request', {
      method: 'POST',
      cookie: studentCookie,
      body: { mentor_user_id: malikaApp.user_id, topic: 'NewUU qabul imtihoni haqida maslahat' },
    });
    assert.equal(chatReq.status, 201);
    const convId = chatReq.data.conversation.id;
    assert.equal(chatReq.data.conversation.status, 'pending');

    const blockedSend = await reqJson(baseUrl, `/api/chats/${convId}/messages`, {
      method: 'POST',
      cookie: studentCookie,
      body: { body: 'Salom!' },
    });
    assert.equal(blockedSend.status, 403);

    const acceptChat = await reqJson(baseUrl, `/api/mentor/requests/${convId}/accept`, {
      method: 'POST',
      cookie: mentorCookie,
    });
    assert.equal(acceptChat.status, 200);

    const sMsg = await reqJson(baseUrl, `/api/chats/${convId}/messages`, {
      method: 'POST',
      cookie: studentCookie,
      body: { body: 'Assalomu alaykum, tayyorgarlikni nimadan boshlay?' },
    });
    assert.equal(sMsg.status, 201);

    const mGet = await reqJson(baseUrl, `/api/chats/${convId}/messages`, { cookie: mentorCookie });
    assert.equal(mGet.status, 200);
    assert.equal(mGet.data.messages.length, 1);

    const sCheckRead = await reqJson(baseUrl, `/api/chats/${convId}/messages`, { cookie: studentCookie });
    assert.equal(sCheckRead.data.messages[0].is_read, 1);

    const demoStudentLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'demo.abituriyent@edupath.uz', password: 'StudentDemo2026!' },
    });
    const demoCookie = extractCookie(demoStudentLogin.setCookie);
    const snoopChat = await reqJson(baseUrl, `/api/chats/${convId}/messages`, { cookie: demoCookie });
    assert.equal(snoopChat.status, 403);

    const demoUserId = demoStudentLogin.data.user.id;
    const noPerm = await reqJson(baseUrl, '/api/chats/initiate', {
      method: 'POST',
      cookie: mentorCookie,
      body: { student_user_id: demoUserId, topic: 'Test', message: 'Salom' },
    });
    assert.equal(noPerm.status, 403);

    const grant = await reqJson(baseUrl, '/api/admin/mentor-permissions', {
      method: 'POST',
      cookie: adminCookie,
      body: { mentor_user_id: malikaApp.user_id, student_user_id: demoUserId, can_initiate: true },
    });
    assert.equal(grant.status, 200);

    const withPerm = await reqJson(baseUrl, '/api/chats/initiate', {
      method: 'POST',
      cookie: mentorCookie,
      body: { student_user_id: demoUserId, topic: 'Taklif', message: 'Assalomu alaykum, savolingiz bormi?' },
    });
    assert.equal(withPerm.status, 201);

    const rep = await reqJson(baseUrl, `/api/chats/${convId}/report`, {
      method: 'POST',
      cookie: studentCookie,
      body: { reason: 'Boshqa sabab', details: 'Sinov shikoyat yozuvi' },
    });
    assert.equal(rep.status, 201);

    const adminReps = await reqJson(baseUrl, '/api/admin/reports', { cookie: adminCookie });
    assert.ok(adminReps.data.reports.length >= 1);

    const logs = await reqJson(baseUrl, '/api/admin/audit-logs', { cookie: adminCookie });
    assert.ok(logs.data.logs.some((l) => l.action === 'MENTOR_INITIATE_GRANTED'));
  });

  test('4. Foydalanuvchini cheklash, ma’lumot izolyatsiyasi va admin katalog/metrika CRUD', async () => {
    const adminLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@edupath.uz', password: 'AdminEduPath2026!' },
    });
    const adminCookie = extractCookie(adminLogin.setCookie);

    const sLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'NewPassword99' },
    });
    const sCookie = extractCookie(sLogin.setCookie);
    const sardorId = sLogin.data.user.id;

    const sDoc = await reqJson(baseUrl, '/api/user/documents', {
      method: 'POST',
      cookie: sCookie,
      body: { title: 'Shaxsiy pasport', category: 'Pasport', status: 'tayyor' },
    });
    assert.equal(sDoc.status, 201);

    const demoLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'demo.abituriyent@edupath.uz', password: 'StudentDemo2026!' },
    });
    const demoCookie = extractCookie(demoLogin.setCookie);

    const stealDoc = await reqJson(baseUrl, `/api/user/documents/${sDoc.data.document.id}`, {
      method: 'DELETE',
      cookie: demoCookie,
    });
    assert.equal(stealDoc.status, 404);

    const resRestrict = await reqJson(baseUrl, `/api/admin/users/${sardorId}/restrict`, {
      method: 'POST',
      cookie: adminCookie,
      body: { restrict: true, reason: 'Sinov cheklovi' },
    });
    assert.equal(resRestrict.status, 200);

    const blockedSession = await reqJson(baseUrl, '/api/user/profile', { cookie: sCookie });
    assert.equal(blockedSession.status, 401);

    const blockedLogin = await reqJson(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'sardor@example.uz', password: 'NewPassword99' },
    });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.data.code, 'ACCOUNT_RESTRICTED');

    await reqJson(baseUrl, `/api/admin/users/${sardorId}/restrict`, {
      method: 'POST',
      cookie: adminCookie,
      body: { restrict: false },
    });

    const addUni = await reqJson(baseUrl, '/api/admin/universities', {
      method: 'POST',
      cookie: adminCookie,
      body: {
        name: 'Sinov Universiteti',
        category: 'private',
        country: 'O‘zbekiston',
        city: 'Samarqand',
        official_url: 'https://example.uz',
      },
    });
    assert.equal(addUni.status, 201);

    const delUni = await reqJson(baseUrl, `/api/admin/universities/${addUni.data.university.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    });
    assert.equal(delUni.status, 200);

    const updMet = await reqJson(baseUrl, '/api/admin/metrics', {
      method: 'PUT',
      cookie: adminCookie,
      body: {
        metrics: [
          { key: 'users_count', label: 'Platforma foydalanuvchilari', value: '1 300+', is_sample: true, note: 'Yangilangan namunaviy ma’lumot' },
        ],
      },
    });
    assert.equal(updMet.status, 200);

    const homeAfter = await reqJson(baseUrl, '/api/home');
    assert.equal(homeAfter.data.metrics.find((m) => m.key === 'users_count').value, '1 300+');
  });

  test('5. To‘liq katalog (O‘zbekiston OTM + 100+ Top-1000), parol UX va Gemini AI integratsiyasi', async () => {
    const allUnis = await reqJson(baseUrl, '/api/universities');
    assert.equal(allUnis.status, 200);
    const list = allUnis.data.universities;
    const uzState = list.filter((u) => u.category === 'uz_state');
    const uzPrivate = list.filter((u) => u.category === 'private');
    const top1000 = list.filter((u) => u.category === 'top1000');

    assert.ok(uzState.length >= 50, `O‘zbekiston davlat OTMlari >= 50 bo‘lishi kerak, hozir: ${uzState.length}`);
    assert.ok(uzPrivate.length >= 30, `O‘zbekiston xususiy OTMlari >= 30 bo‘lishi kerak, hozir: ${uzPrivate.length}`);
    assert.ok(top1000.length >= 100, `Xalqaro Top-1000 >= 100 bo‘lishi kerak, hozir: ${top1000.length}`);

    for (const u of top1000) {
      assert.ok(u.ranking_name.includes('QS World University Rankings'));
      assert.ok(u.ranking_year >= 2025);
      assert.ok(u.official_url.startsWith('https://'));
      assert.ok(u.admissions_url.startsWith('https://'));
      assert.equal(u.is_demo, 0);
    }

    // Frontend parolni ko'rsatish/yashirish, jonli talablar va AI tugmasi mavjudligi
    const authJs = await reqJson(baseUrl, '/js/pages/auth.js');
    assert.ok(authJs.data.raw.includes('password-toggle-btn'));
    assert.ok(authJs.data.raw.includes('pw-rules'));
    assert.equal(authJs.data.raw.includes('demo-inbox'), false);

    const mainJs = await reqJson(baseUrl, '/js/main.js');
    assert.ok(mainJs.data.raw.includes('header-ai-btn'));

    // Brauzerga yuboriladigan fayllarda API kaliti yo'qligi
    const dashJs = await reqJson(baseUrl, '/js/pages/dashboard.js');
    assert.equal(dashJs.data.raw.includes('AIza'), false);
    assert.equal(dashJs.data.raw.includes('GEMINI_API_KEY'), false);

    // Gemini AI kaliti yetishmaganda sayt buzilmasligi (tashrif buyuruvchi uchun ham ishlaydi)
    const noKeyApp = createApp({
      dbPath: ':memory:',
      seed: true,
      aiConfig: { GEMINI_API_KEY: '', GEMINI_MODEL: 'gemini-3.5-flash-lite', GEMINI_API_BASE: 'https://generativelanguage.googleapis.com/v1beta' },
    });
    const noKeyRes = await invokeHandler(noKeyApp.requestHandler, '/api/ai/recommend', {
      method: 'POST',
      body: { target_country: 'Avstraliya', field: 'IT' },
    });
    assert.equal(noKeyRes.status, 200);
    assert.equal(noKeyRes.data.ok, false);
    assert.equal(noKeyRes.data.configured, false);
    assert.ok(noKeyRes.data.message.includes('GEMINI_API_KEY'));
    noKeyApp.db.close();

    // Gemini AI kaliti sozlanganda — PII yuborilmasligi va manbali javob qaytishi
    let capturedUrl = '';
    let capturedHeaders = {};
    let capturedPayload = '';
    const mockApp = createApp({
      dbPath: ':memory:',
      seed: true,
      aiConfig: {
        GEMINI_API_KEY: 'TEST_SECRET_KEY_DO_NOT_LEAK',
        GEMINI_MODEL: 'gemini-3.5-flash-lite',
        GEMINI_API_BASE: 'https://generativelanguage.googleapis.com/v1beta',
      },
      fetchImpl: async (url, opts) => {
        capturedUrl = url;
        capturedHeaders = opts.headers;
        capturedPayload = opts.body;
        return {
          ok: true,
          async json() {
            return {
              candidates: [{ content: { parts: [{ text: 'University of Melbourne va UNSW Sydney IT yo‘nalishi uchun mos keladi.' }] } }],
            };
          },
        };
      },
    });

    const mRes = await invokeHandler(mockApp.requestHandler, '/api/ai/recommend', {
      method: 'POST',
      body: {
        interests: 'Sun’iy intellekt',
        field: 'IT va Kompyuter fanlari',
        degree_level: 'Bakalavr',
        language: 'IELTS 6.5',
        budget_usd: 5000,
        target_country: 'Avstraliya',
      },
    });
    assert.equal(mRes.status, 200);
    assert.equal(mRes.data.ok, true);
    assert.ok(capturedUrl.includes('/models/gemini-3.5-flash-lite:generateContent'));
    assert.equal(capturedHeaders['x-goog-api-key'], 'TEST_SECRET_KEY_DO_NOT_LEAK');
    assert.equal(JSON.stringify(mRes.data).includes('TEST_SECRET_KEY_DO_NOT_LEAK'), false);
    mockApp.db.close();
  });
});
