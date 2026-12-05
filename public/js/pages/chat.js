import { icon } from '../icons.js';
import { store } from '../store.js';
import {
  apiFetch,
  CHAT_STATUS_LABELS,
  escapeHtml,
  formatDateTime,
  openModal,
  showToast,
  statusBadge,
} from '../utils.js';

export async function renderChatPage(container, { navigate, query }) {
  if (!store.user) {
    navigate('/kirish');
    return;
  }

  let selectedId = Number(query.get('id')) || null;
  let conversations = [];
  let activeThread = null;
  let lastSyncTime = new Date();

  async function loadConversations() {
    const res = await apiFetch('/api/chats');
    conversations = res.conversations || [];
    if (!selectedId && conversations.length > 0) {
      selectedId = conversations[0].id;
    }
  }

  async function loadThread(convId) {
    if (!convId) {
      activeThread = null;
      return;
    }
    try {
      activeThread = await apiFetch(`/api/chats/${convId}/messages`);
      lastSyncTime = new Date();
      await store.refreshUnread();
    } catch {
      activeThread = null;
    }
  }

  function renderUI() {
    const conv = activeThread?.conversation;
    const msgs = activeThread?.messages || [];

    container.innerHTML = `
      <div class="container section">
        <div class="section-header">
          <div>
            <h1 class="section-title">Platforma ichidagi suhbatlar</h1>
            <p class="section-sub">
              Xabarlar maxfiy saqlanadi: siz faqat o‘z suhbatlaringizni ko‘ra olasiz.
              <span class="badge badge-teal">Jonli yangilanish · Oxirgi tekshiruv: ${escapeHtml(lastSyncTime.toLocaleTimeString('uz-UZ'))}</span>
            </p>
          </div>
          <div class="flex gap-2">
            <button type="button" id="chat-refresh-btn" class="btn btn-outline btn-sm">Yangilash</button>
            <a href="/mentorlar" data-link class="btn btn-primary btn-sm">+ Mentor tanlash</a>
          </div>
        </div>

        ${conversations.length === 0
          ? `<div class="empty-state">
              <p>Hozircha suhbatlaringiz yo‘q.</p>
              <a href="/mentorlar" data-link class="btn btn-primary">Tasdiqlangan mentorlar ro‘yxatini ko‘rish</a>
            </div>`
          : `<div class="chat-shell">
              <div class="chat-list" aria-label="Suhbatlar ro‘yxati">
                ${conversations.map((c) => {
                  const otherName = c.student_user_id === store.user.id ? c.mentor_name : c.student_name;
                  return `
                    <button type="button" class="chat-item ${c.id === selectedId ? 'active' : ''}" data-select-chat="${c.id}">
                      <div class="flex justify-between items-center gap-1 mb-1">
                        <strong class="text-sm">${escapeHtml(otherName)}</strong>
                        ${c.unread_count > 0 ? `<span class="badge badge-teal">${c.unread_count}</span>` : ''}
                      </div>
                      <div class="text-xs text-muted mb-1">${escapeHtml(c.topic)}</div>
                      <div class="flex justify-between items-center">
                        ${statusBadge(c.status, CHAT_STATUS_LABELS)}
                      </div>
                    </button>
                  `;
                }).join('')}
              </div>

              <div class="chat-thread">
                ${!conv
                  ? `<div class="empty-state" style="margin:auto;border:none">Chap tomondan suhbatni tanlang.</div>`
                  : `
                    <div class="chat-thread-header">
                      <div>
                        <div class="fw-bold">${escapeHtml(conv.student_user_id === store.user.id ? conv.mentor_name : conv.student_name)}</div>
                        <div class="text-xs text-muted">${escapeHtml(conv.topic)}</div>
                      </div>
                      <div class="flex flex-wrap gap-2 items-center">
                        ${statusBadge(conv.status, CHAT_STATUS_LABELS)}
                        ${conv.status === 'active' || conv.status === 'pending' ? `
                          <button type="button" id="chat-close-btn" class="btn btn-outline btn-sm">Suhbatni yopish</button>
                        ` : ''}
                        <button type="button" id="chat-report-btn" class="btn btn-ghost btn-sm" style="color:var(--danger)">
                          ${icon('flag')} Shikoyat qilish
                        </button>
                      </div>
                    </div>

                    <div class="chat-messages" id="chat-messages-box">
                      ${conv.status === 'pending' ? `
                        <div class="alert alert-amber">
                          ${icon('lock')} Bu suhbat so‘rovi hali mentor yoki administrator tomonidan qabul qilinmagan. Tasdiqlanmaguncha xabar yuborish yopiq turadi.
                        </div>
                      ` : ''}
                      ${conv.status === 'closed' || conv.status === 'rejected' ? `
                        <div class="alert alert-danger">
                          Suhbat ${conv.status === 'rejected' ? 'rad etilgan' : 'yopilgan'}. Yangi xabar yuborib bo‘lmaydi.
                        </div>
                      ` : ''}
                      ${msgs.length === 0 && conv.status === 'active' ? `
                        <div class="text-sm text-muted" style="text-align:center;margin:auto">Suhbat tasdiqlangan! Birinchi xabarni yozishingiz mumkin.</div>
                      ` : ''}
                      ${msgs.map((m) => {
                        const mine = m.sender_id === store.user.id;
                        return `
                          <div class="msg-bubble ${mine ? 'msg-mine' : 'msg-theirs'}">
                            ${!mine ? `<div class="text-xs fw-bold mb-1">${escapeHtml(m.sender_name)}</div>` : ''}
                            <div>${escapeHtml(m.body)}</div>
                            <div class="msg-meta">
                              <span>${formatDateTime(m.created_at)}</span>
                              ${mine ? `<span>${m.is_read ? 'O‘qilgan ✓✓' : 'Yuborildi ✓'}</span>` : ''}
                            </div>
                          </div>
                        `;
                      }).join('')}
                    </div>

                    ${conv.status === 'active' ? `
                      <form id="chat-send-form" class="chat-composer">
                        <input id="chat-msg-input" class="input" placeholder="Xabaringizni yozing..." maxlength="2000" required />
                        <button type="submit" class="btn btn-primary">${icon('send')} Yuborish</button>
                      </form>
                    ` : ''}
                  `
                }
              </div>
            </div>`
        }
      </div>
    `;

    const msgBox = container.querySelector('#chat-messages-box');
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    container.querySelector('#chat-refresh-btn').onclick = async () => {
      await loadConversations();
      await loadThread(selectedId);
      renderUI();
    };

    container.querySelectorAll('[data-select-chat]').forEach((btn) => {
      btn.onclick = async () => {
        selectedId = Number(btn.getAttribute('data-select-chat'));
        await loadThread(selectedId);
        renderUI();
      };
    });

    const sendForm = container.querySelector('#chat-send-form');
    if (sendForm) {
      sendForm.onsubmit = async (e) => {
        e.preventDefault();
        const input = container.querySelector('#chat-msg-input');
        const text = input.value.trim();
        if (!text) return;
        input.disabled = true;
        try {
          await apiFetch(`/api/chats/${selectedId}/messages`, {
            method: 'POST',
            body: { body: text },
          });
          input.value = '';
          await loadConversations();
          await loadThread(selectedId);
          renderUI();
        } catch (err) {
          showToast(err.message, 'error');
          input.disabled = false;
        }
      };
    }

    const closeBtn = container.querySelector('#chat-close-btn');
    if (closeBtn) {
      closeBtn.onclick = async () => {
        try {
          await apiFetch(`/api/chats/${selectedId}/close`, { method: 'POST', body: {} });
          showToast('Suhbat yopildi.');
          await loadConversations();
          await loadThread(selectedId);
          renderUI();
        } catch (err) {
          showToast(err.message, 'error');
        }
      };
    }

    const reportBtn = container.querySelector('#chat-report-btn');
    if (reportBtn) {
      reportBtn.onclick = () => {
        openModal({
          title: 'Suhbat yuzasidan shikoyat yuborish',
          bodyHtml: `
            <form id="report-form">
              <div class="form-group">
                <label class="form-label" for="rep-reason">Shikoyat sababi *</label>
                <select id="rep-reason" class="select">
                  <option>Noto‘g‘ri yoki chalg‘ituvchi ma’lumot</option>
                  <option>Etikaga zid muomala</option>
                  <option>Tijorat reklamasi / spam</option>
                  <option>Boshqa sabab</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="rep-details">Batafsil izoh *</label>
                <textarea id="rep-details" class="textarea" required placeholder="Muammoni qisqacha tushuntiring..."></textarea>
              </div>
              <button type="submit" class="btn btn-danger">Shikoyatni yuborish</button>
            </form>
          `,
          onMount(bodyEl, close) {
            bodyEl.querySelector('#report-form').onsubmit = async (e) => {
              e.preventDefault();
              try {
                const res = await apiFetch(`/api/chats/${selectedId}/report`, {
                  method: 'POST',
                  body: {
                    reason: bodyEl.querySelector('#rep-reason').value,
                    details: bodyEl.querySelector('#rep-details').value.trim(),
                  },
                });
                close();
                showToast(res.message, 'success');
              } catch (err) {
                showToast(err.message, 'error');
              }
            };
          },
        });
      };
    }
  }

  await loadConversations();
  await loadThread(selectedId);
  renderUI();

  // Jonli SSE yangilanishlariga obuna
  const unsub = store.subscribeChat(async (evName, data) => {
    if (!document.body.contains(container) || !container.querySelector('#chat-refresh-btn')) {
      unsub();
      return;
    }
    if (['new_message', 'read_receipt', 'chat_status', 'chat_request'].includes(evName)) {
      await loadConversations();
      if (!selectedId || data.conversation_id === selectedId) {
        await loadThread(selectedId);
      }
      renderUI();
    }
  });
}
