export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function apiFetch(url, options = {}) {
  const opts = {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'So‘rovni bajarishda xatolik yuz berdi.');
    err.status = res.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }
  return data;
}

export function showToast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" class="btn btn-ghost btn-sm" style="color:#fff;padding:2px 6px" aria-label="Yopish">&times;</button>`;
  el.querySelector('button').onclick = () => el.remove();
  root.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

export function openModal({ title, bodyHtml, wide = false, onMount }) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-box ${wide ? 'modal-wide' : ''}">
        <div class="flex items-center justify-between mb-3">
          <h3 style="margin:0">${escapeHtml(title)}</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="modal-close-btn" aria-label="Yopish">&times;</button>
        </div>
        <div id="modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  const close = () => {
    root.innerHTML = '';
  };
  root.querySelector('#modal-close-btn').onclick = close;
  root.querySelector('.modal-backdrop').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) close();
  });
  if (onMount) onMount(root.querySelector('#modal-body'), close);
  return close;
}

export function formatDateTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString('uz-UZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const CATEGORY_LABELS = {
  uz_state: 'O‘zbekiston davlat oliygohi',
  private: 'Xususiy oliygoh',
  diplomatic: 'Diplomatik / xalqaro oliygoh',
  top1000: 'Xalqaro Top-1000 universiteti',
};

export const DOC_STATUS_LABELS = {
  rejalashtirilgan: 'Rejalashtirilgan',
  tayyorlanmoqda: 'Tayyorlanmoqda',
  tayyor: 'Tayyor',
  yuborildi: 'Yuborildi',
};

export const APP_STATUS_LABELS = {
  rejalashtirilgan: 'Rejalashtirilgan',
  tayyorlanmoqda: 'Tayyorlanmoqda',
  topshirildi: 'Topshirildi',
  korib_chiqilmoqda: 'Ko‘rib chiqilmoqda',
  qabul_qilindi: 'Qabul qilindi',
  rad_etildi: 'Rad etildi',
};

export const MENTOR_STATUS_LABELS = {
  pending: 'Ko‘rib chiqilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
  info_requested: 'Qo‘shimcha ma’lumot so‘ralgan',
};

export const CHAT_STATUS_LABELS = {
  pending: 'Tasdiqlash kutilmoqda (yopiq)',
  active: 'Faol suhbat',
  closed: 'Yopilgan',
  rejected: 'Rad etilgan',
};

export function statusBadge(status, labelsMap) {
  const label = labelsMap[status] || status;
  let cls = 'badge-neutral';
  if (['approved', 'active', 'tayyor', 'yuborildi', 'qabul_qilindi', 'resolved'].includes(status)) cls = 'badge-success';
  else if (['pending', 'tayyorlanmoqda', 'topshirildi', 'korib_chiqilmoqda', 'reviewing'].includes(status)) cls = 'badge-amber';
  else if (['info_requested', 'rejalashtirilgan', 'open'].includes(status)) cls = 'badge-blue';
  else if (['rejected', 'closed', 'rad_etildi', 'dismissed'].includes(status)) cls = 'badge-danger';
  return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
}
