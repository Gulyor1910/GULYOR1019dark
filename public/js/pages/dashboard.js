import { icon } from '../icons.js';
import { store } from '../store.js';
import {
  apiFetch,
  APP_STATUS_LABELS,
  DOC_STATUS_LABELS,
  escapeHtml,
  showToast,
  statusBadge,
} from '../utils.js';

const STANDARD_DOC_TEMPLATES = [
  { title: 'Xorijga chiqish pasporti', category: 'Pasport', notes: 'Amal qilish muddati kamida 6-12 oy qolgan bo‘lishi tavsiya etiladi' },
  { title: 'Attestat / Diplom va baholar ilovasi (Transcript)', category: 'Attestat / Diplom', notes: 'Notarial tarjima va kerak bo‘lsa apostil bilan' },
  { title: 'Til sertifikati (IELTS / TOEFL / CEFR / TOPIK)', category: 'Til sertifikati', notes: 'Universitetning minimal ball talabini rasmiy sahifadan tekshiring' },
  { title: 'Akademik CV / Rezyume', category: 'Boshqa', notes: 'CV va SOP studiyasida tayyorlashingiz mumkin' },
  { title: 'Motivatsion xat (Statement of Purpose)', category: 'Motivatsion xat', notes: 'Har bir universitet va yo‘nalishga alohida moslashtiring' },
  { title: 'Tavsiyanoma xatlari (2 ta)', category: 'Tavsiyanoma', notes: 'O‘qituvchi, professor yoki rahbardan rasmiy imzo bilan' },
  { title: 'Moliyaviy kafolat / Bank ma’lumotnomasi', category: 'Boshqa', notes: 'Kontrakt yoki viza talablari uchun (agar grant to‘liq bo‘lmasa)' },
];

function parseCsvList(value) {
  return String(value || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function matchScholarships(profile, scholarships) {
  const countries = parseCsvList(profile.target_countries);
  const goal = String(profile.education_goal || '').toLowerCase();
  const wantsScholarship = Boolean(profile.needs_scholarship) || (profile.budget_usd !== null && profile.budget_usd !== '' && Number(profile.budget_usd) <= 3000);

  return (scholarships || [])
    .map((s) => {
      const reasons = [];
      let score = 0;
      const countryLc = String(s.country || '').toLowerCase();
      const levelsLc = String(s.degree_levels || '').toLowerCase();
      const coverageLc = String(s.coverage || '').toLowerCase();

      if (countries.length && countries.some((c) => countryLc.includes(c) || c.includes(countryLc))) {
        score += 45;
        reasons.push(`Maqsadli mamlakatingiz (${s.country}) bilan mos keladi`);
      }
      if (goal && (levelsLc.includes(goal) || (goal.includes('bakalavr') && levelsLc.includes('bachelor')) || (goal.includes('magistr') && levelsLc.includes('master')))) {
        score += 30;
        reasons.push(`Ta’lim bosqichi (${profile.education_goal}) ko‘rsatilgan darajaga mos`);
      }
      if (wantsScholarship && (coverageLc.includes('to‘liq') || coverageLc.includes('grant') || coverageLc.includes('stipendiya') || coverageLc.includes('%'))) {
        score += 20;
        reasons.push('Grant yoki moliyaviy yengillik ehtiyojingizga mos');
      }
      if (reasons.length === 0) {
        score = 10;
        reasons.push('Xalqaro va mahalliy nomzodlar uchun ochiq umumiy stipendiya dasturi');
      }
      return { ...s, matchScore: score, reasons };
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 6);
}

function buildStudioDocument(type, lang, fields) {
  const name = fields.fullName || 'Ism Familiya';
  const city = fields.city || 'O‘zbekiston';
  const targetUni = fields.targetUni || (lang === 'en' ? 'Target University' : 'Maqsadli universitet');
  const targetProgram = fields.targetProgram || (lang === 'en' ? 'Target Program' : 'Tanlangan yo‘nalish');
  const degree = fields.degree || 'Bakalavr';
  const gpa = fields.gpa ? `${fields.gpa}` : (lang === 'en' ? 'Not specified' : 'Ko‘rsatilmagan');
  const langLevel = fields.langLevel || (lang === 'en' ? 'In progress' : 'Tayyorlanmoqda');
  const edu = fields.education || (lang === 'en' ? 'Secondary / Undergraduate education details' : 'Ta’lim muassasasi va asosiy fanlar bo‘yicha natijalar');
  const exp = fields.experience || (lang === 'en' ? 'Projects, volunteering, internships, or olympiads' : 'Loyihalar, amaliyot, volontyorlik yoki olimpiada tajribalari');
  const skills = fields.skills || (lang === 'en' ? 'Analytical thinking, teamwork, relevant tools' : 'Tahliliy fikrlash, jamoaviy ish, sohaviy ko‘nikmalar');
  const motivation = fields.motivation || (lang === 'en' ? 'Why this program and long-term career impact' : 'Nega aynan shu yo‘nalishni tanlaganingiz va kelajakdagi rejalaringiz');

  if (type === 'cv') {
    if (lang === 'en') {
      return [
        `${name.toUpperCase()}`,
        `Location: ${city} | Target: ${degree} in ${targetProgram} (${targetUni})`,
        '',
        'EDUCATION',
        `- ${edu}`,
        `- GPA / Academic standing: ${gpa}`,
        '',
        'EXPERIENCE & ACADEMIC PROJECTS',
        ...exp.split('\n').filter(Boolean).map((line) => `- ${line.replace(/^[-•]\s*/, '')}`),
        '',
        'SKILLS & LANGUAGES',
        `- Technical / Core skills: ${skills}`,
        `- Language proficiency: ${langLevel}`,
        '',
        'CAREER OBJECTIVE',
        motivation,
      ].join('\n');
    }
    return [
      `${name.toUpperCase()}`,
      `Hudud: ${city} | Maqsad: ${degree} — ${targetProgram} (${targetUni})`,
      '',
      'TA’LIM',
      `- ${edu}`,
      `- GPA / Akademik ko‘rsatkich: ${gpa}`,
      '',
      'TAJRIBA VA LOYIHALAR',
      ...exp.split('\n').filter(Boolean).map((line) => `- ${line.replace(/^[-•]\s*/, '')}`),
      '',
      'KO‘NIKMALAR VA TILLAR',
      `- Asosiy ko‘nikmalar: ${skills}`,
      `- Til darajasi: ${langLevel}`,
      '',
      'MAQSAD VA YO‘NALISH',
      motivation,
    ].join('\n');
  }

  if (lang === 'en') {
    return [
      `Subject: Statement of Purpose — ${targetProgram} at ${targetUni}`,
      '',
      'Dear Admissions Committee,',
      '',
      `I am writing to express my strong interest in applying for the ${degree} program in ${targetProgram} at ${targetUni}. Based in ${city}, my academic background (${edu}; GPA: ${gpa}) and language preparation (${langLevel}) have built a solid foundation for rigorous university study.`,
      '',
      'Academic Preparation and Experience:',
      exp,
      '',
      'Skills and Strengths:',
      `Through my studies and independent work, I have developed skills in ${skills}.`,
      '',
      `Why ${targetUni} and Future Goals:`,
      motivation,
      '',
      `Thank you for considering my application. I look forward to contributing actively to the academic community at ${targetUni}.`,
      '',
      'Sincerely,',
      name,
    ].join('\n');
  }

  return [
    `Mavzu: Motivatsion xat — ${targetUni} (${targetProgram}, ${degree})`,
    '',
    'Hurmatli Qabul komissiyasi a’zolari,',
    '',
    `Men ${targetUni} oliygohining "${targetProgram}" (${degree}) dasturiga hujjat topshirish maqsadida ushbu motivatsion xatni yo‘llamoqdaman. Hozirda ${city} shahrida/hududida ta’lim olib, ${edu} bo‘yicha tayyorgarlik ko‘rdim (GPA: ${gpa}, til darajasi: ${langLevel}).`,
    '',
    'Tajriba va erishilgan natijalar:',
    exp,
    '',
    'Asosiy ko‘nikmalar:',
    `O‘qish va amaliy faoliyat davomida ${skills} bo‘yicha ko‘nikmalarni shakllantirdim.`,
    '',
    `Nega aynan ${targetUni} va kelajakdagi maqsadlarim:`,
    motivation,
    '',
    'Arizamni ko‘rib chiqqaningiz uchun minnatdorchilik bildiraman.',
    '',
    'Hurmat bilan,',
    name,
  ].join('\n');
}

function evaluateDraftLocally(text, type) {
  const clean = String(text || '').trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const checks = [];

  if (words < 80) {
    checks.push({ ok: false, text: `Matn hajmi qisqa (${words} so‘z). Kamida 150–350 so‘zlik aniq tafsilot tavsiya etiladi.` });
  } else {
    checks.push({ ok: true, text: `Matn hajmi yetarli bosqichda (${words} so‘z).` });
  }

  if (/\d+/.test(clean)) {
    checks.push({ ok: true, text: 'Aniq raqamlar yoki o‘lchanadigan ko‘rsatkichlar (GPA, ball, yil) kiritilgan.' });
  } else {
    checks.push({ ok: false, text: 'Imkon qadar o‘lchanadigan faktlar (GPA, til balli, loyiha natijasi yoki sana) qo‘shing.' });
  }

  if (/\[[^\]]+\]|ko‘rsatilmagan|not specified/i.test(clean)) {
    checks.push({ ok: false, text: 'Matnda to‘ldirilmagan belgi yoki "Ko‘rsatilmagan" qismi qolgan — yuborishdan oldin almashtiring.' });
  } else {
    checks.push({ ok: true, text: 'Barcha maydonlar aniq matn bilan to‘ldirilgan.' });
  }

  if (type === 'sop' && clean.length > 0 && clean.split('\n\n').length < 3) {
    checks.push({ ok: false, text: 'Motivatsion xatni kamida 3–4 mantiqiy xatboshiga (kirish, tajriba, nega bu universitet, maqsad) bo‘ling.' });
  } else if (type === 'sop') {
    checks.push({ ok: true, text: 'Xatboshilar tuzilmasi izchil ko‘rinishda.' });
  }

  return checks;
}

function getDocProgress(documents) {
  const total = documents.length;
  const completed = documents.filter((d) => d.status === 'tayyor' || d.status === 'yuborildi').length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

function downloadTextFile(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function renderDashboardPage(container, { navigate, query }) {
  if (!store.user) {
    navigate('/kirish');
    return;
  }

  let activeTab = query.get('tab') || 'tavsiyalar';
  let flushStudioDraft = null;
  window.addEventListener('edupath:before-navigate', () => {
    if (!flushStudioDraft) return;
    const flush = flushStudioDraft;
    flushStudioDraft = null;
    flush().catch((err) => showToast(`Qoralamani saqlab bo‘lmadi: ${err.message}`, 'error'));
  }, { once: true });

  async function renderTabContent() {
    if (flushStudioDraft) {
      const flush = flushStudioDraft;
      flushStudioDraft = null;
      try { await flush(); } catch (err) { showToast(err.message, 'error'); }
    }
    container.innerHTML = `<div class="container section"><div class="skeleton" style="height:280px"></div></div>`;

    let profileRes, recsRes, savedRes, appsRes, docsRes, notesRes, studioDraftRes;
    try {
      [profileRes, recsRes, savedRes, appsRes, docsRes, notesRes, studioDraftRes] = await Promise.all([
        apiFetch('/api/user/profile'),
        apiFetch('/api/user/recommendations'),
        apiFetch('/api/user/saved'),
        apiFetch('/api/user/applications'),
        apiFetch('/api/user/documents'),
        apiFetch('/api/user/notes'),
        apiFetch('/api/user/studio-draft'),
      ]);
    } catch (err) {
      container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
      return;
    }

    let studioDraft = studioDraftRes.draft || {};
    const legacyDraftKey = `edupath_studio_draft_${profileRes.user.id}`;
    if (!Object.keys(studioDraft).length) {
      try {
        const legacyDraft = JSON.parse(localStorage.getItem(legacyDraftKey) || 'null');
        if (legacyDraft && typeof legacyDraft === 'object' && !Array.isArray(legacyDraft)) {
          await apiFetch('/api/user/studio-draft', { method: 'PUT', body: { draft: legacyDraft } });
          studioDraft = legacyDraft;
          localStorage.removeItem(legacyDraftKey);
        }
      } catch {
        // Noto‘g‘ri yoki eskirgan brauzer qoralamasini import qilmaymiz.
      }
    }

    const [schSettled, chatsSettled, mentorsSettled] = await Promise.allSettled([
      apiFetch('/api/scholarships'),
      apiFetch('/api/chats'),
      apiFetch('/api/mentors'),
    ]);

    const scholarships = schSettled.status === 'fulfilled' ? (schSettled.value.scholarships || []) : [];
    const conversations = chatsSettled.status === 'fulfilled' ? (chatsSettled.value.conversations || []) : [];
    const verifiedMentors = mentorsSettled.status === 'fulfilled'
      ? (mentorsSettled.value.mentors || []).filter((m) => !m.is_demo)
      : [];

    const p = profileRes.profile;
    const u = profileRes.user;
    const matchedScholarships = matchScholarships(p, scholarships);
    const docProgress = getDocProgress(docsRes.documents);

    const tabs = [
      ['tavsiyalar', 'Tavsiyalar'],
      ['profil', 'Profil'],
      ['hujjat-studiyasi', 'CV va SOP studiyasi'],
      ['hujjatlar', `Hujjatlar (${docsRes.documents.length})`],
      ['arizalar', `Arizalar (${appsRes.applications.length})`],
      ['saqlanganlar', `Saqlanganlar (${savedRes.universities.length + savedRes.scholarships.length})`],
      ['eslatmalar', `Eslatmalar (${notesRes.notes.length})`],
      ['mentorlar', `Mentorlar (${conversations.length})`],
    ];

    if (!tabs.some(([id]) => id === activeTab)) {
      activeTab = 'tavsiyalar';
    }

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Talaba boshqaruv paneli</h1>
            <p class="section-sub">Xush kelibsiz, <strong>${escapeHtml(u.full_name)}</strong>! Profil, mos universitetlar, stipendiyalar, hujjatlar va mentor suhbatlaringiz shu yerda saqlanadi.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <a href="/taqqoslash" data-link class="btn btn-outline btn-sm">Taqqoslash (${store.compareIds.length})</a>
            <a href="/suhbatlar" data-link class="btn btn-primary btn-sm">${icon('message')} Suhbatlar</a>
          </div>
        </div>

        <div class="stats-grid mb-3">
          <div class="stat-box">
            <div class="stat-num">${recsRes.recommendations.length}</div>
            <div class="stat-label">Mos yo‘nalishlar</div>
          </div>
          <div class="stat-box">
            <div class="stat-num">${docProgress.completed}/${docProgress.total}</div>
            <div class="stat-label">Tayyor hujjatlar (${docProgress.percent}%)</div>
          </div>
          <div class="stat-box">
            <div class="stat-num">${appsRes.applications.length}</div>
            <div class="stat-label">Faol arizalar</div>
          </div>
          <div class="stat-box">
            <div class="stat-num">${savedRes.universities.length + savedRes.scholarships.length}</div>
            <div class="stat-label">Saqlangan ro‘yxat</div>
          </div>
        </div>

        <div class="tabs" role="tablist">
          ${tabs.map(([id, label]) => `
            <button type="button" class="tab-btn ${activeTab === id ? 'active' : ''}" data-tab="${id}" role="tab" aria-selected="${activeTab === id}">
              ${escapeHtml(label)}
            </button>
          `).join('')}
        </div>

        <div id="tab-panel"></div>
      </div>
    `;

    const panel = container.querySelector('#tab-panel');
    container.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.getAttribute('data-tab');
        renderTabContent();
      };
    });

    function switchTab(nextTab) {
      activeTab = nextTab;
      renderTabContent();
    }

    if (activeTab === 'tavsiyalar') {
      renderRecommendationsTab({ panel, p, recsRes, matchedScholarships, switchTab });
    } else if (activeTab === 'profil') {
      renderProfileTab({ panel, p, u, renderTabContent });
    } else if (activeTab === 'hujjat-studiyasi') {
      renderStudioTab({ panel, p, u, appsRes, draft: studioDraft, switchTab, renderTabContent, registerFlush: (fn) => { flushStudioDraft = fn; } });
    } else if (activeTab === 'hujjatlar') {
      renderDocumentsTab({ panel, docsRes, appsRes, docProgress, renderTabContent });
    } else if (activeTab === 'arizalar') {
      renderApplicationsTab({ panel, appsRes, renderTabContent });
    } else if (activeTab === 'saqlanganlar') {
      renderSavedTab({ panel, savedRes, renderTabContent });
    } else if (activeTab === 'eslatmalar') {
      renderNotesTab({ panel, notesRes, appsRes, savedScholarships: savedRes.scholarships, renderTabContent });
    } else if (activeTab === 'mentorlar') {
      renderMentorsTab({ panel, conversations, verifiedMentors, navigate, renderTabContent });
    }
  }

  await renderTabContent();
}

function renderRecommendationsTab({ panel, p, recsRes, matchedScholarships, switchTab }) {
  panel.innerHTML = `
    <div class="card mb-3" style="background:linear-gradient(120deg, var(--primary-soft), var(--bg-soft))">
      <div class="flex justify-between items-center flex-wrap gap-2">
        <div>
          <span class="badge badge-blue mb-1">Sizning joriy ko‘rsatkichlaringiz</span>
          <div class="text-sm text-muted">
            <strong>Maqsad:</strong> ${escapeHtml(p.education_goal || 'Ko‘rsatilmagan')} ·
            <strong>Til:</strong> ${escapeHtml(p.language_level || 'Kiritilmagan')}${p.ielts_score ? ` (IELTS ${p.ielts_score})` : ''} ·
            <strong>GPA:</strong> ${p.gpa_score ?? 'Kiritilmagan'} ·
            <strong>Budjet:</strong> ${p.budget_usd ? `$${p.budget_usd}/yil` : 'Kiritilmagan'} ·
            <strong>Davlatlar:</strong> ${escapeHtml(p.target_countries || 'Barchasi')}
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="goto-profile-btn">Profilni tahrirlash</button>
      </div>
    </div>

    <div class="card mb-4" id="ai-advisor-card">
      <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
        <div>
          <span class="badge badge-teal mb-1">${icon('spark')} Gemini AI maslahatchi</span>
          <h3 style="margin:0">Shaxsiy qabul va hujjatlar strategiyasi</h3>
        </div>
      </div>
      <p class="text-xs text-muted mb-2">AI tavsiyasi profilingiz va katalogdagi rasmiy universitet ma’lumotlariga tayangan holda server orqali beriladi. Yuborishdan oldin telefon yoki shaxsiy hujjat raqamlarini yozmang.</p>
      <form id="ai-recommend-form" class="grid grid-3" style="gap:10px">
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-interests">Qiziqishlaringiz</label>
          <input id="ai-interests" class="input" value="${escapeHtml(p.interests || '')}" placeholder="IT, Sun’iy intellekt, Moliya" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-field">Yo‘nalish</label>
          <input id="ai-field" class="input" value="${escapeHtml(p.subjects || '')}" placeholder="Kompyuter fanlari, Iqtisodiyot" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-degree">Bosqich</label>
          <select id="ai-degree" class="select">
            <option value="Bakalavr" ${p.education_goal === 'Bakalavr' ? 'selected' : ''}>Bakalavr</option>
            <option value="Magistratura" ${p.education_goal === 'Magistratura' ? 'selected' : ''}>Magistratura</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-lang">Til darajasi</label>
          <input id="ai-lang" class="input" value="${escapeHtml(p.language_level || '')}" placeholder="IELTS 6.5 / B2" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-budget">Maksimal budjet (USD)</label>
          <input id="ai-budget" type="number" min="0" class="input" value="${p.budget_usd ?? ''}" placeholder="Masalan: 3500" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="ai-country">Maqsadli mamlakat</label>
          <input id="ai-country" class="input" value="${escapeHtml(p.target_countries || '')}" placeholder="Germaniya, Turkiya, O‘zbekiston" />
        </div>
        <div class="form-group" style="grid-column:1/-1;margin-bottom:0">
          <label class="form-label" for="ai-question">Savol yoki ehtiyojingiz (maks. 500 belgi)</label>
          <div class="flex gap-2">
            <input id="ai-question" maxlength="500" class="input" placeholder="Masalan: IELTS 6.5 va $3000 budjet bilan qaysi davlatlarda grant imkoniyati bor?" />
            <button type="submit" id="ai-submit-btn" class="btn btn-primary" style="white-space:nowrap">AI tavsiya olish</button>
          </div>
        </div>
      </form>
      <div id="ai-result-box" class="mt-3" style="display:none"></div>
    </div>

    <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
      <h2 style="margin:0">Sizga mos universitet va yo‘nalishlar</h2>
      <a href="/katalog" data-link class="btn btn-outline btn-sm">Barcha katalog</a>
    </div>
    <p class="text-xs text-muted mb-3">${escapeHtml(recsRes.disclaimer)}</p>

    <div class="grid grid-2 mb-4">
      ${recsRes.recommendations.map((r) => {
        const isSaved = store.isSaved('university', r.university_id);
        return `
          <div class="card">
            <div class="flex justify-between items-center gap-2 mb-2">
              <span class="badge badge-teal">${escapeHtml(r.field)} · ${escapeHtml(r.degree_level)}</span>
              <span class="badge badge-blue">Moslik: ${r.match_score}%</span>
            </div>
            <h3 style="margin:0 0 6px"><a href="/universitet/${r.university_id}" data-link>${escapeHtml(r.name)}</a></h3>
            <p class="text-sm text-muted" style="margin:0 0 10px">${escapeHtml(r.university_name)} (${escapeHtml(r.country)}, ${escapeHtml(r.city)})</p>
            <div class="text-sm mb-2" style="background:var(--primary-soft);padding:10px 12px;border-radius:var(--radius-sm)">
              <strong>Nega tavsiya etildi:</strong>
              <ul style="margin:6px 0 0;padding-left:18px">
                ${r.reasons.map((rs) => `<li>${escapeHtml(rs)}</li>`).join('')}
              </ul>
            </div>
            ${r.warnings.length ? `
              <div class="text-xs mb-2" style="background:var(--amber-soft);padding:8px 10px;border-radius:var(--radius-sm);color:#78350f">
                ${r.warnings.map((w) => `<div>• ${escapeHtml(w)}</div>`).join('')}
              </div>
            ` : ''}
            <div class="text-xs text-muted mb-2">Muddat: ${escapeHtml(r.deadline_info || 'Rasmiy manbani tekshiring')} · Tekshirilgan: ${escapeHtml(r.last_checked_at || '—')}</div>
            <div class="flex justify-between items-center flex-wrap gap-2 pt-2" style="border-top:1px solid var(--border);padding-top:10px">
              <div class="flex gap-2">
                <a href="${escapeHtml(r.official_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy sahifa ${icon('external')}</a>
                <button type="button" class="btn btn-ghost btn-sm" data-save-rec-uni="${r.university_id}">${isSaved ? 'Saqlangan' : 'Saqlash'}</button>
              </div>
              <a href="/universitet/${r.university_id}" data-link class="btn btn-sm btn-outline">Batafsil</a>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
      <h2 style="margin:0">Profilingizga mos stipendiyalar va grantlar</h2>
      <a href="/stipendiyalar" data-link class="btn btn-outline btn-sm">Barcha stipendiyalar</a>
    </div>
    ${matchedScholarships.length === 0
      ? `<div class="empty-state">Stipendiyalar katalogi hozircha yuklanmadi. <a href="/stipendiyalar" data-link>Stipendiyalar sahifasiga o‘ting</a>.</div>`
      : `<div class="grid grid-2">
          ${matchedScholarships.map((s) => {
            const schSaved = store.isSaved('scholarship', s.id);
            return `
              <div class="card">
                <div class="flex justify-between items-center gap-2 mb-2">
                  <span class="badge badge-teal">${escapeHtml(s.country)}</span>
                  <span class="badge badge-amber">${escapeHtml(s.coverage)}</span>
                </div>
                <h3 style="margin:0 0 6px">${escapeHtml(s.title)}</h3>
                <p class="text-sm text-muted" style="margin:0 0 8px">${escapeHtml(s.provider)}${s.university_name ? ` · ${escapeHtml(s.university_name)}` : ''}</p>
                <div class="text-xs mb-2" style="background:var(--primary-soft);padding:8px 10px;border-radius:var(--radius-sm)">
                  <strong>Tavsiya sababi:</strong> ${escapeHtml(s.reasons.join('; '))}
                </div>
                <div class="text-xs text-muted mb-2">Bosqichlar: ${escapeHtml(s.degree_levels)} · Muddat: ${escapeHtml(s.deadline_info)}</div>
                <div class="flex justify-between items-center gap-2 pt-2" style="border-top:1px solid var(--border);padding-top:10px">
                  <a href="${escapeHtml(s.official_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy sahifa ${icon('external')}</a>
                  <button type="button" class="btn btn-outline btn-sm" data-save-rec-sch="${s.id}">${schSaved ? 'Saqlangan' : 'Saqlash'}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>`
    }
  `;

  panel.querySelector('#goto-profile-btn').onclick = () => switchTab('profil');

  panel.querySelectorAll('[data-save-rec-uni]').forEach((btn) => {
    btn.onclick = async () => {
      const saved = await store.toggleSave('university', Number(btn.getAttribute('data-save-rec-uni')));
      btn.textContent = saved ? 'Saqlangan' : 'Saqlash';
    };
  });

  panel.querySelectorAll('[data-save-rec-sch]').forEach((btn) => {
    btn.onclick = async () => {
      const saved = await store.toggleSave('scholarship', Number(btn.getAttribute('data-save-rec-sch')));
      btn.textContent = saved ? 'Saqlangan' : 'Saqlash';
    };
  });

  panel.querySelector('#ai-recommend-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = panel.querySelector('#ai-submit-btn');
    const box = panel.querySelector('#ai-result-box');
    btn.disabled = true;
    btn.textContent = 'Tahlil qilinmoqda...';
    box.style.display = 'block';
    box.innerHTML = `<div class="skeleton" style="height:90px"></div>`;
    try {
      const res = await apiFetch('/api/ai/recommend', {
        method: 'POST',
        body: {
          interests: panel.querySelector('#ai-interests').value.trim(),
          field: panel.querySelector('#ai-field').value.trim(),
          degree_level: panel.querySelector('#ai-degree').value,
          language: panel.querySelector('#ai-lang').value.trim(),
          budget_usd: panel.querySelector('#ai-budget').value,
          target_country: panel.querySelector('#ai-country').value.trim(),
          question: panel.querySelector('#ai-question').value.trim(),
        },
      });
      renderAiResultBox(box, res);
    } catch (err) {
      box.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'AI tavsiya olish';
    }
  };
}

function renderAiResultBox(box, res) {
  const groundedLinks = (res.grounded_universities || []).slice(0, 5).map((u) => `
    <li>
      <a href="/universitet/${u.id}" data-link class="fw-bold">${escapeHtml(u.name)}</a>
      (${escapeHtml(u.country)}) —
      <a href="${escapeHtml(u.admissions_url)}" target="_blank" rel="noopener noreferrer">Rasmiy qabul sahifasi ${icon('external')}</a>
    </li>
  `).join('');

  if (!res.ok) {
    box.innerHTML = `
      <div class="alert alert-amber">${escapeHtml(res.message)}</div>
      ${groundedLinks ? `<div class="text-sm"><strong>Katalogdagi mos rasmiy manbalar:</strong><ul style="margin:6px 0 0;padding-left:18px">${groundedLinks}</ul></div>` : ''}
      <div class="text-xs text-muted mt-2">${escapeHtml(res.disclaimer || '')}</div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="alert alert-teal" style="white-space:pre-wrap">${escapeHtml(res.advice)}</div>
    ${groundedLinks ? `<div class="text-sm mt-2"><strong>Foydalanilgan rasmiy manbalar:</strong><ul style="margin:6px 0 0;padding-left:18px">${groundedLinks}</ul></div>` : ''}
    <div class="text-xs text-muted mt-2">${escapeHtml(res.disclaimer || '')}</div>
  `;
}

function renderProfileTab({ panel, p, u, renderTabContent }) {
  panel.innerHTML = `
    <form id="profile-form" class="card">
      <h2 style="margin-top:0">Profil va tavsiya uchun ta’lim ma’lumotlari</h2>
      <div class="grid grid-2">
        <div class="form-group">
          <label class="form-label" for="p-name">Ism-familiya *</label>
          <input id="p-name" class="input" required value="${escapeHtml(u.full_name)}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-goal">Ta’lim maqsadi</label>
          <select id="p-goal" class="select">
            <option value="Bakalavr" ${p.education_goal === 'Bakalavr' ? 'selected' : ''}>Bakalavr</option>
            <option value="Magistratura" ${p.education_goal === 'Magistratura' ? 'selected' : ''}>Magistratura</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="p-city">Shahar / Hudud</label>
          <input id="p-city" class="input" value="${escapeHtml(p.city)}" placeholder="Toshkent" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-phone">Telefon raqami</label>
          <input id="p-phone" class="input" value="${escapeHtml(p.phone)}" placeholder="+998 90 ..." />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-countries">Maqsadli mamlakatlar (vergul bilan)</label>
          <input id="p-countries" class="input" value="${escapeHtml(p.target_countries)}" placeholder="O‘zbekiston, Germaniya, Janubiy Koreya" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-interests">Qiziqish sohalari (vergul bilan)</label>
          <input id="p-interests" class="input" value="${escapeHtml(p.interests)}" placeholder="IT va Kompyuter fanlari, Iqtisodiyot, Diplomatiya" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-subjects">Kuchli fanlaringiz (vergul bilan)</label>
          <input id="p-subjects" class="input" value="${escapeHtml(p.subjects)}" placeholder="Matematika, Ingliz tili, Informatika" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-lang">Til darajasi matni</label>
          <input id="p-lang" class="input" value="${escapeHtml(p.language_level)}" placeholder="IELTS 6.5 / CEFR B2" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-ielts">IELTS balli (0–9, ixtiyoriy)</label>
          <input id="p-ielts" type="number" step="0.5" min="0" max="9" class="input" value="${p.ielts_score ?? ''}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-gpa">Akademik ko‘rsatkich / GPA (0–5, ixtiyoriy)</label>
          <input id="p-gpa" type="number" step="0.1" min="0" max="5" class="input" value="${p.gpa_score ?? ''}" />
        </div>
        <div class="form-group">
          <label class="form-label" for="p-budget">Yillik maksimal budjet (USD)</label>
          <input id="p-budget" type="number" min="0" class="input" value="${p.budget_usd ?? ''}" placeholder="Masalan: 3500" />
        </div>
        <div class="form-group flex items-center" style="padding-top:26px">
          <label class="checkbox-row">
            <input id="p-sch" type="checkbox" ${p.needs_scholarship ? 'checked' : ''} />
            <span>Grant yoki stipendiya imkoniyatiga ehtiyojim bor</span>
          </label>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label" for="p-bio">Qo‘shimcha ta’lim maqsadi</label>
        <textarea id="p-bio" class="textarea">${escapeHtml(p.bio)}</textarea>
      </div>
      <button type="submit" class="btn btn-primary">Profilni saqlash va tavsiyalarni yangilash</button>
    </form>
    <section class="card mt-4" aria-labelledby="telegram-link-title">
      <h2 id="telegram-link-title" style="margin-top:0">Telegram bilan ulash</h2>
      <p class="text-muted">Akkauntingizni bot bilan ulang: mentor chatidagi yangi xabarlar Telegram’ga yuboriladi. Botdan profil va bildirishnomalarni ham ko‘rishingiz mumkin.</p>
      <div id="telegram-link-status" class="mb-2">Holat tekshirilmoqda…</div>
      <button type="button" class="btn btn-outline" id="telegram-link-btn">Telegram’ni ulash</button>
    </section>
  `;

  const tgStatus = panel.querySelector('#telegram-link-status');
  const tgButton = panel.querySelector('#telegram-link-btn');
  apiFetch('/api/telegram/status').then(({ linked, username, first_name }) => {
    tgStatus.textContent = linked ? `Ulangan${username ? `: @${username}` : first_name ? `: ${first_name}` : ''}` : 'Hali ulanmagan';
    tgButton.textContent = linked ? 'Boshqa Telegram akkauntini ulash' : 'Telegram’ni ulash';
  }).catch((err) => { tgStatus.textContent = err.message; });
  tgButton.onclick = async () => {
    tgButton.disabled = true;
    try {
      const { url } = await apiFetch('/api/telegram/link-token', { method: 'POST', body: {} });
      window.open(url, '_blank', 'noopener,noreferrer');
      showToast('Telegram botni ochib Start tugmasini bosing. Havola 10 daqiqa amal qiladi.', 'success');
    } catch (err) { showToast(err.message, 'error'); }
    finally { tgButton.disabled = false; }
  };

  panel.querySelector('#profile-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/user/profile', {
        method: 'PUT',
        body: {
          full_name: panel.querySelector('#p-name').value.trim(),
          education_goal: panel.querySelector('#p-goal').value,
          city: panel.querySelector('#p-city').value.trim(),
          phone: panel.querySelector('#p-phone').value.trim(),
          target_countries: panel.querySelector('#p-countries').value.trim(),
          interests: panel.querySelector('#p-interests').value.trim(),
          subjects: panel.querySelector('#p-subjects').value.trim(),
          language_level: panel.querySelector('#p-lang').value.trim(),
          ielts_score: panel.querySelector('#p-ielts').value,
          gpa_score: panel.querySelector('#p-gpa').value,
          budget_usd: panel.querySelector('#p-budget').value,
          needs_scholarship: panel.querySelector('#p-sch').checked,
          bio: panel.querySelector('#p-bio').value.trim(),
        },
      });
      await store.refreshSession();
      showToast('Profil saqlandi!', 'success');
      renderTabContent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
}

function renderStudioTab({ panel, p, u, appsRes, draft: savedDraft = {}, switchTab, renderTabContent, registerFlush }) {

  let docType = savedDraft.docType || 'cv';
  let docLang = savedDraft.docLang || 'uz';
  const defaultUni = appsRes.applications[0]?.university_name || '';
  const defaultProg = appsRes.applications[0]?.program_name || (p.interests ? p.interests.split(',')[0].trim() : '');

  panel.innerHTML = `
    <div class="alert alert-teal mb-3">
      <strong>CV / Rezyume va Motivatsion xat (SOP) studiyasi:</strong> Profilingiz ma’lumotlari asosida hujjat qoralamasini tuzing, tuzilmasini tekshiring, <code>.txt</code> ko‘rinishida yuklab oling va tayyorgarlik holatini Hujjatlar ro‘yxatiga qo‘shing.
      <div class="text-xs mt-1">Qoralama va hujjat holati hisobingizga bog‘langan server ma’lumotlar bazasida saqlanadi.</div>
    </div>

    <div class="grid grid-2" style="align-items:start">
      <div class="card">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
          <div class="flex gap-2">
            <button type="button" class="btn btn-sm ${docType === 'cv' ? 'btn-primary' : 'btn-outline'}" id="st-type-cv">CV / Rezyume</button>
            <button type="button" class="btn btn-sm ${docType === 'sop' ? 'btn-primary' : 'btn-outline'}" id="st-type-sop">Motivatsion xat (SOP)</button>
          </div>
          <select id="st-lang" class="select" style="width:auto;padding:6px 10px">
            <option value="uz" ${docLang === 'uz' ? 'selected' : ''}>O‘zbek tilida</option>
            <option value="en" ${docLang === 'en' ? 'selected' : ''}>English (Xalqaro)</option>
          </select>
        </div>

        <div class="grid grid-2" style="gap:10px">
          <div class="form-group" style="margin-bottom:0">
            <label class="form-label" for="st-uni">Maqsadli universitet</label>
            <input id="st-uni" class="input" value="${escapeHtml(savedDraft.targetUni ?? defaultUni)}" placeholder="Masalan: TU Munich yoki TATU" />
          </div>
          <div class="form-group" style="margin-bottom:0">
            <label class="form-label" for="st-prog">Yo‘nalish</label>
            <input id="st-prog" class="input" value="${escapeHtml(savedDraft.targetProgram ?? defaultProg)}" placeholder="Dasturiy injiniring" />
          </div>
        </div>

        <div class="form-group mt-2">
          <label class="form-label" for="st-edu">Ta’lim va akademik natijalar</label>
          <input id="st-edu" class="input" value="${escapeHtml(savedDraft.education || '')}" placeholder="Masalan: Toshkent axborot texnologiyalari litseyi (2022–2025)" />
        </div>
        <div class="form-group">
          <label class="form-label" for="st-exp">Tajriba, loyihalar, olimpiada yoki volontyorlik</label>
          <textarea id="st-exp" class="textarea" style="min-height:86px" placeholder="Har bir loyiha yoki natijani yangi qatordan yozing">${escapeHtml(savedDraft.experience || '')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label" for="st-skills">Asosiy ko‘nikmalar</label>
          <input id="st-skills" class="input" value="${escapeHtml(savedDraft.skills ?? (p.subjects || ''))}" placeholder="Python, Matematika, Jamoaviy boshqaruv" />
        </div>
        <div class="form-group">
          <label class="form-label" for="st-mot">Nega aynan shu yo‘nalish va kelajak maqsadingiz</label>
          <textarea id="st-mot" class="textarea" style="min-height:86px" placeholder="Tanlangan yo‘nalishning kasbiy rejangiz bilan bog‘liqligini yozing">${escapeHtml(savedDraft.motivation ?? (p.bio || ''))}</textarea>
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="button" id="st-generate-btn" class="btn btn-primary btn-sm">Shablon matnini yangilash</button>
          <button type="button" id="st-save-doc-btn" class="btn btn-outline btn-sm">+ Hujjatlar ro‘yxatiga qo‘shish</button>
        </div>
      </div>

      <div class="card">
        <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
          <h3 style="margin:0">Tayyor matn va tahlil</h3>
          <div class="flex gap-2">
            <button type="button" id="st-copy-btn" class="btn btn-outline btn-sm">Nusxa olish</button>
            <button type="button" id="st-dl-btn" class="btn btn-outline btn-sm">.txt yuklash</button>
          </div>
        </div>
        <textarea id="st-output" class="textarea studio-preview" style="width:100%;min-height:260px">${escapeHtml(savedDraft.customOutput || '')}</textarea>

        <div id="st-local-checks" class="mt-3"></div>

        <div class="card mt-3" style="background:var(--bg-soft);padding:12px 14px">
          <div class="fw-bold text-sm mb-1">${icon('spark')} Gemini AI bilan qisqa tekshiruv</div>
          <p class="text-xs text-muted mb-2">
            <strong>Maxfiylik ogohlantirishi:</strong> AI ga yuborishdan oldin pasport raqami, manzil yoki telefon raqamingizni matndan olib tashlang. Mavjud API <strong>500 belgigacha</strong> qisqa so‘rov qabul qilgani uchun AI faqat asosiy yo‘nalish va qisqa parchani tahlil qilib maslahat beradi.
          </p>
          <label class="checkbox-row text-xs mb-2">
            <input type="checkbox" id="st-ai-consent" />
            <span>Shaxsiy identifikatsiya raqamlari kiritilmaganini tasdiqlayman va AI maslahatini olmoqchiman</span>
          </label>
          <button type="button" id="st-ai-btn" class="btn btn-teal btn-sm">Gemini AI dan fikr olish</button>
          <div id="st-ai-result" class="mt-2" style="display:none"></div>
        </div>
      </div>
    </div>
  `;

  const outputEl = panel.querySelector('#st-output');
  const checksEl = panel.querySelector('#st-local-checks');
  let saveTimer = null;

  function getFields() {
    return {
      fullName: u.full_name,
      city: p.city || 'O‘zbekiston',
      degree: p.education_goal || 'Bakalavr',
      gpa: p.gpa_score,
      langLevel: p.language_level || (p.ielts_score ? `IELTS ${p.ielts_score}` : ''),
      targetUni: panel.querySelector('#st-uni').value.trim(),
      targetProgram: panel.querySelector('#st-prog').value.trim(),
      education: panel.querySelector('#st-edu').value.trim(),
      experience: panel.querySelector('#st-exp').value.trim(),
      skills: panel.querySelector('#st-skills').value.trim(),
      motivation: panel.querySelector('#st-mot').value.trim(),
    };
  }

  function getDraft() {
    const f = getFields();
    return {
      docType,
      docLang,
      ...f,
      customOutput: outputEl.value,
    };
  }

  async function saveDraftNow() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    await apiFetch('/api/user/studio-draft', { method: 'PUT', body: { draft: getDraft() } });
  }

  function persistDraft() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveDraftNow().catch((err) => showToast(`Qoralamani saqlab bo‘lmadi: ${err.message}`, 'error')), 500);
  }

  registerFlush(() => saveTimer ? saveDraftNow() : Promise.resolve());

  function refreshChecks() {
    const results = evaluateDraftLocally(outputEl.value, docType);
    checksEl.innerHTML = `
      <div class="text-xs fw-bold mb-1">Tuzilma tekshiruvi (avtomatik):</div>
      <div class="grid" style="gap:6px">
        ${results.map((r) => `
          <div class="text-xs" style="padding:6px 10px;border-radius:var(--radius-sm);background:${r.ok ? 'var(--teal-soft)' : 'var(--amber-soft)'};color:${r.ok ? '#0f5132' : '#78350f'}">
            ${r.ok ? '✓' : '!'} ${escapeHtml(r.text)}
          </div>
        `).join('')}
      </div>
    `;
  }

  function regeneratePreview() {
    outputEl.value = buildStudioDocument(docType, docLang, getFields());
    persistDraft();
    refreshChecks();
  }

  if (!outputEl.value.trim()) {
    regeneratePreview();
  } else {
    refreshChecks();
  }

  panel.querySelector('#st-type-cv').onclick = () => {
    docType = 'cv';
    panel.querySelector('#st-type-cv').className = 'btn btn-sm btn-primary';
    panel.querySelector('#st-type-sop').className = 'btn btn-sm btn-outline';
    regeneratePreview();
  };
  panel.querySelector('#st-type-sop').onclick = () => {
    docType = 'sop';
    panel.querySelector('#st-type-sop').className = 'btn btn-sm btn-primary';
    panel.querySelector('#st-type-cv').className = 'btn btn-sm btn-outline';
    regeneratePreview();
  };
  panel.querySelector('#st-lang').onchange = (e) => {
    docLang = e.target.value;
    regeneratePreview();
  };
  panel.querySelector('#st-generate-btn').onclick = regeneratePreview;
  outputEl.oninput = () => {
    persistDraft();
    refreshChecks();
  };
  ['#st-uni', '#st-prog', '#st-edu', '#st-exp', '#st-skills', '#st-mot'].forEach((selector) => {
    panel.querySelector(selector).addEventListener('input', persistDraft);
  });

  panel.querySelector('#st-copy-btn').onclick = async () => {
    try {
      await navigator.clipboard.writeText(outputEl.value);
      showToast('Matn buferga nusxalandi.', 'success');
    } catch {
      showToast('Nusxalashda xatolik yuz berdi.', 'error');
    }
  };

  panel.querySelector('#st-dl-btn').onclick = () => {
    const filename = `${docType === 'cv' ? 'EduPath-CV' : 'EduPath-Motivatsion-Xat'}-${docLang}.txt`;
    downloadTextFile(filename, outputEl.value);
    showToast(`${filename} yuklab olindi.`, 'success');
  };

  panel.querySelector('#st-save-doc-btn').onclick = async () => {
    const f = getFields();
    const title = docType === 'cv'
      ? `Akademik CV — ${f.targetProgram || 'Umumiy'}`
      : `Motivatsion xat (SOP) — ${f.targetUni || 'Umumiy'}`;
    try {
      await apiFetch('/api/user/documents', {
        method: 'POST',
        body: {
          title,
          category: docType === 'cv' ? 'Boshqa' : 'Motivatsion xat',
          status: 'tayyorlanmoqda',
          notes: `Studiyada tayyorlandi (${docLang.toUpperCase()})`,
        },
      });
      showToast('Hujjatlar ro‘yxatiga qo‘shildi.', 'success');
      switchTab('hujjatlar');
      renderTabContent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  panel.querySelector('#st-ai-btn').onclick = async () => {
    const consent = panel.querySelector('#st-ai-consent').checked;
    if (!consent) {
      showToast('Avval maxfiylik ogohlantirishini tasdiqlang.', 'error');
      return;
    }
    const f = getFields();
    const btn = panel.querySelector('#st-ai-btn');
    const resultBox = panel.querySelector('#st-ai-result');
    const excerpt = outputEl.value.replace(/\s+/g, ' ').trim().slice(0, 320);
    const promptQuestion = `${docType === 'cv' ? 'CV' : 'Motivatsion xat'} tahlili (${f.targetUni || 'universitet'}, ${f.targetProgram || 'yo‘nalish'}). Nimani kuchaytirish kerak? Qoralama: ${excerpt}`.slice(0, 500);

    btn.disabled = true;
    btn.textContent = 'Tahlil qilinmoqda...';
    resultBox.style.display = 'block';
    resultBox.innerHTML = `<div class="skeleton" style="height:80px"></div>`;
    try {
      const res = await apiFetch('/api/ai/recommend', {
        method: 'POST',
        body: {
          interests: p.interests || f.targetProgram,
          field: f.targetProgram || p.subjects,
          degree_level: p.education_goal || 'Bakalavr',
          language: p.language_level || '',
          budget_usd: p.budget_usd ?? '',
          target_country: p.target_countries || '',
          question: promptQuestion,
        },
      });
      renderAiResultBox(resultBox, res);
    } catch (err) {
      resultBox.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Gemini AI dan fikr olish';
    }
  };
}

function renderDocumentsTab({ panel, docsRes, appsRes, docProgress, renderTabContent }) {
  const existingTitles = new Set(docsRes.documents.map((d) => d.title.toLowerCase()));

  panel.innerHTML = `
    <div class="card mb-3">
      <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
        <div>
          <h3 style="margin:0">Hujjatlar tayyorgarligi</h3>
          <p class="text-xs text-muted" style="margin:2px 0 0">${docProgress.completed} / ${docProgress.total} ta hujjat "Tayyor" yoki "Yuborildi" holatida</p>
        </div>
        <span class="badge badge-teal">${docProgress.percent}%</span>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${docProgress.percent}%"></div></div>
      <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span class="text-xs text-muted">Asosiy hujjatlar chek-listini bir bosishda qo‘shing:</span>
        <button type="button" id="doc-seed-btn" class="btn btn-outline btn-sm">+ Standart hujjatlar to‘plamini qo‘shish</button>
      </div>
    </div>

    <form id="doc-add-form" class="card mb-3">
      <h3 style="margin-top:0">Yangi hujjat qo‘shish</h3>
      <div class="grid grid-4">
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="doc-title">Hujjat nomi *</label>
          <input id="doc-title" class="input" required placeholder="Masalan: Tavsiyanoma xati" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="doc-cat">Toifa</label>
          <select id="doc-cat" class="select">
            <option>Pasport</option>
            <option>Attestat / Diplom</option>
            <option>Til sertifikati</option>
            <option>Motivatsion xat</option>
            <option>Tavsiyanoma</option>
            <option>Boshqa</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="doc-app">Bog‘langan ariza (ixtiyoriy)</label>
          <select id="doc-app" class="select">
            <option value="">Umumiy hujjat</option>
            ${appsRes.applications.map((a) => `<option value="${a.id}">${escapeHtml(a.university_name)} — ${escapeHtml(a.program_name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="doc-due">Muddat</label>
          <input id="doc-due" type="date" class="input" />
        </div>
      </div>
      <div class="mt-2">
        <button type="submit" class="btn btn-primary btn-sm">+ Hujjat qo‘shish</button>
      </div>
    </form>

    ${docsRes.documents.length === 0
      ? `<div class="empty-state">Hujjatlar ro‘yxatingiz bo‘sh. Yuqoridagi tugma orqali standart chek-listni qo‘shing yoki yangi hujjat kiriting.</div>`
      : `<div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hujjat</th>
                <th>Toifa</th>
                <th>Ariza</th>
                <th>Muddat</th>
                <th>Tayyorgarlik holati</th>
                <th>Amal</th>
              </tr>
            </thead>
            <tbody>
              ${docsRes.documents.map((d) => `
                <tr>
                  <td><strong>${escapeHtml(d.title)}</strong>${d.notes ? `<div class="text-xs text-muted">${escapeHtml(d.notes)}</div>` : ''}</td>
                  <td>${escapeHtml(d.category)}</td>
                  <td>${d.university_name ? escapeHtml(d.university_name) : 'Umumiy'}</td>
                  <td>${escapeHtml(d.due_date || '—')}</td>
                  <td>
                    <select class="select" style="min-width:160px;padding:6px 8px" data-doc-status="${d.id}">
                      ${Object.entries(DOC_STATUS_LABELS).map(([k, lbl]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                    </select>
                  </td>
                  <td><button type="button" class="btn btn-ghost btn-sm" data-doc-del="${d.id}">O‘chirish</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>`
    }
  `;

  panel.querySelector('#doc-seed-btn').onclick = async () => {
    const missing = STANDARD_DOC_TEMPLATES.filter((t) => !existingTitles.has(t.title.toLowerCase()));
    if (missing.length === 0) {
      showToast('Barcha standart hujjatlar allaqachon ro‘yxatda mavjud.');
      return;
    }
    try {
      await Promise.all(missing.map((item) => apiFetch('/api/user/documents', {
        method: 'POST',
        body: { ...item, status: 'rejalashtirilgan' },
      })));
      showToast(`${missing.length} ta standart hujjat qo‘shildi.`, 'success');
      renderTabContent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  panel.querySelector('#doc-add-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/user/documents', {
        method: 'POST',
        body: {
          title: panel.querySelector('#doc-title').value.trim(),
          category: panel.querySelector('#doc-cat').value,
          application_id: panel.querySelector('#doc-app').value || null,
          due_date: panel.querySelector('#doc-due').value,
          status: 'rejalashtirilgan',
        },
      });
      showToast('Hujjat qo‘shildi.', 'success');
      renderTabContent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  panel.querySelectorAll('[data-doc-status]').forEach((sel) => {
    sel.onchange = async () => {
      try {
        await apiFetch(`/api/user/documents/${sel.getAttribute('data-doc-status')}`, {
          method: 'PATCH',
          body: { status: sel.value },
        });
        showToast('Hujjat holati yangilandi.', 'success');
        renderTabContent();
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  });

  panel.querySelectorAll('[data-doc-del]').forEach((btn) => {
    btn.onclick = async () => {
      await apiFetch(`/api/user/documents/${btn.getAttribute('data-doc-del')}`, { method: 'DELETE' });
      showToast('Hujjat o‘chirildi.');
      renderTabContent();
    };
  });
}

function renderApplicationsTab({ panel, appsRes, renderTabContent }) {
  panel.innerHTML = `
    <form id="app-add-form" class="card mb-3">
      <h3 style="margin-top:0">Universitet yoki stipendiya arizasini qo‘shish</h3>
      <div class="grid grid-3">
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="a-uni">Universitet yoki stipendiya nomi *</label>
          <input id="a-uni" class="input" required placeholder="Masalan: TATU, TUM yoki DAAD" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="a-prog">Yo‘nalish / Dastur *</label>
          <input id="a-prog" class="input" required placeholder="Masalan: Dasturiy injiniring" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="a-dead">Muddat / eslatma</label>
          <input id="a-dead" class="input" placeholder="Masalan: 2027-06-15" />
        </div>
      </div>
      <div class="form-group mt-2" style="margin-bottom:10px">
        <label class="form-label" for="a-notes">Izoh</label>
        <input id="a-notes" class="input" placeholder="Hujjatlar yoki talablar bo‘yicha shaxsiy eslatma" />
      </div>
      <button type="submit" class="btn btn-primary btn-sm">+ Ariza qo‘shish</button>
    </form>

    ${appsRes.applications.length === 0
      ? `<div class="empty-state">Hozircha arizalar yo‘q. Katalogdan universitet tanlab yoki yuqoridan ariza qo‘shing.</div>`
      : `<div class="grid grid-2">
          ${appsRes.applications.map((a) => `
            <div class="card">
              <div class="flex justify-between items-center gap-2 mb-2">
                ${statusBadge(a.status, APP_STATUS_LABELS)}
                <button type="button" class="btn btn-ghost btn-sm" data-app-del="${a.id}">O‘chirish</button>
              </div>
              <h3 style="margin:0 0 4px">${escapeHtml(a.university_name)}</h3>
              <p class="text-sm fw-bold" style="margin:0 0 6px">${escapeHtml(a.program_name)}</p>
              <p class="text-xs text-muted" style="margin:0 0 8px">Muddat: ${escapeHtml(a.deadline || 'Ko‘rsatilmagan')}</p>
              ${a.notes ? `<p class="text-sm text-muted" style="margin:0 0 10px">${escapeHtml(a.notes)}</p>` : ''}
              <div class="flex items-center justify-between gap-2">
                <select class="select" style="max-width:210px;padding:6px 8px" data-app-status="${a.id}">
                  ${Object.entries(APP_STATUS_LABELS).map(([k, lbl]) => `<option value="${k}" ${a.status === k ? 'selected' : ''}>${lbl}</option>`).join('')}
                </select>
                ${a.admissions_url ? `<a href="${escapeHtml(a.admissions_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy sahifa ${icon('external')}</a>` : ''}
              </div>
            </div>
          `).join('')}
        </div>`
    }
  `;

  panel.querySelector('#app-add-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/user/applications', {
        method: 'POST',
        body: {
          university_name: panel.querySelector('#a-uni').value.trim(),
          program_name: panel.querySelector('#a-prog').value.trim(),
          deadline: panel.querySelector('#a-dead').value.trim(),
          notes: panel.querySelector('#a-notes').value.trim(),
        },
      });
      showToast('Ariza qo‘shildi.', 'success');
      renderTabContent();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  panel.querySelectorAll('[data-app-status]').forEach((sel) => {
    sel.onchange = async () => {
      await apiFetch(`/api/user/applications/${sel.getAttribute('data-app-status')}`, {
        method: 'PATCH',
        body: { status: sel.value },
      });
      showToast('Ariza holati yangilandi.', 'success');
      renderTabContent();
    };
  });

  panel.querySelectorAll('[data-app-del]').forEach((btn) => {
    btn.onclick = async () => {
      await apiFetch(`/api/user/applications/${btn.getAttribute('data-app-del')}`, { method: 'DELETE' });
      showToast('Ariza o‘chirildi.');
      renderTabContent();
    };
  });
}

function renderSavedTab({ panel, savedRes, renderTabContent }) {
  panel.innerHTML = `
    <div class="flex justify-between items-center flex-wrap gap-2 mb-3">
      <h3 style="margin:0">Saqlangan universitetlar (${savedRes.universities.length})</h3>
      <a href="/taqqoslash" data-link class="btn btn-outline btn-sm">Tanlanganlarni taqqoslash (${store.compareIds.length})</a>
    </div>
    ${savedRes.universities.length === 0
      ? `<div class="empty-state mb-3">Saqlangan universitetlar yo‘q. <a href="/katalog" data-link>Katalogdan tanlang</a>.</div>`
      : `<div class="grid grid-3 mb-4">
          ${savedRes.universities.map((u) => {
            const inCompare = store.compareIds.includes(u.id);
            return `
              <div class="card">
                <h4 style="margin:0 0 6px"><a href="/universitet/${u.id}" data-link>${escapeHtml(u.name)}</a></h4>
                <p class="text-xs text-muted">${escapeHtml(u.country)}, ${escapeHtml(u.city)}</p>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-outline btn-sm" data-cmp-uni="${u.id}">${inCompare ? 'Taqqoslashda' : '+ Taqqoslash'}</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-unsave-uni="${u.id}">Olib tashlash</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>`
    }

    <h3>Saqlangan stipendiyalar (${savedRes.scholarships.length})</h3>
    ${savedRes.scholarships.length === 0
      ? `<div class="empty-state">Saqlangan stipendiyalar yo‘q. <a href="/stipendiyalar" data-link>Stipendiyalarni ko‘ring</a>.</div>`
      : `<div class="grid grid-2">
          ${savedRes.scholarships.map((s) => `
            <div class="card">
              <h4 style="margin:0 0 6px">${escapeHtml(s.title)}</h4>
              <p class="text-xs text-muted">${escapeHtml(s.provider)} · ${escapeHtml(s.country)} · Muddat: ${escapeHtml(s.deadline_info || 'Rasmiy manbani tekshiring')}</p>
              <div class="flex justify-between items-center">
                <a href="${escapeHtml(s.official_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy havola ${icon('external')}</a>
                <button type="button" class="btn btn-outline btn-sm" data-unsave-sch="${s.id}">Olib tashlash</button>
              </div>
            </div>
          `).join('')}
        </div>`
    }
  `;

  panel.querySelectorAll('[data-cmp-uni]').forEach((b) => {
    b.onclick = () => {
      store.toggleCompare(Number(b.getAttribute('data-cmp-uni')));
      renderTabContent();
    };
  });
  panel.querySelectorAll('[data-unsave-uni]').forEach((b) => {
    b.onclick = async () => {
      await store.toggleSave('university', Number(b.getAttribute('data-unsave-uni')));
      renderTabContent();
    };
  });
  panel.querySelectorAll('[data-unsave-sch]').forEach((b) => {
    b.onclick = async () => {
      await store.toggleSave('scholarship', Number(b.getAttribute('data-unsave-sch')));
      renderTabContent();
    };
  });
}

function renderNotesTab({ panel, notesRes, appsRes, savedScholarships, renderTabContent }) {
  const trackedDeadlines = [
    ...appsRes.applications.filter((a) => a.deadline).map((a) => ({ title: `${a.university_name} (${a.program_name})`, deadline: a.deadline, type: 'Ariza' })),
    ...savedScholarships.filter((s) => s.deadline_info).map((s) => ({ title: s.title, deadline: s.deadline_info, type: 'Stipendiya' })),
  ];

  panel.innerHTML = `
    ${trackedDeadlines.length ? `
      <div class="card mb-3">
        <h3 style="margin-top:0">Kuzatilayotgan ariza va stipendiya muddatlari</h3>
        <div class="grid grid-2" style="gap:10px">
          ${trackedDeadlines.map((d) => `
            <div style="background:var(--bg-soft);padding:10px 12px;border-radius:var(--radius-sm);border:1px solid var(--border)">
              <span class="badge badge-blue mb-1">${escapeHtml(d.type)}</span>
              <div class="fw-bold text-sm">${escapeHtml(d.title)}</div>
              <div class="text-xs text-muted">Muddat: ${escapeHtml(d.deadline)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <form id="note-add-form" class="card mb-3">
      <h3 style="margin-top:0">Yangi eslatma qo‘shish</h3>
      <div class="grid grid-2">
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="n-title">Sarlavha *</label>
          <input id="n-title" class="input" required placeholder="Masalan: IELTS imtihoniga ro‘yxatdan o‘tish" />
        </div>
        <div class="form-group" style="margin-bottom:0">
          <label class="form-label" for="n-date">Eslatma sanasi</label>
          <input id="n-date" type="date" class="input" />
        </div>
      </div>
      <div class="form-group mt-2">
        <label class="form-label" for="n-body">Izoh</label>
        <input id="n-body" class="input" placeholder="Qo‘shimcha tafsilotlar..." />
      </div>
      <button type="submit" class="btn btn-primary btn-sm">+ Eslatma saqlash</button>
    </form>

    ${notesRes.notes.length === 0
      ? `<div class="empty-state">Shaxsiy eslatmalar mavjud emas.</div>`
      : `<div class="flex" style="flex-direction:column;gap:10px">
          ${notesRes.notes.map((n) => `
            <div class="card flex justify-between items-center gap-2">
              <label class="checkbox-row">
                <input type="checkbox" ${n.is_done ? 'checked' : ''} data-note-toggle="${n.id}" />
                <div>
                  <div class="fw-bold" style="${n.is_done ? 'text-decoration:line-through;opacity:.6' : ''}">${escapeHtml(n.title)}</div>
                  <div class="text-sm text-muted">${escapeHtml(n.content)} ${n.remind_at ? `· Sana: ${escapeHtml(n.remind_at)}` : ''}</div>
                </div>
              </label>
              <button type="button" class="btn btn-ghost btn-sm" data-note-del="${n.id}">O‘chirish</button>
            </div>
          `).join('')}
        </div>`
    }
  `;

  panel.querySelector('#note-add-form').onsubmit = async (e) => {
    e.preventDefault();
    await apiFetch('/api/user/notes', {
      method: 'POST',
      body: {
        title: panel.querySelector('#n-title').value.trim(),
        remind_at: panel.querySelector('#n-date').value,
        content: panel.querySelector('#n-body').value.trim(),
      },
    });
    showToast('Eslatma saqlandi.', 'success');
    renderTabContent();
  };

  panel.querySelectorAll('[data-note-toggle]').forEach((cb) => {
    cb.onchange = async () => {
      await apiFetch(`/api/user/notes/${cb.getAttribute('data-note-toggle')}`, {
        method: 'PATCH',
        body: { is_done: cb.checked },
      });
      renderTabContent();
    };
  });

  panel.querySelectorAll('[data-note-del]').forEach((btn) => {
    btn.onclick = async () => {
      await apiFetch(`/api/user/notes/${btn.getAttribute('data-note-del')}`, { method: 'DELETE' });
      renderTabContent();
    };
  });
}

function renderMentorsTab({ panel, conversations, verifiedMentors, navigate, renderTabContent }) {
  panel.innerHTML = `
    <div class="grid grid-2" style="align-items:start">
      <div class="card">
        <h3 style="margin-top:0">Mentorga maqsadli savol yoki ko‘mak so‘rovi</h3>
        ${verifiedMentors.length === 0
          ? `<div class="alert alert-amber">Hozircha tasdiqlangan faol mentorlar ro‘yxati bo‘sh. Tajribangiz bo‘lsa <a href="/mentor-panel" data-link>mentor arizasi</a> topshirishingiz yoki <a href="/mentorlar" data-link>mentorlar bo‘limini</a> kuzatishingiz mumkin.</div>`
          : `<form id="mentor-req-form">
              <div class="form-group">
                <label class="form-label" for="mr-mentor">Tasdiqlangan mentorni tanlang *</label>
                <select id="mr-mentor" class="select" required>
                  ${verifiedMentors.map((m) => `<option value="${m.user_id}">${escapeHtml(m.full_name)} — ${escapeHtml(m.specialization)} (${escapeHtml(m.country)})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="mr-topic">Savol yoki yordam mavzusi *</label>
                <textarea id="mr-topic" class="textarea" required placeholder="Masalan: Germaniyaga bakalavr hujjatlarim va motivatsion xatim bo‘yicha fikr olmoqchiman"></textarea>
              </div>
              <button type="submit" class="btn btn-primary btn-sm">So‘rov yuborish</button>
            </form>`
        }
      </div>

      <div class="card">
        <div class="flex justify-between items-center mb-2">
          <h3 style="margin:0">Mentor javoblari va suhbatlar</h3>
          <a href="/suhbatlar" data-link class="btn btn-outline btn-sm">Barcha suhbatlar</a>
        </div>
        ${conversations.length === 0
          ? `<div class="empty-state">Hozircha faol mentor suhbatlaringiz yo‘q.</div>`
          : `<div class="grid" style="gap:10px">
              ${conversations.map((c) => `
                <div style="border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px">
                  <div class="flex justify-between items-center gap-2 mb-1">
                    <strong>${escapeHtml(c.mentor_name || c.peer_name || 'Mentor')}</strong>
                    <span class="badge ${c.status === 'tasdiqlangan' ? 'badge-teal' : 'badge-amber'}">${escapeHtml(c.status)}</span>
                  </div>
                  <div class="text-sm text-muted mb-2">${escapeHtml(c.topic || 'Maslahat suhbati')}</div>
                  <a href="/suhbatlar" data-link class="btn btn-sm btn-outline">Javobni o‘qish / yozish</a>
                </div>
              `).join('')}
            </div>`
        }
      </div>
    </div>
  `;

  const form = panel.querySelector('#mentor-req-form');
  if (form) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await apiFetch('/api/chats/request', {
          method: 'POST',
          body: {
            mentor_user_id: Number(panel.querySelector('#mr-mentor').value),
            topic: panel.querySelector('#mr-topic').value.trim(),
          },
        });
        showToast('Mentor so‘rovingiz yuborildi!', 'success');
        navigate('/suhbatlar');
      } catch (err) {
        showToast(err.message, 'error');
        renderTabContent();
      }
    };
  }
}
