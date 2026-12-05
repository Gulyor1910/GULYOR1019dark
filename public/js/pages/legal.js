import { apiFetch, escapeHtml } from '../utils.js';

export async function renderLegalPage(container, { page }) {
  const data = await apiFetch('/api/legal').catch(() => ({ content: {}, faqs: [] }));
  const c = data.content || {};

  if (page === 'maxfiylik') {
    container.innerHTML = `
      <div class="container section" style="max-width:840px">
        <div class="card">
          <h1 style="margin-top:0">Maxfiylik siyosati</h1>
          <p class="text-muted text-sm">Oxirgi yangilanish: 2026-yil 3-dekabr</p>
          <h3>1. Yig‘iladigan ma’lumotlar</h3>
          <p>EduPath foydalanuvchilarning ro‘yxatdan o‘tish ma’lumotlari (ism-familiya, elektron pochta), shaxsiy kabinetdagi ta’lim maqsadlari, saqlangan oliygohlar, hujjat tayyorgarligi holati hamda mentor arizasi ma’lumotlarini saqlaydi.</p>
          <h3>2. Maxfiy hujjatlar va yozishmalar</h3>
          <p>Mentor arizasida topshirilgan tasdiqlovchi hujjatlar faqat ariza beruvchi va administratorga ko‘rinadi. Foydalanuvchi va mentor o‘rtasidagi suhbatlar faqat suhbat ishtirokchilari uchun ochiq bo‘lib, boshqa foydalanuvchilar yoki begona mentorlarga ko‘rsatilmaydi.</p>
          <h3>3. Xavfsizlik choralari</h3>
          <p>Parollar kriptografik tuzlangan xesh (scrypt) ko‘rinishida saqlanadi, sessiyalar HttpOnly cookie orqali himoyalanadi va barcha rol/ruxsat tekshiruvlari server tomonida amalga oshiriladi.</p>
        </div>
      </div>
    `;
    return;
  }

  if (page === 'qoidalar') {
    container.innerHTML = `
      <div class="container section" style="max-width:840px">
        <div class="card">
          <h1 style="margin-top:0">Foydalanish shartlari</h1>
          <h3>1. Axborot va tavsiyalar xususiyati</h3>
          <p>EduPath katalogidagi universitetlar, dasturlar va stipendiyalar haqidagi ma’lumotlar yo‘l-yo‘riq berish maqsadida taqdim etiladi. Platforma hech bir universitetga kirish yoki grant yutish kafolatini bermaydi.</p>
          <h3>2. Rasmiy manbalarni tekshirish</h3>
          <p>Qabul shartlari, to‘lov miqdorlari va muddatlar o‘zgarishi mumkin. Har bir foydalanuvchi hujjat topshirishdan oldin universitetning rasmiy qabul sahifasini tekshirishi shart.</p>
          <h3>3. Mentorlik odobi va xavfsizlik</h3>
          <p>Mentorlik huquqi faqat administrator tasdiqlagan nomzodlarga beriladi. Soxta ma’lumot taqdim etish, reklama yoki etikaga zid xatti-harakatlar uchun administrator hisobni cheklash huquqiga ega.</p>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="container section" style="max-width:840px">
      <div class="card mb-4">
        <h1 style="margin-top:0">Aloqa ma’lumotlari</h1>
        <p class="text-muted">Platforma bo‘yicha savollar, takliflar yoki ma’lumotlarni yangilash bo‘yicha murojaatlar uchun:</p>
        <div style="display:grid;gap:8px">
          <div><strong>Elektron pochta:</strong> ${escapeHtml(c.contact_email || 'aloqa@edupath.uz')}</div>
          <div><strong>Telefon:</strong> ${escapeHtml(c.contact_phone || '+998 71 000 00 00')}</div>
          <div><strong>Manzil:</strong> ${escapeHtml(c.contact_address || 'Toshkent shahri, O‘zbekiston')}</div>
        </div>
      </div>
      <div class="card">
        <h2 style="margin-top:0">Savol-javoblar</h2>
        <div class="flex" style="flex-direction:column;gap:10px">
          ${(data.faqs || []).map((f) => `
            <details style="border-bottom:1px solid var(--border);padding-bottom:10px">
              <summary class="fw-bold" style="cursor:pointer">${escapeHtml(f.question)}</summary>
              <p class="text-sm text-muted mt-1">${escapeHtml(f.answer)}</p>
            </details>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}
