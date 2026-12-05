import { attachCardActions, openAiAssistantModal, renderMentorCard, renderUniversityCard } from '../components.js';
import { icon } from '../icons.js';
import { store } from '../store.js';
import { apiFetch, CATEGORY_LABELS, escapeHtml } from '../utils.js';

function orderUniversities(list) {
  // Tartib: 1. Xalqaro Top (top1000) -> 2. O'zbekiston xususiy (private) -> 2b. Xalqaro/Diplomatik (diplomatic) -> 3. O'zbekiston davlat (uz_state)
  const rankCat = (c) => {
    if (c === 'top1000') return 0;
    if (c === 'private') return 1;
    if (c === 'diplomatic') return 2;
    return 3; // uz_state
  };
  return [...list].sort((a, b) => rankCat(a.category) - rankCat(b.category) || a.id - b.id);
}

function matchesFunding(u, funding) {
  if (!funding) return true;
  const hay = `${u.scholarship_summary || ''} ${u.tuition_display || ''}`.toLowerCase();
  if (funding === 'full_grant') {
    return Boolean(u.has_scholarship) && /(100%|to‘liq|davlat granti|need-based|need-blind|bepul|daad|gks|esop|clarendon|master mind|scholar)/.test(hay);
  }
  if (funding === 'partial_grant') {
    return Boolean(u.has_scholarship) && /(qisman|chegirma|merit|waiver|stipendiya|grant|scholarship)/.test(hay);
  }
  if (funding === 'contract') {
    return /(kontrakt|to‘lov|contract|semestr|kurs|belgilanadi|farqlanadi|summa|usd|xususiy)/.test(hay) || u.category === 'private';
  }
  return true;
}

export async function renderCatalogPage(container, { navigate, query }) {
  const PAGE_SIZE = 24;
  const state = {
    q: query.get('q') || '',
    category: query.get('category') || '',
    language: query.get('language') || '',
    field: query.get('field') || '',
    funding: query.get('funding') || '',
    page: 1,
  };

  async function loadAndRender() {
    const params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category) params.set('category', state.category);
    if (state.language) params.set('language', state.language);
    if (state.field) params.set('field', state.field);

    container.innerHTML = `<div class="container section"><div class="skeleton" style="height:240px"></div></div>`;
    let data;
    try {
      data = await apiFetch(`/api/universities?${params.toString()}`);
    } catch (err) {
      container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
      return;
    }

    const filteredByFunding = (data.universities || []).filter((u) => matchesFunding(u, state.funding));
    const ordered = orderUniversities(filteredByFunding);

    const total = ordered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const startIdx = (state.page - 1) * PAGE_SIZE;
    const pageUnis = ordered.slice(startIdx, startIdx + PAGE_SIZE);

    const categories = [
      ['', 'Barchasi'],
      ['top1000', '1. Xalqaro Top universitetlar'],
      ['private', '2. O‘zbekiston xususiy universitetlari'],
      ['uz_state', '3. O‘zbekiston davlat universitetlari'],
      ['diplomatic', 'Xalqaro / Diplomatik (O‘zbekiston)'],
    ];

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Universitetlar katalogi</h1>
            <p class="section-sub">Tartib: Xalqaro Top universitetlar → O‘zbekiston xususiy universitetlari → O‘zbekiston davlat universitetlari.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="cat-ai-btn" class="btn btn-ai">${icon('sparkles')} AI Tavsiyachi</button>
            <a href="/taqqoslash" data-link class="btn btn-navy">
              ${icon('scale')} Taqqoslash (${store.compareIds.length}/4)
            </a>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 mb-3">
          ${categories.map(([val, label]) => `
            <button type="button" class="btn btn-sm ${state.category === val ? 'btn-primary' : 'btn-outline'}" data-cat-btn="${val}">
              ${label}
            </button>
          `).join('')}
        </div>

        <form id="catalog-filter-form" class="card mb-3">
          <div class="grid grid-4">
            <div class="form-group" style="margin-bottom:0">
              <label class="form-label" for="f-q">Universitet</label>
              <input id="f-q" class="input" value="${escapeHtml(state.q)}" placeholder="Universitet nomi bo‘yicha qidiring..." />
            </div>
            <div class="form-group" style="margin-bottom:0">
              <label class="form-label" for="f-lang">Ta’lim tili</label>
              <select id="f-lang" class="select">
                <option value="">Barcha tillar</option>
                ${['O‘zbek', 'Ingliz', 'Rus', 'Nemis', 'Fransuz', 'Koreys', 'Turk', 'Arab', 'Yapon', 'Xitoy', 'Polyak'].map((l) => `<option value="${l}" ${state.language === l ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0">
              <label class="form-label" for="f-field">Yo‘nalish</label>
              <select id="f-field" class="select">
                <option value="">Barcha yo‘nalishlar</option>
                ${(data.filters.fields || []).map((f) => `<option value="${escapeHtml(f)}" ${state.field === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group" style="margin-bottom:0">
              <label class="form-label" for="f-funding">Moliyalashtirish turi</label>
              <select id="f-funding" class="select">
                <option value="">Barchasi</option>
                <option value="full_grant" ${state.funding === 'full_grant' ? 'selected' : ''}>To‘liq grant</option>
                <option value="partial_grant" ${state.funding === 'partial_grant' ? 'selected' : ''}>Qisman grant</option>
                <option value="contract" ${state.funding === 'contract' ? 'selected' : ''}>Kontrakt</option>
              </select>
            </div>
          </div>
          <div class="flex flex-wrap gap-2 mt-3 justify-between items-center">
            <div class="text-sm text-muted">Topilgan universitetlar: <strong>${total}</strong> ta (sahifa ${state.page} / ${totalPages})</div>
            <div class="flex gap-2">
              <button type="button" id="f-reset" class="btn btn-ghost btn-sm">Tozalash</button>
              <button type="submit" class="btn btn-primary btn-sm">${icon('search')} Qo‘llash</button>
            </div>
          </div>
        </form>

        ${total === 0
          ? `<div class="empty-state">Tanlangan filtrlarga mos universitet topilmadi. Filtrlarni o‘zgartirib qayta urinib ko‘ring.</div>`
          : `<div class="grid grid-3">${pageUnis.map(renderUniversityCard).join('')}</div>`
        }

        ${totalPages > 1 ? `
          <div class="pagination" aria-label="Sahifalash">
            <button type="button" class="btn btn-outline btn-sm" id="pg-prev" ${state.page <= 1 ? 'disabled' : ''}>← Oldingi</button>
            <span class="text-sm fw-bold">Sahifa ${state.page} / ${totalPages}</span>
            <button type="button" class="btn btn-outline btn-sm" id="pg-next" ${state.page >= totalPages ? 'disabled' : ''}>Keyingi →</button>
          </div>
        ` : ''}
      </div>
    `;

    container.querySelector('#cat-ai-btn').onclick = () => openAiAssistantModal(navigate);

    container.querySelectorAll('[data-cat-btn]').forEach((btn) => {
      btn.onclick = () => {
        state.category = btn.getAttribute('data-cat-btn');
        state.page = 1;
        loadAndRender();
      };
    });

    container.querySelector('#catalog-filter-form').onsubmit = (e) => {
      e.preventDefault();
      state.q = container.querySelector('#f-q').value.trim();
      state.language = container.querySelector('#f-lang').value;
      state.field = container.querySelector('#f-field').value;
      state.funding = container.querySelector('#f-funding').value;
      state.page = 1;
      loadAndRender();
    };

    container.querySelector('#f-reset').onclick = () => {
      Object.keys(state).forEach((k) => { state[k] = k === 'page' ? 1 : ''; });
      loadAndRender();
    };

    const prevBtn = container.querySelector('#pg-prev');
    const nextBtn = container.querySelector('#pg-next');
    if (prevBtn) prevBtn.onclick = () => { state.page -= 1; window.scrollTo(0, 0); loadAndRender(); };
    if (nextBtn) nextBtn.onclick = () => { state.page += 1; window.scrollTo(0, 0); loadAndRender(); };

    attachCardActions(container, navigate, loadAndRender);
  }

  await loadAndRender();
}

export async function renderComparePage(container) {
  const ids = store.compareIds;
  if (ids.length === 0) {
    container.innerHTML = `
      <div class="container section">
        <h1 class="section-title">Universitetlarni taqqoslash</h1>
        <div class="empty-state mt-3">
          <p>Hozircha taqqoslash uchun universitet tanlanmagan.</p>
          <a href="/katalog" data-link class="btn btn-primary">Katalogdan universitet tanlash</a>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `<div class="container section"><div class="skeleton" style="height:260px"></div></div>`;
  try {
    const results = await Promise.all(ids.map((id) => apiFetch(`/api/universities/${id}`).catch(() => null)));
    const list = results.filter(Boolean).map((r) => ({ ...r.university, programs: r.programs }));

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Universitetlarni taqqoslash</h1>
            <p class="section-sub">Tanlangan ${list.length} ta universitetning asosiy ko‘rsatkichlari yonma-yon jadvali.</p>
          </div>
          <a href="/katalog" data-link class="btn btn-outline">Katalogga qaytish</a>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mezon</th>
                ${list.map((u) => `
                  <th>
                    <div><a href="/universitet/${u.id}" data-link>${escapeHtml(u.name)}</a></div>
                    <button type="button" class="btn btn-ghost btn-sm mt-1" data-remove-compare="${u.id}">Olib tashlash</button>
                  </th>
                `).join('')}
              </tr>
            </thead>
            <tbody>
              <tr><td><strong>Toifa</strong></td>${list.map((u) => `<td>${escapeHtml(CATEGORY_LABELS[u.category] || u.category)}</td>`).join('')}</tr>
              <tr><td><strong>Joylashuv</strong></td>${list.map((u) => `<td>${escapeHtml(u.country)}, ${escapeHtml(u.city)}</td>`).join('')}</tr>
              <tr><td><strong>Ta’lim tillari</strong></td>${list.map((u) => `<td>${escapeHtml(u.languages)}</td>`).join('')}</tr>
              <tr><td><strong>O‘qish to‘lovi</strong></td>${list.map((u) => `<td>${escapeHtml(u.tuition_display)}</td>`).join('')}</tr>
              <tr><td><strong>Stipendiya</strong></td>${list.map((u) => `<td>${escapeHtml(u.scholarship_summary)}</td>`).join('')}</tr>
              <tr><td><strong>Qabul talablari</strong></td>${list.map((u) => `<td>${escapeHtml(u.requirements_summary)}</td>`).join('')}</tr>
              <tr><td><strong>Qabul muddati</strong></td>${list.map((u) => `<td>${escapeHtml(u.deadline_info)}</td>`).join('')}</tr>
              <tr><td><strong>Reyting</strong></td>${list.map((u) => `<td>${u.ranking_name ? `${escapeHtml(u.ranking_name)} (${escapeHtml(u.ranking_year)}) — ${escapeHtml(u.ranking_tier)}` : 'Rasmiy manbada xalqaro reyting ko‘rsatilmagan'}</td>`).join('')}</tr>
              <tr><td><strong>Rasmiy manba</strong></td>${list.map((u) => `<td><a href="${escapeHtml(u.admissions_url)}" target="_blank" rel="noopener noreferrer">Rasmiy qabul sahifasi ${icon('external')}</a><div class="text-xs text-muted mt-1">Tekshirilgan: ${escapeHtml(u.last_checked_at)}</div></td>`).join('')}</tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-remove-compare]').forEach((btn) => {
      btn.onclick = () => {
        store.toggleCompare(Number(btn.getAttribute('data-remove-compare')));
        renderComparePage(container);
      };
    });
  } catch (err) {
    container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
  }
}

export async function renderScholarshipsPage(container) {
  let q = '';
  let country = '';

  async function load() {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (country) params.set('country', country);
    const data = await apiFetch(`/api/scholarships?${params.toString()}`);

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Stipendiyalar va grant imkoniyatlari</h1>
            <p class="section-sub">O‘zbekiston va xorijiy universitetlar uchun grant dasturlari. Har bir dasturning amaldagi shartlari va muddatlarini rasmiy manba havolasi orqali tekshiring.</p>
          </div>
        </div>

        <form id="sch-filter" class="card mb-3 flex flex-wrap gap-2 items-center">
          <input id="sch-q" class="input" style="max-width:340px" value="${escapeHtml(q)}" placeholder="Stipendiya nomi, tashkilot..." />
          <input id="sch-country" class="input" style="max-width:240px" value="${escapeHtml(country)}" placeholder="Mamlakat (masalan: Germaniya)" />
          <button type="submit" class="btn btn-primary btn-sm">Qidirish</button>
        </form>

        ${data.scholarships.length === 0
          ? `<div class="empty-state">Mos stipendiya topilmadi.</div>`
          : `<div class="grid grid-2">
              ${data.scholarships.map((s) => {
                const isSaved = store.isSaved('scholarship', s.id);
                const cleanTitle = String(s.title || '').replace(/\s*\(Demo yozuv\)/gi, '').trim();
                return `
                  <article class="card flex" style="flex-direction:column;justify-content:space-between">
                    <div>
                      <div class="flex flex-wrap gap-1 mb-2">
                        <span class="badge badge-teal">${escapeHtml(s.country)}</span>
                        ${s.university_name ? `<span class="badge badge-blue">${escapeHtml(s.university_name)}</span>` : ''}
                        <span class="badge badge-neutral">${escapeHtml(s.degree_levels)}</span>
                      </div>
                      <h3 style="margin:0 0 6px">${escapeHtml(cleanTitle)}</h3>
                      <p class="text-sm text-muted" style="margin:0 0 10px">Tashkilot: <strong>${escapeHtml(s.provider)}</strong></p>
                      <p class="text-sm" style="margin:0 0 8px"><strong>Qamrov turi:</strong> ${escapeHtml(s.coverage)}</p>
                      <p class="text-sm text-muted" style="margin:0 0 8px"><strong>Talablar:</strong> ${escapeHtml(s.eligibility)}</p>
                      <p class="text-sm text-muted" style="margin:0 0 8px"><strong>Kerakli hujjatlar:</strong> Rasmiy nizom va hujjatlar ro‘yxatini quyidagi rasmiy manbadan tekshiring.</p>
                      <p class="text-xs text-muted" style="margin:0"><strong>Muddat:</strong> ${escapeHtml(s.deadline_info)} · Tekshirilgan sana: ${escapeHtml(s.last_checked_at)}</p>
                    </div>
                    <div class="flex flex-wrap justify-between items-center gap-2 mt-3" style="border-top:1px solid var(--border);padding-top:12px">
                      <button type="button" class="btn btn-sm ${isSaved ? 'btn-primary' : 'btn-outline'}" data-save-sch="${s.id}">
                        ${isSaved ? icon('bookmarkFilled') : icon('bookmark')} ${isSaved ? 'Saqlangan' : 'Saqlash'}
                      </button>
                      <a href="${escapeHtml(s.official_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline">
                        Rasmiy manba ${icon('external')}
                      </a>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>`
        }
      </div>
    `;

    container.querySelector('#sch-filter').onsubmit = (e) => {
      e.preventDefault();
      q = container.querySelector('#sch-q').value.trim();
      country = container.querySelector('#sch-country').value.trim();
      load();
    };
    container.querySelectorAll('[data-save-sch]').forEach((btn) => {
      btn.onclick = async () => {
        await store.toggleSave('scholarship', Number(btn.getAttribute('data-save-sch')));
        load();
      };
    });
  }

  await load();
}

export async function renderMentorsPage(container, { navigate }) {
  let q = '';
  let topic = '';

  async function load() {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (topic) params.set('topic', topic);
    const data = await apiFetch(`/api/mentors?${params.toString()}`);

    // Ommaviy interfeysda faqat haqiqiy (is_demo bo'lmagan) tasdiqlangan mentorlar ko'rsatiladi
    const verifiedMentors = (data.mentors || []).filter((m) => !m.is_demo);

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Tasdiqlangan mentorlar</h1>
            <p class="section-sub">Mentorlik maqomi faqat hujjatlari administrator tomonidan tekshirilib tasdiqlangan nomzodlargagina beriladi.</p>
          </div>
          <a href="/mentor-panel" data-link class="btn btn-primary">Mentor bo‘lish uchun ariza</a>
        </div>

        <form id="mentor-filter" class="card mb-3 flex flex-wrap gap-2 items-center">
          <input id="m-q" class="input" style="max-width:340px" value="${escapeHtml(q)}" placeholder="Ism, universitet, yo‘nalish, til..." />
          <input id="m-topic" class="input" style="max-width:260px" value="${escapeHtml(topic)}" placeholder="Mavzu (masalan: IELTS, Motivatsion xat)" />
          <button type="submit" class="btn btn-primary btn-sm">Qidirish</button>
        </form>

        ${verifiedMentors.length === 0
          ? `<div class="empty-state">
              <h3 style="margin-top:0;color:var(--navy)">Hozircha ommaviy ro‘yxatda tasdiqlangan haqiqiy mentorlar mavjud emas</h3>
              <p class="text-sm text-muted" style="max-width:560px;margin:0 auto 16px">
                EduPath tasdiqlanmagan tajriba yoki namuna profillarni haqiqiy mentor sifatida ko‘rsatmaydi. Agar siz xalqaro yoki O‘zbekiston oliygohida o‘qiyotgan/bitirgan bo‘lsangiz, ariza topshirib administrator tekshiruvidan o‘tishingiz mumkin.
              </p>
              <a href="/mentor-panel" data-link class="btn btn-outline">Mentor arizasi topshirish</a>
            </div>`
          : `<div class="grid grid-3">${verifiedMentors.map(renderMentorCard).join('')}</div>`
        }
      </div>
    `;

    container.querySelector('#mentor-filter').onsubmit = (e) => {
      e.preventDefault();
      q = container.querySelector('#m-q').value.trim();
      topic = container.querySelector('#m-topic').value.trim();
      load();
    };
    attachCardActions(container, navigate, load);
  }

  await load();
}
