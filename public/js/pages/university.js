import { icon } from '../icons.js';
import { store } from '../store.js';
import { apiFetch, CATEGORY_LABELS, escapeHtml, showToast } from '../utils.js';

export async function renderUniversityDetailPage(container, { id, navigate }) {
  container.innerHTML = `<div class="container section"><div class="skeleton" style="height:300px"></div></div>`;

  let data;
  try {
    data = await apiFetch(`/api/universities/${id}`);
  } catch (err) {
    container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div><a href="/katalog" data-link class="btn btn-outline">Katalogga qaytish</a></div>`;
    return;
  }

  const u = data.university;
  const programs = data.programs || [];
  const isSaved = store.isSaved('university', u.id);
  const inCompare = store.compareIds.includes(u.id);

  // Mavjud dasturlardan minimal GPA va til ko'rsatkichlarini aniqlash (taxmin qilmasdan)
  const gpas = programs.map((p) => p.min_gpa).filter((v) => v !== null && v !== undefined);
  const minGpaText = gpas.length > 0
    ? `${Math.min(...gpas)} (dasturga qarab farqlanadi — aniq talabni rasmiy sahifadan tekshiring)`
    : 'Rasmiy manbada ma’lumot ko‘rsatilmagan';

  const ieltsScores = programs.map((p) => p.min_ielts).filter((v) => v !== null && v !== undefined);
  const langReqText = ieltsScores.length > 0
    ? `Ta’lim tili: ${u.languages}. Dasturlar bo‘yicha minimal IELTS ko‘rsatkichi: ${Math.min(...ieltsScores)}+ (dasturga qarab farqlanishi mumkin).`
    : `Ta’lim tili: ${u.languages}. Aniq til sertifikati bali rasmiy manbada alohida ko‘rsatilmagan — rasmiy sahifadan tekshiring.`;

  container.innerHTML = `
    <div class="container section">
      <div class="mb-3"><a href="/katalog" data-link class="text-sm fw-bold">← Universitetlar katalogiga qaytish</a></div>

      <div class="card mb-4">
        <div class="grid grid-2" style="align-items:center">
          <div>
            <div class="flex flex-wrap gap-1 mb-2">
              <span class="badge badge-teal">${escapeHtml(CATEGORY_LABELS[u.category] || u.category)}</span>
              ${u.ranking_name ? `<span class="badge badge-blue">${escapeHtml(u.ranking_name)} ${escapeHtml(u.ranking_year || '')}: ${escapeHtml(u.ranking_tier || 'Top-1000')}</span>` : ''}
            </div>
            <h1 style="margin:0 0 10px;font-size:1.85rem;color:var(--navy)">${escapeHtml(u.name)}</h1>
            <p class="text-muted" style="margin:0 0 14px">${escapeHtml(u.country)}, ${escapeHtml(u.city)} · Ta’lim tillari: <strong>${escapeHtml(u.languages)}</strong></p>
            <p style="margin:0 0 18px">${escapeHtml(u.description)}</p>
            <div class="flex flex-wrap gap-2">
              <a href="${escapeHtml(u.admissions_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                Rasmiy qabul sahifasi ${icon('external')}
              </a>
              <button type="button" id="uni-save-btn" class="btn ${isSaved ? 'btn-navy' : 'btn-outline'}">
                ${isSaved ? icon('bookmarkFilled') : icon('bookmark')} ${isSaved ? 'Saqlangan' : 'Saqlash'}
              </button>
              <button type="button" id="uni-compare-btn" class="btn btn-outline">
                ${icon('scale')} ${inCompare ? 'Taqqoslashda bor' : 'Taqqoslashga qo‘shish'}
              </button>
              <button type="button" id="uni-add-app-btn" class="btn btn-outline">
                + Arizalarimga qo‘shish
              </button>
            </div>
          </div>
          <div>
            <img src="${escapeHtml(u.image_url)}" alt="${escapeHtml(u.name)} — neytral illyustratsiya" style="width:100%;border-radius:var(--radius-md);border:1px solid var(--border)" />
            <p class="text-xs text-muted mt-1" style="text-align:center">Neytral toifa illyustratsiyasi (rasmiy universitet logotipi emas).</p>
          </div>
        </div>
      </div>

      <div class="alert alert-info mb-4">
        <strong>Muhim eslatma:</strong> Qabul talablari, kvotalar, kontrakt miqdori va ariza muddatlari yilga qarab o‘zgarishi mumkin. Hujjat topshirishdan oldin quyidagi rasmiy manbani tekshiring.
      </div>

      <div class="grid grid-2 mb-4">
        <div class="card">
          <h2 style="margin-top:0;font-size:1.2rem">Qabul talablari va zarur hujjatlar</h2>
          <p class="text-sm"><strong>Minimal GPA / baholar talabi:</strong> ${escapeHtml(minGpaText)}</p>
          <p class="text-sm"><strong>Ta’lim tili va til sertifikati:</strong> ${escapeHtml(langReqText)}</p>
          <p class="text-sm"><strong>Qabul uchun zarur hujjatlar va shartlar:</strong> ${escapeHtml(u.requirements_summary || 'Rasmiy manbada ma’lumot ko‘rsatilmagan')}</p>
          <p class="text-sm"><strong>Qabul muddatlari:</strong> ${escapeHtml(u.deadline_info || 'Rasmiy manbada ma’lumot ko‘rsatilmagan')}</p>
        </div>

        <div class="card">
          <h2 style="margin-top:0;font-size:1.2rem">Grant, qisman grant, kontrakt va rasmiy manba</h2>
          <p class="text-sm"><strong>Kontrakt / o‘qish to‘lovi:</strong> ${escapeHtml(u.tuition_display || 'Rasmiy manbada ma’lumot ko‘rsatilmagan')}</p>
          <p class="text-sm"><strong>Grant va qisman grant imkoniyatlari:</strong> ${escapeHtml(u.scholarship_summary || 'Rasmiy manbada ma’lumot ko‘rsatilmagan')}</p>
          <p class="text-sm"><strong>Rasmiy sayt:</strong> <a href="${escapeHtml(u.official_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u.official_url)} ${icon('external')}</a></p>
          <p class="text-sm"><strong>Rasmiy qabul va talablar manbasi:</strong> <a href="${escapeHtml(u.source_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u.source_url)} ${icon('external')}</a></p>
          <p class="text-xs text-muted" style="margin-bottom:0"><strong>Oxirgi tekshirilgan sana:</strong> ${escapeHtml(u.last_checked_at)}</p>
        </div>
      </div>

      <h2 class="section-title" style="font-size:1.45rem">Mavjud yo‘nalishlar va dasturlar (${programs.length})</h2>
      ${programs.length === 0
        ? `<div class="empty-state">Hozircha alohida dasturlar ro‘yxati kiritilmagan. <a href="${escapeHtml(u.admissions_url)}" target="_blank" rel="noopener noreferrer">Rasmiy qabul sahifasini oching</a>.</div>`
        : `<div class="grid grid-2 mb-4">
            ${programs.map((p) => `
              <div class="card">
                <div class="flex flex-wrap gap-1 mb-2">
                  <span class="badge badge-teal">${escapeHtml(p.field)}</span>
                  <span class="badge badge-blue">${escapeHtml(p.degree_level)}</span>
                  <span class="badge badge-neutral">${escapeHtml(p.language)}</span>
                </div>
                <h3 style="margin:0 0 8px;font-size:1.08rem">${escapeHtml(p.name)}</h3>
                <p class="text-sm" style="margin:0 0 6px"><strong>Fanlar:</strong> ${escapeHtml(p.subjects)}</p>
                <p class="text-sm" style="margin:0 0 6px"><strong>Minimal GPA / Til:</strong> ${p.min_gpa != null ? `GPA ${p.min_gpa}+` : 'GPA: rasmiy manbada ko‘rsatilmagan'} · ${p.min_ielts != null ? `IELTS ${p.min_ielts}+` : 'Til sertifikati: rasmiy manbadan tekshiring'}</p>
                <p class="text-sm text-muted" style="margin:0 0 6px"><strong>Talablar:</strong> ${escapeHtml(p.requirements)}</p>
                <p class="text-sm" style="margin:0 0 6px"><strong>To‘lov:</strong> ${escapeHtml(p.tuition_display)}</p>
                <p class="text-xs text-muted" style="margin:0 0 10px"><strong>Muddat:</strong> ${escapeHtml(p.deadline_info)} · Tekshirilgan: ${escapeHtml(p.last_checked_at)}</p>
                <a href="${escapeHtml(p.official_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy dastur havolasi ${icon('external')}</a>
              </div>
            `).join('')}
          </div>`
      }

      ${data.scholarships.length > 0 ? `
        <h2 class="section-title" style="font-size:1.35rem">Bog‘liq stipendiyalar</h2>
        <div class="grid grid-2">
          ${data.scholarships.map((s) => `
            <div class="card">
              <h3 style="margin:0 0 6px">${escapeHtml(String(s.title || '').replace(/\s*\(Demo yozuv\)/gi, ''))}</h3>
              <p class="text-sm">${escapeHtml(s.coverage)}</p>
              <p class="text-xs text-muted">${escapeHtml(s.eligibility)}</p>
              <a href="${escapeHtml(s.official_url)}" target="_blank" rel="noopener noreferrer" class="text-xs fw-bold">Rasmiy stipendiya sahifasi ${icon('external')}</a>
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;

  container.querySelector('#uni-save-btn').onclick = async () => {
    await store.toggleSave('university', u.id);
    renderUniversityDetailPage(container, { id, navigate });
  };
  container.querySelector('#uni-compare-btn').onclick = () => {
    store.toggleCompare(u.id);
    renderUniversityDetailPage(container, { id, navigate });
  };
  container.querySelector('#uni-add-app-btn').onclick = async () => {
    if (!store.user) {
      showToast('Ariza yaratish uchun avval tizimga kiring.', 'error');
      navigate('/kirish');
      return;
    }
    const defaultProg = programs[0]?.name || 'Tanlangan yo‘nalish';
    try {
      await apiFetch('/api/user/applications', {
        method: 'POST',
        body: {
          university_id: u.id,
          university_name: u.name,
          program_name: defaultProg,
          status: 'rejalashtirilgan',
          deadline: u.deadline_info,
        },
      });
      showToast('Universitet arizalar ro‘yxatingizga qo‘shildi!', 'success');
      navigate('/kabinet?tab=arizalar');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
}
