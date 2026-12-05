const {
  hashPassword,
  verifyPassword,
  validateEmail,
  validatePassword,
  createSession,
  buildSessionCookie,
  clearSessionCookie,
  createAuthToken,
} = require('../auth');
const { config } = require('../config');
const { logAudit } = require('../db');
const { sendEmail, isEmailConfigured } = require('../mailer');
const { sendJson, readJsonBody } = require('../httpHelpers');

function buildBaseUrl(req) {
  if (config.APP_BASE_URL) return config.APP_BASE_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers.host || `127.0.0.1:${config.PORT}`;
  return `${proto}://${host}`;
}

async function handleAuthRoutes(req, res, pathname, url, db, currentUser, { sendMailImpl } = {}) {
  const sendFn = sendMailImpl || ((msg) => sendEmail(msg));
  const emailConfigured = sendMailImpl ? true : isEmailConfigured();

  if (pathname === '/api/auth/email-status' && req.method === 'GET') {
    return sendJson(res, 200, { email_service_configured: emailConfigured });
  }

  if (pathname === '/api/auth/me' && req.method === 'GET') {
    if (!currentUser) {
      return sendJson(res, 200, { user: null });
    }
    const { session_token, ...safeUser } = currentUser;
    return sendJson(res, 200, { user: safeUser });
  }

  if (pathname === '/api/auth/register' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const confirmPassword = String(body.confirm_password || '');
    const requestedType = body.account_type === 'mentor' ? 'mentor' : 'user';

    if (!fullName || fullName.length < 2) {
      return sendJson(res, 400, { error: 'Ism va familiya kamida 2 ta belgidan iborat bo‘lishi kerak.' });
    }
    if (!email) {
      return sendJson(res, 400, { error: 'Elektron pochta manzilini kiriting.' });
    }
    if (!validateEmail(email)) {
      return sendJson(res, 400, { error: 'Elektron pochta formati noto‘g‘ri (masalan: ism@gmail.com).' });
    }
    const pwError = validatePassword(password);
    if (pwError) {
      return sendJson(res, 400, { error: pwError });
    }
    if (password !== confirmPassword) {
      return sendJson(res, 400, { error: 'Parol va qayta kiritilgan parol bir-biriga mos emas.' });
    }

    const existing = db.prepare('SELECT id, email_verified FROM users WHERE email = ?').get(email);
    if (existing) {
      return sendJson(res, 409, {
        error: existing.email_verified
          ? 'Bu elektron pochta manzili bilan hisob allaqachon ro‘yxatdan o‘tgan.'
          : 'Bu elektron pochta manzili bilan tasdiqlanmagan hisob mavjud. Kirish sahifasidan qayta tasdiqlash xatini so‘rashingiz mumkin.',
      });
    }

    const mentorData = body.mentor_application;
    if (requestedType === 'mentor' && mentorData) {
      const requiredFields = [
        ['admitted_university', 'Qabul qilingan universitet'],
        ['admitted_major', 'Qabul qilingan yo‘nalish'],
        ['grant_type', 'Grant turi'],
        ['grant_coverage', 'Grant qoplagan foiz yoki miqdor'],
        ['current_status', 'Hozirgi o‘qish/ish holati'],
        ['bio', 'Qisqa tarjimai hol'],
        ['help_topics', 'Yordam bera oladigan mavzular'],
        ['languages', 'Tillar'],
        ['availability', 'Maslahat uchun mavjud vaqt'],
      ];
      for (const [key, label] of requiredFields) {
        if (!String(mentorData[key] || '').trim()) {
          return sendJson(res, 400, { error: `Mentor arizasi uchun “${label}” maydoni majburiy.` });
        }
      }
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    const userId = db.prepare(`
      INSERT INTO users (email, full_name, password_hash, role, account_type_requested, email_verified, is_restricted, is_demo, created_at)
      VALUES (?, ?, ?, 'user', ?, 0, 0, 0, ?)
    `).run(email, fullName, passwordHash, requestedType, now).lastInsertRowid;

    db.prepare('INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)').run(userId, now);

    if (requestedType === 'mentor' && mentorData) {
      const admissionYear = Number(mentorData.admission_year) || new Date().getFullYear();
      const avatarUrl = String(mentorData.avatar_url || '/assets/images/avatar-default.svg').trim();
      const avatarConsent = mentorData.avatar_consent ? 1 : 0;

      db.prepare(`
        INSERT INTO mentor_applications (
          user_id, full_name, email, bio, avatar_url, avatar_consent,
          admitted_university, admitted_major, admission_year, grant_type, grant_coverage,
          current_status, experience, help_topics, languages, availability,
          verification_docs, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)
      `).run(
        userId,
        fullName,
        email,
        String(mentorData.bio || '').trim(),
        avatarUrl,
        avatarConsent,
        String(mentorData.admitted_university || '').trim(),
        String(mentorData.admitted_major || '').trim(),
        admissionYear,
        String(mentorData.grant_type || '').trim(),
        String(mentorData.grant_coverage || '').trim(),
        String(mentorData.current_status || '').trim(),
        String(mentorData.experience || '').trim() || 'Ko‘rsatilmagan',
        String(mentorData.help_topics || '').trim(),
        String(mentorData.languages || '').trim(),
        String(mentorData.availability || '').trim(),
        String(mentorData.verification_docs || '').trim(),
        now,
        now
      );
    }

    const { token, code } = createAuthToken(db, userId, 'verify_email');
    const verifyUrl = `${buildBaseUrl(req)}/email-tasdiqlash?token=${token}`;

    logAudit(db, {
      actorId: userId,
      actorEmail: email,
      action: 'USER_REGISTERED',
      targetType: 'user',
      targetId: userId,
      details: `Hisob turi so‘rovi: ${requestedType}`,
    });

    if (!emailConfigured) {
      return sendJson(res, 201, {
        message:
          'Ro‘yxatdan o‘tish ma’lumotlari saqlandi, lekin hisobingiz hali faollashtirilmadi: serverda elektron pochta yuborish xizmati (SMTP yoki RESEND_API_KEY) sozlanmagan. Haqiqiy elektron pochtangiz tasdiqlanmaguncha hisobga kirish yopiq turadi.',
        requires_verification: true,
        email_sent: false,
        email_service_configured: false,
        email,
      });
    }

    try {
      await sendFn({
        to: email,
        subject: 'EduPath — Elektron pochtangizni tasdiqlang',
        text: `Assalomu alaykum, ${fullName}!\n\nEduPath hisobingizni faollashtirish uchun tasdiqlash kodingiz: ${code}\nYoki quyidagi havolani oching: ${verifyUrl}\n\nAgar siz ro‘yxatdan o‘tmagan bo‘lsangiz, bu xabarni e’tiborsiz qoldiring.`,
        html: `<p>Assalomu alaykum, <strong>${fullName}</strong>!</p><p>EduPath hisobingizni faollashtirish uchun 6 xonali tasdiqlash kodingiz: <strong style="font-size:20px;letter-spacing:3px">${code}</strong></p><p>Yoki quyidagi havolani oching: <a href="${verifyUrl}">Elektron pochtani tasdiqlash</a></p>`,
      });
    } catch {
      return sendJson(res, 201, {
        message:
          'Hisob yaratildi (faol emas), biroq ko‘rsatilgan manzilga tasdiqlash xatini yuborishda xatolik yuz berdi. Pochta manzilingiz mavjudligini tekshiring va birozdan so‘ng qayta tasdiqlash xatini so‘rang.',
        requires_verification: true,
        email_sent: false,
        email_service_configured: true,
        email,
      });
    }

    return sendJson(res, 201, {
      message:
        requestedType === 'mentor'
          ? 'Ro‘yxatdan o‘tish qabul qilindi! Elektron pochtangizga tasdiqlash havolasi va 6 xonali kod yuborildi. Tasdiqlanmaguncha hisob faol bo‘lmaydi; mentorlik maqomi esa administrator tekshiruvidan so‘ng beriladi.'
          : 'Ro‘yxatdan o‘tish qabul qilindi! Elektron pochtangizga tasdiqlash havolasi va 6 xonali kod yuborildi. Hisobni faollashtirish uchun pochtangizni tekshiring.',
      requires_verification: true,
      email_sent: true,
      email_service_configured: true,
      email,
    });
  }

  if (pathname === '/api/auth/verify-email' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const token = String(body.token || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();

    let row;
    if (token) {
      row = db.prepare(`
        SELECT t.id, t.user_id, t.expires_at, t.used_at, u.email, u.email_verified
        FROM auth_tokens t
        JOIN users u ON u.id = t.user_id
        WHERE t.token = ? AND t.type = 'verify_email'
      `).get(token);
    } else if (email && code) {
      row = db.prepare(`
        SELECT t.id, t.user_id, t.expires_at, t.used_at, u.email, u.email_verified
        FROM auth_tokens t
        JOIN users u ON u.id = t.user_id
        WHERE u.email = ? AND t.code = ? AND t.type = 'verify_email'
        ORDER BY t.id DESC LIMIT 1
      `).get(email, code);
    } else {
      return sendJson(res, 400, { error: 'Tasdiqlash tokeni yoki elektron pochta va 6 xonali kodni kiriting.' });
    }

    if (!row) {
      return sendJson(res, 400, { error: 'Tasdiqlash havolasi yoki kodi noto‘g‘ri.' });
    }
    if (row.used_at) {
      return sendJson(res, 400, { error: 'Bu tasdiqlash kodi yoki havolasi avval ishlatilgan.' });
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Tasdiqlash havolasining amal qilish muddati tugagan. Yangi xat so‘rang.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE auth_tokens SET used_at = ? WHERE id = ?').run(now, row.id);
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);

    logAudit(db, {
      actorId: row.user_id,
      actorEmail: row.email,
      action: 'EMAIL_VERIFIED',
      targetType: 'user',
      targetId: row.user_id,
      details: 'Elektron pochta tasdiqlandi',
    });

    return sendJson(res, 200, {
      message: 'Elektron pochta muvaffaqiyatli tasdiqlandi! Endi hisobingiz faol va tizimga kirishingiz mumkin.',
      email: row.email,
    });
  }

  if (pathname === '/api/auth/resend-verification' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!validateEmail(email)) {
      return sendJson(res, 400, { error: 'To‘g‘ri elektron pochta manzilini kiriting.' });
    }

    if (!emailConfigured) {
      return sendJson(res, 503, {
        error: 'Elektron pochta yuborish xizmati (SMTP yoki RESEND_API_KEY) serverda sozlanmagan. Shu sababli tasdiqlash xatini yuborib bo‘lmaydi.',
        email_service_configured: false,
      });
    }

    const user = db.prepare('SELECT id, full_name, email_verified FROM users WHERE email = ?').get(email);
    if (!user) {
      return sendJson(res, 404, { error: 'Bunday elektron pochta manzili bilan foydalanuvchi topilmadi.' });
    }
    if (user.email_verified) {
      return sendJson(res, 400, { error: 'Bu elektron pochta allaqachon tasdiqlangan.' });
    }

    const { token, code } = createAuthToken(db, user.id, 'verify_email');
    const verifyUrl = `${buildBaseUrl(req)}/email-tasdiqlash?token=${token}`;

    try {
      await sendFn({
        to: email,
        subject: 'EduPath — Elektron pochtani qayta tasdiqlash',
        text: `Salom, ${user.full_name}!\n\nTasdiqlash kodingiz: ${code}\nHavola: ${verifyUrl}`,
        html: `<p>Salom, <strong>${user.full_name}</strong>!</p><p>Tasdiqlash kodingiz: <strong>${code}</strong></p><p><a href="${verifyUrl}">Elektron pochtani tasdiqlash</a></p>`,
      });
    } catch {
      return sendJson(res, 502, {
        error: 'Elektron pochta manziliga xat yuborib bo‘lmadi. Manzil haqiqatan mavjudligini va server pochta sozlamalarini tekshiring.',
      });
    }

    return sendJson(res, 200, {
      message: 'Elektron pochtangizga yangi tasdiqlash havolasi va 6 xonali kod yuborildi.',
      email_sent: true,
    });
  }

  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return sendJson(res, 400, { error: 'Elektron pochta va parol maydonlari bo‘sh bo‘lmasligi kerak.' });
    }
    if (!validateEmail(email)) {
      return sendJson(res, 400, { error: 'Elektron pochta formati noto‘g‘ri.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendJson(res, 401, { error: 'Elektron pochta yoki parol noto‘g‘ri.' });
    }

    if (user.is_restricted) {
      return sendJson(res, 403, {
        error: `Hisobingiz cheklangan. Sabab: ${user.restriction_reason || 'Administrator tomonidan cheklov qo‘yilgan.'}`,
        code: 'ACCOUNT_RESTRICTED',
      });
    }

    if (!user.email_verified) {
      return sendJson(res, 403, {
        error: emailConfigured
          ? 'Elektron pochtangiz hali tasdiqlanmagan. Pochtadagi tasdiqlash havolasini bosing yoki 6 xonali kodni kiriting.'
          : 'Elektron pochtangiz hali tasdiqlanmagan. Serverda pochta yuborish xizmati (SMTP / RESEND_API_KEY) sozlanmagani uchun hisob faollashtirilmagan.',
        code: 'EMAIL_NOT_VERIFIED',
        email_service_configured: emailConfigured,
        email: user.email,
      });
    }

    const { token } = createSession(db, user.id);
    const mentorApp = db.prepare('SELECT id, status, admin_note FROM mentor_applications WHERE user_id = ?').get(user.id);

    logAudit(db, {
      actorId: user.id,
      actorEmail: user.email,
      action: 'USER_LOGIN',
      targetType: 'user',
      targetId: user.id,
    });

    return sendJson(
      res,
      200,
      {
        message: 'Tizimga muvaffaqiyatli kirdingiz.',
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          account_type_requested: user.account_type_requested,
          email_verified: true,
          is_restricted: false,
          is_demo: Boolean(user.is_demo),
          mentor_application: mentorApp || null,
          is_approved_mentor: user.role === 'mentor' && mentorApp?.status === 'approved',
        },
      },
      { 'Set-Cookie': buildSessionCookie(token) }
    );
  }

  if (pathname === '/api/auth/logout' && req.method === 'POST') {
    if (currentUser?.session_token) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(currentUser.session_token);
    }
    return sendJson(res, 200, { message: 'Tizimdan chiqdingiz.' }, { 'Set-Cookie': clearSessionCookie() });
  }

  if (pathname === '/api/auth/forgot-password' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    if (!validateEmail(email)) {
      return sendJson(res, 400, { error: 'To‘g‘ri elektron pochta manzilini kiriting.' });
    }

    if (!emailConfigured) {
      return sendJson(res, 503, {
        error: 'Parolni tiklash xatini yuborib bo‘lmadi: serverda elektron pochta xizmati (SMTP yoki RESEND_API_KEY) sozlanmagan.',
        email_service_configured: false,
      });
    }

    const user = db.prepare('SELECT id, full_name, is_restricted FROM users WHERE email = ?').get(email);
    if (user && !user.is_restricted) {
      const { token } = createAuthToken(db, user.id, 'reset_password');
      const resetUrl = `${buildBaseUrl(req)}/parolni-tiklash?token=${token}`;
      try {
        await sendFn({
          to: email,
          subject: 'EduPath — Parolni tiklash so‘rovi',
          text: `Salom, ${user.full_name}!\n\nYangi parol o‘rnatish uchun havola: ${resetUrl}`,
          html: `<p>Salom, <strong>${user.full_name}</strong>!</p><p>Yangi parol o‘rnatish uchun quyidagi havolani oching: <a href="${resetUrl}">Parolni tiklash</a></p>`,
        });
      } catch {
        return sendJson(res, 502, { error: 'Parolni tiklash xatini yuborishda xatolik yuz berdi.' });
      }
    }

    return sendJson(res, 200, {
      message: 'Agar ushbu elektron pochta tizimda mavjud bo‘lsa, parolni tiklash havolasi pochtangizga yuborildi.',
    });
  }

  if (pathname === '/api/auth/reset-password' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const token = String(body.token || '').trim();
    const password = String(body.password || '');
    const confirmPassword = String(body.confirm_password || '');

    if (!token) {
      return sendJson(res, 400, { error: 'Tiklash tokeni topilmadi.' });
    }
    const pwError = validatePassword(password);
    if (pwError) {
      return sendJson(res, 400, { error: pwError });
    }
    if (password !== confirmPassword) {
      return sendJson(res, 400, { error: 'Parol va tasdiqlash paroli mos emas.' });
    }

    const row = db.prepare(`
      SELECT t.id, t.user_id, t.expires_at, t.used_at, u.email
      FROM auth_tokens t
      JOIN users u ON u.id = t.user_id
      WHERE t.token = ? AND t.type = 'reset_password'
    `).get(token);

    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Parolni tiklash havolasi yaroqsiz yoki muddati tugagan.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE auth_tokens SET used_at = ? WHERE id = ?').run(now, row.id);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);

    logAudit(db, {
      actorId: row.user_id,
      actorEmail: row.email,
      action: 'PASSWORD_RESET',
      targetType: 'user',
      targetId: row.user_id,
    });

    return sendJson(res, 200, { message: 'Parolingiz muvaffaqiyatli yangilandi. Endi kirishingiz mumkin.' });
  }

  return false;
}

module.exports = { handleAuthRoutes };
