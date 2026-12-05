const { logAudit } = require('../db');
const { sendJson, readJsonBody } = require('../httpHelpers');

async function handleAdminRoutes(req, res, pathname, url, db, currentUser, sseHub) {
  if (!pathname.startsWith('/api/admin/')) return false;

  if (!currentUser) {
    return sendJson(res, 401, { error: 'Administrator paneliga kirish uchun avval tizimga kiring.' });
  }
  if (currentUser.role !== 'admin') {
    return sendJson(res, 403, { error: 'Taqiqlangan: ushbu bo‘lim faqat administratorlar uchun mo‘ljallangan.' });
  }

  // Umumiy statistika
  if (pathname === '/api/admin/overview' && req.method === 'GET') {
    const usersTotal = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
    const pendingMentors = db.prepare(`SELECT COUNT(*) AS c FROM mentor_applications WHERE status IN ('pending', 'info_requested')`).get().c;
    const approvedMentors = db.prepare(`SELECT COUNT(*) AS c FROM mentor_applications WHERE status = 'approved'`).get().c;
    const activeChats = db.prepare(`SELECT COUNT(*) AS c FROM conversations WHERE status = 'active'`).get().c;
    const pendingChats = db.prepare(`SELECT COUNT(*) AS c FROM conversations WHERE status = 'pending'`).get().c;
    const openComplaints = db.prepare(`SELECT COUNT(*) AS c FROM complaints WHERE status IN ('open', 'reviewing')`).get().c;
    const universitiesCount = db.prepare('SELECT COUNT(*) AS c FROM universities').get().c;
    const programsCount = db.prepare('SELECT COUNT(*) AS c FROM programs').get().c;
    const scholarshipsCount = db.prepare('SELECT COUNT(*) AS c FROM scholarships').get().c;

    return sendJson(res, 200, {
      stats: {
        users_total: usersTotal,
        pending_mentors: pendingMentors,
        approved_mentors: approvedMentors,
        active_chats: activeChats,
        pending_chats: pendingChats,
        open_complaints: openComplaints,
        universities_count: universitiesCount,
        programs_count: programsCount,
        scholarships_count: scholarshipsCount,
      },
    });
  }

  // Foydalanuvchilarni ko'rish, qidirish, filtrlash
  if (pathname === '/api/admin/users' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const role = String(url.searchParams.get('role') || '').trim();
    const restricted = url.searchParams.get('restricted');

    let rows = db.prepare(`
      SELECT u.id, u.email, u.full_name, u.role, u.account_type_requested, u.email_verified,
             u.is_restricted, u.restriction_reason, u.is_demo, u.created_at,
             ma.status AS mentor_app_status
      FROM users u
      LEFT JOIN mentor_applications ma ON ma.user_id = u.id
      ORDER BY u.id DESC
    `).all();

    if (role) rows = rows.filter((u) => u.role === role);
    if (restricted === '1') rows = rows.filter((u) => u.is_restricted === 1);
    if (restricted === '0') rows = rows.filter((u) => u.is_restricted === 0);
    if (q) {
      rows = rows.filter((u) => `${u.full_name} ${u.email} ${u.role}`.toLowerCase().includes(q));
    }

    return sendJson(res, 200, { users: rows });
  }

  // Foydalanuvchini cheklash yoki faollashtirish
  const restrictMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/restrict$/);
  if (restrictMatch && req.method === 'POST') {
    const targetId = Number(restrictMatch[1]);
    if (targetId === currentUser.id) {
      return sendJson(res, 400, { error: 'O‘z administrator hisobingizni cheklay olmaysiz.' });
    }
    const target = db.prepare('SELECT id, email, role FROM users WHERE id = ?').get(targetId);
    if (!target) return sendJson(res, 404, { error: 'Foydalanuvchi topilmadi.' });

    const body = await readJsonBody(req);
    const restrict = Boolean(body.restrict);
    const reason = String(body.reason || '').trim();

    db.prepare('UPDATE users SET is_restricted = ?, restriction_reason = ? WHERE id = ?').run(
      restrict ? 1 : 0,
      restrict ? reason || 'Administrator qarori bilan cheklandi.' : '',
      targetId
    );

    if (restrict) {
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);
    }

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: restrict ? 'USER_RESTRICTED' : 'USER_ACTIVATED',
      targetType: 'user',
      targetId,
      details: reason,
    });

    return sendJson(res, 200, {
      message: restrict ? 'Foydalanuvchi hisobi cheklandi.' : 'Foydalanuvchi hisobi qayta faollashtirildi.',
    });
  }

  // Mentor arizalarini ko'rish (maxfiy verification_docs bilan birga!)
  if (pathname === '/api/admin/mentor-applications' && req.method === 'GET') {
    const status = String(url.searchParams.get('status') || '').trim();
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();

    let rows = db.prepare(`
      SELECT ma.*, u.role AS user_role, u.is_restricted, u.email_verified
      FROM mentor_applications ma
      JOIN users u ON u.id = ma.user_id
      ORDER BY CASE ma.status WHEN 'pending' THEN 0 WHEN 'info_requested' THEN 1 WHEN 'approved' THEN 2 ELSE 3 END, ma.id DESC
    `).all();

    if (status) rows = rows.filter((r) => r.status === status);
    if (q) {
      rows = rows.filter((r) => `${r.full_name} ${r.email} ${r.admitted_university} ${r.admitted_major}`.toLowerCase().includes(q));
    }
    return sendJson(res, 200, { applications: rows });
  }

  // Mentor arizasini tasdiqlash, rad etish yoki qo'shimcha ma'lumot so'rash
  const reviewMatch = pathname.match(/^\/api\/admin\/mentor-applications\/(\d+)\/review$/);
  if (reviewMatch && req.method === 'POST') {
    const appId = Number(reviewMatch[1]);
    const app = db.prepare('SELECT * FROM mentor_applications WHERE id = ?').get(appId);
    if (!app) return sendJson(res, 404, { error: 'Mentor arizasi topilmadi.' });

    const body = await readJsonBody(req);
    const decision = body.decision; // 'approve' | 'reject' | 'request_info'
    const adminNote = String(body.admin_note || '').trim();
    if (!['approve', 'reject', 'request_info'].includes(decision)) {
      return sendJson(res, 400, { error: 'Noto‘g‘ri qaror turi.' });
    }
    if ((decision === 'reject' || decision === 'request_info') && !adminNote) {
      return sendJson(res, 400, { error: 'Rad etish yoki qo‘shimcha ma’lumot so‘rash uchun izoh kiriting.' });
    }

    const now = new Date().toISOString();
    const newStatus = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : 'info_requested';

    db.prepare(`
      UPDATE mentor_applications
      SET status = ?, admin_note = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
      WHERE id = ?
    `).run(newStatus, adminNote, currentUser.id, now, now, appId);

    if (decision === 'approve') {
      db.prepare(`UPDATE users SET role = 'mentor' WHERE id = ?`).run(app.user_id);
    } else {
      db.prepare(`UPDATE users SET role = 'user' WHERE id = ? AND role != 'admin'`).run(app.user_id);
    }

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: `MENTOR_APP_${newStatus.toUpperCase()}`,
      targetType: 'mentor_application',
      targetId: appId,
      details: `Foydalanuvchi #${app.user_id} (${app.email}). Izoh: ${adminNote}`,
    });

    return sendJson(res, 200, {
      message:
        decision === 'approve'
          ? 'Mentor arizasi tasdiqlandi va mentorlik huquqi berildi.'
          : decision === 'reject'
            ? 'Mentor arizasi rad etildi.'
            : 'Nomzoddan qo‘shimcha ma’lumot so‘raldi.',
    });
  }

  // Suhbatlarni boshqarish va mentorga birinchi bo'lib yozish ruxsatini berish/bekor qilish
  if (pathname === '/api/admin/chats' && req.method === 'GET') {
    const conversations = db.prepare(`
      SELECT c.id, c.student_user_id, c.mentor_user_id, c.topic, c.initiated_by, c.status, c.created_at, c.updated_at,
             su.full_name AS student_name, su.email AS student_email,
             mu.full_name AS mentor_name, mu.email AS mentor_email,
             (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS messages_count
      FROM conversations c
      JOIN users su ON su.id = c.student_user_id
      JOIN users mu ON mu.id = c.mentor_user_id
      ORDER BY CASE c.status WHEN 'pending' THEN 0 WHEN 'active' THEN 1 ELSE 2 END, c.updated_at DESC
    `).all();

    const permissions = db.prepare(`
      SELECT p.*, su.full_name AS student_name, su.email AS student_email,
             mu.full_name AS mentor_name, mu.email AS mentor_email
      FROM mentor_user_permissions p
      JOIN users su ON su.id = p.student_user_id
      JOIN users mu ON mu.id = p.mentor_user_id
      ORDER BY p.updated_at DESC
    `).all();

    const mentors = db.prepare(`
      SELECT u.id, u.full_name, u.email, ma.admitted_university
      FROM users u
      JOIN mentor_applications ma ON ma.user_id = u.id
      WHERE u.role = 'mentor' AND ma.status = 'approved' AND u.is_restricted = 0
    `).all();

    const students = db.prepare(`
      SELECT id, full_name, email FROM users WHERE role = 'user' AND is_restricted = 0
    `).all();

    return sendJson(res, 200, { conversations, permissions, mentors, students });
  }

  const adminChatStatusMatch = pathname.match(/^\/api\/admin\/chats\/(\d+)\/status$/);
  if (adminChatStatusMatch && req.method === 'POST') {
    const convId = Number(adminChatStatusMatch[1]);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    if (!conv) return sendJson(res, 404, { error: 'Suhbat topilmadi.' });

    const body = await readJsonBody(req);
    const status = body.status;
    if (!['active', 'closed', 'rejected'].includes(status)) {
      return sendJson(res, 400, { error: 'Noto‘g‘ri suhbat holati.' });
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE conversations SET status = ?, closed_by = ?, closed_reason = ?, updated_at = ?
      WHERE id = ?
    `).run(status, status === 'active' ? null : currentUser.id, String(body.reason || '').trim(), now, convId);

    sseHub.emitToUser(conv.student_user_id, 'chat_status', { conversation_id: convId, status });
    sseHub.emitToUser(conv.mentor_user_id, 'chat_status', { conversation_id: convId, status });

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: `ADMIN_CHAT_${status.toUpperCase()}`,
      targetType: 'conversation',
      targetId: convId,
      details: String(body.reason || ''),
    });

    return sendJson(res, 200, { message: `Suhbat holati “${status}” qilib belgilandi.` });
  }

  if (pathname === '/api/admin/mentor-permissions' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const mentorUserId = Number(body.mentor_user_id);
    const studentUserId = Number(body.student_user_id);
    const canInitiate = body.can_initiate ? 1 : 0;

    if (!Number.isInteger(mentorUserId) || !Number.isInteger(studentUserId)) {
      return sendJson(res, 400, { error: 'Mentor va foydalanuvchi tanlanishi shart.' });
    }

    const mentor = db.prepare(`
      SELECT u.id FROM users u JOIN mentor_applications ma ON ma.user_id = u.id
      WHERE u.id = ? AND u.role = 'mentor' AND ma.status = 'approved'
    `).get(mentorUserId);
    if (!mentor) return sendJson(res, 400, { error: 'Faqat tasdiqlangan mentorga ruxsat berish mumkin.' });

    const student = db.prepare('SELECT id FROM users WHERE id = ?').get(studentUserId);
    if (!student) return sendJson(res, 404, { error: 'Foydalanuvchi topilmadi.' });

    const now = new Date().toISOString();
    const existing = db.prepare(`
      SELECT id FROM mentor_user_permissions WHERE mentor_user_id = ? AND student_user_id = ?
    `).get(mentorUserId, studentUserId);

    if (existing) {
      db.prepare(`
        UPDATE mentor_user_permissions SET can_initiate = ?, granted_by = ?, updated_at = ?
        WHERE id = ?
      `).run(canInitiate, currentUser.id, now, existing.id);
    } else {
      db.prepare(`
        INSERT INTO mentor_user_permissions (mentor_user_id, student_user_id, can_initiate, granted_by, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `).run(mentorUserId, studentUserId, canInitiate, currentUser.id, now);
    }

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: canInitiate ? 'MENTOR_INITIATE_GRANTED' : 'MENTOR_INITIATE_REVOKED',
      targetType: 'mentor_permission',
      targetId: mentorUserId,
      details: `Mentor #${mentorUserId} -> Foydalanuvchi #${studentUserId}`,
    });

    return sendJson(res, 200, {
      message: canInitiate
        ? 'Mentorga ushbu foydalanuvchiga birinchi bo‘lib yozish huquqi berildi.'
        : 'Mentordan birinchi bo‘lib yozish huquqi bekor qilindi.',
    });
  }

  // Universitetlar CRUD
  if (pathname === '/api/admin/universities' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const category = body.category;
    const country = String(body.country || '').trim();
    const city = String(body.city || '').trim();
    const officialUrl = String(body.official_url || '').trim();

    if (!name || !['uz_state', 'private', 'diplomatic', 'top1000'].includes(category) || !country || !city || !officialUrl) {
      return sendJson(res, 400, { error: 'Universitet nomi, toifasi, mamlakati, shahri va rasmiy URL majburiy.' });
    }

    const slug = (String(body.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'uni') + '-' + Date.now().toString().slice(-4);
    const now = new Date().toISOString();
    const imageMap = {
      uz_state: '/assets/images/uni-state.svg',
      private: '/assets/images/uni-private.svg',
      diplomatic: '/assets/images/uni-diplomatic.svg',
      top1000: '/assets/images/uni-top1000.svg',
    };

    const id = db.prepare(`
      INSERT INTO universities (
        slug, name, short_name, category, country, city, description, languages,
        tuition_min_usd, tuition_max_usd, tuition_display, has_scholarship, scholarship_summary,
        deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
        official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo, image_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      slug, name, String(body.short_name || '').trim(), category, country, city,
      String(body.description || 'Ma’lumot qo‘shilgan.').trim(),
      String(body.languages || 'O‘zbek, Ingliz').trim(),
      Number(body.tuition_min_usd) || 0,
      Number(body.tuition_max_usd) || 0,
      String(body.tuition_display || 'Rasmiy saytdan tekshiring').trim(),
      body.has_scholarship ? 1 : 0,
      String(body.scholarship_summary || 'Rasmiy saytdan tekshiring').trim(),
      String(body.deadline_info || 'Rasmiy saytdan tekshiring').trim(),
      String(body.requirements_summary || 'Rasmiy saytdan tekshiring').trim(),
      String(body.ranking_name || '').trim(),
      body.ranking_year ? Number(body.ranking_year) : null,
      String(body.ranking_tier || '').trim(),
      officialUrl,
      String(body.admissions_url || officialUrl).trim(),
      String(body.source_url || officialUrl).trim(),
      String(body.last_checked_at || now.slice(0, 10)).trim(),
      body.is_verified ? 1 : 0,
      body.is_demo ? 1 : 0,
      imageMap[category],
      now,
      now
    ).lastInsertRowid;

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'UNIVERSITY_CREATED',
      targetType: 'university',
      targetId: id,
      details: name,
    });

    const created = db.prepare('SELECT * FROM universities WHERE id = ?').get(id);
    return sendJson(res, 201, { message: 'Universitet qo‘shildi.', university: created });
  }

  const adminUniMatch = pathname.match(/^\/api\/admin\/universities\/(\d+)$/);
  if (adminUniMatch && req.method === 'PUT') {
    const id = Number(adminUniMatch[1]);
    const existing = db.prepare('SELECT * FROM universities WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Universitet topilmadi.' });

    const body = await readJsonBody(req);
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE universities
      SET name = ?, short_name = ?, category = ?, country = ?, city = ?, description = ?,
          languages = ?, tuition_display = ?, has_scholarship = ?, scholarship_summary = ?,
          deadline_info = ?, requirements_summary = ?, ranking_name = ?, ranking_year = ?, ranking_tier = ?,
          official_url = ?, admissions_url = ?, source_url = ?, last_checked_at = ?,
          is_verified = ?, is_demo = ?, updated_at = ?
      WHERE id = ?
    `).run(
      String(body.name ?? existing.name).trim(),
      String(body.short_name ?? existing.short_name).trim(),
      body.category && ['uz_state', 'private', 'diplomatic', 'top1000'].includes(body.category) ? body.category : existing.category,
      String(body.country ?? existing.country).trim(),
      String(body.city ?? existing.city).trim(),
      String(body.description ?? existing.description).trim(),
      String(body.languages ?? existing.languages).trim(),
      String(body.tuition_display ?? existing.tuition_display).trim(),
      body.has_scholarship !== undefined ? (body.has_scholarship ? 1 : 0) : existing.has_scholarship,
      String(body.scholarship_summary ?? existing.scholarship_summary).trim(),
      String(body.deadline_info ?? existing.deadline_info).trim(),
      String(body.requirements_summary ?? existing.requirements_summary).trim(),
      String(body.ranking_name ?? existing.ranking_name).trim(),
      body.ranking_year !== undefined ? (body.ranking_year ? Number(body.ranking_year) : null) : existing.ranking_year,
      String(body.ranking_tier ?? existing.ranking_tier).trim(),
      String(body.official_url ?? existing.official_url).trim(),
      String(body.admissions_url ?? existing.admissions_url).trim(),
      String(body.source_url ?? existing.source_url).trim(),
      String(body.last_checked_at ?? now.slice(0, 10)).trim(),
      body.is_verified !== undefined ? (body.is_verified ? 1 : 0) : existing.is_verified,
      body.is_demo !== undefined ? (body.is_demo ? 1 : 0) : existing.is_demo,
      now,
      id
    );

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'UNIVERSITY_UPDATED',
      targetType: 'university',
      targetId: id,
      details: String(body.name ?? existing.name),
    });

    const updated = db.prepare('SELECT * FROM universities WHERE id = ?').get(id);
    return sendJson(res, 200, { message: 'Universitet ma’lumotlari yangilandi.', university: updated });
  }

  if (adminUniMatch && req.method === 'DELETE') {
    const id = Number(adminUniMatch[1]);
    const info = db.prepare('DELETE FROM universities WHERE id = ?').run(id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Universitet topilmadi.' });
    logAudit(db, { actorId: currentUser.id, actorEmail: currentUser.email, action: 'UNIVERSITY_DELETED', targetType: 'university', targetId: id });
    return sendJson(res, 200, { message: 'Universitet o‘chirildi.' });
  }

  // Dasturlar qo'shish / tahrirlash
  if (pathname === '/api/admin/programs' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const universityId = Number(body.university_id);
    const name = String(body.name || '').trim();
    const field = String(body.field || '').trim();
    const degreeLevel = body.degree_level === 'Magistratura' ? 'Magistratura' : 'Bakalavr';
    if (!universityId || !name || !field) {
      return sendJson(res, 400, { error: 'Universitet, yo‘nalish nomi va soha majburiy.' });
    }
    const uni = db.prepare('SELECT official_url FROM universities WHERE id = ?').get(universityId);
    if (!uni) return sendJson(res, 404, { error: 'Universitet topilmadi.' });

    const id = db.prepare(`
      INSERT INTO programs (
        university_id, name, field, degree_level, language, tuition_display, tuition_usd,
        has_scholarship, min_ielts, min_gpa, subjects, requirements, deadline_info,
        official_url, source_url, last_checked_at, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      universityId, name, field, degreeLevel,
      String(body.language || 'Ingliz').trim(),
      String(body.tuition_display || 'Rasmiy saytdan tekshiring').trim(),
      Number(body.tuition_usd) || 0,
      body.has_scholarship ? 1 : 0,
      body.min_ielts ? Number(body.min_ielts) : null,
      body.min_gpa ? Number(body.min_gpa) : null,
      String(body.subjects || 'Matematika, Ingliz tili').trim(),
      String(body.requirements || 'Rasmiy qabul talablarini tekshiring').trim(),
      String(body.deadline_info || 'Rasmiy saytdan tekshiring').trim(),
      String(body.official_url || uni.official_url).trim(),
      String(body.source_url || uni.official_url).trim(),
      new Date().toISOString().slice(0, 10),
      body.is_demo ? 1 : 0
    ).lastInsertRowid;

    logAudit(db, { actorId: currentUser.id, actorEmail: currentUser.email, action: 'PROGRAM_CREATED', targetType: 'program', targetId: id, details: name });
    return sendJson(res, 201, { message: 'Yo‘nalish qo‘shildi.', program: db.prepare('SELECT * FROM programs WHERE id = ?').get(id) });
  }

  // Stipendiyalar qo'shish / tahrirlash
  if (pathname === '/api/admin/scholarships' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const provider = String(body.provider || '').trim();
    const country = String(body.country || '').trim();
    const officialUrl = String(body.official_url || '').trim();
    if (!title || !provider || !country || !officialUrl) {
      return sendJson(res, 400, { error: 'Stipendiya nomi, tashkilot, mamlakat va rasmiy URL majburiy.' });
    }

    const id = db.prepare(`
      INSERT INTO scholarships (
        title, provider, country, university_id, coverage, degree_levels,
        eligibility, deadline_info, official_url, source_url, last_checked_at, is_verified, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      title, provider, country, body.university_id ? Number(body.university_id) : null,
      String(body.coverage || 'Rasmiy nizomga ko‘ra').trim(),
      String(body.degree_levels || 'Bakalavr, Magistratura').trim(),
      String(body.eligibility || 'Rasmiy sahifada ko‘rsatilgan talablar').trim(),
      String(body.deadline_info || 'Rasmiy saytdan tekshiring').trim(),
      officialUrl,
      String(body.source_url || officialUrl).trim(),
      new Date().toISOString().slice(0, 10),
      body.is_verified ? 1 : 0,
      body.is_demo ? 1 : 0
    ).lastInsertRowid;

    logAudit(db, { actorId: currentUser.id, actorEmail: currentUser.email, action: 'SCHOLARSHIP_CREATED', targetType: 'scholarship', targetId: id, details: title });
    return sendJson(res, 201, { message: 'Stipendiya qo‘shildi.', scholarship: db.prepare('SELECT * FROM scholarships WHERE id = ?').get(id) });
  }

  const adminSchMatch = pathname.match(/^\/api\/admin\/scholarships\/(\d+)$/);
  if (adminSchMatch && req.method === 'DELETE') {
    const id = Number(adminSchMatch[1]);
    const info = db.prepare('DELETE FROM scholarships WHERE id = ?').run(id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Stipendiya topilmadi.' });
    return sendJson(res, 200, { message: 'Stipendiya o‘chirildi.' });
  }

  // Bosh sahifa ko'rsatkichlari va kontentini yangilash
  if (pathname === '/api/admin/metrics' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const items = Array.isArray(body.metrics) ? body.metrics : [];
    const stmt = db.prepare(`UPDATE site_metrics SET label = ?, value = ?, is_sample = ?, note = ? WHERE key = ?`);
    for (const m of items) {
      if (!m.key) continue;
      stmt.run(String(m.label || '').trim(), String(m.value || '').trim(), m.is_sample ? 1 : 0, String(m.note || '').trim(), String(m.key));
    }
    logAudit(db, { actorId: currentUser.id, actorEmail: currentUser.email, action: 'SITE_METRICS_UPDATED', targetType: 'site_metrics' });
    return sendJson(res, 200, { message: 'Bosh sahifa ko‘rsatkichlari yangilandi.', metrics: db.prepare('SELECT * FROM site_metrics ORDER BY sort_order ASC').all() });
  }

  if (pathname === '/api/admin/content' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const content = body.content || {};
    const now = new Date().toISOString();
    const stmt = db.prepare(`INSERT INTO site_content (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`);
    for (const [k, v] of Object.entries(content)) {
      stmt.run(k, String(v ?? '').trim(), now);
    }
    logAudit(db, { actorId: currentUser.id, actorEmail: currentUser.email, action: 'SITE_CONTENT_UPDATED', targetType: 'site_content' });
    return sendJson(res, 200, { message: 'Bosh sahifa kontenti yangilandi.' });
  }

  // Shikoyatlar
  if (pathname === '/api/admin/reports' && req.method === 'GET') {
    const rows = db.prepare(`
      SELECT r.*, rep.full_name AS reporter_name, rep.email AS reporter_email,
             tgt.full_name AS target_name, tgt.email AS target_email
      FROM complaints r
      JOIN users rep ON rep.id = r.reporter_id
      LEFT JOIN users tgt ON tgt.id = r.target_user_id
      ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'reviewing' THEN 1 ELSE 2 END, r.id DESC
    `).all();
    return sendJson(res, 200, { reports: rows });
  }

  const reportResolveMatch = pathname.match(/^\/api\/admin\/reports\/(\d+)\/resolve$/);
  if (reportResolveMatch && req.method === 'POST') {
    const id = Number(reportResolveMatch[1]);
    const existing = db.prepare('SELECT * FROM complaints WHERE id = ?').get(id);
    if (!existing) return sendJson(res, 404, { error: 'Shikoyat topilmadi.' });

    const body = await readJsonBody(req);
    const status = ['reviewing', 'resolved', 'dismissed'].includes(body.status) ? body.status : 'resolved';
    const resolution = String(body.admin_resolution || '').trim();
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE complaints SET status = ?, admin_resolution = ?, resolved_by = ?, resolved_at = ?
      WHERE id = ?
    `).run(status, resolution, currentUser.id, now, id);

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: `COMPLAINT_${status.toUpperCase()}`,
      targetType: 'complaint',
      targetId: id,
      details: resolution,
    });

    return sendJson(res, 200, { message: 'Shikoyat holati yangilandi.' });
  }

  // Muhim amallar tarixi (Audit Logs)
  if (pathname === '/api/admin/audit-logs' && req.method === 'GET') {
    const logs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120').all();
    return sendJson(res, 200, { logs });
  }

  return false;
}

module.exports = { handleAdminRoutes };
