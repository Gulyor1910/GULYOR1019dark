const { logAudit } = require('../db');
const { sendJson, readJsonBody } = require('../httpHelpers');
const { sendTelegramNotification } = require('../telegram');

async function handleChatRoutes(req, res, pathname, url, db, currentUser, sseHub) {
  if (!pathname.startsWith('/api/chats')) return false;

  if (!currentUser) {
    return sendJson(res, 401, { error: 'Suhbatlardan foydalanish uchun tizimga kiring.' });
  }
  if (currentUser.is_restricted) {
    return sendJson(res, 403, { error: 'Hisobingiz cheklangan.' });
  }

  // Real-vaqt SSE oqimi
  if (pathname === '/api/chats/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ user_id: currentUser.id, time: new Date().toISOString() })}\n\n`);
    sseHub.subscribe(currentUser.id, res);

    const keepAlive = setInterval(() => {
      try {
        res.write(`event: ping\ndata: ${JSON.stringify({ time: new Date().toISOString() })}\n\n`);
      } catch {
        clearInterval(keepAlive);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseHub.unsubscribe(currentUser.id, res);
    });
    return true;
  }

  // Foydalanuvchi yoki tasdiqlangan mentorning o'z suhbatlari
  if (pathname === '/api/chats' && req.method === 'GET') {
    const rows = db.prepare(`
      SELECT c.*,
             su.full_name AS student_name,
             mu.full_name AS mentor_name,
             ma.admitted_university AS mentor_university,
             ma.avatar_url AS mentor_avatar,
             (SELECT body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
             (SELECT created_at FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_at,
             (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != ? AND m.is_read = 0) AS unread_count
      FROM conversations c
      JOIN users su ON su.id = c.student_user_id
      JOIN users mu ON mu.id = c.mentor_user_id
      LEFT JOIN mentor_applications ma ON ma.user_id = c.mentor_user_id
      WHERE c.student_user_id = ? OR c.mentor_user_id = ?
      ORDER BY c.updated_at DESC, c.id DESC
    `).all(currentUser.id, currentUser.id, currentUser.id);

    return sendJson(res, 200, { conversations: rows });
  }

  // Foydalanuvchi mentor bilan suhbatga so'rov yuboradi
  if (pathname === '/api/chats/request' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const mentorUserId = Number(body.mentor_user_id);
    const topic = String(body.topic || '').trim();

    if (!Number.isInteger(mentorUserId) || mentorUserId <= 0) {
      return sendJson(res, 400, { error: 'Mentor tanlanmagan.' });
    }
    if (mentorUserId === currentUser.id) {
      return sendJson(res, 400, { error: 'O‘zingizga suhbat so‘rovi yubora olmaysiz.' });
    }
    if (!topic || topic.length < 5) {
      return sendJson(res, 400, { error: 'Iltimos, maslahat mavzusini kamida 5 ta belgi bilan yozing.' });
    }

    const mentor = db.prepare(`
      SELECT u.id, u.full_name, u.role, u.is_restricted, ma.status AS app_status
      FROM users u
      JOIN mentor_applications ma ON ma.user_id = u.id
      WHERE u.id = ?
    `).get(mentorUserId);

    if (!mentor || mentor.role !== 'mentor' || mentor.app_status !== 'approved' || mentor.is_restricted) {
      return sendJson(res, 404, { error: 'Tasdiqlangan va faol mentor topilmadi.' });
    }

    const existingOpen = db.prepare(`
      SELECT id, status FROM conversations
      WHERE student_user_id = ? AND mentor_user_id = ? AND status IN ('pending', 'active')
    `).get(currentUser.id, mentorUserId);

    if (existingOpen) {
      return sendJson(res, 409, {
        error:
          existingOpen.status === 'pending'
            ? 'Bu mentorga yuborilgan so‘rovingiz hali ko‘rib chiqilmoqda.'
            : 'Bu mentor bilan faol suhbatingiz allaqachon mavjud.',
        conversation_id: existingOpen.id,
      });
    }

    const now = new Date().toISOString();
    const convId = db.prepare(`
      INSERT INTO conversations (student_user_id, mentor_user_id, topic, initiated_by, status, created_at, updated_at)
      VALUES (?, ?, ?, 'student', 'pending', ?, ?)
    `).run(currentUser.id, mentorUserId, topic, now, now).lastInsertRowid;

    sseHub.emitToUser(mentorUserId, 'chat_request', {
      conversation_id: convId,
      student_name: currentUser.full_name,
      topic,
    });
    void sendTelegramNotification(db, mentorUserId, `EduPath: sizga yangi mentorlik surovi keldi. Mavzu: ${topic}`);

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'CHAT_REQUEST_CREATED',
      targetType: 'conversation',
      targetId: convId,
      details: `Mentor ID: ${mentorUserId}`,
    });

    const created = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    return sendJson(res, 201, {
      message: 'Suhbat so‘rovi yuborildi. Mentor yoki administrator qabul qilmaguncha yozishma yopiq turadi.',
      conversation: created,
    });
  }

  // Mentor foydalanuvchiga birinchi bo'lib yozishi (FAQAT administrator ruxsat bergan bo'lsa!)
  if (pathname === '/api/chats/initiate' && req.method === 'POST') {
    if (!currentUser.is_approved_mentor) {
      return sendJson(res, 403, { error: 'Faqat tasdiqlangan mentorlar suhbat boshlashi mumkin.' });
    }

    const body = await readJsonBody(req);
    const studentUserId = Number(body.student_user_id);
    const topic = String(body.topic || 'Mentor maslahati').trim();
    const firstMessage = String(body.message || '').trim();

    if (!Number.isInteger(studentUserId) || studentUserId <= 0) {
      return sendJson(res, 400, { error: 'Foydalanuvchi tanlanmagan.' });
    }
    if (!firstMessage) {
      return sendJson(res, 400, { error: 'Birinchi xabar matnini kiriting.' });
    }

    const perm = db.prepare(`
      SELECT can_initiate FROM mentor_user_permissions
      WHERE mentor_user_id = ? AND student_user_id = ?
    `).get(currentUser.id, studentUserId);

    if (!perm || !perm.can_initiate) {
      return sendJson(res, 403, {
        error: 'Sizga bu foydalanuvchiga birinchi bo‘lib yozish ruxsati administrator tomonidan berilmagan.',
      });
    }

    const student = db.prepare('SELECT id, full_name, is_restricted FROM users WHERE id = ?').get(studentUserId);
    if (!student || student.is_restricted) {
      return sendJson(res, 404, { error: 'Foydalanuvchi topilmadi yoki hisobi cheklangan.' });
    }

    const existingActive = db.prepare(`
      SELECT id FROM conversations
      WHERE student_user_id = ? AND mentor_user_id = ? AND status = 'active'
    `).get(studentUserId, currentUser.id);

    const now = new Date().toISOString();
    let convId;
    if (existingActive) {
      convId = existingActive.id;
      db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, convId);
    } else {
      convId = db.prepare(`
        INSERT INTO conversations (student_user_id, mentor_user_id, topic, initiated_by, status, created_at, updated_at)
        VALUES (?, ?, ?, 'mentor', 'active', ?, ?)
      `).run(studentUserId, currentUser.id, topic, now, now).lastInsertRowid;
    }

    const msgId = db.prepare(`
      INSERT INTO messages (conversation_id, sender_id, body, is_read, created_at)
      VALUES (?, ?, ?, 0, ?)
    `).run(convId, currentUser.id, firstMessage, now).lastInsertRowid;

    const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(msgId);
    sseHub.emitToUser(studentUserId, 'new_message', { conversation_id: convId, message: msg });
    void sendTelegramNotification(db, studentUserId, `EduPath: ${currentUser.full_name} sizga yangi xabar yubordi.`);

    return sendJson(res, 201, {
      message: 'Foydalanuvchiga xabar yuborildi.',
      conversation_id: convId,
      sent_message: msg,
    });
  }

  // Muayyan suhbat tafsilotlari va xabarlari
  const msgMatch = pathname.match(/^\/api\/chats\/(\d+)\/messages$/);
  if (msgMatch) {
    const convId = Number(msgMatch[1]);
    const conv = db.prepare(`
      SELECT c.*,
             su.full_name AS student_name,
             mu.full_name AS mentor_name,
             ma.admitted_university AS mentor_university,
             ma.avatar_url AS mentor_avatar
      FROM conversations c
      JOIN users su ON su.id = c.student_user_id
      JOIN users mu ON mu.id = c.mentor_user_id
      LEFT JOIN mentor_applications ma ON ma.user_id = c.mentor_user_id
      WHERE c.id = ?
    `).get(convId);

    if (!conv) {
      return sendJson(res, 404, { error: 'Suhbat topilmadi.' });
    }
    if (conv.student_user_id !== currentUser.id && conv.mentor_user_id !== currentUser.id) {
      return sendJson(res, 403, { error: 'Siz faqat o‘zingizga tegishli suhbatlarni ko‘ra olasiz.' });
    }

    if (req.method === 'GET') {
      const now = new Date().toISOString();
      const readRes = db.prepare(`
        UPDATE messages
        SET is_read = 1, read_at = ?
        WHERE conversation_id = ? AND sender_id != ? AND is_read = 0
      `).run(now, convId, currentUser.id);

      if (readRes.changes > 0) {
        const otherId = conv.student_user_id === currentUser.id ? conv.mentor_user_id : conv.student_user_id;
        sseHub.emitToUser(otherId, 'read_receipt', { conversation_id: convId, read_at: now });
      }

      const messages = db.prepare(`
        SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = ?
        ORDER BY m.id ASC
      `).all(convId);

      return sendJson(res, 200, { conversation: conv, messages });
    }

    if (req.method === 'POST') {
      if (conv.status !== 'active') {
        return sendJson(res, 403, {
          error:
            conv.status === 'pending'
              ? 'Suhbat hali mentor yoki administrator tomonidan tasdiqlanmagan. Yozishma yopiq.'
              : 'Bu suhbat yopilgan yoki rad etilgan.',
        });
      }

      // Mentor tasdiqlanmagan bo'lsa yozish mumkin emas
      if (conv.mentor_user_id === currentUser.id && !currentUser.is_approved_mentor) {
        return sendJson(res, 403, { error: 'Tasdiqlanmagan mentor xabar yubora olmaydi.' });
      }

      const body = await readJsonBody(req);
      const text = String(body.body || '').trim();
      if (!text) {
        return sendJson(res, 400, { error: 'Xabar matni bo‘sh bo‘lmasligi kerak.' });
      }
      if (text.length > 2000) {
        return sendJson(res, 400, { error: 'Xabar uzunligi 2000 belgidan oshmasligi kerak.' });
      }

      const now = new Date().toISOString();
      const msgId = db.prepare(`
        INSERT INTO messages (conversation_id, sender_id, body, is_read, created_at)
        VALUES (?, ?, ?, 0, ?)
      `).run(convId, currentUser.id, text, now).lastInsertRowid;

      db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, convId);

      const message = db.prepare(`
        SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
        FROM messages m
        JOIN users u ON u.id = m.sender_id
        WHERE m.id = ?
      `).get(msgId);

      const otherId = conv.student_user_id === currentUser.id ? conv.mentor_user_id : conv.student_user_id;
      sseHub.emitToUser(otherId, 'new_message', { conversation_id: convId, message });
      void sendTelegramNotification(db, otherId, `EduPath: ${currentUser.full_name} sizga yangi mentorlik xabari yubordi.`);

      return sendJson(res, 201, { message });
    }
  }

  // Suhbatni yopish
  const closeMatch = pathname.match(/^\/api\/chats\/(\d+)\/close$/);
  if (closeMatch && req.method === 'POST') {
    const convId = Number(closeMatch[1]);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    if (!conv) return sendJson(res, 404, { error: 'Suhbat topilmadi.' });
    if (conv.student_user_id !== currentUser.id && conv.mentor_user_id !== currentUser.id) {
      return sendJson(res, 403, { error: 'Ruxsat yo‘q.' });
    }

    const body = await readJsonBody(req);
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE conversations SET status = 'closed', closed_by = ?, closed_reason = ?, updated_at = ?
      WHERE id = ?
    `).run(currentUser.id, String(body.reason || '').trim(), now, convId);

    const otherId = conv.student_user_id === currentUser.id ? conv.mentor_user_id : conv.student_user_id;
    sseHub.emitToUser(otherId, 'chat_status', { conversation_id: convId, status: 'closed' });

    return sendJson(res, 200, { message: 'Suhbat yopildi.' });
  }

  // Shikoyat qilish
  const reportMatch = pathname.match(/^\/api\/chats\/(\d+)\/report$/);
  if (reportMatch && req.method === 'POST') {
    const convId = Number(reportMatch[1]);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    if (!conv) return sendJson(res, 404, { error: 'Suhbat topilmadi.' });
    if (conv.student_user_id !== currentUser.id && conv.mentor_user_id !== currentUser.id) {
      return sendJson(res, 403, { error: 'Siz faqat o‘zingiz ishtirok etayotgan suhbat yuzasidan shikoyat qila olasiz.' });
    }

    const body = await readJsonBody(req);
    const reason = String(body.reason || '').trim();
    const details = String(body.details || '').trim();
    if (!reason || !details) {
      return sendJson(res, 400, { error: 'Shikoyat sababi va batafsil izoh kiritilishi shart.' });
    }

    const targetUserId = conv.student_user_id === currentUser.id ? conv.mentor_user_id : conv.student_user_id;
    const now = new Date().toISOString();
    const id = db.prepare(`
      INSERT INTO complaints (reporter_id, conversation_id, target_user_id, reason, details, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'open', ?)
    `).run(currentUser.id, convId, targetUserId, reason, details, now).lastInsertRowid;

    logAudit(db, {
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      action: 'COMPLAINT_SUBMITTED',
      targetType: 'complaint',
      targetId: id,
      details: `Suhbat #${convId}: ${reason}`,
    });

    return sendJson(res, 201, { message: 'Shikoyatingiz administratorga yuborildi va ko‘rib chiqiladi.', complaint_id: id });
  }

  return false;
}

module.exports = { handleChatRoutes };
