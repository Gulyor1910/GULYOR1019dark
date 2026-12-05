const { config } = require('../config');
const { sendJson, readJsonBody, getClientIp } = require('../httpHelpers');

function selectGroundedCatalog(db, criteria) {
  const unis = db.prepare(`
    SELECT id, name, short_name, category, country, city, languages,
           tuition_min_usd, tuition_display, has_scholarship, scholarship_summary,
           deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
           official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo
    FROM universities
  `).all();

  const programs = db.prepare(`
    SELECT university_id, name, field, degree_level, language, subjects, requirements, deadline_info, official_url
    FROM programs
  `).all();

  const progsByUni = new Map();
  for (const p of programs) {
    if (!progsByUni.has(p.university_id)) progsByUni.set(p.university_id, []);
    progsByUni.get(p.university_id).push(p);
  }

  const targetCountry = String(criteria.target_country || '').toLowerCase();
  const field = String(criteria.field || '').toLowerCase();
  const interests = String(criteria.interests || '').toLowerCase();
  const degree = String(criteria.degree_level || '').toLowerCase();
  const language = String(criteria.language || '').toLowerCase();
  const budget = criteria.budget_usd !== null && criteria.budget_usd !== '' && criteria.budget_usd !== undefined
    ? Number(criteria.budget_usd)
    : null;

  const scored = unis.map((u) => {
    const uProgs = progsByUni.get(u.id) || [];
    let score = 0;

    if (targetCountry && (u.country.toLowerCase().includes(targetCountry) || targetCountry.includes(u.country.toLowerCase()))) {
      score += 35;
    }
    if (language && u.languages.toLowerCase().includes(language.replace(/ielts.*/i, 'ingliz').trim())) {
      score += 15;
    }
    if (field || interests) {
      const needle = `${field} ${interests}`.trim();
      const words = needle.split(/[\s,]+/).filter((w) => w.length > 2);
      const progHay = uProgs.map((p) => `${p.name} ${p.field} ${p.subjects}`).join(' ').toLowerCase();
      if (words.some((w) => progHay.includes(w))) score += 30;
    }
    if (degree) {
      if (uProgs.some((p) => p.degree_level.toLowerCase() === degree)) score += 15;
    }
    if (budget !== null && !Number.isNaN(budget) && u.tuition_min_usd !== null) {
      if (u.tuition_min_usd <= budget) score += 10;
    }
    if (u.is_verified) score += 5;

    return {
      ...u,
      programs: uProgs.slice(0, 4),
      _score: score,
    };
  });

  scored.sort((a, b) => b._score - a._score || a.id - b.id);
  return scored.slice(0, 8).map(({ _score, ...rest }) => rest);
}

const AI_RATE_WINDOW_MS = 15 * 60 * 1000;
const AI_RATE_MAX = 25;
const aiRateBuckets = new Map();

function checkAiRateLimit(ip) {
  const now = Date.now();
  const key = String(ip || 'local');
  const entry = aiRateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    aiRateBuckets.set(key, { count: 1, resetAt: now + AI_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= AI_RATE_MAX) return false;
  entry.count += 1;
  return true;
}

const DISCLAIMER =
  'Muhim eslatma: Gemini AI tavsiyasi qabul yoki grant kafolati emas. Rasmiy talablar, to‘lovlar va muddatlar o‘zgarishi mumkin — har doim universitetning rasmiy qabul sahifasini tekshiring.';

async function handleAiRoutes(req, res, pathname, url, db, currentUser, { fetchImpl = fetch, aiConfig = config } = {}) {
  if (!pathname.startsWith('/api/ai/')) return false;

  if (pathname === '/api/ai/status' && req.method === 'GET') {
    return sendJson(res, 200, {
      configured: Boolean(aiConfig.GEMINI_API_KEY),
      model: aiConfig.GEMINI_MODEL,
    });
  }

  if (pathname === '/api/ai/recommend' && req.method === 'POST') {
    if (currentUser?.is_restricted) {
      return sendJson(res, 403, { error: 'Hisobingiz cheklangan.' });
    }
    const clientIp = getClientIp(req, config.TRUST_PROXY);
    if (!checkAiRateLimit(clientIp)) {
      return sendJson(res, 429, { error: 'Juda ko‘p AI so‘rovi yuborildi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.' });
    }

    const body = await readJsonBody(req);
    const profile = currentUser
      ? db.prepare(`
          SELECT education_goal, target_countries, interests, language_level, budget_usd
          FROM user_profiles WHERE user_id = ?
        `).get(currentUser.id) || {}
      : {};

    // Shaxsiy ma'lumotlar (ism, email, telefon, manzil) Gemini'ga YUBORILMAYDI!
    const criteria = {
      interests: String(body.interests ?? profile.interests ?? '').trim(),
      field: String(body.field ?? '').trim(),
      degree_level: String(body.degree_level ?? profile.education_goal ?? 'Bakalavr').trim(),
      language: String(body.language ?? profile.language_level ?? '').trim(),
      budget_usd: body.budget_usd ?? profile.budget_usd ?? null,
      target_country: String(body.target_country ?? profile.target_countries ?? '').trim(),
      question: String(body.question ?? '').trim().slice(0, 500),
    };

    const groundedUniversities = selectGroundedCatalog(db, criteria);
    const groundedSummary = groundedUniversities.map((u) => ({
      name: u.name,
      country: u.country,
      city: u.city,
      ranking: u.ranking_name ? `${u.ranking_name} ${u.ranking_year}: ${u.ranking_tier}` : 'Ko‘rsatilmagan',
      languages: u.languages,
      tuition: u.tuition_display,
      scholarship: u.scholarship_summary,
      requirements: u.requirements_summary,
      deadline: u.deadline_info,
      official_url: u.official_url,
      admissions_url: u.admissions_url,
      source_url: u.source_url,
      last_checked_at: u.last_checked_at,
      programs: u.programs.map((p) => `${p.name} (${p.degree_level}, ${p.field}, til: ${p.language})`),
    }));

    const apiKey = (aiConfig.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return sendJson(res, 200, {
        ok: false,
        configured: false,
        model: aiConfig.GEMINI_MODEL,
        message:
          'Gemini AI hozircha sozlanmagan (server muhitida GEMINI_API_KEY o‘rnatilmagan). Quyida katalogdagi rasmiy manbalarga asoslangan mos universitetlar ko‘rsatildi.',
        grounded_universities: groundedUniversities,
        disclaimer: DISCLAIMER,
      });
    }

    const systemInstruction = [
      'Sen EduPath ta’lim platformasining o‘zbek tilidagi (lotin yozuvida) maslahatchi yordamchisisan.',
      'Foydalanuvchining qiziqishi, tanlagan yo‘nalishi, ta’lim darajasi, til bilishi, budjeti va istagan mamlakatiga qarab mos universitet va yo‘nalishlarni tavsiya qil.',
      'QAT’IY QOIDA: Qabul talablari, muddatlar, kontrakt, stipendiya va reytinglar haqidagi barcha faktlarni FAQAT quyida berilgan katalog ma’lumotlaridan ol.',
      'Agar katalogda aniq raqam, muddat yoki talab topilmasa, uni o‘zingdan to‘qib chiqarma; "Rasmiy manbada aniq ma’lumot keltirilmagan" deb yoz va universitetning rasmiy qabul sahifasiga (admissions_url) yo‘naltir.',
      'Javob oxirida tavsiya qabul yoki grant kafolati emasligini qisqacha eslat.',
    ].join(' ');

    const userPrompt = [
      'Foydalanuvchi mezonlari (shaxsiy ma’lumotlarsiz):',
      JSON.stringify(criteria, null, 2),
      '',
      'EduPath katalogidagi rasmiy manbali universitetlar:',
      JSON.stringify(groundedSummary, null, 2),
    ].join('\n');

    try {
      const endpoint = `${aiConfig.GEMINI_API_BASE}/models/${encodeURIComponent(aiConfig.GEMINI_MODEL)}:generateContent`;
      const upstream = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1500,
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!upstream.ok) {
        return sendJson(res, 200, {
          ok: false,
          configured: true,
          model: aiConfig.GEMINI_MODEL,
          message:
            'Gemini AI xizmatidan javob olishda vaqtincha muammo yuz berdi. Katalogdagi rasmiy havolalar orqali ma’lumotlarni ko‘rishingiz mumkin.',
          grounded_universities: groundedUniversities,
          disclaimer: DISCLAIMER,
        });
      }

      const data = await upstream.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.map((p) => p.text || '').join('\n').trim();

      if (!text) {
        return sendJson(res, 200, {
          ok: false,
          configured: true,
          model: aiConfig.GEMINI_MODEL,
          message: 'Gemini AI bo‘sh javob qaytardi. Iltimos, so‘rovni aniqlashtirib qayta urinib ko‘ring.',
          grounded_universities: groundedUniversities,
          disclaimer: DISCLAIMER,
        });
      }

      return sendJson(res, 200, {
        ok: true,
        configured: true,
        model: aiConfig.GEMINI_MODEL,
        advice: text,
        grounded_universities: groundedUniversities,
        disclaimer: DISCLAIMER,
      });
    } catch {
      return sendJson(res, 200, {
        ok: false,
        configured: true,
        model: aiConfig.GEMINI_MODEL,
        message:
          'Gemini AI serveriga ulanib bo‘lmadi (tarmoq yoki vaqt chegarasi). Katalog ma’lumotlari va rasmiy havolalar quyida keltirilgan.',
        grounded_universities: groundedUniversities,
        disclaimer: DISCLAIMER,
      });
    }
  }

  return false;
}

module.exports = { handleAiRoutes, selectGroundedCatalog };
