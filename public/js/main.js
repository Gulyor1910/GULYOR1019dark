import { openAiAssistantModal } from './components.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { apiFetch, escapeHtml, showToast } from './utils.js';

import { renderHomePage } from './pages/home.js';
import {
  renderCatalogPage,
  renderComparePage,
  renderMentorsPage,
  renderScholarshipsPage,
} from './pages/catalog.js';
import { renderUniversityDetailPage } from './pages/university.js';
import {
  renderLoginPage,
  renderRegisterPage,
  renderResetPasswordPage,
  renderVerifyEmailPage,
} from './pages/auth.js';
import { renderDashboardPage } from './pages/dashboard.js';
import { renderMentorPanelPage } from './pages/mentor.js';
import { renderChatPage } from './pages/chat.js';
import { renderAdminPage } from './pages/admin.js';
import { renderLegalPage } from './pages/legal.js';

const appRoot = document.getElementById('app');

function navigate(path) {
  const target = path.startsWith('/') ? path : `/${path}`;
  if (window.location.pathname + window.location.search !== target) {
    window.dispatchEvent(new Event('edupath:before-navigate'));
    window.history.pushState({}, '', target);
  }
  window.scrollTo(0, 0);
  renderApp();
}

function renderHeader(currentPath) {
  const u = store.user;
  const navItems = [
    ['/', 'Bosh sahifa'],
    ['/katalog', 'Universitetlar'],
    ['/stipendiyalar', 'Stipendiyalar'],
    ['/mentorlar', 'Mentorlar'],
    ['/taqqoslash', `Taqqoslash (${store.compareIds.length})`],
  ];

  const userLinks = u
    ? [
        ['/kabinet', 'Shaxsiy kabinet'],
        ['/suhbatlar', `Suhbatlar${store.unreadMessages ? ` (${store.unreadMessages})` : ''}`],
        ...(u.role === 'mentor' || u.account_type_requested === 'mentor' || u.mentor_application
          ? [['/mentor-panel', 'Mentor paneli']]
          : []),
        ...(u.role === 'admin' ? [['/admin', 'Admin panel']] : []),
      ]
    : [];

  return `
    <header class="site-header">
      <div class="container header-inner">
        <a href="/" data-link class="brand" aria-label="EduPath bosh sahifasi">
          <span class="brand-mark">${icon('cap')}</span>
          <span>EduPath</span>
        </a>

        <nav class="nav-links" aria-label="Asosiy menyu">
          ${[...navItems, ...userLinks].map(([href, label]) => `
            <a href="${href}" data-link class="nav-link ${currentPath === href ? 'active' : ''}">${escapeHtml(label)}</a>
          `).join('')}
        </nav>

        <div class="nav-actions">
          <button type="button" id="header-ai-btn" class="btn btn-ai btn-sm">${icon('sparkles')} AI Yordamchi</button>
          ${u ? `
            <span class="badge badge-teal">${escapeHtml(u.full_name)}</span>
            <button type="button" id="logout-btn" class="btn btn-outline btn-sm">Chiqish</button>
          ` : `
            <a href="/kirish" data-link class="btn btn-outline btn-sm">Kirish</a>
            <a href="/royxatdan-otish" data-link class="btn btn-primary btn-sm">Ro‘yxatdan o‘tish</a>
          `}
        </div>

        <button type="button" id="mobile-menu-btn" class="mobile-toggle" aria-label="Menyuni ochish" aria-expanded="false">
          ${icon('menu')}
        </button>
      </div>
      <div id="mobile-drawer" class="mobile-drawer">
        <div class="mobile-drawer-links">
          ${[...navItems, ...userLinks].map(([href, label]) => `
            <a href="${href}" data-link class="nav-link ${currentPath === href ? 'active' : ''}">${escapeHtml(label)}</a>
          `).join('')}
          <button type="button" id="mobile-ai-btn" class="btn btn-ai btn-sm mt-2">${icon('sparkles')} AI Yordamchi</button>
          ${u ? `
            <button type="button" id="mobile-logout-btn" class="btn btn-outline btn-sm mt-2">Chiqish (${escapeHtml(u.full_name)})</button>
          ` : `
            <div class="flex gap-2 mt-2">
              <a href="/kirish" data-link class="btn btn-outline btn-sm">Kirish</a>
              <a href="/royxatdan-otish" data-link class="btn btn-primary btn-sm">Ro‘yxatdan o‘tish</a>
            </div>
          `}
        </div>
      </div>
    </header>
  `;
}

function renderFooter() {
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="brand" style="color:#fff;margin-bottom:10px">
              <span class="brand-mark">${icon('cap')}</span>
              <span>EduPath</span>
            </div>
            <p class="text-sm" style="color:#94a3b8;margin:0">
              O‘zbekistondagi davlat, xususiy, diplomatik oliygohlar hamda xalqaro Top-1000 universitetlar, stipendiyalar va tasdiqlangan mentorlar platformasi.
            </p>
          </div>
          <div>
            <h4 style="color:#fff;margin:0 0 10px">Bo‘limlar</h4>
            <div style="display:grid;gap:6px" class="text-sm">
              <a href="/katalog" data-link>Universitetlar katalogi</a>
              <a href="/stipendiyalar" data-link>Stipendiyalar</a>
              <a href="/mentorlar" data-link>Mentorlar</a>
              <a href="/taqqoslash" data-link>Taqqoslash</a>
            </div>
          </div>
          <div>
            <h4 style="color:#fff;margin:0 0 10px">Panellar</h4>
            <div style="display:grid;gap:6px" class="text-sm">
              <a href="/kabinet" data-link>Foydalanuvchi kabineti</a>
              <a href="/mentor-panel" data-link>Mentor arizasi / paneli</a>
              <a href="/suhbatlar" data-link>Suhbatlar</a>
            </div>
          </div>
          <div>
            <h4 style="color:#fff;margin:0 0 10px">Ma’lumot</h4>
            <div style="display:grid;gap:6px" class="text-sm">
              <a href="/aloqa" data-link>Aloqa va Savol-javob</a>
              <a href="/maxfiylik" data-link>Maxfiylik siyosati</a>
              <a href="/qoidalar" data-link>Foydalanish shartlari</a>
            </div>
          </div>
        </div>
        <div class="text-xs" style="border-top:1px solid #334155;padding-top:18px;color:#94a3b8">
          © 2026 EduPath. Universitetlar va stipendiyalar haqidagi ma’lumotlar rasmiy manbalarga asoslangan; qabul shartlarini rasmiy sahifalardan tekshiring.
        </div>
      </div>
    </footer>
  `;
}

async function renderApp() {
  const pathname = window.location.pathname || '/';
  const query = new URLSearchParams(window.location.search);

  appRoot.innerHTML = `
    ${renderHeader(pathname)}
    <main id="main-content" tabindex="-1"></main>
    ${renderFooter()}
    <button type="button" id="floating-ai-btn" class="btn btn-ai floating-ai-btn" aria-label="AI Maslahatchi">
      ${icon('sparkles')} <span>AI Yordamchi</span>
    </button>
  `;

  // Header hodisalari
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (mobileBtn && mobileDrawer) {
    mobileBtn.onclick = () => {
      const open = mobileDrawer.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(open));
    };
  }

  const doLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    await store.refreshSession();
    showToast('Tizimdan chiqdingiz.');
    navigate('/');
  };

  const logoutBtn = document.getElementById('logout-btn');
  const mobileLogoutBtn = document.getElementById('mobile-logout-btn');
  if (logoutBtn) logoutBtn.onclick = doLogout;
  if (mobileLogoutBtn) mobileLogoutBtn.onclick = doLogout;

  const headerAiBtn = document.getElementById('header-ai-btn');
  const mobileAiBtn = document.getElementById('mobile-ai-btn');
  const floatingAiBtn = document.getElementById('floating-ai-btn');
  if (headerAiBtn) headerAiBtn.onclick = () => openAiAssistantModal(navigate);
  if (mobileAiBtn) mobileAiBtn.onclick = () => openAiAssistantModal(navigate);
  if (floatingAiBtn) floatingAiBtn.onclick = () => openAiAssistantModal(navigate);

  const main = document.getElementById('main-content');
  const ctx = { navigate, query };

  const uniDetail = pathname.match(/^\/universitet\/(\d+)$/);
  if (pathname === '/') return renderHomePage(main, ctx);
  if (pathname === '/katalog') return renderCatalogPage(main, ctx);
  if (uniDetail) return renderUniversityDetailPage(main, { id: uniDetail[1], ...ctx });
  if (pathname === '/taqqoslash') return renderComparePage(main, ctx);
  if (pathname === '/stipendiyalar') return renderScholarshipsPage(main, ctx);
  if (pathname === '/mentorlar') return renderMentorsPage(main, ctx);
  if (pathname === '/kirish') return renderLoginPage(main, ctx);
  if (pathname === '/royxatdan-otish') return renderRegisterPage(main, ctx);
  if (pathname === '/email-tasdiqlash') return renderVerifyEmailPage(main, ctx);
  if (pathname === '/parolni-tiklash') return renderResetPasswordPage(main, ctx);
  if (pathname === '/kabinet') return renderDashboardPage(main, ctx);
  if (pathname === '/mentor-panel') return renderMentorPanelPage(main, ctx);
  if (pathname === '/suhbatlar') return renderChatPage(main, ctx);
  if (pathname === '/admin') return renderAdminPage(main, ctx);
  if (pathname === '/maxfiylik') return renderLegalPage(main, { page: 'maxfiylik' });
  if (pathname === '/qoidalar') return renderLegalPage(main, { page: 'qoidalar' });
  if (pathname === '/aloqa') return renderLegalPage(main, { page: 'aloqa' });

  main.innerHTML = `
    <div class="container section" style="max-width:560px;text-align:center">
      <h1>404 — Sahifa topilmadi</h1>
      <p class="text-muted">So‘ralgan manzil mavjud emas.</p>
      <a href="/" data-link class="btn btn-primary">Bosh sahifaga qaytish</a>
    </div>
  `;
}

// Global link delegatsiyasi
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[data-link]');
  if (!link) return;
  e.preventDefault();
  navigate(link.getAttribute('href'));
});

window.addEventListener('popstate', () => {
  window.dispatchEvent(new Event('edupath:before-navigate'));
  renderApp();
});

store.subscribe(() => {
  // Faqat headerdagi hisoblagichlar yangilanishi uchun agar menyu mavjud bo'lsa yangilab turish mumkin
  const compLinks = document.querySelectorAll('a[href="/taqqoslash"]');
  compLinks.forEach((a) => {
    a.textContent = `Taqqoslash (${store.compareIds.length})`;
  });
  const chatLinks = document.querySelectorAll('a[href="/suhbatlar"]');
  chatLinks.forEach((a) => {
    a.textContent = `Suhbatlar${store.unreadMessages ? ` (${store.unreadMessages})` : ''}`;
  });
});

(async () => {
  const telegramLogin = new URLSearchParams(window.location.hash.slice(1)).get('telegram_login');
  if (telegramLogin) {
    window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
    try {
      await apiFetch('/api/telegram/login', { method: 'POST', body: { token: telegramLogin } });
      showToast('Telegram orqali xavfsiz kirdingiz.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
  await store.refreshSession();
  await renderApp();
})();
