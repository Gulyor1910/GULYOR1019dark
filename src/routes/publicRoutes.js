const { sendJson } = require('../httpHelpers');

async function handlePublicRoutes(req, res, pathname, url, db) {
  if (pathname === '/api/home' && req.method === 'GET') {
    const metrics = db.prepare('SELECT * FROM site_metrics ORDER BY sort_order ASC').all();
    const contentRows = db.prepare('SELECT key, value FROM site_content').all();
    const content = {};
    for (const r of contentRows) content[r.key] = r.value;

    const featuredUniversities = db.prepare(`
      SELECT id, slug, name, short_name, category, country, city, tuition_display,
             has_scholarship, ranking_name, ranking_year, ranking_tier, image_url,
             official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo
      FROM universities
      ORDER BY id ASC
      LIMIT 6
    `).all();

    const popularPrograms = db.prepare(`
      SELECT p.id, p.name, p.field, p.degree_level, p.language, p.tuition_display,
             p.deadline_info, p.university_id, u.name AS university_name, u.country, u.city
      FROM programs p
      JOIN universities u ON u.id = p.university_id
      ORDER BY p.id ASC
      LIMIT 6
    `).all();

    // Faqat tasdiqlangan mentorlar va faqat ommaviy maydonlar (verification_docs QAT'IYAN yashiriladi)
    const featuredMentors = db.prepare(`
      SELECT ma.id, ma.user_id, ma.full_name, ma.bio, ma.avatar_url,
             ma.admitted_university, ma.admitted_major, ma.admission_year,
             ma.grant_type, ma.grant_coverage, ma.current_status,
             ma.help_topics, ma.languages, ma.availability, ma.is_demo
      FROM mentor_applications ma
      JOIN users u ON u.id = ma.user_id
      WHERE ma.status = 'approved' AND u.role = 'mentor' AND u.is_restricted = 0
      ORDER BY ma.id ASC
      LIMIT 6
    `).all();

    const faqs = db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC, id ASC').all();
    const testimonials = db.prepare('SELECT * FROM testimonials ORDER BY sort_order ASC, id ASC').all();

    return sendJson(res, 200, {
      metrics,
      content,
      featured_universities: featuredUniversities,
      popular_programs: popularPrograms,
      featured_mentors: featuredMentors,
      faqs,
      testimonials,
    });
  }

  if (pathname === '/api/universities' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const category = String(url.searchParams.get('category') || '').trim();
    const country = String(url.searchParams.get('country') || '').trim();
    const city = String(url.searchParams.get('city') || '').trim();
    const language = String(url.searchParams.get('language') || '').trim();
    const field = String(url.searchParams.get('field') || '').trim();
    const scholarship = url.searchParams.get('scholarship');
    const maxTuition = url.searchParams.get('max_tuition');
    const deadlineQ = String(url.searchParams.get('deadline') || '').trim().toLowerCase();

    const rows = db.prepare(`
      SELECT u.*,
        (SELECT COUNT(*) FROM programs p WHERE p.university_id = u.id) AS programs_count,
        (SELECT GROUP_CONCAT(DISTINCT p.field) FROM programs p WHERE p.university_id = u.id) AS program_fields
      FROM universities u
      ORDER BY u.id ASC
    `).all();

    const filtered = rows.filter((u) => {
      if (category && u.category !== category) return false;
      if (country && u.country.toLowerCase() !== country.toLowerCase()) return false;
      if (city && u.city.toLowerCase() !== city.toLowerCase()) return false;
      if (language && !u.languages.toLowerCase().includes(language.toLowerCase())) return false;
      if (field && !(u.program_fields || '').toLowerCase().includes(field.toLowerCase())) return false;
      if (scholarship === '1' && !u.has_scholarship) return false;
      if (maxTuition !== null && maxTuition !== '' && !Number.isNaN(Number(maxTuition))) {
        if ((u.tuition_min_usd || 0) > Number(maxTuition)) return false;
      }
      if (deadlineQ && !u.deadline_info.toLowerCase().includes(deadlineQ)) return false;
      if (q) {
        const hay = `${u.name} ${u.short_name} ${u.country} ${u.city} ${u.description} ${u.program_fields || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const allCountries = [...new Set(rows.map((r) => r.country))];
    const allCities = [...new Set(rows.map((r) => r.city))];
    const allFields = [...new Set(
      db.prepare('SELECT DISTINCT field FROM programs ORDER BY field ASC').all().map((r) => r.field)
    )];

    return sendJson(res, 200, {
      universities: filtered,
      filters: { countries: allCountries, cities: allCities, fields: allFields },
    });
  }

  const uniMatch = pathname.match(/^\/api\/universities\/(\d+)$/);
  if (uniMatch && req.method === 'GET') {
    const id = Number(uniMatch[1]);
    const uni = db.prepare('SELECT * FROM universities WHERE id = ?').get(id);
    if (!uni) {
      return sendJson(res, 404, { error: 'Universitet topilmadi.' });
    }
    const programs = db.prepare('SELECT * FROM programs WHERE university_id = ? ORDER BY id ASC').all(id);
    const scholarships = db.prepare('SELECT * FROM scholarships WHERE university_id = ? ORDER BY id ASC').all(id);
    return sendJson(res, 200, { university: uni, programs, scholarships });
  }

  if (pathname === '/api/programs' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const field = String(url.searchParams.get('field') || '').trim();
    const degree = String(url.searchParams.get('degree') || '').trim();

    let rows = db.prepare(`
      SELECT p.*, u.name AS university_name, u.short_name, u.country, u.city, u.category
      FROM programs p
      JOIN universities u ON u.id = p.university_id
      ORDER BY p.id ASC
    `).all();

    if (field) rows = rows.filter((r) => r.field.toLowerCase() === field.toLowerCase());
    if (degree) rows = rows.filter((r) => r.degree_level.toLowerCase() === degree.toLowerCase());
    if (q) {
      rows = rows.filter((r) => `${r.name} ${r.field} ${r.university_name} ${r.subjects}`.toLowerCase().includes(q));
    }

    return sendJson(res, 200, { programs: rows });
  }

  if (pathname === '/api/scholarships' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const country = String(url.searchParams.get('country') || '').trim();
    let rows = db.prepare(`
      SELECT s.*, u.name AS university_name
      FROM scholarships s
      LEFT JOIN universities u ON u.id = s.university_id
      ORDER BY s.id ASC
    `).all();

    if (country) {
      rows = rows.filter((r) => r.country.toLowerCase().includes(country.toLowerCase()));
    }
    if (q) {
      rows = rows.filter((r) => `${r.title} ${r.provider} ${r.country} ${r.coverage} ${r.eligibility}`.toLowerCase().includes(q));
    }

    return sendJson(res, 200, { scholarships: rows });
  }

  if (pathname === '/api/mentors' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    const topic = String(url.searchParams.get('topic') || '').trim().toLowerCase();

    // Eslatma: verification_docs va shaxsiy email hech qachon ommaviy ro'yxatga berilmaydi!
    let rows = db.prepare(`
      SELECT ma.id, ma.user_id, ma.full_name, ma.bio, ma.avatar_url,
             ma.admitted_university, ma.admitted_major, ma.admission_year,
             ma.grant_type, ma.grant_coverage, ma.current_status,
             ma.experience, ma.help_topics, ma.languages, ma.availability, ma.is_demo
      FROM mentor_applications ma
      JOIN users u ON u.id = ma.user_id
      WHERE ma.status = 'approved' AND u.role = 'mentor' AND u.is_restricted = 0
      ORDER BY ma.id ASC
    `).all();

    if (topic) {
      rows = rows.filter((m) => m.help_topics.toLowerCase().includes(topic));
    }
    if (q) {
      rows = rows.filter((m) =>
        `${m.full_name} ${m.admitted_university} ${m.admitted_major} ${m.help_topics} ${m.languages}`.toLowerCase().includes(q)
      );
    }

    return sendJson(res, 200, { mentors: rows });
  }

  if (pathname === '/api/search' && req.method === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
    if (!q) {
      return sendJson(res, 200, { universities: [], programs: [], scholarships: [], mentors: [] });
    }

    const universities = db.prepare('SELECT id, name, short_name, category, country, city, is_demo FROM universities').all()
      .filter((u) => `${u.name} ${u.short_name} ${u.country} ${u.city}`.toLowerCase().includes(q))
      .slice(0, 6);

    const programs = db.prepare(`
      SELECT p.id, p.name, p.field, p.degree_level, p.university_id, u.name AS university_name
      FROM programs p JOIN universities u ON u.id = p.university_id
    `).all()
      .filter((p) => `${p.name} ${p.field} ${p.university_name}`.toLowerCase().includes(q))
      .slice(0, 6);

    const scholarships = db.prepare('SELECT id, title, provider, country, coverage, is_demo FROM scholarships').all()
      .filter((s) => `${s.title} ${s.provider} ${s.country}`.toLowerCase().includes(q))
      .slice(0, 6);

    const mentors = db.prepare(`
      SELECT ma.user_id, ma.full_name, ma.admitted_university, ma.admitted_major, ma.help_topics, ma.is_demo
      FROM mentor_applications ma
      JOIN users u ON u.id = ma.user_id
      WHERE ma.status = 'approved' AND u.role = 'mentor' AND u.is_restricted = 0
    `).all()
      .filter((m) => `${m.full_name} ${m.admitted_university} ${m.admitted_major} ${m.help_topics}`.toLowerCase().includes(q))
      .slice(0, 6);

    return sendJson(res, 200, { universities, programs, scholarships, mentors });
  }

  if (pathname === '/api/legal' && req.method === 'GET') {
    const contentRows = db.prepare('SELECT key, value FROM site_content').all();
    const content = {};
    for (const r of contentRows) content[r.key] = r.value;
    const faqs = db.prepare('SELECT * FROM faqs ORDER BY sort_order ASC').all();
    return sendJson(res, 200, { content, faqs });
  }

  return false;
}

module.exports = { handlePublicRoutes };
