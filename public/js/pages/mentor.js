import { icon } from '../icons.js';
import { store } from '../store.js';
import {
  apiFetch,
  CHAT_STATUS_LABELS,
  escapeHtml,
  MENTOR_STATUS_LABELS,
  showToast,
  statusBadge,
} from '../utils.js';

export async function renderMentorPanelPage(container, { navigate }) {
  if (!store.user) {
    navigate('/kirish');
    return;
  }

  container.innerHTML = `<div class="container section"><div class="skeleton" style="height:260px"></div></div>`;

  const neutralAvatars = [
    '/assets/images/avatar-default.svg',
    '/assets/images/avatar-1.svg',
    '/assets/images/avatar-2.svg',
    '/assets/images/avatar-3.svg',
    '/assets/images/avatar-4.svg',
  ];

  // Agar tasdiqlangan mentor bo'lmasa — ariza topshirish / holatni ko'rish oynasi
  if (!store.user.is_approved_mentor) {
    let appRes;
    try {
      appRes = await apiFetch('/api/mentor/application');
    } catch (err) {
      container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
      return;
    }

    const app = appRes.application;
    container.innerHTML = `
      <div class="container section" style="max-width:800px">
        <div class="card">
          <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
            <h1 style="margin:0">Mentor arizasi va tasdiqlash holati</h1>
            ${app ? statusBadge(app.status, MENTOR_STATUS_LABELS) : `<span class="badge badge-neutral">Ariza yuborilmagan</span>`}
          </div>

          <div class="alert alert-amber">
            ${icon('lock')} <strong>Mentorlik imkoniyatlari yopiq:</strong> Mentor bo‘lish uchun ariza yuborilishi bilan mentorlik huquqi avtomatik berilmaydi. Administrator arizangizni tekshirib tasdiqlamaguncha mentor panelidagi suhbatlar va xabar yuborish imkoniyatlari yopiq turadi.
          </div>

          ${app?.admin_note ? `
            <div class="alert alert-info">
              <strong>Administrator izohi:</strong> ${escapeHtml(app.admin_note)}
            </div>
          ` : ''}

          <form id="mentor-app-form">
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label" for="m-name">Ism-familiya *</label>
                <input id="m-name" class="input" required value="${escapeHtml(app?.full_name || store.user.full_name)}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-email">Elektron pochta *</label>
                <input id="m-email" type="email" class="input" required value="${escapeHtml(app?.email || store.user.email)}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-uni">Qabul qilingan universitet *</label>
                <input id="m-uni" class="input" required value="${escapeHtml(app?.admitted_university || '')}" placeholder="Masalan: TUM, KAIST, WIUT..." />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-major">Qabul qilingan yo‘nalish *</label>
                <input id="m-major" class="input" required value="${escapeHtml(app?.admitted_major || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-year">Qabul yili *</label>
                <input id="m-year" type="number" class="input" required value="${escapeHtml(app?.admission_year || 2025)}" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-grant-type">Grant turi *</label>
                <input id="m-grant-type" class="input" required value="${escapeHtml(app?.grant_type || '')}" placeholder="Davlat granti / El-yurt umidi / Kontrakt" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-grant-cov">Grant qoplagan foiz yoki miqdor *</label>
                <input id="m-grant-cov" class="input" required value="${escapeHtml(app?.grant_coverage || '')}" placeholder="100% o‘qish to‘lovi + stipendiya" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-curr">Hozirgi o‘qish / ish holati *</label>
                <input id="m-curr" class="input" required value="${escapeHtml(app?.current_status || '')}" placeholder="Universitet, yo‘nalish va nechanchi kurs / ish" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-langs">Tillar *</label>
                <input id="m-langs" class="input" required value="${escapeHtml(app?.languages || '')}" placeholder="O‘zbek, Ingliz" />
              </div>
              <div class="form-group">
                <label class="form-label" for="m-avail">Maslahat uchun mavjud vaqt *</label>
                <input id="m-avail" class="input" required value="${escapeHtml(app?.availability || '')}" placeholder="Seshanba va Juma, 19:00–21:00" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="m-topics">Yordam bera oladigan mavzular *</label>
              <input id="m-topics" class="input" required value="${escapeHtml(app?.help_topics || '')}" placeholder="Motivatsion xat, IELTS, grant intervyusi..." />
            </div>
            <div class="form-group">
              <label class="form-label" for="m-exp">Tajriba</label>
              <input id="m-exp" class="input" value="${escapeHtml(app?.experience || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="m-bio">Qisqa tarjimai hol *</label>
              <textarea id="m-bio" class="textarea" required>${escapeHtml(app?.bio || '')}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label">Profil rasmi / neytral avatar</label>
              <div class="flex flex-wrap gap-2 mb-2">
                ${neutralAvatars.map((av) => `
                  <label style="cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;gap:4px">
                    <input type="radio" name="m-avatar" value="${av}" ${(app?.avatar_url || neutralAvatars[0]) === av ? 'checked' : ''} />
                    <img src="${av}" alt="Neytral avatar" style="width:46px;height:46px;border-radius:999px;border:1px solid var(--border)" />
                  </label>
                `).join('')}
              </div>
              <label class="checkbox-row">
                <input id="m-consent" type="checkbox" ${app?.avatar_consent ? 'checked' : ''} />
                <span>Agar shaxsiy surat yuklasam yoki ishlatsam, mentor profilimda ko‘rsatilishiga roziman.</span>
              </label>
            </div>
            <div class="form-group">
              <label class="form-label" for="m-docs">Ma’lumotlarni tasdiqlovchi hujjatlar yoki havolalar (ixtiyoriy — faqat administratorga ko‘rinadi)</label>
              <textarea id="m-docs" class="textarea" placeholder="Qabul xati havolasi, talabalik hujjati ma’lumoti...">${escapeHtml(app?.verification_docs || '')}</textarea>
              <div class="form-hint">Maxfiy: Bu ma’lumotlar ommaviy katalogda yoki abituriyentlarga ko‘rsatilmaydi.</div>
            </div>
            <button type="submit" class="btn btn-primary">
              ${app ? 'Arizani yangilab qayta yuborish' : 'Mentorlik uchun ariza yuborish'}
            </button>
          </form>
        </div>
      </div>
    `;

    container.querySelector('#mentor-app-form').onsubmit = async (e) => {
      e.preventDefault();
      const checkedAv = container.querySelector('input[name="m-avatar"]:checked');
      try {
        const res = await apiFetch('/api/mentor/application', {
          method: 'POST',
          body: {
            full_name: container.querySelector('#m-name').value.trim(),
            email: container.querySelector('#m-email').value.trim(),
            admitted_university: container.querySelector('#m-uni').value.trim(),
            admitted_major: container.querySelector('#m-major').value.trim(),
            admission_year: Number(container.querySelector('#m-year').value),
            grant_type: container.querySelector('#m-grant-type').value.trim(),
            grant_coverage: container.querySelector('#m-grant-cov').value.trim(),
            current_status: container.querySelector('#m-curr').value.trim(),
            languages: container.querySelector('#m-langs').value.trim(),
            availability: container.querySelector('#m-avail').value.trim(),
            help_topics: container.querySelector('#m-topics').value.trim(),
            experience: container.querySelector('#m-exp').value.trim(),
            bio: container.querySelector('#m-bio').value.trim(),
            avatar_url: checkedAv ? checkedAv.value : neutralAvatars[0],
            avatar_consent: container.querySelector('#m-consent').checked,
            verification_docs: container.querySelector('#m-docs').value.trim(),
          },
        });
        showToast(res.message, 'success');
        await store.refreshSession();
        renderMentorPanelPage(container, { navigate });
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    return;
  }

  // Tasdiqlangan mentor paneli
  let data;
  try {
    data = await apiFetch('/api/mentor/dashboard');
  } catch (err) {
    container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
    return;
  }

  const prof = data.profile;
  container.innerHTML = `
    <div class="container section">
      <div class="section-header">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <h1 class="section-title" style="margin:0">Mentor boshqaruv paneli</h1>
            <span class="badge badge-success">${icon('check')} Tasdiqlangan mentor</span>
          </div>
          <p class="section-sub">Siz faqat o‘z profilingiz va sizga biriktirilgan suhbatlarni ko‘ra olasiz.</p>
        </div>
        <a href="/suhbatlar" data-link class="btn btn-primary">${icon('message')} Suhbatlar oynasiga o‘tish</a>
      </div>

      <div class="grid grid-2 mb-4" style="align-items:start">
        <div class="card">
          <h2 style="margin-top:0;font-size:1.25rem">Kelgan suhbat so‘rovlari (${data.conversations.length})</h2>
          ${data.conversations.length === 0
            ? `<div class="empty-state">Hozircha suhbat so‘rovlari yo‘q.</div>`
            : `<div class="flex" style="flex-direction:column;gap:12px">
                ${data.conversations.map((c) => `
                  <div class="card" style="padding:14px">
                    <div class="flex justify-between items-center gap-2 mb-1">
                      <strong>${escapeHtml(c.student_name)}</strong>
                      ${statusBadge(c.status, CHAT_STATUS_LABELS)}
                    </div>
                    <p class="text-sm text-muted" style="margin:0 0 10px">${escapeHtml(c.topic)}</p>
                    <div class="flex flex-wrap gap-2">
                      ${c.status === 'pending' ? `
                        <button type="button" class="btn btn-primary btn-sm" data-m-act="accept" data-cid="${c.id}">Qabul qilish</button>
                        <button type="button" class="btn btn-danger btn-sm" data-m-act="reject" data-cid="${c.id}">Rad etish</button>
                      ` : ''}
                      ${c.status === 'active' ? `
                        <a href="/suhbatlar?id=${c.id}" data-link class="btn btn-primary btn-sm">Yozishish ${c.unread_count ? `(${c.unread_count})` : ''}</a>
                        <button type="button" class="btn btn-outline btn-sm" data-m-act="close" data-cid="${c.id}">Yopish</button>
                      ` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>`
          }

          <div class="mt-4" style="border-top:1px solid var(--border);padding-top:16px">
            <h3 style="margin-top:0">Administrator ruxsat bergan foydalanuvchilar (${data.allowed_students.length})</h3>
            <p class="text-xs text-muted">Mentor foydalanuvchiga birinchi bo‘lib faqat administrator ruxsat berganida yoza oladi.</p>
            ${data.allowed_students.length === 0
              ? `<div class="text-sm text-muted">Hozircha sizga birinchi bo‘lib yozish uchun biriktirilgan foydalanuvchi yo‘q.</div>`
              : `<div class="flex" style="flex-direction:column;gap:10px">
                  ${data.allowed_students.map((s) => `
                    <form class="card initiate-form" style="padding:12px" data-student-id="${s.student_user_id}">
                      <div class="fw-bold text-sm mb-1">${escapeHtml(s.full_name)}</div>
                      <input name="topic" class="input mb-1" placeholder="Mavzu" required value="Mentor maslahati" />
                      <div class="flex gap-2">
                        <input name="message" class="input" placeholder="Birinchi xabar matni..." required />
                        <button type="submit" class="btn btn-primary btn-sm">Yuborish</button>
                      </div>
                    </form>
                  `).join('')}
                </div>`
            }
          </div>
        </div>

        <form id="mentor-profile-edit" class="card">
          <h2 style="margin-top:0;font-size:1.25rem">Mentor profilini tahrirlash</h2>
          <div class="alert alert-teal text-sm">
            <strong>Tasdiqlangan qabul ma’lumoti:</strong> ${escapeHtml(prof.admitted_university)} — ${escapeHtml(prof.admitted_major)} (${escapeHtml(prof.admission_year)})
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-status">Hozirgi o‘qish / ish holati</label>
            <input id="mp-status" class="input" required value="${escapeHtml(prof.current_status)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-topics">Maslahat mavzulari</label>
            <input id="mp-topics" class="input" required value="${escapeHtml(prof.help_topics)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-langs">Tillar</label>
            <input id="mp-langs" class="input" required value="${escapeHtml(prof.languages)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-avail">Maslahat uchun mavjud vaqt</label>
            <input id="mp-avail" class="input" required value="${escapeHtml(prof.availability)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-exp">Tajriba</label>
            <input id="mp-exp" class="input" value="${escapeHtml(prof.experience)}" />
          </div>
          <div class="form-group">
            <label class="form-label" for="mp-bio">Tarjimai hol</label>
            <textarea id="mp-bio" class="textarea" required>${escapeHtml(prof.bio)}</textarea>
          </div>
          <button type="submit" class="btn btn-primary">Profilni yangilash</button>
        </form>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-m-act]').forEach((btn) => {
    btn.onclick = async () => {
      const act = btn.getAttribute('data-m-act');
      const cid = btn.getAttribute('data-cid');
      try {
        const res = await apiFetch(`/api/mentor/requests/${cid}/${act}`, { method: 'POST' });
        showToast(res.message, 'success');
        renderMentorPanelPage(container, { navigate });
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  });

  container.querySelectorAll('.initiate-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const studentId = Number(form.getAttribute('data-student-id'));
      try {
        await apiFetch('/api/chats/initiate', {
          method: 'POST',
          body: {
            student_user_id: studentId,
            topic: form.querySelector('[name="topic"]').value.trim(),
            message: form.querySelector('[name="message"]').value.trim(),
          },
        });
        showToast('Xabar yuborildi!', 'success');
        navigate('/suhbatlar');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
  });

  container.querySelector('#mentor-profile-edit').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/mentor/profile', {
        method: 'PUT',
        body: {
          current_status: container.querySelector('#mp-status').value.trim(),
          help_topics: container.querySelector('#mp-topics').value.trim(),
          languages: container.querySelector('#mp-langs').value.trim(),
          availability: container.querySelector('#mp-avail').value.trim(),
          experience: container.querySelector('#mp-exp').value.trim(),
          bio: container.querySelector('#mp-bio').value.trim(),
        },
      });
      showToast('Mentor profili yangilandi!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
}
