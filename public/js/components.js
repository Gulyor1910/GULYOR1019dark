import { icon } from './icons.js';
import { store } from './store.js';
import { apiFetch, CATEGORY_LABELS, escapeHtml, openModal, showToast } from './utils.js';

export function renderUniversityCard(u) {
  const isSaved = store.isSaved('university', u.id);
  const inCompare = store.compareIds.includes(u.id);
  const catLabel = CATEGORY_LABELS[u.category] || u.category;

  return `
    <article class="card card-hover flex" style="flex-direction:column;justify-content:space-between">
      <div>
        <img src="${escapeHtml(u.image_url)}" alt="${escapeHtml(u.name)} — neytral illyustratsiya" class="uni-thumb" />
        <div class="flex flex-wrap gap-1 mb-2">
          <span class="badge badge-teal">${escapeHtml(catLabel)}</span>
          ${u.is_demo ? `<span class="badge badge-amber">Sinov yozuvi</span>` : ''}
          ${u.ranking_name ? `<span class="badge badge-blue">${escapeHtml(u.ranking_name)} ${escapeHtml(u.ranking_year || '')}: ${escapeHtml(u.ranking_tier || 'Top-1000')}</span>` : ''}
        </div>
        <h3 style="margin:0 0 6px;font-size:1.08rem;line-height:1.35">
          <a href="/universitet/${u.id}" data-link>${escapeHtml(u.name)}</a>
        </h3>
        <p class="text-muted text-sm" style="margin:0 0 8px">${escapeHtml(u.country)}, ${escapeHtml(u.city)} · Ta’lim tili: ${escapeHtml(u.languages)}</p>
        <p class="text-sm" style="margin:0 0 8px"><strong>To‘lov:</strong> ${escapeHtml(u.tuition_display)}</p>
        <p class="text-xs text-muted" style="margin:0 0 12px">Oxirgi tekshirilgan sana: ${escapeHtml(u.last_checked_at)}</p>
      </div>
      <div class="flex flex-wrap gap-2 items-center justify-between pt-2" style="border-top:1px solid var(--border);padding-top:12px">
        <div class="flex gap-1">
          <button type="button" class="btn btn-sm ${isSaved ? 'btn-primary' : 'btn-outline'}" data-save-uni="${u.id}" aria-label="Saqlash">
            ${isSaved ? icon('bookmarkFilled') : icon('bookmark')} ${isSaved ? 'Saqlangan' : 'Saqlash'}
          </button>
          <button type="button" class="btn btn-sm ${inCompare ? 'btn-navy' : 'btn-outline'}" data-compare-uni="${u.id}">
            ${icon('scale')} ${inCompare ? 'Tanlangan' : 'Taqqoslash'}
          </button>
        </div>
        <div class="flex gap-1 items-center">
          <a href="${escapeHtml(u.official_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-ghost" title="Universitetning rasmiy sayti">Rasmiy sayt ${icon('external')}</a>
          <a href="/universitet/${u.id}" data-link class="btn btn-sm btn-outline">Batafsil →</a>
        </div>
      </div>
    </article>
  `;
}

export function renderMentorCard(m) {
  return `
    <article class="card card-hover flex" style="flex-direction:column;justify-content:space-between">
      <div>
        <div class="flex items-center gap-3 mb-2">
          <img src="${escapeHtml(m.avatar_url || '/assets/images/avatar-default.svg')}" alt="${escapeHtml(m.full_name)} avatari (neytral illyustratsiya)" class="avatar-img" />
          <div>
            <div class="flex flex-wrap gap-1 mb-1">
              <span class="badge badge-success">${icon('check')} Tasdiqlangan mentor</span>
            </div>
            <h3 style="margin:0;font-size:1.05rem">${escapeHtml(m.full_name)}</h3>
            <p class="text-xs text-muted" style="margin:2px 0 0">${escapeHtml(m.current_status)}</p>
          </div>
        </div>
        <div class="text-sm mb-2" style="background:var(--surface-alt);padding:10px 12px;border-radius:var(--radius-sm)">
          <div><strong>Universitet:</strong> ${escapeHtml(m.admitted_university)}</div>
          <div><strong>Yo‘nalish:</strong> ${escapeHtml(m.admitted_major)} (${escapeHtml(m.admission_year)})</div>
          <div><strong>Grant:</strong> ${escapeHtml(m.grant_type)} — ${escapeHtml(m.grant_coverage)}</div>
        </div>
        <p class="text-sm text-muted" style="margin:0 0 10px">${escapeHtml(m.bio)}</p>
        <div class="text-xs text-muted mb-2"><strong>Yordam mavzulari:</strong> ${escapeHtml(m.help_topics)}</div>
        <div class="text-xs text-muted mb-2"><strong>Tillar:</strong> ${escapeHtml(m.languages)} · <strong>Vaqt:</strong> ${escapeHtml(m.availability)}</div>
      </div>
      <div class="flex justify-between items-center mt-2" style="border-top:1px solid var(--border);padding-top:12px">
        <span class="text-xs text-muted">Administrator tasdiqlagan profil</span>
        <button type="button" class="btn btn-sm btn-primary" data-request-mentor="${m.user_id}" data-mentor-name="${escapeHtml(m.full_name)}">
          ${icon('message')} Suhbat so‘rash
        </button>
      </div>
    </article>
  `;
}

export function openMentorRequestModal(mentorUserId, mentorName, navigate) {
  if (!store.user) {
    showToast('Mentor bilan suhbat so‘rash uchun avval tizimga kiring.', 'error');
    navigate('/kirish');
    return;
  }
  if (store.user.id === Number(mentorUserId)) {
    showToast('O‘zingizga suhbat so‘rovi yubora olmaysiz.', 'error');
    return;
  }

  openModal({
    title: `${mentorName} bilan suhbatga so‘rov`,
    bodyHtml: `
      <div class="alert alert-info">
        So‘rov mentor yoki administrator tomonidan qabul qilinmaguncha suhbat yopiq turadi.
      </div>
      <form id="mentor-req-form">
        <div class="form-group">
          <label class="form-label" for="req-topic">Maslahat mavzusi va qisqacha savolingiz</label>
          <textarea id="req-topic" class="textarea" required minlength="5" placeholder="Masalan: Men Germaniyadagi IT bakalavr dasturlari va motivatsion xat tayyorlash bo‘yicha maslahat olmoqchi edim."></textarea>
        </div>
        <div id="req-err" class="alert alert-danger" style="display:none"></div>
        <div class="flex justify-between gap-2">
          <button type="button" class="btn btn-outline" id="req-cancel">Bekor qilish</button>
          <button type="submit" class="btn btn-primary">So‘rov yuborish</button>
        </div>
      </form>
    `,
    onMount(bodyEl, close) {
      bodyEl.querySelector('#req-cancel').onclick = close;
      bodyEl.querySelector('#mentor-req-form').onsubmit = async (e) => {
        e.preventDefault();
        const topic = bodyEl.querySelector('#req-topic').value.trim();
        const errBox = bodyEl.querySelector('#req-err');
        errBox.style.display = 'none';
        try {
          const res = await apiFetch('/api/chats/request', {
            method: 'POST',
            body: { mentor_user_id: Number(mentorUserId), topic },
          });
          close();
          showToast(res.message, 'success');
          navigate('/suhbatlar');
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        }
      };
    },
  });
}

export function openAiAssistantModal(navigate) {
  openModal({
    title: 'Gemini AI — Universitet va yo‘nalish tavsiyachisi',
    wide: true,
    bodyHtml: `
      <p class="text-sm text-muted" style="margin-top:0">
        Qiziqishlaringiz, yo‘nalish, til bilishingiz, budjet va mamlakatni kiriting — AI faqat EduPath katalogidagi rasmiy manbali ma’lumotlarga tayanib tavsiya beradi. Shaxsiy ma’lumotlaringiz yuborilmaydi.
      </p>
      <form id="modal-ai-form">
        <div class="grid grid-2">
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-interests">Qiziqishlaringiz</label>
            <input id="m-ai-interests" class="input" placeholder="Masalan: Sun’iy intellekt, Biznes" />
          </div>
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-field">Tanlagan yo‘nalish</label>
            <input id="m-ai-field" class="input" placeholder="Masalan: IT va Kompyuter fanlari" />
          </div>
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-degree">Ta’lim darajasi</label>
            <select id="m-ai-degree" class="select">
              <option value="Bakalavr">Bakalavr</option>
              <option value="Magistratura">Magistratura</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-lang">Til bilishi</label>
            <input id="m-ai-lang" class="input" placeholder="Masalan: IELTS 6.5, Ingliz tili" />
          </div>
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-budget">Yillik budjet (USD)</label>
            <input id="m-ai-budget" type="number" min="0" class="input" placeholder="Masalan: 4000" />
          </div>
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label" for="m-ai-country">Istagan mamlakat</label>
            <input id="m-ai-country" class="input" placeholder="Masalan: O‘zbekiston, Germaniya, Avstraliya" />
          </div>
        </div>
        <div class="form-group" style="margin-bottom:12px">
          <label class="form-label" for="m-ai-question">Savolingiz (ixtiyoriy)</label>
          <input id="m-ai-question" class="input" placeholder="Masalan: Qaysi universitetlarda ingliz tilidagi dasturlar bor?" />
        </div>
        <button type="submit" id="m-ai-submit" class="btn btn-ai" style="width:100%">${icon('sparkles')} AI tavsiya olish</button>
      </form>
      <div id="m-ai-result" class="mt-3" style="display:none"></div>
    `,
    onMount(bodyEl, close) {
      bodyEl.querySelector('#modal-ai-form').onsubmit = async (e) => {
        e.preventDefault();
        const btn = bodyEl.querySelector('#m-ai-submit');
        const box = bodyEl.querySelector('#m-ai-result');
        btn.disabled = true;
        btn.textContent = 'AI tahlil qilmoqda...';
        box.style.display = 'block';
        box.innerHTML = `<div class="skeleton" style="height:100px"></div>`;
        try {
          const res = await apiFetch('/api/ai/recommend', {
            method: 'POST',
            body: {
              interests: bodyEl.querySelector('#m-ai-interests').value.trim(),
              field: bodyEl.querySelector('#m-ai-field').value.trim(),
              degree_level: bodyEl.querySelector('#m-ai-degree').value,
              language: bodyEl.querySelector('#m-ai-lang').value.trim(),
              budget_usd: bodyEl.querySelector('#m-ai-budget').value,
              target_country: bodyEl.querySelector('#m-ai-country').value.trim(),
              question: bodyEl.querySelector('#m-ai-question').value.trim(),
            },
          });

          const linksHtml = (res.grounded_universities || []).slice(0, 5).map((u) => `
            <li>
              <a href="/universitet/${u.id}" class="m-ai-uni-link fw-bold">${escapeHtml(u.name)}</a>
              (${escapeHtml(u.country)}) —
              <a href="${escapeHtml(u.admissions_url)}" target="_blank" rel="noopener noreferrer">Rasmiy qabul sahifasi ${icon('external')}</a>
            </li>
          `).join('');

          if (!res.ok) {
            box.innerHTML = `
              <div class="alert alert-amber">${escapeHtml(res.message)}</div>
              ${linksHtml ? `<div class="text-sm"><strong>Katalogdagi mos rasmiy manbalar:</strong><ul style="margin:6px 0 0;padding-left:18px">${linksHtml}</ul></div>` : ''}
              <div class="text-xs text-muted mt-2">${escapeHtml(res.disclaimer || '')}</div>
            `;
          } else {
            box.innerHTML = `
              <div class="alert alert-teal" style="white-space:pre-wrap">${escapeHtml(res.advice)}</div>
              ${linksHtml ? `<div class="text-sm mt-2"><strong>Foydalanilgan rasmiy manbalar:</strong><ul style="margin:6px 0 0;padding-left:18px">${linksHtml}</ul></div>` : ''}
              <div class="text-xs text-muted mt-2">${escapeHtml(res.disclaimer)}</div>
            `;
          }
          box.querySelectorAll('.m-ai-uni-link').forEach((a) => {
            a.onclick = (ev) => {
              ev.preventDefault();
              close();
              navigate(a.getAttribute('href'));
            };
          });
        } catch (err) {
          box.innerHTML = `<div class="alert alert-danger">${escapeHtml(err.message)}</div>`;
        } finally {
          btn.disabled = false;
          btn.innerHTML = `${icon('sparkles')} AI tavsiya olish`;
        }
      };
    },
  });
}

export function attachCardActions(container, navigate, onChange) {
  container.querySelectorAll('[data-save-uni]').forEach((btn) => {
    btn.onclick = async () => {
      const id = Number(btn.getAttribute('data-save-uni'));
      await store.toggleSave('university', id);
      if (onChange) onChange();
    };
  });

  container.querySelectorAll('[data-compare-uni]').forEach((btn) => {
    btn.onclick = () => {
      const id = Number(btn.getAttribute('data-compare-uni'));
      store.toggleCompare(id);
      if (onChange) onChange();
    };
  });

  container.querySelectorAll('[data-request-mentor]').forEach((btn) => {
    btn.onclick = () => {
      openMentorRequestModal(
        btn.getAttribute('data-request-mentor'),
        btn.getAttribute('data-mentor-name'),
        navigate
      );
    };
  });
}
