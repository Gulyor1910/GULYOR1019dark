import { attachCardActions, openAiAssistantModal, renderMentorCard, renderUniversityCard } from '../components.js';
import { icon } from '../icons.js';
import { store } from '../store.js';
import { apiFetch, escapeHtml } from '../utils.js';

function orderUniversitiesByPriority(list) {
  const rankCat = (cat) => {
    if (cat === 'top1000') return 0;
    if (cat === 'private') return 1;
    if (cat === 'diplomatic') return 2;
    return 3; // uz_state
  };
  return [...list].sort((a, b) => rankCat(a.category) - rankCat(b.category) || a.id - b.id);
}

export async function renderHomePage(container, { navigate }) {
  container.innerHTML = `<div class="container section"><div class="skeleton" style="height:280px"></div></div>`;

  let homeData, unisData;
  try {
    [homeData, unisData] = await Promise.all([
      apiFetch('/api/home'),
      apiFetch('/api/universities'),
    ]);
  } catch (err) {
    container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
    return;
  }

  const c = homeData.content || {};
  const allUnis = orderUniversitiesByPriority(unisData.universities || []);
  const topCount = allUnis.filter((u) => u.category === 'top1000').length;
  const privCount = allUnis.filter((u) => u.category === 'private').length;
  const stateCount = allUnis.filter((u) => u.category === 'uz_state').length;

  // Namuna: 2 ta Xalqaro Top, 2 ta O'zbekiston xususiy, 2 ta O'zbekiston davlat
  const showcaseUnis = [
    ...allUnis.filter((u) => u.category === 'top1000').slice(0, 2),
    ...allUnis.filter((u) => u.category === 'private').slice(0, 2),
    ...allUnis.filter((u) => u.category === 'uz_state').slice(0, 2),
  ];

  // Faqat haqiqiy (is_demo bo'lmagan) tasdiqlangan mentorlar ommaviy ko'rinadi
  const realVerifiedMentors = (homeData.featured_mentors || []).filter((m) => !m.is_demo);

  const steps = [
    ['1', 'GPA va til darajasini baholash', 'O‘quv baholaringiz, IELTS/CEFR darajangiz va qiziqishlaringizga mos yo‘nalishlarni aniqlang.'],
    ['2', 'Universitet va moliyalashtirishni tanlash', 'Xalqaro Top, xususiy va davlat OTMlaridagi to‘liq grant, qisman grant va kontrakt imkoniyatlarini solishtiring.'],
    ['3', 'Hujjatlar chek-listini tuzish', 'Pasport, attestat/diplom, til sertifikati, tavsiyanoma va moliyaviy hujjatlar tayyorgarligini kuzating.'],
    ['4', 'CV va motivatsion xat tayyorlash', 'Rezyume va Statement of Purpose qoralamasini tuzing hamda Gemini AI orqali yaxshilash bo‘yicha fikr oling.'],
    ['5', 'Tasdiqlangan mentor maslahati', 'Qiziqqan yo‘nalishingiz bo‘yicha tasdiqlangan mentorga maqsadli savol va so‘rov yuboring.'],
    ['6', 'Rasmiy portalga ariza topshirish', 'Barcha talab va muddatlarni universitetning rasmiy sahifasidan tekshirib, arizangizni yuboring.'],
  ];

  const capabilities = [
    ['GPA va tilga mos OTM topish', 'Akademik ko‘rsatkich, IELTS/til darajasi va qiziqishlaringizga mos universitet va dasturlarni saralang.'],
    ['Grant va kontrakt solishtiruvi', 'To‘liq grant, qisman grant va to‘lov-kontrakt imkoniyatlarini bir joyda ko‘ring va taqqoslang.'],
    ['Hujjatlar ro‘yxati va nazorat', 'Qabul hamda stipendiya uchun zarur hujjatlar chek-listini tuzib, tayyorlik bosqichlarini kuzating.'],
    ['CV va motivatsion xat (Gemini AI)', 'CV/rezyume va motivatsion xatni tayyorlang hamda Gemini AI orqali tekshirish va yaxshilash bo‘yicha taklif oling.'],
    ['Tasdiqlangan mentor ko‘magi', 'Faqat administrator tekshiruvidan o‘tgan mentorlardan maqsadli maslahat so‘rang.'],
    ['Talablar va ariza tayyorgarligi', 'Har bir universitetning rasmiy qabul sahifasi, til va GPA mezonlarini tushunib tayyorlaning.'],
  ];

  const docsActionHref = store.user ? '/kabinet?tab=hujjatlar' : '/royxatdan-otish';

  container.innerHTML = `
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="badge badge-blue">Ta’lim konsalting va qabulga tayyorgarlik platformasi</span>
          <h1 class="hero-title">
            O‘zbekiston va xorijiy universitetlarga <span class="hero-gradient-text">ishonchli tayyorgarlik</span>
          </h1>
          <p class="hero-desc">
            EduPath — abituriyent va talabalarga GPA hamda til darajasiga mos universitet va stipendiyalarni topish, hujjatlarni rejalashtirish, CV va motivatsion xatni Gemini AI yordamida takomillashtirish hamda tasdiqlangan mentorlar bilan maslahatlashishda ko‘maklashadi.
          </p>

          <div class="hero-ctas">
            <a href="/katalog" data-link class="btn btn-primary">${icon('building')} Universitet tanlash</a>
            <a href="/stipendiyalar" data-link class="btn btn-navy">${icon('cap')} Stipendiya topish</a>
            <a href="${docsActionHref}" data-link class="btn btn-outline">Hujjatlarni tayyorlash</a>
            <a href="/mentorlar" data-link class="btn btn-outline">${icon('message')} Mentor bilan maslahatlashish</a>
          </div>

          <form id="home-search-form" class="search-box" role="search" aria-label="Umumiy qidiruv">
            <input id="home-search-input" type="search" placeholder="Universitet, yo‘nalish, stipendiya qidiring..." aria-label="Qidiruv so‘zi" />
            <button type="submit" class="btn btn-primary">${icon('search')} Qidirish</button>
          </form>
          <div id="home-search-results" class="mt-2"></div>

          <p class="text-xs text-muted mt-2" style="margin-bottom:0">
            Eslatma: EduPath qabul yoki grantni kafolatlamaydi; AI xulosalari maslahat sifatida beriladi va rasmiy talablarni universitet saytlaridan tekshirish shart.
          </p>
        </div>

        <div class="card" style="box-shadow:var(--shadow-lg)">
          <div class="flex justify-between items-center mb-2">
            <h2 style="margin:0;font-size:1.15rem">GPA va til darajasiga mos tezkor tanlov</h2>
            <span class="badge badge-teal">Katalog: ${allUnis.length} OTM</span>
          </div>
          <p class="text-xs text-muted mb-3">
            Bazadagi ma’lumotlar (${topCount} ta xalqaro Top, ${privCount} ta xususiy, ${stateCount} ta davlat OTM) bo‘yicha dastlabki moslikni tekshiring:
          </p>
          <form id="quick-match-form">
            <div class="grid grid-2" style="gap:10px">
              <div class="form-group" style="margin-bottom:8px">
                <label class="form-label" for="qm-field">Yo‘nalish</label>
                <select id="qm-field" class="select">
                  <option value="">Barcha yo‘nalishlar</option>
                  ${(unisData.filters?.fields || []).map((f) => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="margin-bottom:8px">
                <label class="form-label" for="qm-lang">Ta’lim tili</label>
                <select id="qm-lang" class="select">
                  <option value="">Istalgan til</option>
                  <option value="Ingliz">Ingliz tili</option>
                  <option value="O‘zbek">O‘zbek tili</option>
                  <option value="Rus">Rus tili</option>
                  <option value="Nemis">Nemis tili</option>
                  <option value="Koreys">Koreys tili</option>
                </select>
              </div>
              <div class="form-group" style="margin-bottom:8px">
                <label class="form-label" for="qm-gpa">GPA / baho (0–5)</label>
                <input id="qm-gpa" type="number" step="0.1" min="0" max="5" class="input" placeholder="Masalan: 4.3" />
              </div>
              <div class="form-group" style="margin-bottom:8px">
                <label class="form-label" for="qm-fund">Moliyalashtirish</label>
                <select id="qm-fund" class="select">
                  <option value="">Barchasi</option>
                  <option value="full_grant">To‘liq grant</option>
                  <option value="partial_grant">Qisman grant</option>
                  <option value="contract">Kontrakt</option>
                </select>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 mt-2">
              <button type="submit" class="btn btn-primary btn-sm" style="flex:1">Mos OTMlarni ko‘rish</button>
              <button type="button" id="home-ai-open-btn" class="btn btn-ai btn-sm">${icon('sparkles')} Gemini AI bilan tahlil</button>
            </div>
          </form>
          <div id="qm-preview" class="mt-3 text-sm"></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">EduPath sizga qanday yordam beradi?</h2>
            <p class="section-sub">O‘zbekiston va xorijiy universitetlarga tayyorlanish uchun birlashtirilgan vositalar.</p>
          </div>
        </div>
        <div class="grid grid-3">
          ${capabilities.map(([title, desc]) => `
            <div class="card card-hover">
              <h3 style="margin:0 0 8px;font-size:1.05rem">${title}</h3>
              <p class="text-sm text-muted" style="margin:0">${desc}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">Hujjat tayyorlashdan ariza yuborishgacha</h2>
            <p class="section-sub">Qabul va stipendiya jarayonini tartibli olib borish uchun 6 ta oddiy qadam.</p>
          </div>
        </div>
        <div class="grid grid-3">
          ${steps.map(([num, title, desc]) => `
            <div class="card step-card">
              <div class="step-num">${num}</div>
              <h3 style="margin:0 0 8px;font-size:1.05rem">${title}</h3>
              <p class="text-sm text-muted" style="margin:0">${desc}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container grid grid-2">
        <div class="card">
          <span class="badge badge-blue mb-2">Hujjat studiyasi & Gemini AI</span>
          <h2 style="margin:0 0 10px;font-size:1.35rem">CV, Motivatsion xat va Xalqaro stipendiyalar</h2>
          <p class="text-sm text-muted">
            Shaxsiy kabinetdagi <strong>CV va Motivatsion Xat Studiyasi</strong> orqali tuzilmali rezyume va Statement of Purpose tayyorlang, ularni Gemini AI bilan tahlil qilib yaxshilash bo‘yicha taklif oling hamda stipendiya muddatlarini nazoratda tuting.
          </p>
          <ul class="text-sm text-muted" style="padding-left:18px;margin-bottom:16px">
            <li>Hujjatlar chek-listi: pasport, attestat/diplom, IELTS, tavsiyanoma, moliyaviy kafolat</li>
            <li>Tayyorlik bosqichlari: Rejalashtirilgan → Tayyorlanmoqda → Tayyor → Yuborildi</li>
            <li>Xalqaro stipendiyalar qoplamasi va rasmiy havolalari</li>
          </ul>
          <div class="flex flex-wrap gap-2">
            <a href="${store.user ? '/kabinet?tab=hujjat-studiyasi' : '/royxatdan-otish'}" data-link class="btn btn-primary btn-sm">CV va Motivatsion xat studiyasi</a>
            <a href="/stipendiyalar" data-link class="btn btn-outline btn-sm">Stipendiyalarni ko‘rish</a>
          </div>
        </div>

        <div class="card">
          <span class="badge badge-teal mb-2">Tasdiqlangan mentorlik tizimi</span>
          <h2 style="margin:0 0 10px;font-size:1.35rem">Mentorlar bilan ishlash qanday kechadi?</h2>
          <p class="text-sm text-muted">
            Platformada faqat administrator tekshiruvidan o‘tgan mentorlargina maslahat bera oladi. Muloqot maxfiyligi va xavfsizligi himoyalangan:
          </p>
          <ol class="text-sm text-muted" style="padding-left:18px;margin-bottom:16px">
            <li>Mentorlar ro‘yxatidan yo‘nalishingizga mos mutaxassisni tanlab so‘rov yuborasiz.</li>
            <li>So‘rov mentor yoki administrator tomonidan tasdiqlangach platforma ichidagi chat ochiladi.</li>
            <li>Hujjatlar, stipendiya strategiyasi va suhbatga tayyorgarlik bo‘yicha maqsadli maslahat olasiz.</li>
          </ol>
          <div class="flex flex-wrap gap-2">
            <a href="/mentorlar" data-link class="btn btn-primary btn-sm">Mentorlar ro‘yxati</a>
            <a href="/mentor-panel" data-link class="btn btn-outline btn-sm">Mentor bo‘lish uchun ariza</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-header">
          <div>
            <h2 class="section-title">Universitetlar katalogidan namunalar</h2>
            <p class="section-sub">Tartib: 1) Xalqaro Top universitetlar · 2) O‘zbekiston xususiy universitetlari · 3) O‘zbekiston davlat universitetlari.</p>
          </div>
          <a href="/katalog" data-link class="btn btn-primary btn-sm">Barcha ${allUnis.length} ta universitet →</a>
        </div>
        <div id="home-unis-grid" class="grid grid-3">
          ${showcaseUnis.map(renderUniversityCard).join('')}
        </div>
      </div>
    </section>

    ${realVerifiedMentors.length > 0 ? `
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Tasdiqlangan mentorlar</h2>
              <p class="section-sub">Administrator tomonidan tasdiqlangan faol mentorlar.</p>
            </div>
            <a href="/mentorlar" data-link class="btn btn-outline btn-sm">Barcha mentorlar →</a>
          </div>
          <div class="grid grid-3">
            ${realVerifiedMentors.map(renderMentorCard).join('')}
          </div>
        </div>
      </section>
    ` : ''}

    <section class="section" id="savol-javob">
      <div class="container grid grid-2" style="align-items:start">
        <div>
          <h2 class="section-title">Ko‘p beriladigan savollar</h2>
          <p class="section-sub mb-3">Platforma qoidalari, AI maslahatlari va ma’lumot manbalari haqida.</p>
          <div class="flex" style="flex-direction:column;gap:12px">
            ${(homeData.faqs || []).map((f) => `
              <details class="card" style="padding:14px 18px">
                <summary class="fw-bold" style="cursor:pointer">${escapeHtml(f.question)}</summary>
                <p class="text-sm text-muted mt-2" style="margin-bottom:0">${escapeHtml(f.answer)}</p>
              </details>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <h2 class="section-title" style="font-size:1.35rem">Aloqa va huquqiy hujjatlar</h2>
          <p class="text-sm text-muted">Savollar, takliflar yoki shikoyatlar yuzasidan murojaat qilishingiz mumkin.</p>
          <div class="text-sm" style="display:grid;gap:8px;margin-bottom:18px">
            <div><strong>Elektron pochta:</strong> ${escapeHtml(c.contact_email || 'aloqa@edupath.uz')}</div>
            <div><strong>Telefon:</strong> ${escapeHtml(c.contact_phone || '+998 71 000 00 00')}</div>
            <div><strong>Manzil:</strong> ${escapeHtml(c.contact_address || 'Toshkent shahri, O‘zbekiston')}</div>
          </div>
          <div class="flex flex-wrap gap-2">
            <a href="/maxfiylik" data-link class="btn btn-outline btn-sm">Maxfiylik siyosati</a>
            <a href="/qoidalar" data-link class="btn btn-outline btn-sm">Foydalanish shartlari</a>
            <a href="/aloqa" data-link class="btn btn-outline btn-sm">Aloqa sahifasi</a>
          </div>
        </div>
      </div>
    </section>
  `;

  attachCardActions(container, navigate, () => renderHomePage(container, { navigate }));

  container.querySelector('#home-ai-open-btn').onclick = () => openAiAssistantModal(navigate);

  // Tezkor GPA & Til moslashtiruvchi
  container.querySelector('#quick-match-form').onsubmit = (e) => {
    e.preventDefault();
    const field = container.querySelector('#qm-field').value;
    const lang = container.querySelector('#qm-lang').value;
    const gpa = container.querySelector('#qm-gpa').value;
    const fund = container.querySelector('#qm-fund').value;

    const params = new URLSearchParams();
    if (field) params.set('field', field);
    if (lang) params.set('language', lang);
    if (fund) params.set('funding', fund);

    if (gpa && Number(gpa) > 0) {
      const matches = allUnis.filter((u) => {
        if (field && !(u.program_fields || '').toLowerCase().includes(field.toLowerCase())) return false;
        if (lang && !u.languages.toLowerCase().includes(lang.toLowerCase())) return false;
        return true;
      }).slice(0, 3);

      const preview = container.querySelector('#qm-preview');
      preview.innerHTML = `
        <div class="alert alert-teal" style="margin-bottom:8px">
          <strong>Dastlabki mos universitetlar (${matches.length} ta namuna):</strong>
          <ul style="margin:6px 0 0;padding-left:18px">
            ${matches.map((u) => `<li><a href="/universitet/${u.id}" data-link class="fw-bold">${escapeHtml(u.name)}</a> (${escapeHtml(u.country)})</li>`).join('') || '<li>Tanlangan shartlarga mos universitetlar katalogda ko‘rinadi</li>'}
          </ul>
          <div class="mt-2">
            <a href="/katalog?${params.toString()}" data-link class="btn btn-primary btn-sm">To‘liq ro‘yxatni katalogda ochish →</a>
          </div>
        </div>
      `;
      return;
    }

    navigate(`/katalog${params.toString() ? `?${params.toString()}` : ''}`);
  };

  // Umumiy qidiruv
  const searchForm = container.querySelector('#home-search-form');
  const searchInput = container.querySelector('#home-search-input');
  const resultsBox = container.querySelector('#home-search-results');

  searchForm.onsubmit = async (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) {
      navigate('/katalog');
      return;
    }
    resultsBox.innerHTML = `<div class="card text-sm text-muted">Qidirilmoqda...</div>`;
    try {
      const res = await apiFetch(`/api/search?q=${encodeURIComponent(q)}`);
      const total = res.universities.length + res.programs.length + res.scholarships.length;
      if (total === 0) {
        resultsBox.innerHTML = `<div class="card text-sm text-muted">“${escapeHtml(q)}” bo‘yicha natija topilmadi. <a href="/katalog?q=${encodeURIComponent(q)}" data-link>Katalogda qidirish</a></div>`;
        return;
      }
      resultsBox.innerHTML = `
        <div class="card">
          <div class="flex justify-between items-center mb-2">
            <strong class="text-sm">Tezkor natijalar (“${escapeHtml(q)}”)</strong>
            <a href="/katalog?q=${encodeURIComponent(q)}" data-link class="text-xs fw-bold">Katalogda ko‘rish →</a>
          </div>
          <div class="grid grid-2 text-sm">
            ${res.universities.map((u) => `<div><strong>Universitet:</strong> <a href="/universitet/${u.id}" data-link>${escapeHtml(u.name)}</a> (${escapeHtml(u.country)})</div>`).join('')}
            ${res.programs.map((p) => `<div><strong>Yo‘nalish:</strong> <a href="/universitet/${p.university_id}" data-link>${escapeHtml(p.name)}</a> — ${escapeHtml(p.university_name)}</div>`).join('')}
            ${res.scholarships.map((s) => `<div><strong>Stipendiya:</strong> <a href="/stipendiyalar" data-link>${escapeHtml(s.title.replace(/\s*\(Demo yozuv\)/gi, ''))}</a></div>`).join('')}
          </div>
        </div>
      `;
    } catch (err) {
      resultsBox.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
    }
  };
}
