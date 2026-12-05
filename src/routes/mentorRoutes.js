const { logAudit } = require('../db');
const { sendJson, readJsonBody } = require('../httpHelpers');

async function handleMentorRoutes(req, res, pathname, url, db, currentUser, sseHub) {
  if (!pathname.startsWith('/api/mentor/')) return false;
  if (!currentUser) {
    return sendJson(res, 401, { error: 'Bu bo‘lim uchun tizimga kiring.' });
  }
  if (currentUser.is_restricted) {
    return sendJson(res, 403, { error: 'Hisobingiz cheklangan.' });
  }

  // Mentor arizasini ko'rish va yuborish (har qanday autentifikatsiyadan o'tgan foydalanuvchi o'z arizasini ko'ra/yubora oladi)
  if (pathname === '/api/mentor/application' && req.method === 'GET') {
    const app = db.prepare('SELECT * FROM mentor_applications WHERE user_id = ?').get(currentUser.id);
    return sendJson(res, 200, { application: app || null });
  }

  if (pathname === '/api/mentor/application' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const fullName = String(body.full_name || currentUser.full_name).trim();
    const email = String(body.email || currentUser.email).trim().toLowerCase();
    const bio = String(body.bio || '').trim();
    const avatarUrl = String(body.avatar_url || '/assets/images/avatar-default.svg').trim();
    const avatarConsent = body.avatar_consent ? 1 : 0;
    const admittedUniversity = String(body.admitted_university || '').trim();
    const admittedMajor = String(body.admitted_major || '').trim();
    const admissionYear = Number(body.admission_year) || new Date().getFullYear();
    const grantType = String(body.grant_type || '').trim();
    const grantCoverage = String(body.grant_coverage || '').trim();
    const currentStatus = String(body.current_status || '').trim();
    const experience = String(body.experience || '').trim();
    const helpTopics = String(body.help_topics || '').trim();
    const languages = String(body.languages || '').trim();
    const availability = String(body.availability || '').trim();
    const verificationDocs = String(body.verification_docs || '').trim();

    const required = [
      [fullName, 'Ism-familiya'],
      [bio, 'Qisqa tarjimai hol'],
      [admittedUniversity, 'Qabul qilingan universitet'],
      [admittedMajor, 'Qabul qilingan yo‘nalish'],
      [grantType, 'Grant turi'],
      [grantCoverage, 'Grant qoplagan foiz yoki miqdor'],
      [currentStatus, 'Hozirgi o‘qish/ish holati'],
      [helpTopics, 'Yordam bera oladigan mavzular'],
      [languages, 'Tillar'],
      [availability, 'Maslahat uchun mavjud vaqt'],
    ];

    for (const [val, label] of required) {
      if (!val) {
        return sendJson(res, 400, { error: `“${label}” maydoni to‘ldirilishi shart.` });
      }
    }

    // Agar foydalanuvchi standart neytral avatarlardan tashqari rasm URL kiritsa, rozilik talab qilinadi
    const isNeutralSvg = avatarUrl.startsWith('/assets/images/avatar-');
    if (!isNeutralSvg && !avatarConsent) {
      return sendJson(res, 400, {
        error: 'Shaxsiy suratdan foydalanish uchun rozilik tasdig‘ini belgilashingiz yoki neytral avatar tanlashingiz kerak.',
      });
    }

    const now = new Date().toISOString();
    const existing = db.prepare('SELECT id, status FROM mentor_applications WHERE user_id = ?').get(currentUser.id);

    if (existing) {
      if (existing.status === 'approved') {
        return sendJson(res, 400, { error: 'Arizangiz allaqachon tasdiqlangan. Profilni tahrirlash bo‘limidan foydalaning.' });
      }
      db.prepare(`
        UPDATE mentor_applications
        SET full_name = ?, email = ?, bio = ?, avatar_url = ?, avatar_consent = ?,
            admitted_university = ?, admitted_major = ?, admission_year = ?, grant_type = ?,
            grant_coverage = ?, current_status = ?, experience = ?, help_topics = ?,
            languages = ?, availability = ?, verification_docs = ?, status = 'pending', updated_at = ?
        WHERE user_id = ?
      `).run(
        fullName, email, bio, avatarUrl, avatarConsent,
        admittedUniversity, admittedMajor, admissionYear, grantType, grantCoverage,
        currentStatus, experience || 'Ko‘rsatilmagan', helpTopics, languages, availability,
        verificationDocs, now, currentUser.id
      );

      logAudit(db, {
        actorId: currentUser.id,
        actorEmail: currentUser.email,
        action: 'MENTOR_APPLICATION_RESUBMITTED',
        targetType: 'mentor_application',
        targetId: existing.id,
      });

      const updated = db.prepare('SELECT * FROM mentor_applications WHERE id = ?').get(existing.id);
      return sendJson(res, 200, {
        message: 'Mentor arizangiz qayta yuborildi. Administrator tekshiruvidan so‘ng natija e’lon qilinadi.',
        application: updated,
      });
    }

    const id = db.prepare(`
      INSERT INTO mentor_applications (
        user_id, full_name, email, bio, avatar_url, avatar_consent,
        admitted_university, admitted_major, admission_year, grant_type, grant_coverage,
        current_status, experience, help_topics, languages, availability,
        verification_docs, status, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)
    `).run(
      currentUser.id, fullName, email, bio, avatarUrl, avatarConsent,
      admittedUniversity, admittedMajor, admissionYear, grantType, grantCoverage,
      currentStatus, experience || 'Ko‘rsatilmagan', helpTopics, languages, availability,
      verificationDocs, now, now
    ).lastInsertRowid;

    db.prepare(`UPDATE users SET account_type_requested = 'mentor' WHERE id = ?`).run(currentUser.id);

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'MENTOR_APPLICATION_SUBMITTED',
      targetType: 'mentor_application',
      targetId: id,
    });

    const created = db.prepare('SELECT * FROM mentor_applications WHERE id = ?').get(id);
    return sendJson(res, 201, {
      message: 'Mentor arizangiz qabul qilindi! Mentorlik imkoniyatlari administrator tasdig‘idan so‘ng ochiladi.',
      application: created,
    });
  }

  // Quyidagi barcha mentor paneli amallari faqat TASDIQLANGAN mentorlar uchun
  if (!currentUser.is_approved_mentor) {
    return sendJson(res, 403, {
      error: 'Mentor panelining mentorlik va muloqot imkoniyatlari faqat administrator tasdiqlagan mentorlar uchun ochiq.',
    });
  }

  if (pathname === '/api/mentor/profile' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const existing = db.prepare('SELECT * FROM mentor_applications WHERE user_id = ?').get(currentUser.id);
    if (!existing) return sendJson(res, 404, { error: 'Mentor profili topilmadi.' });

    const avatarUrl = body.avatar_url ? String(body.avatar_url).trim() : existing.avatar_url;
    const isNeutralSvg = avatarUrl.startsWith('/assets/images/avatar-');
    const avatarConsent = body.avatar_consent !== undefined ? (body.avatar_consent ? 1 : 0) : existing.avatar_consent;
    if (!isNeutralSvg && !avatarConsent) {
      return sendJson(res, 400, { error: 'Shaxsiy surat uchun rozilik belgilanishi shart.' });
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE mentor_applications
      SET bio = ?, avatar_url = ?, avatar_consent = ?, current_status = ?, experience = ?,
          help_topics = ?, languages = ?, availability = ?, updated_at = ?
      WHERE user_id = ?
    `).run(
      String(body.bio ?? existing.bio).trim(),
      avatarUrl,
      avatarConsent,
      String(body.current_status ?? existing.current_status).trim(),
      String(body.experience ?? existing.experience).trim(),
      String(body.help_topics ?? existing.help_topics).trim(),
      String(body.languages ?? existing.languages).trim(),
      String(body.availability ?? existing.availability).trim(),
      now,
      currentUser.id
    );

    const updated = db.prepare('SELECT * FROM mentor_applications WHERE user_id = ?').get(currentUser.id);
    return sendJson(res, 200, { message: 'Mentor profili yangilandi.', application: updated });
  }

  // Mentor uchun suhbat so'rovlari va ruxsat berilgan foydalanuvchilar ro'yxati
  if (pathname === '/api/mentor/dashboard' && req.method === 'GET') {
    const app = db.prepare('SELECT * FROM mentor_applications WHERE user_id = ?').get(currentUser.id);
    const requests = db.prepare(`
      SELECT c.*, u.full_name AS student_name, u.email AS student_email,
             (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != ? AND m.is_read = 0) AS unread_count
      FROM conversations c
      JOIN users u ON u.id = c.student_user_id
      WHERE c.mentor_user_id = ?
      ORDER BY c.updated_at DESC
    `).all(currentUser.id, currentUser.id);

    const allowedStudents = db.prepare(`
      SELECT p.student_user_id, p.can_initiate, p.updated_at, u.full_name, u.email
      FROM mentor_user_permissions p
      JOIN users u ON u.id = p.student_user_id
      WHERE p.mentor_user_id = ? AND p.can_initiate = 1 AND u.is_restricted = 0
      ORDER BY p.updated_at DESC
    `).all(currentUser.id);

    return sendJson(res, 200, {
      profile: app,
      conversations: requests,
      allowed_students: allowedStudents,
    });
  }

  const reqActionMatch = pathname.match(/^\/api\/mentor\/requests\/(\d+)\/(accept|reject|close)$/);
  if (reqActionMatch && req.method === 'POST') {
    const convId = Number(reqActionMatch[1]);
    const action = reqActionMatch[2];
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ? AND mentor_user_id = ?').get(convId, currentUser.id);
    if (!conv) {
      return sendJson(res, 404, { error: 'Suhbat topilmadi yoki sizga biriktirilmagan.' });
    }

    const now = new Date().toISOString();
    if (action === 'accept') {
      if (conv.status !== 'pending') {
        return sendJson(res, 400, { error: 'Faqat kutilayotgan so‘rovni qabul qilish mumkin.' });
      }
      db.prepare(`UPDATE conversations SET status = 'active', updated_at = ? WHERE id = ?`).run(now, convId);
      sseHub.emitToUser(conv.student_user_id, 'chat_status', { conversation_id: convId, status: 'active' });
      return sendJson(res, 200, { message: 'Suhbat so‘rovi qabul qilindi. Endi yozishishingiz mumkin.' });
    }

    if (action === 'reject') {
      if (conv.status !== 'pending') {
        return sendJson(res, 400, { error: 'Faqat kutilayotgan so‘rovni rad etish mumkin.' });
      }
      db.prepare(`UPDATE conversations SET status = 'rejected', closed_by = ?, updated_at = ? WHERE id = ?`).run(currentUser.id, now, convId);
      sseHub.emitToUser(conv.student_user_id, 'chat_status', { conversation_id: convId, status: 'rejected' });
      return sendJson(res, 200, { message: 'Suhbat so‘rovi rad etildi.' });
    }

    if (action === 'close') {
      db.prepare(`UPDATE conversations SET status = 'closed', closed_by = ?, updated_at = ? WHERE id = ?`).run(currentUser.id, now, convId);
      sseHub.emitToUser(conv.student_user_id, 'chat_status', { conversation_id: convId, status: 'closed' });
      return sendJson(res, 200, { message: 'Suhbat yopildi.' });
    }
  }

  return false;
}

module.exports = { handleMentorRoutes };
