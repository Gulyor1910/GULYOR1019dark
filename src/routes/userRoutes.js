const { sendJson, readJsonBody } = require('../httpHelpers');

const VALID_APP_STATUSES = ['rejalashtirilgan', 'tayyorlanmoqda', 'topshirildi', 'korib_chiqilmoqda', 'qabul_qilindi', 'rad_etildi'];
const VALID_DOC_STATUSES = ['rejalashtirilgan', 'tayyorlanmoqda', 'tayyor', 'yuborildi'];

function computeRecommendations(db, profile) {
  const programs = db.prepare(`
    SELECT p.*, u.name AS university_name, u.short_name, u.category, u.country, u.city,
           u.has_scholarship AS uni_has_scholarship, u.scholarship_summary, u.official_url AS uni_official_url,
           u.admissions_url, u.is_demo AS uni_is_demo, u.is_verified AS uni_is_verified
    FROM programs p
    JOIN universities u ON u.id = p.university_id
  `).all();

  const interests = String(profile?.interests || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  const subjects = String(profile?.subjects || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  const countries = String(profile?.target_countries || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  const goal = String(profile?.education_goal || '').toLowerCase();
  const ielts = profile?.ielts_score != null ? Number(profile.ielts_score) : null;
  const gpa = profile?.gpa_score != null ? Number(profile.gpa_score) : null;
  const budget = profile?.budget_usd != null ? Number(profile.budget_usd) : null;
  const needsScholarship = Boolean(profile?.needs_scholarship);

  const scored = programs.map((p) => {
    let score = 0;
    const reasons = [];
    const warnings = [];

    if (goal && p.degree_level.toLowerCase() === goal) {
      score += 20;
      reasons.push(`Ta’lim darajasi maqsadingizga mos (${p.degree_level})`);
    }

    if (countries.length > 0) {
      const matchCountry = countries.some((c) => p.country.toLowerCase().includes(c) || c.includes(p.country.toLowerCase()));
      if (matchCountry) {
        score += 20;
        reasons.push(`Tanlangan mamlakatga mos (${p.country})`);
      }
    }

    if (interests.length > 0) {
      const hay = `${p.field} ${p.name}`.toLowerCase();
      const matchedInterests = interests.filter((i) => hay.includes(i) || i.split(/\s+/).some((w) => w.length > 2 && hay.includes(w)));
      if (matchedInterests.length > 0) {
        score += 25;
        reasons.push(`Qiziqishlaringizga mos yo‘nalish (${p.field})`);
      }
    }

    if (subjects.length > 0) {
      const subjHay = p.subjects.toLowerCase();
      const matchedSubj = subjects.filter((s) => subjHay.includes(s));
      if (matchedSubj.length > 0) {
        score += 15;
        reasons.push(`Asosiy fanlaringizga mos (${matchedSubj.join(', ')})`);
      }
    }

    if (needsScholarship && (p.has_scholarship || p.uni_has_scholarship)) {
      score += 12;
      reasons.push('Grant yoki stipendiya imkoniyati ko‘rsatilgan');
    }

    if (budget !== null && !Number.isNaN(budget)) {
      if ((p.tuition_usd || 0) <= budget) {
        score += 10;
        reasons.push('Yillik o‘qish xarajati ko‘rsatilgan budjetingiz doirasida');
      } else if (p.has_scholarship) {
        warnings.push('Kontrakt budjetingizdan yuqori, biroq grant/stipendiya imkoniyatini tekshirish mumkin');
      } else {
        warnings.push('Ko‘rsatilgan kontrakt budjetingizdan yuqori bo‘lishi mumkin');
      }
    }

    if (ielts !== null && !Number.isNaN(ielts) && p.min_ielts != null) {
      if (ielts >= p.min_ielts) {
        score += 10;
        reasons.push(`Til darajangiz (IELTS ${ielts}) minimal namunaviy ko‘rsatkichga mos (${p.min_ielts}+)`);
      } else {
        warnings.push(`Til ko‘rsatkichi bo‘yicha qo‘shimcha tayyorgarlik kerak bo‘lishi mumkin (namunaviy talab: ${p.min_ielts}+)`);
      }
    }

    if (gpa !== null && !Number.isNaN(gpa) && p.min_gpa != null) {
      if (gpa >= p.min_gpa) {
        score += 8;
        reasons.push(`Akademik ko‘rsatkichingiz (${gpa}) mos diapazonda`);
      } else {
        warnings.push(`Akademik ko‘rsatkich bo‘yicha raqobat yuqori bo‘lishi mumkin`);
      }
    }

    if (reasons.length === 0) {
      reasons.push('Umumiy katalog mosligi asosida ko‘rsatildi — aniqroq tavsiya uchun profil maydonlarini to‘ldiring');
    }

    return {
      ...p,
      match_score: Math.min(100, score),
      reasons,
      warnings,
    };
  });

  scored.sort((a, b) => b.match_score - a.match_score);
  return scored.slice(0, 10);
}

async function handleUserRoutes(req, res, pathname, url, db, currentUser) {
  if (!pathname.startsWith('/api/user/')) return false;
  if (!currentUser) {
    return sendJson(res, 401, { error: 'Bu bo‘limdan foydalanish uchun tizimga kiring.' });
  }
  if (currentUser.is_restricted) {
    return sendJson(res, 403, { error: 'Hisobingiz cheklangan.' });
  }

  if (pathname === '/api/user/studio-draft' && req.method === 'GET') {
    const row = db.prepare('SELECT payload, updated_at FROM user_studio_drafts WHERE user_id = ?').get(currentUser.id);
    let draft = {};
    try { draft = row ? JSON.parse(row.payload) : {}; } catch { draft = {}; }
    return sendJson(res, 200, { draft, updated_at: row?.updated_at || null });
  }

  if (pathname === '/api/user/studio-draft' && req.method === 'PUT') {
    const body = await readJsonBody(req, 256 * 1024);
    if (!body.draft || typeof body.draft !== 'object' || Array.isArray(body.draft)) {
      return sendJson(res, 400, { error: 'Hujjat qoralamasi formati noto‘g‘ri.' });
    }
    const allowed = ['docType', 'docLang', 'fullName', 'city', 'degree', 'gpa', 'langLevel', 'targetUni', 'targetProgram', 'education', 'experience', 'skills', 'motivation', 'customOutput'];
    const draft = {};
    for (const key of allowed) {
      if (body.draft[key] === undefined) continue;
      if (typeof body.draft[key] !== 'string' && typeof body.draft[key] !== 'number') {
        return sendJson(res, 400, { error: `“${key}” maydonining formati noto‘g‘ri.` });
      }
      const value = String(body.draft[key]);
      if (value.length > 20000) return sendJson(res, 400, { error: 'Qoralama maydonlaridan biri 20 000 belgidan oshdi.' });
      draft[key] = value;
    }
    if (!['cv', 'sop'].includes(draft.docType || 'cv')) return sendJson(res, 400, { error: 'Hujjat turi noto‘g‘ri.' });
    if (!['uz', 'en'].includes(draft.docLang || 'uz')) return sendJson(res, 400, { error: 'Hujjat tili noto‘g‘ri.' });
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO user_studio_drafts (user_id, payload, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`)
      .run(currentUser.id, JSON.stringify(draft), now);
    return sendJson(res, 200, { message: 'Qoralama serverda saqlandi.', updated_at: now });
  }

  // Profil
  if (pathname === '/api/user/profile' && req.method === 'GET') {
    let profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(currentUser.id);
    if (!profile) {
      const now = new Date().toISOString();
      db.prepare('INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)').run(currentUser.id, now);
      profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(currentUser.id);
    }
    return sendJson(res, 200, {
      user: { id: currentUser.id, email: currentUser.email, full_name: currentUser.full_name, role: currentUser.role },
      profile,
    });
  }

  if (pathname === '/api/user/profile' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const fullName = String(body.full_name || currentUser.full_name).trim();
    if (fullName.length < 2) {
      return sendJson(res, 400, { error: 'Ism-familiya kamida 2 ta belgidan iborat bo‘lishi kerak.' });
    }

    const ieltsScore = body.ielts_score === '' || body.ielts_score === null || body.ielts_score === undefined ? null : Number(body.ielts_score);
    const gpaScore = body.gpa_score === '' || body.gpa_score === null || body.gpa_score === undefined ? null : Number(body.gpa_score);
    const budgetUsd = body.budget_usd === '' || body.budget_usd === null || body.budget_usd === undefined ? null : Number(body.budget_usd);

    if (ieltsScore !== null && (Number.isNaN(ieltsScore) || ieltsScore < 0 || ieltsScore > 9)) {
      return sendJson(res, 400, { error: 'IELTS balli 0 dan 9 gacha bo‘lishi kerak.' });
    }
    if (gpaScore !== null && (Number.isNaN(gpaScore) || gpaScore < 0 || gpaScore > 5)) {
      return sendJson(res, 400, { error: 'GPA / baho ko‘rsatkichi 0 dan 5 gacha bo‘lishi kerak.' });
    }
    if (budgetUsd !== null && (Number.isNaN(budgetUsd) || budgetUsd < 0)) {
      return sendJson(res, 400, { error: 'Budjet manfiy bo‘lmasligi kerak.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, currentUser.id);
    db.prepare(`
      UPDATE user_profiles
      SET phone = ?, city = ?, education_goal = ?, target_countries = ?, interests = ?, subjects = ?,
          language_level = ?, ielts_score = ?, gpa_score = ?, budget_usd = ?, needs_scholarship = ?, bio = ?, updated_at = ?
      WHERE user_id = ?
    `).run(
      String(body.phone || '').trim(),
      String(body.city || '').trim(),
      String(body.education_goal || 'Bakalavr').trim(),
      String(body.target_countries || '').trim(),
      String(body.interests || '').trim(),
      String(body.subjects || '').trim(),
      String(body.language_level || '').trim(),
      ieltsScore,
      gpaScore,
      budgetUsd,
      body.needs_scholarship ? 1 : 0,
      String(body.bio || '').trim(),
      now,
      currentUser.id
    );

    const updated = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(currentUser.id);
    return sendJson(res, 200, { message: 'Profil ma’lumotlari saqlandi.', profile: updated, full_name: fullName });
  }

  // Tavsiya tizimi
  if (pathname === '/api/user/recommendations' && req.method === 'GET') {
    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(currentUser.id);
    const recommendations = computeRecommendations(db, profile);
    return sendJson(res, 200, {
      recommendations,
      disclaimer:
        'Muhim eslatma: Ushbu tavsiyalar siz kiritgan profil ma’lumotlari va katalogdagi namunaviy shartlar asosida saralandi. Tavsiya qabul yoki grant olish kafolatini bermaydi; qabul talablari va muddatlar o‘zgarishi mumkinligi sababli rasmiy universitet sahifasini albatta tekshiring.',
    });
  }

  // Saqlangan universitet va stipendiyalar
  if (pathname === '/api/user/saved' && req.method === 'GET') {
    const savedUnis = db.prepare(`
      SELECT si.id AS saved_id, si.created_at AS saved_at, u.*
      FROM saved_items si
      JOIN universities u ON u.id = si.item_id
      WHERE si.user_id = ? AND si.item_type = 'university'
      ORDER BY si.id DESC
    `).all(currentUser.id);

    const savedScholarships = db.prepare(`
      SELECT si.id AS saved_id, si.created_at AS saved_at, s.*
      FROM saved_items si
      JOIN scholarships s ON s.id = si.item_id
      WHERE si.user_id = ? AND si.item_type = 'scholarship'
      ORDER BY si.id DESC
    `).all(currentUser.id);

    const rawIds = db.prepare('SELECT item_type, item_id FROM saved_items WHERE user_id = ?').all(currentUser.id);
    return sendJson(res, 200, {
      universities: savedUnis,
      scholarships: savedScholarships,
      keys: rawIds.map((r) => `${r.item_type}:${r.item_id}`),
    });
  }

  if (pathname === '/api/user/saved' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const itemType = body.item_type;
    const itemId = Number(body.item_id);
    if (!['university', 'scholarship'].includes(itemType) || !Number.isInteger(itemId) || itemId <= 0) {
      return sendJson(res, 400, { error: 'Saqlanadigan element turi yoki ID noto‘g‘ri.' });
    }

    const existsTable = itemType === 'university' ? 'universities' : 'scholarships';
    const target = db.prepare(`SELECT id FROM ${existsTable} WHERE id = ?`).get(itemId);
    if (!target) {
      return sendJson(res, 404, { error: 'Tanlangan ma’lumot topilmadi.' });
    }

    const existing = db.prepare('SELECT id FROM saved_items WHERE user_id = ? AND item_type = ? AND item_id = ?').get(currentUser.id, itemType, itemId);
    if (existing) {
      db.prepare('DELETE FROM saved_items WHERE id = ?').run(existing.id);
      return sendJson(res, 200, { saved: false, message: 'Saqlanganlardan olib tashlandi.' });
    }

    db.prepare('INSERT INTO saved_items (user_id, item_type, item_id, created_at) VALUES (?, ?, ?, ?)').run(
      currentUser.id, itemType, itemId, new Date().toISOString()
    );
    return sendJson(res, 201, { saved: true, message: 'Saqlanganlarga qo‘shildi.' });
  }

  // Arizalar
  if (pathname === '/api/user/applications' && req.method === 'GET') {
    const apps = db.prepare(`
      SELECT a.*, u.admissions_url, u.official_url
      FROM user_applications a
      LEFT JOIN universities u ON u.id = a.university_id
      WHERE a.user_id = ?
      ORDER BY a.id DESC
    `).all(currentUser.id);
    return sendJson(res, 200, { applications: apps });
  }

  if (pathname === '/api/user/applications' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const universityId = body.university_id ? Number(body.university_id) : null;
    let universityName = String(body.university_name || '').trim();
    const programName = String(body.program_name || '').trim();
    const status = VALID_APP_STATUSES.includes(body.status) ? body.status : 'rejalashtirilgan';

    if (universityId) {
      const u = db.prepare('SELECT name FROM universities WHERE id = ?').get(universityId);
      if (u && !universityName) universityName = u.name;
    }
    if (!universityName || !programName) {
      return sendJson(res, 400, { error: 'Universitet nomi va yo‘nalish nomi kiritilishi shart.' });
    }

    const now = new Date().toISOString();
    const id = db.prepare(`
      INSERT INTO user_applications (user_id, university_id, university_name, program_name, status, deadline, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      currentUser.id, universityId, universityName, programName, status,
      String(body.deadline || '').trim(), String(body.notes || '').trim(), now, now
    ).lastInsertRowid;

    const app = db.prepare('SELECT * FROM user_applications WHERE id = ?').get(id);
    return sendJson(res, 201, { message: 'Ariza qo‘shildi.', application: app });
  }

  const appMatch = pathname.match(/^\/api\/user\/applications\/(\d+)$/);
  if (appMatch && req.method === 'PATCH') {
    const appId = Number(appMatch[1]);
    const existing = db.prepare('SELECT * FROM user_applications WHERE id = ? AND user_id = ?').get(appId, currentUser.id);
    if (!existing) return sendJson(res, 404, { error: 'Ariza topilmadi.' });

    const body = await readJsonBody(req);
    const status = body.status && VALID_APP_STATUSES.includes(body.status) ? body.status : existing.status;
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE user_applications SET status = ?, deadline = ?, notes = ?, program_name = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      status,
      body.deadline !== undefined ? String(body.deadline).trim() : existing.deadline,
      body.notes !== undefined ? String(body.notes).trim() : existing.notes,
      body.program_name !== undefined ? String(body.program_name).trim() || existing.program_name : existing.program_name,
      now, appId, currentUser.id
    );
    const updated = db.prepare('SELECT * FROM user_applications WHERE id = ?').get(appId);
    return sendJson(res, 200, { message: 'Ariza yangilandi.', application: updated });
  }

  if (appMatch && req.method === 'DELETE') {
    const appId = Number(appMatch[1]);
    const info = db.prepare('DELETE FROM user_applications WHERE id = ? AND user_id = ?').run(appId, currentUser.id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Ariza topilmadi.' });
    return sendJson(res, 200, { message: 'Ariza o‘chirildi.' });
  }

  // Hujjatlar ro'yxati
  if (pathname === '/api/user/documents' && req.method === 'GET') {
    const docs = db.prepare(`
      SELECT d.*, a.university_name, a.program_name
      FROM user_documents d
      LEFT JOIN user_applications a ON a.id = d.application_id
      WHERE d.user_id = ?
      ORDER BY d.id DESC
    `).all(currentUser.id);
    return sendJson(res, 200, { documents: docs });
  }

  if (pathname === '/api/user/documents' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const category = String(body.category || 'Boshqa').trim();
    const status = VALID_DOC_STATUSES.includes(body.status) ? body.status : 'rejalashtirilgan';
    const applicationId = body.application_id ? Number(body.application_id) : null;

    if (!title) {
      return sendJson(res, 400, { error: 'Hujjat nomi bo‘sh bo‘lmasligi kerak.' });
    }
    if (applicationId) {
      const app = db.prepare('SELECT id FROM user_applications WHERE id = ? AND user_id = ?').get(applicationId, currentUser.id);
      if (!app) return sendJson(res, 400, { error: 'Bog‘langan ariza sizga tegishli emas.' });
    }

    const now = new Date().toISOString();
    const id = db.prepare(`
      INSERT INTO user_documents (user_id, application_id, title, category, status, due_date, notes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(currentUser.id, applicationId, title, category, status, String(body.due_date || '').trim(), String(body.notes || '').trim(), now).lastInsertRowid;

    const doc = db.prepare('SELECT * FROM user_documents WHERE id = ?').get(id);
    return sendJson(res, 201, { message: 'Hujjat qo‘shildi.', document: doc });
  }

  const docMatch = pathname.match(/^\/api\/user\/documents\/(\d+)$/);
  if (docMatch && req.method === 'PATCH') {
    const docId = Number(docMatch[1]);
    const existing = db.prepare('SELECT * FROM user_documents WHERE id = ? AND user_id = ?').get(docId, currentUser.id);
    if (!existing) return sendJson(res, 404, { error: 'Hujjat topilmadi.' });

    const body = await readJsonBody(req);
    const status = body.status && VALID_DOC_STATUSES.includes(body.status) ? body.status : existing.status;
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE user_documents SET title = ?, category = ?, status = ?, due_date = ?, notes = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      body.title !== undefined ? String(body.title).trim() || existing.title : existing.title,
      body.category !== undefined ? String(body.category).trim() || existing.category : existing.category,
      status,
      body.due_date !== undefined ? String(body.due_date).trim() : existing.due_date,
      body.notes !== undefined ? String(body.notes).trim() : existing.notes,
      now, docId, currentUser.id
    );

    const updated = db.prepare('SELECT * FROM user_documents WHERE id = ?').get(docId);
    return sendJson(res, 200, { message: 'Hujjat holati yangilandi.', document: updated });
  }

  if (docMatch && req.method === 'DELETE') {
    const docId = Number(docMatch[1]);
    const info = db.prepare('DELETE FROM user_documents WHERE id = ? AND user_id = ?').run(docId, currentUser.id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Hujjat topilmadi.' });
    return sendJson(res, 200, { message: 'Hujjat o‘chirildi.' });
  }

  // Eslatmalar
  if (pathname === '/api/user/notes' && req.method === 'GET') {
    const notes = db.prepare('SELECT * FROM user_notes WHERE user_id = ? ORDER BY is_done ASC, id DESC').all(currentUser.id);
    return sendJson(res, 200, { notes });
  }

  if (pathname === '/api/user/notes' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    if (!title) return sendJson(res, 400, { error: 'Eslatma sarlavhasi majburiy.' });
    const id = db.prepare(`
      INSERT INTO user_notes (user_id, title, content, remind_at, is_done, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(currentUser.id, title, content, String(body.remind_at || '').trim(), new Date().toISOString()).lastInsertRowid;
    const note = db.prepare('SELECT * FROM user_notes WHERE id = ?').get(id);
    return sendJson(res, 201, { message: 'Eslatma saqlandi.', note });
  }

  const noteMatch = pathname.match(/^\/api\/user\/notes\/(\d+)$/);
  if (noteMatch && req.method === 'PATCH') {
    const noteId = Number(noteMatch[1]);
    const existing = db.prepare('SELECT * FROM user_notes WHERE id = ? AND user_id = ?').get(noteId, currentUser.id);
    if (!existing) return sendJson(res, 404, { error: 'Eslatma topilmadi.' });
    const body = await readJsonBody(req);
    const isDone = body.is_done !== undefined ? (body.is_done ? 1 : 0) : existing.is_done;
    db.prepare('UPDATE user_notes SET is_done = ?, title = ?, content = ? WHERE id = ? AND user_id = ?').run(
      isDone,
      body.title !== undefined ? String(body.title).trim() || existing.title : existing.title,
      body.content !== undefined ? String(body.content).trim() : existing.content,
      noteId,
      currentUser.id
    );
    const note = db.prepare('SELECT * FROM user_notes WHERE id = ?').get(noteId);
    return sendJson(res, 200, { note });
  }

  if (noteMatch && req.method === 'DELETE') {
    const noteId = Number(noteMatch[1]);
    const info = db.prepare('DELETE FROM user_notes WHERE id = ? AND user_id = ?').run(noteId, currentUser.id);
    if (info.changes === 0) return sendJson(res, 404, { error: 'Eslatma topilmadi.' });
    return sendJson(res, 200, { message: 'Eslatma o‘chirildi.' });
  }

  return false;
}

module.exports = { handleUserRoutes };
