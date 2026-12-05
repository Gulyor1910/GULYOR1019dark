import { apiFetch, showToast } from './utils.js';

function loadCompareIds() {
  try {
    const raw = localStorage.getItem('edupath_compare_ids');
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr.slice(0, 4) : [];
  } catch {
    return [];
  }
}

export const store = {
  user: null,
  savedKeys: new Set(),
  compareIds: loadCompareIds(),
  unreadMessages: 0,
  sse: null,
  listeners: new Set(),
  chatListeners: new Set(),

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  subscribeChat(fn) {
    this.chatListeners.add(fn);
    return () => this.chatListeners.delete(fn);
  },

  notify() {
    for (const fn of this.listeners) fn(this);
  },

  notifyChat(event, data) {
    for (const fn of this.chatListeners) fn(event, data);
  },

  async refreshSession() {
    try {
      const { user } = await apiFetch('/api/auth/me');
      this.user = user;
      if (user) {
        await this.refreshSaved();
        await this.refreshUnread();
        this.connectSse();
      } else {
        this.savedKeys = new Set();
        this.unreadMessages = 0;
        this.disconnectSse();
      }
    } catch {
      this.user = null;
    }
    this.notify();
  },

  async refreshSaved() {
    if (!this.user) return;
    try {
      const data = await apiFetch('/api/user/saved');
      this.savedKeys = new Set(data.keys || []);
    } catch {
      // ignore
    }
  },

  async refreshUnread() {
    if (!this.user) return;
    try {
      const { conversations } = await apiFetch('/api/chats');
      this.unreadMessages = (conversations || []).reduce((acc, c) => acc + (c.unread_count || 0), 0);
    } catch {
      // ignore
    }
  },

  async toggleSave(itemType, itemId) {
    if (!this.user) {
      showToast('Saqlash uchun avval tizimga kiring.', 'error');
      return false;
    }
    const res = await apiFetch('/api/user/saved', {
      method: 'POST',
      body: { item_type: itemType, item_id: itemId },
    });
    const key = `${itemType}:${itemId}`;
    if (res.saved) this.savedKeys.add(key);
    else this.savedKeys.delete(key);
    showToast(res.message, 'success');
    this.notify();
    return res.saved;
  },

  isSaved(itemType, itemId) {
    return this.savedKeys.has(`${itemType}:${itemId}`);
  },

  toggleCompare(uniId) {
    const id = Number(uniId);
    const idx = this.compareIds.indexOf(id);
    if (idx >= 0) {
      this.compareIds.splice(idx, 1);
      showToast('Taqqoslash ro‘yxatidan olindi.');
    } else {
      if (this.compareIds.length >= 4) {
        showToast('Bir vaqtda ko‘pi bilan 4 ta universitetni taqqoslash mumkin.', 'error');
        return;
      }
      this.compareIds.push(id);
      showToast('Taqqoslash ro‘yxatiga qo‘shildi.', 'success');
    }
    localStorage.setItem('edupath_compare_ids', JSON.stringify(this.compareIds));
    this.notify();
  },

  connectSse() {
    if (this.sse || !this.user) return;
    const es = new EventSource('/api/chats/stream');
    this.sse = es;
    const handle = (eventName) => (ev) => {
      let data = {};
      try { data = JSON.parse(ev.data || '{}'); } catch {}
      this.refreshUnread().then(() => this.notify());
      this.notifyChat(eventName, data);
    };
    es.addEventListener('new_message', handle('new_message'));
    es.addEventListener('read_receipt', handle('read_receipt'));
    es.addEventListener('chat_status', handle('chat_status'));
    es.addEventListener('chat_request', handle('chat_request'));
  },

  disconnectSse() {
    if (this.sse) {
      this.sse.close();
      this.sse = null;
    }
  },
};
