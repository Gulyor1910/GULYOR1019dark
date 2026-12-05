import { icon } from '../icons.js';
import { store } from '../store.js';
import {
  apiFetch,
  CATEGORY_LABELS,
  CHAT_STATUS_LABELS,
  escapeHtml,
  formatDateTime,
  MENTOR_STATUS_LABELS,
  openModal,
  showToast,
  statusBadge,
} from '../utils.js';

export async function renderAdminPage(container, { navigate }) {
  if (!store.user) {
    navigate('/kirish');
    return;
  }
  if (store.user.role !== 'admin') {
    container.innerHTML = `
      <div class="container section" style="max-width:600px">
        <div class="card">
          <div class="alert alert-danger">
            ${icon('shield')} <strong>Kirish taqiqlangan (403):</strong> Administrator paneliga faqat administrator huquqiga ega hisoblar kira oladi.
          </div>
          <a href="/" data-link class="btn btn-outline">Bosh sahifaga qaytish</a>
        </div>
      </div>
    `;
    return;
  }

  let activeTab = 'umumiy';

  async function render() {
    container.innerHTML = `<div class="container section"><div class="skeleton" style="height:260px"></div></div>`;

    let overview;
    try {
      overview = await apiFetch('/api/admin/overview');
    } catch (err) {
      container.innerHTML = `<div class="container section"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
      return;
    }

    const tabs = [
      ['umumiy', 'Umumiy holat'],
      ['mentorlar', `Mentor arizalari (${overview.stats.pending_mentors})`],
      ['foydalanuvchilar', `Foydalanuvchilar (${overview.stats.users_total})`],
      ['suhbatlar', `Suhbatlar va Ruxsatlar (${overview.stats.pending_chats})`],
      ['katalog', 'Katalog boshqaruvi'],
      ['kontent', 'Bosh sahifa kontenti'],
      ['shikoyatlar', `Shikoyatlar (${overview.stats.open_complaints}) va Tarix`],
    ];

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <div class="flex items-center gap-2 mb-1">
              <h1 class="section-title" style="margin:0">Administrator boshqaruv paneli</h1>
              <span class="badge badge-navy">${icon('shield')} Rol bilan himoyalangan</span>
            </div>
            <p class="section-sub">Foydalanuvchilar, mentor arizalari, suhbat ruxsatlari, katalog va platforma kontentini boshqarish.</p>
          </div>
        </div>

        <div class="tabs" role="tablist">
          ${tabs.map(([id, lbl]) => `
            <button type="button" class="tab-btn ${activeTab === id ? 'active' : ''}" data-admin-tab="${id}">${lbl}</button>
          `).join('')}
        </div>

        <div id="admin-panel-body"></div>
      </div>
    `;

    container.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.getAttribute('data-admin-tab');
        container.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        loadTab();
      };
    });

    async function loadTab() {
      const body = container.querySelector('#admin-panel-body');
      body.innerHTML = `<div class="skeleton" style="height:200px"></div>`;

      if (activeTab === 'umumiy') {
        const s = overview.stats;
        body.innerHTML = `
          <div class="grid grid-4">
            <div class="card"><div class="text-sm text-muted">Jami foydalanuvchilar</div><div style="font-size:1.8rem;font-weight:800">${s.users_total}</div></div>
            <div class="card"><div class="text-sm text-muted">Kutilayotgan mentor arizalari</div><div style="font-size:1.8rem;font-weight:800;color:var(--amber)">${s.pending_mentors}</div></div>
            <div class="card"><div class="text-sm text-muted">Tasdiqlangan mentorlar</div><div style="font-size:1.8rem;font-weight:800;color:var(--primary)">${s.approved_mentors}</div></div>
            <div class="card"><div class="text-sm text-muted">Ochiq shikoyatlar</div><div style="font-size:1.8rem;font-weight:800;color:var(--danger)">${s.open_complaints}</div></div>
            <div class="card"><div class="text-sm text-muted">Faol suhbatlar</div><div style="font-size:1.8rem;font-weight:800">${s.active_chats}</div></div>
            <div class="card"><div class="text-sm text-muted">Kutilayotgan suhbat so‘rovlari</div><div style="font-size:1.8rem;font-weight:800">${s.pending_chats}</div></div>
            <div class="card"><div class="text-sm text-muted">Universitetlar</div><div style="font-size:1.8rem;font-weight:800">${s.universities_count}</div></div>
            <div class="card"><div class="text-sm text-muted">Yo‘nalishlar / Stipendiyalar</div><div style="font-size:1.8rem;font-weight:800">${s.programs_count} / ${s.scholarships_count}</div></div>
          </div>
        `;
      }

      else if (activeTab === 'mentorlar') {
        const res = await apiFetch('/api/admin/mentor-applications');
        body.innerHTML = `
          <div class="flex" style="flex-direction:column;gap:14px">
            ${res.applications.map((a) => `
              <div class="card">
                <div class="flex justify-between items-center flex-wrap gap-2 mb-2">
                  <div>
                    <strong style="font-size:1.05rem">${escapeHtml(a.full_name)}</strong>
                    <span class="text-sm text-muted">(${escapeHtml(a.email)})</span>
                  </div>
                  <div class="flex gap-1 items-center">
                    ${a.is_demo ? `<span class="badge badge-amber">Demo</span>` : ''}
                    ${statusBadge(a.status, MENTOR_STATUS_LABELS)}
                  </div>
                </div>
                <div class="grid grid-2 text-sm mb-2">
                  <div>
                    <div><strong>Universitet:</strong> ${escapeHtml(a.admitted_university)} (${escapeHtml(a.admission_year)})</div>
                    <div><strong>Yo‘nalish:</strong> ${escapeHtml(a.admitted_major)}</div>
                    <div><strong>Grant:</strong> ${escapeHtml(a.grant_type)} — ${escapeHtml(a.grant_coverage)}</div>
                    <div><strong>Hozirgi holat:</strong> ${escapeHtml(a.current_status)}</div>
                  </div>
                  <div>
                    <div><strong>Mavzular:</strong> ${escapeHtml(a.help_topics)}</div>
                    <div><strong>Tillar:</strong> ${escapeHtml(a.languages)}</div>
                    <div><strong>Vaqt:</strong> ${escapeHtml(a.availability)}</div>
                    <div><strong>Tajriba:</strong> ${escapeHtml(a.experience)}</div>
                  </div>
                </div>
                <p class="text-sm text-muted mb-2">${escapeHtml(a.bio)}</p>
                <div class="alert alert-info text-sm mb-2">
                  <strong>Maxfiy tasdiqlovchi hujjatlar (faqat administrator ko‘radi):</strong><br/>
                  ${escapeHtml(a.verification_docs || 'Yuklanmagan / ko‘rsatilmagan')}
                </div>
                ${a.admin_note ? `<div class="text-xs text-muted mb-2"><strong>Oxirgi izoh:</strong> ${escapeHtml(a.admin_note)}</div>` : ''}
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-primary btn-sm" data-ma-decision="approve" data-ma-id="${a.id}">Tasdiqlash</button>
                  <button type="button" class="btn btn-amber btn-sm" data-ma-decision="request_info" data-ma-id="${a.id}">Qo‘shimcha ma’lumot so‘rash</button>
                  <button type="button" class="btn btn-danger btn-sm" data-ma-decision="reject" data-ma-id="${a.id}">Rad etish</button>
                </div>
              </div>
            `).join('')}
          </div>
        `;

        body.querySelectorAll('[data-ma-decision]').forEach((btn) => {
          btn.onclick = () => {
            const id = btn.getAttribute('data-ma-id');
            const decision = btn.getAttribute('data-ma-decision');
            const titleMap = {
              approve: 'Mentor arizasini tasdiqlash',
              request_info: 'Qo‘shimcha ma’lumot so‘rash',
              reject: 'Mentor arizasini rad etish',
            };
            openModal({
              title: titleMap[decision],
              bodyHtml: `
                <form id="ma-rev-form">
                  <div class="form-group">
                    <label class="form-label" for="ma-rev-note">Administrator izohi ${decision === 'approve' ? '(ixtiyoriy)' : '(majburiy)'}</label>
                    <textarea id="ma-rev-note" class="textarea" ${decision !== 'approve' ? 'required' : ''} placeholder="Nomzodga ko‘rinadigan qaror izohini yozing..."></textarea>
                  </div>
                  <button type="submit" class="btn btn-primary">Saqlash</button>
                </form>
              `,
              onMount(modalEl, close) {
                modalEl.querySelector('#ma-rev-form').onsubmit = async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiFetch(`/api/admin/mentor-applications/${id}/review`, {
                      method: 'POST',
                      body: { decision, admin_note: modalEl.querySelector('#ma-rev-note').value.trim() },
                    });
                    close();
                    showToast(res.message, 'success');
                    overview = await apiFetch('/api/admin/overview');
                    loadTab();
                  } catch (err) {
                    showToast(err.message, 'error');
                  }
                };
              },
            });
          };
        });
      }

      else if (activeTab === 'foydalanuvchilar') {
        let filterQ = '';
        let filterRole = '';
        async function loadUsers() {
          const params = new URLSearchParams();
          if (filterQ) params.set('q', filterQ);
          if (filterRole) params.set('role', filterRole);
          const res = await apiFetch(`/api/admin/users?${params.toString()}`);

          body.innerHTML = `
            <form id="u-filter" class="card mb-3 flex flex-wrap gap-2 items-center">
              <input id="u-q" class="input" style="max-width:300px" value="${escapeHtml(filterQ)}" placeholder="Ism yoki email..." />
              <select id="u-role" class="select" style="max-width:200px">
                <option value="">Barcha rollar</option>
                <option value="user" ${filterRole === 'user' ? 'selected' : ''}>Foydalanuvchi</option>
                <option value="mentor" ${filterRole === 'mentor' ? 'selected' : ''}>Mentor</option>
                <option value="admin" ${filterRole === 'admin' ? 'selected' : ''}>Administrator</option>
              </select>
              <button type="submit" class="btn btn-primary btn-sm">Filtrlash</button>
            </form>
            <div class="table-wrap">
              <table>
                <thead>
                  <tr><th>ID</th><th>Ism va Email</th><th>Rol</th><th>Email tasdig‘i</th><th>Holat</th><th>Amal</th></tr>
                </thead>
                <tbody>
                  ${res.users.map((u) => `
                    <tr>
                      <td>#${u.id}</td>
                      <td>
                        <strong>${escapeHtml(u.full_name)}</strong>
                        <div class="text-xs text-muted">${escapeHtml(u.email)}</div>
                      </td>
                      <td>
                        <span class="badge badge-teal">${escapeHtml(u.role)}</span>
                        ${u.mentor_app_status ? `<div class="text-xs text-muted mt-1">Mentor arizasi: ${escapeHtml(u.mentor_app_status)}</div>` : ''}
                      </td>
                      <td>${u.email_verified ? `<span class="badge badge-success">Tasdiqlangan</span>` : `<span class="badge badge-amber">Tasdiqlanmagan</span>`}</td>
                      <td>${u.is_restricted ? `<span class="badge badge-danger">Cheklangan</span>` : `<span class="badge badge-success">Faol</span>`}</td>
                      <td>
                        ${u.id !== store.user.id ? `
                          <button type="button" class="btn btn-sm ${u.is_restricted ? 'btn-primary' : 'btn-danger'}" data-toggle-restrict="${u.id}" data-cur="${u.is_restricted}">
                            ${u.is_restricted ? 'Faollashtirish' : 'Cheklash'}
                          </button>
                        ` : '<span class="text-xs text-muted">Joriy admin</span>'}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;

          body.querySelector('#u-filter').onsubmit = (e) => {
            e.preventDefault();
            filterQ = body.querySelector('#u-q').value.trim();
            filterRole = body.querySelector('#u-role').value;
            loadUsers();
          };

          body.querySelectorAll('[data-toggle-restrict]').forEach((btn) => {
            btn.onclick = async () => {
              const uid = btn.getAttribute('data-toggle-restrict');
              const currentlyRestricted = btn.getAttribute('data-cur') === '1';
              let reason = '';
              if (!currentlyRestricted) {
                reason = window.prompt('Cheklash sababini kiriting:', 'Platforma qoidalari buzilishi') || '';
              }
              try {
                const r = await apiFetch(`/api/admin/users/${uid}/restrict`, {
                  method: 'POST',
                  body: { restrict: !currentlyRestricted, reason },
                });
                showToast(r.message, 'success');
                loadUsers();
              } catch (err) {
                showToast(err.message, 'error');
              }
            };
          });
        }
        await loadUsers();
      }

      else if (activeTab === 'suhbatlar') {
        const res = await apiFetch('/api/admin/chats');
        body.innerHTML = `
          <div class="grid grid-2 mb-4" style="align-items:start">
            <form id="grant-perm-form" class="card">
              <h3 style="margin-top:0">Mentorga birinchi bo‘lib yozish huquqini berish</h3>
              <p class="text-xs text-muted">Mentor faqat siz ruxsat bergan foydalanuvchiga birinchi bo‘lib xabar yoza oladi.</p>
              <div class="form-group">
                <label class="form-label" for="gp-mentor">Tasdiqlangan mentor</label>
                <select id="gp-mentor" class="select" required>
                  ${res.mentors.map((m) => `<option value="${m.id}">${escapeHtml(m.full_name)} (${escapeHtml(m.admitted_university)})</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="gp-student">Foydalanuvchi (abituriyent)</label>
                <select id="gp-student" class="select" required>
                  ${res.students.map((s) => `<option value="${s.id}">${escapeHtml(s.full_name)} (${escapeHtml(s.email)})</option>`).join('')}
                </select>
              </div>
              <div class="flex gap-2">
                <button type="submit" class="btn btn-primary btn-sm">Ruxsat berish</button>
              </div>
            </form>

            <div class="card">
              <h3 style="margin-top:0">Berilgan maxsus ruxsatlar (${res.permissions.length})</h3>
              ${res.permissions.length === 0
                ? `<div class="text-sm text-muted">Hozircha berilgan maxsus ruxsatlar yo‘q.</div>`
                : `<div class="flex" style="flex-direction:column;gap:8px">
                    ${res.permissions.map((p) => `
                      <div class="flex justify-between items-center gap-2 text-sm" style="border-bottom:1px solid var(--border);padding-bottom:8px">
                        <div>
                          <strong>${escapeHtml(p.mentor_name)}</strong> → ${escapeHtml(p.student_name)}
                          <div>${p.can_initiate ? `<span class="badge badge-success">Ruxsat faol</span>` : `<span class="badge badge-neutral">Bekor qilingan</span>`}</div>
                        </div>
                        <button type="button" class="btn btn-sm ${p.can_initiate ? 'btn-danger' : 'btn-primary'}" data-perm-m="${p.mentor_user_id}" data-perm-s="${p.student_user_id}" data-perm-next="${p.can_initiate ? 0 : 1}">
                          ${p.can_initiate ? 'Bekor qilish' : 'Qayta berish'}
                        </button>
                      </div>
                    `).join('')}
                  </div>`
              }
            </div>
          </div>

          <h3>Barcha suhbatlar (metama’lumot va holat boshqaruvi)</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>ID</th><th>Ishtirokchilar</th><th>Mavzu</th><th>Holat</th><th>Xabarlar</th><th>Amal</th></tr>
              </thead>
              <tbody>
                ${res.conversations.map((c) => `
                  <tr>
                    <td>#${c.id}</td>
                    <td>
                      <div><strong>Abituriyent:</strong> ${escapeHtml(c.student_name)}</div>
                      <div><strong>Mentor:</strong> ${escapeHtml(c.mentor_name)}</div>
                    </td>
                    <td>${escapeHtml(c.topic)}</td>
                    <td>${statusBadge(c.status, CHAT_STATUS_LABELS)}</td>
                    <td>${c.messages_count} ta</td>
                    <td class="flex flex-wrap gap-1">
                      ${c.status === 'pending' ? `<button type="button" class="btn btn-primary btn-sm" data-c-stat="active" data-cid="${c.id}">Tasdiqlash</button>` : ''}
                      ${c.status !== 'closed' ? `<button type="button" class="btn btn-danger btn-sm" data-c-stat="closed" data-cid="${c.id}">Yopish</button>` : ''}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;

        body.querySelector('#grant-perm-form').onsubmit = async (e) => {
          e.preventDefault();
          try {
            const r = await apiFetch('/api/admin/mentor-permissions', {
              method: 'POST',
              body: {
                mentor_user_id: Number(body.querySelector('#gp-mentor').value),
                student_user_id: Number(body.querySelector('#gp-student').value),
                can_initiate: true,
              },
            });
            showToast(r.message, 'success');
            loadTab();
          } catch (err) {
            showToast(err.message, 'error');
          }
        };

        body.querySelectorAll('[data-perm-m]').forEach((btn) => {
          btn.onclick = async () => {
            await apiFetch('/api/admin/mentor-permissions', {
              method: 'POST',
              body: {
                mentor_user_id: Number(btn.getAttribute('data-perm-m')),
                student_user_id: Number(btn.getAttribute('data-perm-s')),
                can_initiate: btn.getAttribute('data-perm-next') === '1',
              },
            });
            showToast('Ruxsat holati yangilandi.', 'success');
            loadTab();
          };
        });

        body.querySelectorAll('[data-c-stat]').forEach((btn) => {
          btn.onclick = async () => {
            const r = await apiFetch(`/api/admin/chats/${btn.getAttribute('data-cid')}/status`, {
              method: 'POST',
              body: { status: btn.getAttribute('data-c-stat') },
            });
            showToast(r.message, 'success');
            loadTab();
          };
        });
      }

      else if (activeTab === 'katalog') {
        const [unisRes, schRes] = await Promise.all([apiFetch('/api/universities'), apiFetch('/api/scholarships')]);
        body.innerHTML = `
          <div class="grid grid-2 mb-4" style="align-items:start">
            <form id="add-uni-form" class="card">
              <h3 style="margin-top:0">Yangi universitet qo‘shish</h3>
              <div class="form-group">
                <label class="form-label" for="au-name">Universitet nomi *</label>
                <input id="au-name" class="input" required />
              </div>
              <div class="grid grid-2">
                <div class="form-group">
                  <label class="form-label" for="au-cat">Toifa *</label>
                  <select id="au-cat" class="select">
                    ${Object.entries(CATEGORY_LABELS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="au-country">Mamlakat *</label>
                  <input id="au-country" class="input" required value="O‘zbekiston" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="au-city">Shahar *</label>
                  <input id="au-city" class="input" required value="Toshkent" />
                </div>
                <div class="form-group">
                  <label class="form-label" for="au-langs">Ta’lim tillari</label>
                  <input id="au-langs" class="input" value="O‘zbek, Ingliz" />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="au-url">Rasmiy sayt URL *</label>
                <input id="au-url" type="url" class="input" required placeholder="https://example.edu" />
              </div>
              <div class="form-group">
                <label class="form-label" for="au-tuition">To‘lov haqida ma’lumot</label>
                <input id="au-tuition" class="input" value="Rasmiy qabul sahifasidan tekshiring" />
              </div>
              <div class="form-group">
                <label class="form-label" for="au-desc">Qisqa tavsif</label>
                <textarea id="au-desc" class="textarea"></textarea>
              </div>
              <label class="checkbox-row mb-2">
                <input id="au-verified" type="checkbox" />
                <span>Rasmiy manba tekshirilgan deb belgilash</span>
              </label>
              <button type="submit" class="btn btn-primary btn-sm">+ Universitet qo‘shish</button>
            </form>

            <form id="add-sch-form" class="card">
              <h3 style="margin-top:0">Yangi stipendiya qo‘shish</h3>
              <div class="form-group">
                <label class="form-label" for="as-title">Stipendiya nomi *</label>
                <input id="as-title" class="input" required />
              </div>
              <div class="grid grid-2">
                <div class="form-group">
                  <label class="form-label" for="as-prov">Tashkilot *</label>
                  <input id="as-prov" class="input" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="as-country">Mamlakat *</label>
                  <input id="as-country" class="input" required />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="as-cov">Qoplama</label>
                <input id="as-cov" class="input" placeholder="100% kontrakt + oylik stipendiya" />
              </div>
              <div class="form-group">
                <label class="form-label" for="as-url">Rasmiy URL *</label>
                <input id="as-url" type="url" class="input" required placeholder="https://..." />
              </div>
              <button type="submit" class="btn btn-primary btn-sm">+ Stipendiya qo‘shish</button>
            </form>
          </div>

          <h3>Katalogdagi universitetlar (${unisRes.universities.length})</h3>
          <div class="table-wrap mb-4">
            <table>
              <thead><tr><th>Nomi</th><th>Toifa</th><th>Joylashuv</th><th>Rasmiy URL</th><th>Amal</th></tr></thead>
              <tbody>
                ${unisRes.universities.map((u) => `
                  <tr>
                    <td><a href="/universitet/${u.id}" data-link class="fw-bold">${escapeHtml(u.name)}</a></td>
                    <td>${escapeHtml(CATEGORY_LABELS[u.category] || u.category)}</td>
                    <td>${escapeHtml(u.country)}, ${escapeHtml(u.city)}</td>
                    <td><a href="${escapeHtml(u.official_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(u.official_url)}</a></td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-del-uni="${u.id}">O‘chirish</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <h3>Stipendiyalar (${schRes.scholarships.length})</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nomi</th><th>Tashkilot</th><th>Mamlakat</th><th>Amal</th></tr></thead>
              <tbody>
                ${schRes.scholarships.map((s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.title)}</strong></td>
                    <td>${escapeHtml(s.provider)}</td>
                    <td>${escapeHtml(s.country)}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" data-del-sch="${s.id}">O‘chirish</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;

        body.querySelector('#add-uni-form').onsubmit = async (e) => {
          e.preventDefault();
          try {
            await apiFetch('/api/admin/universities', {
              method: 'POST',
              body: {
                name: body.querySelector('#au-name').value.trim(),
                category: body.querySelector('#au-cat').value,
                country: body.querySelector('#au-country').value.trim(),
                city: body.querySelector('#au-city').value.trim(),
                languages: body.querySelector('#au-langs').value.trim(),
                official_url: body.querySelector('#au-url').value.trim(),
                tuition_display: body.querySelector('#au-tuition').value.trim(),
                description: body.querySelector('#au-desc').value.trim(),
                is_verified: body.querySelector('#au-verified').checked,
                is_demo: false,
              },
            });
            showToast('Universitet qo‘shildi!', 'success');
            loadTab();
          } catch (err) {
            showToast(err.message, 'error');
          }
        };

        body.querySelector('#add-sch-form').onsubmit = async (e) => {
          e.preventDefault();
          try {
            await apiFetch('/api/admin/scholarships', {
              method: 'POST',
              body: {
                title: body.querySelector('#as-title').value.trim(),
                provider: body.querySelector('#as-prov').value.trim(),
                country: body.querySelector('#as-country').value.trim(),
                coverage: body.querySelector('#as-cov').value.trim(),
                official_url: body.querySelector('#as-url').value.trim(),
                is_demo: false,
              },
            });
            showToast('Stipendiya qo‘shildi!', 'success');
            loadTab();
          } catch (err) {
            showToast(err.message, 'error');
          }
        };

        body.querySelectorAll('[data-del-uni]').forEach((btn) => {
          btn.onclick = async () => {
            await apiFetch(`/api/admin/universities/${btn.getAttribute('data-del-uni')}`, { method: 'DELETE' });
            showToast('Universitet o‘chirildi.');
            loadTab();
          };
        });
        body.querySelectorAll('[data-del-sch]').forEach((btn) => {
          btn.onclick = async () => {
            await apiFetch(`/api/admin/scholarships/${btn.getAttribute('data-del-sch')}`, { method: 'DELETE' });
            showToast('Stipendiya o‘chirildi.');
            loadTab();
          };
        });
      }

      else if (activeTab === 'kontent') {
        const home = await apiFetch('/api/home');
        body.innerHTML = `
          <form id="metrics-form" class="card mb-4">
            <h3 style="margin-top:0">Bosh sahifa ko‘rsatkichlarini tahrirlash</h3>
            <p class="text-xs text-muted">Agar raqam namunaviy bo‘lsa, “Namunaviy ma’lumot” belgisini yoqib qo‘ying.</p>
            <div class="grid grid-2">
              ${home.metrics.map((m) => `
                <div class="card" style="padding:12px" data-metric-key="${escapeHtml(m.key)}">
                  <div class="form-group" style="margin-bottom:8px">
                    <label class="form-label">Sarlavha</label>
                    <input class="input m-label" value="${escapeHtml(m.label)}" />
                  </div>
                  <div class="form-group" style="margin-bottom:8px">
                    <label class="form-label">Qiymat</label>
                    <input class="input m-value" value="${escapeHtml(m.value)}" />
                  </div>
                  <div class="form-group" style="margin-bottom:8px">
                    <label class="form-label">Izoh</label>
                    <input class="input m-note" value="${escapeHtml(m.note || '')}" />
                  </div>
                  <label class="checkbox-row">
                    <input type="checkbox" class="m-sample" ${m.is_sample ? 'checked' : ''} />
                    <span>Namunaviy ma’lumot deb belgilash</span>
                  </label>
                </div>
              `).join('')}
            </div>
            <button type="submit" class="btn btn-primary mt-3">Ko‘rsatkichlarni saqlash</button>
          </form>

          <form id="content-form" class="card">
            <h3 style="margin-top:0">Bosh sahifa matnlari va aloqa ma’lumotlari</h3>
            <div class="form-group">
              <label class="form-label">Asosiy sarlavha</label>
              <input id="c-title" class="input" value="${escapeHtml(home.content.hero_title || '')}" />
            </div>
            <div class="form-group">
              <label class="form-label">Asosiy tavsif</label>
              <textarea id="c-sub" class="textarea">${escapeHtml(home.content.hero_subtitle || '')}</textarea>
            </div>
            <div class="grid grid-3">
              <div class="form-group">
                <label class="form-label">Aloqa email</label>
                <input id="c-email" class="input" value="${escapeHtml(home.content.contact_email || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Telefon</label>
                <input id="c-phone" class="input" value="${escapeHtml(home.content.contact_phone || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Manzil</label>
                <input id="c-addr" class="input" value="${escapeHtml(home.content.contact_address || '')}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Kontentni saqlash</button>
          </form>
        `;

        body.querySelector('#metrics-form').onsubmit = async (e) => {
          e.preventDefault();
          const metrics = [...body.querySelectorAll('[data-metric-key]')].map((el) => ({
            key: el.getAttribute('data-metric-key'),
            label: el.querySelector('.m-label').value.trim(),
            value: el.querySelector('.m-value').value.trim(),
            note: el.querySelector('.m-note').value.trim(),
            is_sample: el.querySelector('.m-sample').checked,
          }));
          await apiFetch('/api/admin/metrics', { method: 'PUT', body: { metrics } });
          showToast('Bosh sahifa ko‘rsatkichlari yangilandi.', 'success');
        };

        body.querySelector('#content-form').onsubmit = async (e) => {
          e.preventDefault();
          await apiFetch('/api/admin/content', {
            method: 'PUT',
            body: {
              content: {
                hero_title: body.querySelector('#c-title').value.trim(),
                hero_subtitle: body.querySelector('#c-sub').value.trim(),
                contact_email: body.querySelector('#c-email').value.trim(),
                contact_phone: body.querySelector('#c-phone').value.trim(),
                contact_address: body.querySelector('#c-addr').value.trim(),
              },
            },
          });
          showToast('Kontent saqlandi.', 'success');
        };
      }

      else if (activeTab === 'shikoyatlar') {
        const [repRes, logRes] = await Promise.all([apiFetch('/api/admin/reports'), apiFetch('/api/admin/audit-logs')]);
        body.innerHTML = `
          <h3>Shikoyatlar (${repRes.reports.length})</h3>
          ${repRes.reports.length === 0
            ? `<div class="empty-state mb-4">Hozircha shikoyatlar yo‘q.</div>`
            : `<div class="flex mb-4" style="flex-direction:column;gap:10px">
                ${repRes.reports.map((r) => `
                  <div class="card">
                    <div class="flex justify-between items-center mb-1">
                      <strong>${escapeHtml(r.reason)}</strong>
                      ${statusBadge(r.status, { open: 'Ochiq', reviewing: 'Ko‘rilmoqda', resolved: 'Hal qilindi', dismissed: 'Rad etildi' })}
                    </div>
                    <div class="text-xs text-muted mb-1">Yuboruvchi: ${escapeHtml(r.reporter_name)} (${escapeHtml(r.reporter_email)}) · Suhbat #${r.conversation_id}</div>
                    <p class="text-sm">${escapeHtml(r.details)}</p>
                    ${r.status === 'open' || r.status === 'reviewing' ? `
                      <div class="flex gap-2">
                        <button type="button" class="btn btn-primary btn-sm" data-rep-res="${r.id}" data-st="resolved">Hal qilindi</button>
                        <button type="button" class="btn btn-outline btn-sm" data-rep-res="${r.id}" data-st="dismissed">Rad etish</button>
                      </div>
                    ` : `<div class="text-xs text-muted">Qaror izohi: ${escapeHtml(r.admin_resolution || '—')}</div>`}
                  </div>
                `).join('')}
              </div>`
          }

          <h3>Muhim amallar tarixi (Audit Log)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Vaqt</th><th>Bajaruvchi</th><th>Amal</th><th>Tafsilotlar</th></tr></thead>
              <tbody>
                ${logRes.logs.map((l) => `
                  <tr>
                    <td class="text-xs">${formatDateTime(l.created_at)}</td>
                    <td class="text-xs">${escapeHtml(l.actor_email || 'Tizim')}</td>
                    <td><span class="badge badge-neutral">${escapeHtml(l.action)}</span></td>
                    <td class="text-xs text-muted">${escapeHtml(l.details || `${l.target_type} #${l.target_id || ''}`)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;

        body.querySelectorAll('[data-rep-res]').forEach((btn) => {
          btn.onclick = async () => {
            const note = window.prompt('Administrator qarori izohi:', 'Ko‘rib chiqildi') || '';
            await apiFetch(`/api/admin/reports/${btn.getAttribute('data-rep-res')}/resolve`, {
              method: 'POST',
              body: { status: btn.getAttribute('data-st'), admin_resolution: note },
            });
            showToast('Shikoyat holati yangilandi.', 'success');
            loadTab();
          };
        });
      }
    }

    await loadTab();
  }

  await render();
}
