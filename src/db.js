const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function createDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'mentor', 'admin')),
      account_type_requested TEXT NOT NULL DEFAULT 'user' CHECK (account_type_requested IN ('user', 'mentor')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      is_restricted INTEGER NOT NULL DEFAULT 0,
      restriction_reason TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      phone TEXT DEFAULT '',
      city TEXT DEFAULT '',
      education_goal TEXT DEFAULT 'Bakalavr',
      target_countries TEXT DEFAULT '',
      interests TEXT DEFAULT '',
      subjects TEXT DEFAULT '',
      language_level TEXT DEFAULT '',
      ielts_score REAL,
      gpa_score REAL,
      budget_usd INTEGER,
      needs_scholarship INTEGER NOT NULL DEFAULT 1,
      bio TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      code TEXT DEFAULT '',
      type TEXT NOT NULL CHECK (type IN ('verify_email', 'reset_password')),
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS demo_emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      action_url TEXT NOT NULL,
      token_type TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mentor_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      bio TEXT NOT NULL,
      avatar_url TEXT NOT NULL,
      avatar_consent INTEGER NOT NULL DEFAULT 0,
      admitted_university TEXT NOT NULL,
      admitted_major TEXT NOT NULL,
      admission_year INTEGER NOT NULL,
      grant_type TEXT NOT NULL,
      grant_coverage TEXT NOT NULL,
      current_status TEXT NOT NULL,
      experience TEXT NOT NULL,
      help_topics TEXT NOT NULL,
      languages TEXT NOT NULL,
      availability TEXT NOT NULL,
      verification_docs TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'info_requested')),
      admin_note TEXT DEFAULT '',
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS universities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('uz_state', 'private', 'diplomatic', 'top1000')),
      country TEXT NOT NULL,
      city TEXT NOT NULL,
      description TEXT NOT NULL,
      languages TEXT NOT NULL,
      tuition_min_usd INTEGER DEFAULT 0,
      tuition_max_usd INTEGER DEFAULT 0,
      tuition_display TEXT NOT NULL,
      has_scholarship INTEGER NOT NULL DEFAULT 1,
      scholarship_summary TEXT NOT NULL,
      deadline_info TEXT NOT NULL,
      requirements_summary TEXT NOT NULL,
      ranking_name TEXT DEFAULT '',
      ranking_year INTEGER,
      ranking_tier TEXT DEFAULT '',
      official_url TEXT NOT NULL,
      admissions_url TEXT NOT NULL,
      source_url TEXT NOT NULL,
      last_checked_at TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1,
      image_url TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS programs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      field TEXT NOT NULL,
      degree_level TEXT NOT NULL CHECK (degree_level IN ('Bakalavr', 'Magistratura')),
      language TEXT NOT NULL,
      tuition_display TEXT NOT NULL,
      tuition_usd INTEGER DEFAULT 0,
      has_scholarship INTEGER NOT NULL DEFAULT 1,
      min_ielts REAL,
      min_gpa REAL,
      subjects TEXT NOT NULL,
      requirements TEXT NOT NULL,
      deadline_info TEXT NOT NULL,
      official_url TEXT NOT NULL,
      source_url TEXT NOT NULL,
      last_checked_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS scholarships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      provider TEXT NOT NULL,
      country TEXT NOT NULL,
      university_id INTEGER REFERENCES universities(id) ON DELETE SET NULL,
      coverage TEXT NOT NULL,
      degree_levels TEXT NOT NULL,
      eligibility TEXT NOT NULL,
      deadline_info TEXT NOT NULL,
      official_url TEXT NOT NULL,
      source_url TEXT NOT NULL,
      last_checked_at TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS saved_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL CHECK (item_type IN ('university', 'scholarship')),
      item_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(user_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS user_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      university_id INTEGER REFERENCES universities(id) ON DELETE SET NULL,
      university_name TEXT NOT NULL,
      program_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'rejalashtirilgan' CHECK (status IN ('rejalashtirilgan', 'tayyorlanmoqda', 'topshirildi', 'korib_chiqilmoqda', 'qabul_qilindi', 'rad_etildi')),
      deadline TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      application_id INTEGER REFERENCES user_applications(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'rejalashtirilgan' CHECK (status IN ('rejalashtirilgan', 'tayyorlanmoqda', 'tayyor', 'yuborildi')),
      due_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      remind_at TEXT DEFAULT '',
      is_done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_studio_drafts (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mentor_user_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mentor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      can_initiate INTEGER NOT NULL DEFAULT 0,
      granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(mentor_user_id, student_user_id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mentor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      initiated_by TEXT NOT NULL CHECK (initiated_by IN ('student', 'mentor')),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'closed', 'rejected')),
      closed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      closed_reason TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      read_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      conversation_id INTEGER REFERENCES conversations(id) ON DELETE SET NULL,
      target_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
      admin_resolution TEXT DEFAULT '',
      resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS site_metrics (
      key TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      note TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      quote TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT DEFAULT '',
      action TEXT NOT NULL,
      target_type TEXT DEFAULT '',
      target_id INTEGER,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  try {
    db.exec(`ALTER TABLE auth_tokens ADD COLUMN code TEXT DEFAULT ''`);
  } catch {
    // Ustun allaqachon mavjud
  }

  for (const [column, definition] of [
    ['telegram_id', 'TEXT'], ['telegram_username', 'TEXT'], ['telegram_first_name', 'TEXT'],
  ]) {
    try { db.exec(`ALTER TABLE users ADD COLUMN ${column} ${definition}`); } catch { /* already migrated */ }
  }
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS users_telegram_id_unique ON users(telegram_id) WHERE telegram_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS telegram_link_tokens (
      token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL
    );`);
  db.exec(`CREATE TABLE IF NOT EXISTS telegram_login_tokens (
    token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL, used_at TEXT, created_at TEXT NOT NULL
  );`);

  return db;
}

function logAudit(db, { actorId = null, actorEmail = '', action, targetType = '', targetId = null, details = '' }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, actor_email, action, target_type, target_id, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(actorId, actorEmail, action, targetType, targetId, details, new Date().toISOString());
}

module.exports = { createDatabase, logAudit };
