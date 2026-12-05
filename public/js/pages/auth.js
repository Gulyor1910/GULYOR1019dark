import { icon } from '../icons.js';
import { store } from '../store.js';
import { apiFetch, escapeHtml, showToast } from '../utils.js';

function attachPasswordToggle(btn, input) {
  if (!btn || !input) return;
  btn.onclick = () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.innerHTML = show ? icon('eyeOff') : icon('eye');
    btn.setAttribute('aria-label', show ? 'Parolni yashirish' : 'Parolni ko‘rsatish');
  };
}

function attachLivePasswordRules(passInput, confirmInput, rulesBox) {
  const rLen = rulesBox.querySelector('[data-rule="len"]');
  const rLetter = rulesBox.querySelector('[data-rule="letter"]');
  const rDigit = rulesBox.querySelector('[data-rule="digit"]');
  const rMatch = rulesBox.querySelector('[data-rule="match"]');

  const update = () => {
    const pw = passInput.value;
    const cf = confirmInput.value;

    const okLen = pw.length >= 8;
    const okLetter = /[A-Za-z]/.test(pw);
    const okDigit = /[0-9]/.test(pw);
    const okMatch = pw.length > 0 && cf.length > 0 && pw === cf;

    rLen.className = `pw-rule ${okLen ? 'valid' : pw.length > 0 ? 'invalid' : ''}`;
    rLetter.className = `pw-rule ${okLetter ? 'valid' : pw.length > 0 ? 'invalid' : ''}`;
    rDigit.className = `pw-rule ${okDigit ? 'valid' : pw.length > 0 ? 'invalid' : ''}`;
    rMatch.className = `pw-rule ${okMatch ? 'valid' : cf.length > 0 ? 'invalid' : ''}`;
  };

  passInput.addEventListener('input', update);
  confirmInput.addEventListener('input', update);
  update();
}

export function renderLoginPage(container, { navigate }) {
  container.innerHTML = `
    <div class="container section" style="max-width:520px">
      <div class="card">
        <h1 style="margin-top:0">Tizimga kirish</h1>
        <p class="text-muted text-sm">EduPath shaxsiy kabineti, mentorlik yoki boshqaruv paneliga kiring.</p>

        <div id="login-error" class="alert alert-danger" style="display:none"></div>
        <div id="login-verify-help" class="alert alert-amber" style="display:none">
          <div id="login-verify-text" class="mb-2">Elektron pochtangiz hali tasdiqlanmagan.</div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="resend-verify-btn" class="btn btn-sm btn-primary">Tasdiqlash xatini qayta yuborish</button>
            <a href="/email-tasdiqlash" data-link class="btn btn-sm btn-outline">6 xonali kodni kiritish</a>
          </div>
        </div>

        <form id="login-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="login-email">Elektron pochta manzili</label>
            <input id="login-email" type="email" class="input" required placeholder="ism@example.uz" autocomplete="email" />
          </div>
          <div class="form-group">
            <label class="form-label" for="login-password">Parol</label>
            <div class="password-wrap">
              <input id="login-password" type="password" class="input" required placeholder="Parolingizni kiriting" autocomplete="current-password" />
              <button type="button" id="login-pw-toggle" class="password-toggle-btn" aria-label="Parolni ko‘rsatish">${icon('eye')}</button>
            </div>
          </div>
          <div class="flex justify-between items-center mb-3">
            <a href="/parolni-tiklash" data-link class="text-sm">Parolni unutdingizmi?</a>
            <a href="/email-tasdiqlash" data-link class="text-sm">Emailni tasdiqlash</a>
          </div>
          <button type="submit" id="login-submit-btn" class="btn btn-primary" style="width:100%">Kirish</button>
        </form>

        <div class="mt-3 text-sm" style="text-align:center">
          Hisobingiz yo‘qmi? <a href="/royxatdan-otish" data-link class="fw-bold">Ro‘yxatdan o‘tish</a>
        </div>
      </div>
    </div>
  `;

  attachPasswordToggle(container.querySelector('#login-pw-toggle'), container.querySelector('#login-password'));

  const errBox = container.querySelector('#login-error');
  const verifyHelp = container.querySelector('#login-verify-help');
  const verifyText = container.querySelector('#login-verify-text');
  const resendBtn = container.querySelector('#resend-verify-btn');
  const submitBtn = container.querySelector('#login-submit-btn');
  let unverifiedEmail = '';

  resendBtn.onclick = async () => {
    resendBtn.disabled = true;
    resendBtn.textContent = 'Yuborilmoqda...';
    try {
      const res = await apiFetch('/api/auth/resend-verification', {
        method: 'POST',
        body: { email: unverifiedEmail },
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      resendBtn.disabled = false;
      resendBtn.textContent = 'Tasdiqlash xatini qayta yuborish';
    }
  };

  container.querySelector('#login-form').onsubmit = async (e) => {
    e.preventDefault();
    errBox.style.display = 'none';
    verifyHelp.style.display = 'none';

    const email = container.querySelector('#login-email').value.trim();
    const password = container.querySelector('#login-password').value;

    if (!email || !password) {
      errBox.textContent = 'Elektron pochta va parol maydonlarini to‘ldiring.';
      errBox.style.display = 'block';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Tekshirilmoqda...';

    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await store.refreshSession();
      showToast(res.message, 'success');
      if (res.user.role === 'admin') navigate('/admin');
      else if (res.user.role === 'mentor' || res.user.account_type_requested === 'mentor') navigate('/mentor-panel');
      else navigate('/kabinet');
    } catch (err) {
      errBox.textContent = err.message;
      errBox.style.display = 'block';
      if (err.code === 'EMAIL_NOT_VERIFIED') {
        unverifiedEmail = err.data?.email || email;
        verifyHelp.style.display = 'block';
        if (err.data?.email_service_configured === false) {
          verifyText.textContent =
            'Hisobingiz elektron pochta tasdiqlanmagani uchun faol emas. Hozirda serverda pochta yuborish xizmati (SMTP / RESEND_API_KEY) sozlanmagan.';
          resendBtn.style.display = 'none';
        } else {
          verifyText.textContent =
            'Elektron pochtangizga yuborilgan havolani bosing yoki 6 xonali kodni kiriting.';
          resendBtn.style.display = 'inline-flex';
        }
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Kirish';
    }
  };
}

export function renderRegisterPage(container, { navigate }) {
  const neutralAvatars = [
    '/assets/images/avatar-default.svg',
    '/assets/images/avatar-1.svg',
    '/assets/images/avatar-2.svg',
    '/assets/images/avatar-3.svg',
    '/assets/images/avatar-4.svg',
  ];

  container.innerHTML = `
    <div class="container section" style="max-width:720px">
      <div class="card">
        <h1 style="margin-top:0">Ro‘yxatdan o‘tish</h1>
        <p class="text-muted text-sm">Abituriyent sifatida shaxsiy kabinet oching yoki mentorlik uchun ariza yuboring.</p>

        <div id="reg-error" class="alert alert-danger" style="display:none"></div>
        <div id="reg-status-box" style="display:none"></div>

        <form id="reg-form" novalidate>
          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label" for="reg-name">Ism va familiya *</label>
              <input id="reg-name" class="input" required placeholder="Masalan: Dilshod Karimov" autocomplete="name" />
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-email">Elektron pochta manzili *</label>
              <input id="reg-email" type="email" class="input" required placeholder="ism@gmail.com" autocomplete="email" />
              <div class="form-hint">Tasdiqlash havolasi va 6 xonali kod ushbu manzilga yuboriladi.</div>
            </div>
          </div>

          <div class="grid grid-2">
            <div class="form-group">
              <label class="form-label" for="reg-password">Parol *</label>
              <div class="password-wrap">
                <input id="reg-password" type="password" class="input" required placeholder="Xavfsiz parol yarating" autocomplete="new-password" />
                <button type="button" id="reg-pw-toggle" class="password-toggle-btn" aria-label="Parolni ko‘rsatish">${icon('eye')}</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-confirm">Parolni qayta kiriting *</label>
              <div class="password-wrap">
                <input id="reg-confirm" type="password" class="input" required placeholder="Parolni takrorlang" autocomplete="new-password" />
                <button type="button" id="reg-cf-toggle" class="password-toggle-btn" aria-label="Parolni ko‘rsatish">${icon('eye')}</button>
              </div>
            </div>
          </div>

          <div id="reg-pw-rules" class="pw-rules mb-3" aria-live="polite">
            <div class="pw-rule" data-rule="len">• Kamida 8 ta belgi</div>
            <div class="pw-rule" data-rule="letter">• Kamida 1 ta harf (A–Z / a–z)</div>
            <div class="pw-rule" data-rule="digit">• Kamida 1 ta raqam (0–9)</div>
            <div class="pw-rule" data-rule="match">• Ikki parol bir-biriga mos</div>
          </div>

          <div class="form-group">
            <label class="form-label" for="reg-type">Ro‘yxatdan o‘tish turi *</label>
            <select id="reg-type" class="select">
              <option value="user">Abituriyent / foydalanuvchi</option>
              <option value="mentor">Mentor bo‘lish uchun ariza</option>
            </select>
            <div class="form-hint">Eslatma: Mentorlik maqomi administrator tekshiruvidan so‘ng beriladi.</div>
          </div>

          <div id="mentor-fields" style="display:none;border-top:1px solid var(--border);padding-top:16px;margin-top:12px">
            <div class="alert alert-amber">
              <strong>Muhim:</strong> Mentor arizasi yuborilishi bilan mentorlik va yozishish avtomatik ochilmaydi. Administrator tasdiqlamaguncha bu imkoniyatlar yopiq turadi.
            </div>
            <h3 style="margin-top:0">Mentor arizasi ma’lumotlari</h3>
            <div class="grid grid-2">
              <div class="form-group">
                <label class="form-label" for="ma-uni">Qabul qilingan universitet *</label>
                <input id="ma-uni" class="input" placeholder="Masalan: TUM, WIUT, JIDU..." />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-major">Qabul qilingan yo‘nalish *</label>
                <input id="ma-major" class="input" placeholder="Masalan: Kompyuter fanlari" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-year">Qabul yili *</label>
                <input id="ma-year" type="number" class="input" value="2025" min="2000" max="2030" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-grant-type">Grant turi *</label>
                <input id="ma-grant-type" class="input" placeholder="Masalan: Davlat granti / DAAD / Kontrakt" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-grant-cov">Grant qoplagan foiz yoki miqdor *</label>
                <input id="ma-grant-cov" class="input" placeholder="Masalan: 100% o‘qish to‘lovi" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-status">Hozirgi o‘qish/ish holati *</label>
                <input id="ma-status" class="input" placeholder="Masalan: 2-kurs talabasi / Dasturchi" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-langs">Tillar *</label>
                <input id="ma-langs" class="input" placeholder="O‘zbek, Ingliz, Rus" />
              </div>
              <div class="form-group">
                <label class="form-label" for="ma-avail">Maslahat uchun mavjud vaqt *</label>
                <input id="ma-avail" class="input" placeholder="Seshanba–Payshanba, 19:00–21:00" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-topics">Yordam bera oladigan mavzular *</label>
              <input id="ma-topics" class="input" placeholder="Motivatsion xat, IELTS, hujjat topshirish, intervyu..." />
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-bio">Qisqa tarjimai hol *</label>
              <textarea id="ma-bio" class="textarea" placeholder="Tajribangiz va abituriyentlarga qanday yordam bera olishingiz haqida yozing"></textarea>
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-exp">Tajriba</label>
              <input id="ma-exp" class="input" placeholder="Masalan: 1 yillik mentorlik yoki volontyorlik tajribasi" />
            </div>
            <div class="form-group">
              <label class="form-label">Profil avatari (neytral illyustratsiya tanlang)</label>
              <div class="flex flex-wrap gap-2">
                ${neutralAvatars.map((av, idx) => `
                  <label style="cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;gap:4px">
                    <input type="radio" name="ma-avatar" value="${av}" ${idx === 0 ? 'checked' : ''} />
                    <img src="${av}" alt="Neytral avatar ${idx + 1}" style="width:46px;height:46px;border-radius:999px;border:1px solid var(--border)" />
                  </label>
                `).join('')}
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="ma-docs">Tasdiqlovchi hujjat yoki havola (ixtiyoriy — FAQAT administratorga ko‘rinadi)</label>
              <input id="ma-docs" class="input" placeholder="Masalan: qabul xati havolasi yoki izoh" />
            </div>
          </div>

          <button type="submit" id="reg-submit-btn" class="btn btn-primary" style="width:100%">Ro‘yxatdan o‘tish</button>
        </form>

        <div class="mt-3 text-sm" style="text-align:center">
          Allaqachon hisobingiz bormi? <a href="/kirish" data-link class="fw-bold">Kirish</a>
        </div>
      </div>
    </div>
  `;

  const passInput = container.querySelector('#reg-password');
  const confirmInput = container.querySelector('#reg-confirm');
  attachPasswordToggle(container.querySelector('#reg-pw-toggle'), passInput);
  attachPasswordToggle(container.querySelector('#reg-cf-toggle'), confirmInput);
  attachLivePasswordRules(passInput, confirmInput, container.querySelector('#reg-pw-rules'));

  const typeSelect = container.querySelector('#reg-type');
  const mentorFields = container.querySelector('#mentor-fields');
  typeSelect.onchange = () => {
    mentorFields.style.display = typeSelect.value === 'mentor' ? 'block' : 'none';
  };

  const errBox = container.querySelector('#reg-error');
  const statusBox = container.querySelector('#reg-status-box');
  const submitBtn = container.querySelector('#reg-submit-btn');

  container.querySelector('#reg-form').onsubmit = async (e) => {
    e.preventDefault();
    errBox.style.display = 'none';
    statusBox.style.display = 'none';

    const fullName = container.querySelector('#reg-name').value.trim();
    const email = container.querySelector('#reg-email').value.trim();
    const password = passInput.value;
    const confirmPassword = confirmInput.value;

    if (!fullName || fullName.length < 2) {
      errBox.textContent = 'Ism va familiya kamida 2 ta belgidan iborat bo‘lishi kerak.';
      errBox.style.display = 'block';
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      errBox.textContent = 'Iltimos, to‘g‘ri elektron pochta manzilini kiriting (masalan: ism@gmail.com).';
      errBox.style.display = 'block';
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errBox.textContent = 'Parol kamida 8 ta belgi, bitta harf va bitta raqamdan iborat bo‘lishi kerak.';
      errBox.style.display = 'block';
      return;
    }
    if (password !== confirmPassword) {
      errBox.textContent = 'Parol va qayta kiritilgan parol bir-biriga mos emas.';
      errBox.style.display = 'block';
      return;
    }

    const payload = {
      full_name: fullName,
      email,
      password,
      confirm_password: confirmPassword,
      account_type: typeSelect.value,
    };

    if (typeSelect.value === 'mentor') {
      const avatarChecked = container.querySelector('input[name="ma-avatar"]:checked');
      payload.mentor_application = {
        admitted_university: container.querySelector('#ma-uni').value.trim(),
        admitted_major: container.querySelector('#ma-major').value.trim(),
        admission_year: Number(container.querySelector('#ma-year').value),
        grant_type: container.querySelector('#ma-grant-type').value.trim(),
        grant_coverage: container.querySelector('#ma-grant-cov').value.trim(),
        current_status: container.querySelector('#ma-status').value.trim(),
        languages: container.querySelector('#ma-langs').value.trim(),
        availability: container.querySelector('#ma-avail').value.trim(),
        help_topics: container.querySelector('#ma-topics').value.trim(),
        bio: container.querySelector('#ma-bio').value.trim(),
        experience: container.querySelector('#ma-exp').value.trim(),
        avatar_url: avatarChecked ? avatarChecked.value : '/assets/images/avatar-default.svg',
        verification_docs: container.querySelector('#ma-docs').value.trim(),
      };
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Yuborilmoqda...';

    try {
      const res = await apiFetch('/api/auth/register', { method: 'POST', body: payload });
      container.querySelector('#reg-form').reset();
      mentorFields.style.display = 'none';

      if (res.email_sent) {
        statusBox.innerHTML = `
          <div class="alert alert-success">
            <strong>${escapeHtml(res.message)}</strong>
          </div>
          <form id="inline-code-verify" class="card mb-3" style="background:var(--surface-alt)">
            <h3 style="margin-top:0;font-size:1.05rem">Emailga kelgan 6 xonali kodni kiriting</h3>
            <div class="flex flex-wrap gap-2 items-center">
              <input id="icv-code" class="input" style="max-width:200px" required placeholder="123456" maxlength="6" />
              <button type="submit" class="btn btn-primary btn-sm">Tasdiqlash</button>
            </div>
          </form>
        `;
        statusBox.style.display = 'block';
        statusBox.querySelector('#inline-code-verify').onsubmit = async (ev) => {
          ev.preventDefault();
          try {
            const vRes = await apiFetch('/api/auth/verify-email', {
              method: 'POST',
              body: { email: res.email, code: statusBox.querySelector('#icv-code').value.trim() },
            });
            showToast(vRes.message, 'success');
            navigate('/kirish');
          } catch (vErr) {
            showToast(vErr.message, 'error');
          }
        };
      } else {
        statusBox.innerHTML = `
          <div class="alert alert-amber">
            <strong>Hisob faollashtirilmadi:</strong> ${escapeHtml(res.message)}
          </div>
        `;
        statusBox.style.display = 'block';
      }
    } catch (err) {
      errBox.textContent = err.message;
      errBox.style.display = 'block';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Ro‘yxatdan o‘tish';
    }
  };
}

export async function renderVerifyEmailPage(container, { query, navigate }) {
  const token = query.get('token') || '';
  if (token) {
    container.innerHTML = `<div class="container section" style="max-width:540px"><div class="card">Elektron pochta tasdiqlanmoqda...</div></div>`;
    try {
      const res = await apiFetch('/api/auth/verify-email', { method: 'POST', body: { token } });
      container.innerHTML = `
        <div class="container section" style="max-width:540px">
          <div class="card">
            <div class="alert alert-success">${escapeHtml(res.message)}</div>
            <a href="/kirish" data-link class="btn btn-primary">Tizimga kirish →</a>
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `
        <div class="container section" style="max-width:540px">
          <div class="card">
            <div class="alert alert-danger">${escapeHtml(err.message)}</div>
            <a href="/kirish" data-link class="btn btn-outline">Kirish sahifasiga qaytish</a>
          </div>
        </div>
      `;
    }
    return;
  }

  container.innerHTML = `
    <div class="container section" style="max-width:520px">
      <div class="card">
        <h1 style="margin-top:0">Elektron pochtani tasdiqlash</h1>
        <p class="text-muted text-sm">Elektron pochtangizga yuborilgan 6 xonali tasdiqlash kodini kiriting yoki pochtadagi havolani bosing.</p>
        <div id="ve-err" class="alert alert-danger" style="display:none"></div>
        <div id="ve-ok" class="alert alert-success" style="display:none"></div>
        <form id="ve-form">
          <div class="form-group">
            <label class="form-label" for="ve-email">Elektron pochta</label>
            <input id="ve-email" type="email" class="input" required placeholder="ism@gmail.com" />
          </div>
          <div class="form-group">
            <label class="form-label" for="ve-code">6 xonali tasdiqlash kodi</label>
            <input id="ve-code" class="input" required maxlength="6" placeholder="123456" />
          </div>
          <button type="submit" id="ve-submit" class="btn btn-primary" style="width:100%">Tasdiqlash</button>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#ve-form').onsubmit = async (e) => {
    e.preventDefault();
    const errBox = container.querySelector('#ve-err');
    const okBox = container.querySelector('#ve-ok');
    const btn = container.querySelector('#ve-submit');
    errBox.style.display = 'none';
    okBox.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Tekshirilmoqda...';
    try {
      const res = await apiFetch('/api/auth/verify-email', {
        method: 'POST',
        body: {
          email: container.querySelector('#ve-email').value.trim(),
          code: container.querySelector('#ve-code').value.trim(),
        },
      });
      okBox.innerHTML = `${escapeHtml(res.message)} <div class="mt-2"><a href="/kirish" data-link class="btn btn-primary btn-sm">Kirish</a></div>`;
      okBox.style.display = 'block';
    } catch (err) {
      errBox.textContent = err.message;
      errBox.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Tasdiqlash';
    }
  };
}

export function renderResetPasswordPage(container, { query }) {
  const token = query.get('token') || '';

  if (token) {
    container.innerHTML = `
      <div class="container section" style="max-width:520px">
        <div class="card">
          <h1 style="margin-top:0">Yangi parol o‘rnatish</h1>
          <div id="rp-err" class="alert alert-danger" style="display:none"></div>
          <div id="rp-ok" class="alert alert-success" style="display:none"></div>
          <form id="rp-form">
            <div class="form-group">
              <label class="form-label" for="rp-pass">Yangi parol</label>
              <div class="password-wrap">
                <input id="rp-pass" type="password" class="input" required />
                <button type="button" id="rp-pw-toggle" class="password-toggle-btn" aria-label="Parolni ko‘rsatish">${icon('eye')}</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="rp-confirm">Parolni qayta kiriting</label>
              <div class="password-wrap">
                <input id="rp-confirm" type="password" class="input" required />
                <button type="button" id="rp-cf-toggle" class="password-toggle-btn" aria-label="Parolni ko‘rsatish">${icon('eye')}</button>
              </div>
            </div>
            <div id="rp-pw-rules" class="pw-rules mb-3">
              <div class="pw-rule" data-rule="len">• Kamida 8 ta belgi</div>
              <div class="pw-rule" data-rule="letter">• Kamida 1 ta harf</div>
              <div class="pw-rule" data-rule="digit">• Kamida 1 ta raqam</div>
              <div class="pw-rule" data-rule="match">• Ikki parol mos</div>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%">Parolni saqlash</button>
          </form>
        </div>
      </div>
    `;

    const pEl = container.querySelector('#rp-pass');
    const cEl = container.querySelector('#rp-confirm');
    attachPasswordToggle(container.querySelector('#rp-pw-toggle'), pEl);
    attachPasswordToggle(container.querySelector('#rp-cf-toggle'), cEl);
    attachLivePasswordRules(pEl, cEl, container.querySelector('#rp-pw-rules'));

    container.querySelector('#rp-form').onsubmit = async (e) => {
      e.preventDefault();
      const errBox = container.querySelector('#rp-err');
      const okBox = container.querySelector('#rp-ok');
      errBox.style.display = 'none';
      try {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: {
            token,
            password: pEl.value,
            confirm_password: cEl.value,
          },
        });
        okBox.innerHTML = `${escapeHtml(res.message)} <div class="mt-2"><a href="/kirish" data-link class="btn btn-primary btn-sm">Kirish</a></div>`;
        okBox.style.display = 'block';
      } catch (err) {
        errBox.textContent = err.message;
        errBox.style.display = 'block';
      }
    };
    return;
  }

  container.innerHTML = `
    <div class="container section" style="max-width:520px">
      <div class="card">
        <h1 style="margin-top:0">Parolni tiklash</h1>
        <p class="text-muted text-sm">Ro‘yxatdan o‘tgan elektron pochtangizni kiriting. Tiklash havolasi pochtangizga yuboriladi.</p>
        <div id="fp-err" class="alert alert-danger" style="display:none"></div>
        <div id="fp-ok" class="alert alert-success" style="display:none"></div>
        <form id="fp-form">
          <div class="form-group">
            <label class="form-label" for="fp-email">Elektron pochta</label>
            <input id="fp-email" type="email" class="input" required placeholder="ism@example.uz" />
          </div>
          <button type="submit" id="fp-submit" class="btn btn-primary" style="width:100%">Tiklash havolasini yuborish</button>
        </form>
      </div>
    </div>
  `;

  container.querySelector('#fp-form').onsubmit = async (e) => {
    e.preventDefault();
    const errBox = container.querySelector('#fp-err');
    const okBox = container.querySelector('#fp-ok');
    const btn = container.querySelector('#fp-submit');
    errBox.style.display = 'none';
    okBox.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Yuborilmoqda...';
    const email = container.querySelector('#fp-email').value.trim();
    try {
      const res = await apiFetch('/api/auth/forgot-password', { method: 'POST', body: { email } });
      okBox.textContent = res.message;
      okBox.style.display = 'block';
    } catch (err) {
      errBox.textContent = err.message;
      errBox.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Tiklash havolasini yuborish';
    }
  };
}
