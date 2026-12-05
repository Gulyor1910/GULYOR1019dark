const { hashPassword } = require('./auth');

function seedDatabase(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) return;

  const now = '2026-12-03T10:00:00.000Z';
  const checkedDate = '2026-12-03';

  const insertUser = db.prepare(`
    INSERT INTO users (email, full_name, password_hash, role, account_type_requested, email_verified, is_restricted, is_demo, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?)
  `);

  const adminId = insertUser.run(
    'admin@edupath.uz',
    'EduPath Boshqaruvchisi (Demo)',
    hashPassword('AdminEduPath2026!'),
    'admin',
    'user',
    1,
    now
  ).lastInsertRowid;

  const studentId = insertUser.run(
    'demo.abituriyent@edupath.uz',
    'Azizbek Karimov (Demo)',
    hashPassword('StudentDemo2026!'),
    'user',
    'user',
    1,
    now
  ).lastInsertRowid;

  const mentor1Id = insertUser.run(
    'mentor.tum@edupath.uz',
    'Dilnoza Rahimova (Namuna mentor)',
    hashPassword('MentorDemo2026!'),
    'mentor',
    'mentor',
    1,
    now
  ).lastInsertRowid;

  const mentor2Id = insertUser.run(
    'mentor.jidu@edupath.uz',
    'Sardorbek Tursunov (Namuna mentor)',
    hashPassword('MentorDemo2026!'),
    'mentor',
    'mentor',
    1,
    now
  ).lastInsertRowid;

  const mentor3Id = insertUser.run(
    'mentor.kaist@edupath.uz',
    'Madina Alimova (Namuna mentor)',
    hashPassword('MentorDemo2026!'),
    'mentor',
    'mentor',
    1,
    now
  ).lastInsertRowid;

  const pendingMentorId = insertUser.run(
    'ariza.mentor@edupath.uz',
    'Jasurbek Nematov (Nomzod)',
    hashPassword('ApplicantDemo2026!'),
    'user',
    'mentor',
    1,
    now
  ).lastInsertRowid;

  // Foydalanuvchi profillari
  db.prepare(`
    INSERT INTO user_profiles (
      user_id, phone, city, education_goal, target_countries, interests, subjects,
      language_level, ielts_score, gpa_score, budget_usd, needs_scholarship, bio, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    studentId,
    '+998 90 000 00 00',
    'Toshkent',
    'Bakalavr',
    'O‘zbekiston, Germaniya, Janubiy Koreya',
    'IT va Kompyuter fanlari, Muhandislik, Sun’iy intellekt',
    'Matematika, Informatika, Ingliz tili',
    'IELTS 6.5',
    6.5,
    4.7,
    4000,
    1,
    'Namuna abituriyent profili: kompyuter fanlari va xalqaro grant dasturlarini o‘rganmoqda.',
    now
  );

  for (const uid of [adminId, mentor1Id, mentor2Id, mentor3Id, pendingMentorId]) {
    db.prepare(`INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)`).run(uid, now);
  }

  // Mentor arizalari (3 ta tasdiqlangan namuna mentor + 1 ta kutilayotgan ariza)
  const insertMentorApp = db.prepare(`
    INSERT INTO mentor_applications (
      user_id, full_name, email, bio, avatar_url, avatar_consent,
      admitted_university, admitted_major, admission_year, grant_type, grant_coverage,
      current_status, experience, help_topics, languages, availability,
      verification_docs, status, admin_note, reviewed_by, reviewed_at, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  insertMentorApp.run(
    mentor1Id,
    'Dilnoza Rahimova (Namuna mentor)',
    'mentor.tum@edupath.uz',
    'Namuna mentor profili: Germaniya texnika universitetlariga hujjat topshirish va DAAD stipendiyasi bosqichlari bo‘yicha yo‘l-yo‘riq berish namunasi.',
    '/assets/images/avatar-1.svg',
    0,
    'Technical University of Munich (TUM)',
    'Informatika (B.Sc. / M.Sc.)',
    2024,
    'DAAD va universitet granti (namuna)',
    '100% o‘qish to‘lovisiz + oylik stipendiya',
    'TUM — Informatika magistratura talabasi (namuna holat)',
    '2 yillik hujjat tahlili va motivatsion xat ko‘rigi tajribasi (demo)',
    'Motivatsion xat, Uni-Assist va VPD jarayoni, DAAD stipendiyasi, Germaniya vizasi',
    'O‘zbek, Ingliz, Nemis',
    'Seshanba va Payshanba, 18:00–20:00 (Toshkent vaqti)',
    'https://www.tum.de (Namuna tasdiqlovchi havola — faqat administrator ko‘radi)',
    'approved',
    'Namuna mentor sifatida tasdiqlandi.',
    adminId,
    now,
    now,
    now
  );

  insertMentorApp.run(
    mentor2Id,
    'Sardorbek Tursunov (Namuna mentor)',
    'mentor.jidu@edupath.uz',
    'Namuna mentor profili: O‘zbekistondagi diplomatik va xalqaro oliygohlarga tayyorlanish hamda DTM / ichki imtihonlar bo‘yicha maslahat.',
    '/assets/images/avatar-2.svg',
    0,
    'Jahon iqtisodiyoti va diplomatiya universiteti (JIDU)',
    'Xalqaro munosabatlar',
    2023,
    'Davlat granti (namuna)',
    '100% davlat granti',
    'JIDU — Xalqaro munosabatlar, 3-kurs talabasi (namuna holat)',
    'O‘zbekiston oliygohlari kirish imtihonlari va suhbat bosqichiga tayyorlash (demo)',
    'O‘zbekiston davlat granti, JIDU va WIUT kirish talablari, Essay yozish',
    'O‘zbek, Ingliz, Rus',
    'Dushanba va Juma, 19:00–21:00 (Toshkent vaqti)',
    'https://uwed.uz (Namuna tasdiqlovchi hujjat izohi — faqat administratorga ko‘rinadi)',
    'approved',
    'Namuna mentor sifatida tasdiqlandi.',
    adminId,
    now,
    now,
    now
  );

  insertMentorApp.run(
    mentor3Id,
    'Madina Alimova (Namuna mentor)',
    'mentor.kaist@edupath.uz',
    'Namuna mentor profili: Osiyo Top-100 texnologiya universitetlari va Janubiy Koreya grantlariga hujjat topshirish tajribasi.',
    '/assets/images/avatar-3.svg',
    0,
    'KAIST (Korea Advanced Institute of Science & Technology)',
    'Sun’iy intellekt va kompyuter muhandisligi',
    2024,
    'KAIST International Scholarship (namuna)',
    '100% kontrakt + oylik stipendiya',
    'KAIST — 2-kurs magistranti (namuna holat)',
    'IELTS, SAT va tavsiyanomalar tayyorlashda abituriyentlarga ko‘mak (demo)',
    'KAIST / GKS grantlari, Tavsiyanoma va CV tuzish, Texnik intervyu',
    'O‘zbek, Ingliz, Koreys',
    'Shanba, 11:00–15:00 (Toshkent vaqti)',
    'https://admission.kaist.ac.kr (Namuna hujjat havolasi — faqat administrator ko‘radi)',
    'approved',
    'Namuna mentor sifatida tasdiqlandi.',
    adminId,
    now,
    now,
    now
  );

  insertMentorApp.run(
    pendingMentorId,
    'Jasurbek Nematov (Nomzod)',
    'ariza.mentor@edupath.uz',
    'Toshkent shahridagi Inha universitetining kompyuter injiniringi yo‘nalishi talabasi. Abituriyentlarga matematika va ingliz tili bo‘yicha yordam bermoqchiman.',
    '/assets/images/avatar-4.svg',
    0,
    'Toshkent shahridagi Inha universiteti (IUT)',
    'Kompyuter va dasturiy injiniring',
    2024,
    'Muassislar granti (50% chegirma)',
    '50% kontrakt chegirmasi',
    'IUT — 2-kurs talabasi',
    '1 yil davomida abituriyentlar klubida volontyor maslahatchi',
    'IUT kirish imtihoni, Matematika va Fizika tayyorgarligi, IELTS 7.0 strategiyasi',
    'O‘zbek, Ingliz',
    'Chorshanba va Yakshanba, 17:00–19:00',
    'https://inha.uz — Talabalik guvohnomasi № DEMO-2024-881 (faqat administrator ko‘radi)',
    'pending',
    '',
    null,
    null,
    now,
    now
  );

  // Universitetlar katalogi (barcha 4 toifa: uz_state, private, diplomatic, top1000)
  const insertUni = db.prepare(`
    INSERT INTO universities (
      slug, name, short_name, category, country, city, description, languages,
      tuition_min_usd, tuition_max_usd, tuition_display, has_scholarship, scholarship_summary,
      deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
      official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo, image_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?)
  `);

  const unis = [
    {
      slug: 'ozmu',
      name: 'Mirzo Ulug‘bek nomidagi O‘zbekiston Milliy universiteti',
      short_name: 'O‘zMU',
      category: 'uz_state',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'O‘zbekistonning yetakchi davlat universitetlaridan biri bo‘lib, fundamental fanlar, matematika, fizika, biologiya, iqtisodiyot va gumanitar yo‘nalishlarda ta’lim beradi. (Demo katalog yozuvi)',
      languages: 'O‘zbek, Rus',
      tuition_min_usd: 550,
      tuition_max_usd: 1100,
      tuition_display: 'Davlat granti (0 so‘m) yoki rasmiy BHM asosidagi to‘lov-kontrakt (rasmiy saytdan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'Davlat granti kvotalari, Prezident va nomdor davlat stipendiyalari hamda ijtimoiy qo‘llab-quvvatlash dasturlari mavjud.',
      deadline_info: 'O‘zbekiston davlat OTMlari uchun yozgi qabul (odatda iyun–iyul; aniq sana UzBMB/rasmiy sahifada e’lon qilinadi).',
      requirements_summary: 'O‘rta ta’lim attestati yoki diplom, UzBMB (DTM) test sinovlari natijalari va tanlangan yo‘nalish fanlar majmuasi.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://nuu.uz',
      admissions_url: 'https://nuu.uz',
      source_url: 'https://nuu.uz',
      image_url: '/assets/images/uni-state.svg',
    },
    {
      slug: 'tatu',
      name: 'Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti',
      short_name: 'TATU',
      category: 'uz_state',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Axborot texnologiyalari, dasturiy injiniring, kiberxavfsizlik va telekommunikatsiya bo‘yicha ixtisoslashgan yetakchi davlat texnika universiteti. (Demo katalog yozuvi)',
      languages: 'O‘zbek, Rus, Ingliz',
      tuition_min_usd: 600,
      tuition_max_usd: 1200,
      tuition_display: 'Davlat granti yoki rasmiy tasdiqlangan to‘lov-kontrakt (rasmiy saytdan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'Davlat granti o‘rinlari, Raqamli texnologiyalar vazirligi va nomdor stipendiyalar mavjud.',
      deadline_info: 'O‘zbekiston davlat OTMlari qabul taqvimi asosida (odatda iyun–iyul; aniq muddatni rasmiy manbadan tekshiring).',
      requirements_summary: 'Attestat/diplom, Matematika va Fizika/Informatika fanlaridan davlat test sinovlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://tuit.uz',
      admissions_url: 'https://tuit.uz',
      source_url: 'https://tuit.uz',
      image_url: '/assets/images/uni-state.svg',
    },
    {
      slug: 'tdiu',
      name: 'Toshkent davlat iqtisodiyot universiteti',
      short_name: 'TDIU',
      category: 'uz_state',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Iqtisodiyot, moliya, buxgalteriya hisobi, xalqaro biznes va raqamli iqtisodiyot yo‘nalishlarida kadrlar tayyorlovchi davlat universiteti. (Demo katalog yozuvi)',
      languages: 'O‘zbek, Rus, Ingliz',
      tuition_min_usd: 650,
      tuition_max_usd: 1300,
      tuition_display: 'Davlat granti yoki rasmiy kontrakt miqdori (rasmiy sahifadan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'Davlat granti va iqtidorli talabalar uchun nomdor stipendiyalar.',
      deadline_info: 'Yozgi davlat qabul kampaniyasi (aniq sana rasmiy qabul portalida e’lon qilinadi).',
      requirements_summary: 'Attestat/diplom va tegishli yo‘nalish fanlaridan kirish testlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://tsue.uz',
      admissions_url: 'https://tsue.uz',
      source_url: 'https://tsue.uz',
      image_url: '/assets/images/uni-state.svg',
    },
    {
      slug: 'jidu',
      name: 'Jahon iqtisodiyoti va diplomatiya universiteti',
      short_name: 'JIDU / UWED',
      category: 'diplomatic',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Xalqaro munosabatlar, jahon iqtisodiyoti va xalqaro huquq sohalarida diplomatik va xalqaro toifadagi mutaxassislarni tayyorlovchi oliygoh. (Demo katalog yozuvi)',
      languages: 'O‘zbek, Ingliz, Rus',
      tuition_min_usd: 1500,
      tuition_max_usd: 3000,
      tuition_display: 'Davlat granti yoki rasmiy kontrakt asosida (aniq miqdor rasmiy saytda)',
      has_scholarship: 1,
      scholarship_summary: 'Davlat granti o‘rinlari va universitet ichki rag‘batlantiruvchi stipendiyalari mavjud.',
      deadline_info: 'Yozgi qabul mavsumi (ichki suhbat/imtihon va test sanalarini rasmiy saytdan tekshiring).',
      requirements_summary: 'Attestat, chet tili sertifikati (IELTS/CEFR) bo‘yicha imtiyoz yoki imtihon hamda kirish sinovlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://uwed.uz',
      admissions_url: 'https://uwed.uz',
      source_url: 'https://uwed.uz',
      image_url: '/assets/images/uni-diplomatic.svg',
    },
    {
      slug: 'wiut',
      name: 'Toshkent shahridagi Xalqaro Vestminster universiteti',
      short_name: 'WIUT',
      category: 'diplomatic',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Buyuk Britaniyaning Vestminster universiteti ta’lim standartlari asosida biznes, moliya, huquq va biznes-axborot tizimlari bo‘yicha ta’lim beruvchi xalqaro oliygoh. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 2500,
      tuition_max_usd: 4500,
      tuition_display: 'Rasmiy yillik kontrakt asosida (aniq summa admission.wiut.uz sahifasida)',
      has_scholarship: 1,
      scholarship_summary: 'WIUT ichki grantlari va akademik ko‘rsatkichlar bo‘yicha o‘qish to‘lovi chegirmalari.',
      deadline_info: 'Bir necha bosqichli qabul (odatda qish–yoz oralig‘ida; aniq sana rasmiy saytda).',
      requirements_summary: 'Ingliz tili sertifikati (IELTS odatda 6.0+ yoki ekvivalent) va WIUT Matematika kirish imtihoni.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://www.wiut.uz',
      admissions_url: 'https://admission.wiut.uz',
      source_url: 'https://www.wiut.uz',
      image_url: '/assets/images/uni-diplomatic.svg',
    },
    {
      slug: 'iut',
      name: 'Toshkent shahridagi Inha universiteti',
      short_name: 'IUT',
      category: 'diplomatic',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Janubiy Koreya Inha universiteti bilan hamkorlikda IT, dasturiy injiniring va logistika bo‘yicha ingliz tilida ta’lim beruvchi xalqaro oliygoh. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 2500,
      tuition_max_usd: 4200,
      tuition_display: 'Rasmiy kontrakt asosida (aniq summa inha.uz sahifasida)',
      has_scholarship: 1,
      scholarship_summary: 'Yuqori ball to‘plagan abituriyentlar uchun muassislar granti va yarim/to‘liq kontrakt chegirmalari.',
      deadline_info: 'Bahor va yozgi qabul to‘lqinlari (aniq muddatlarni rasmiy saytdan tekshiring).',
      requirements_summary: 'Ingliz tili sertifikati (IELTS/TOEFL) hamda Matematika va Fizika (yo‘nalishga qarab) kirish imtihonlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://inha.uz',
      admissions_url: 'https://inha.uz',
      source_url: 'https://inha.uz',
      image_url: '/assets/images/uni-diplomatic.svg',
    },
    {
      slug: 'newuu',
      name: 'Yangi O‘zbekiston universiteti',
      short_name: 'NewUU',
      category: 'diplomatic',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Xalqaro hamkor universitetlar (jumladan TUM International bilan hamkorlik dasturlari) tajribasi asosida muhandislik, IT va boshqaruv sohalarida o‘qitadigan zamonaviy oliygoh. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 4000,
      tuition_display: 'Grant va kontrakt turlari rasmiy qabul sahifasida e’lon qilinadi',
      has_scholarship: 1,
      scholarship_summary: 'Davlat va universitet grantlari, qisman va to‘liq o‘qish to‘lovidan ozod qilish dasturlari.',
      deadline_info: 'Bahor–yozgi qabul bosqichlari (rasmiy newuu.uz saytidan tekshiring).',
      requirements_summary: 'Ingliz tili sertifikati (IELTS/TOEFL) va Matematika/Mantiqiy fikrlash imtihonlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://newuu.uz',
      admissions_url: 'https://newuu.uz',
      source_url: 'https://newuu.uz',
      image_url: '/assets/images/uni-diplomatic.svg',
    },
    {
      slug: 'team-uni',
      name: 'TEAM University',
      short_name: 'TEAM',
      category: 'private',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Tadbirkorlik, biznes boshqaruvi va raqamli marketing yo‘nalishlariga ixtisoslashgan xususiy universitet. (Demo katalog yozuvi)',
      languages: 'Ingliz, O‘zbek',
      tuition_min_usd: 2200,
      tuition_max_usd: 3800,
      tuition_display: 'Xususiy oliygoh kontrakti (aniq narx teamuni.uz saytida)',
      has_scholarship: 1,
      scholarship_summary: 'Iqtidorli abituriyentlar uchun qisman grantlar va erta topshirish chegirmalari.',
      deadline_info: 'Yil davomida bosqichma-bosqich qabul (aniq muddat rasmiy saytda).',
      requirements_summary: 'Attestat, ingliz tili darajasi tekshiruvi va motivatsion suhbat.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://teamuni.uz',
      admissions_url: 'https://teamuni.uz',
      source_url: 'https://teamuni.uz',
      image_url: '/assets/images/uni-private.svg',
    },
    {
      slug: 'cau',
      name: 'Central Asian University',
      short_name: 'CAU',
      category: 'private',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Tibbiyot, stomatologiya, biznes, muhandislik va mehmondo‘stlik boshqaruvi yo‘nalishlarida o‘qituvchi xususiy universitet. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 3000,
      tuition_max_usd: 6500,
      tuition_display: 'Yo‘nalishga qarab farqlanadi (rasmiy sahifadan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'Akademik grantlar va yuqori IELTS/SAT ko‘rsatkichlari uchun chegirmalar.',
      deadline_info: 'Bahor–yozgi qabul mavsumi (rasmiy saytdan tekshiring).',
      requirements_summary: 'Attestat, ingliz tili sertifikati va yo‘nalish bo‘yicha kirish suhbati/testi.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://centralasian.uz',
      admissions_url: 'https://centralasian.uz',
      source_url: 'https://centralasian.uz',
      image_url: '/assets/images/uni-private.svg',
    },
    {
      slug: 'kiut',
      name: 'Toshkent Kimyo xalqaro universiteti',
      short_name: 'KIUT',
      category: 'private',
      country: 'O‘zbekiston',
      city: 'Toshkent',
      description: 'Moliya, muhandislik, arxitektura, koreys va ingliz filologiyasi, tibbiyot hamda IT yo‘nalishlarini taklif etuvchi xususiy universitet. (Demo katalog yozuvi)',
      languages: 'O‘zbek, Ingliz, Rus',
      tuition_min_usd: 1500,
      tuition_max_usd: 3500,
      tuition_display: 'Yo‘nalishga qarab kontrakt to‘lovi (kiut.uz da ko‘ring)',
      has_scholarship: 1,
      scholarship_summary: 'Muassislar granti va yuqori ball olgan talabalar uchun chegirmalar.',
      deadline_info: 'Yozgi qabul jarayonlari (aniq sanalar rasmiy saytda).',
      requirements_summary: 'Attestat/diplom va universitet ichki test sinovlari.',
      ranking_name: '',
      ranking_year: null,
      ranking_tier: '',
      official_url: 'https://kiut.uz',
      admissions_url: 'https://kiut.uz',
      source_url: 'https://kiut.uz',
      image_url: '/assets/images/uni-private.svg',
    },
    {
      slug: 'tum',
      name: 'Technical University of Munich (TUM)',
      short_name: 'TUM',
      category: 'top1000',
      country: 'Germaniya',
      city: 'Myunxen',
      description: 'Yevropaning eng nufuzli texnika va tadqiqot universitetlaridan biri. Muhandislik, informatika, tabiiy fanlar va menejment yo‘nalishlari bilan mashhur. (Demo katalog yozuvi)',
      languages: 'Ingliz, Nemis',
      tuition_min_usd: 0,
      tuition_max_usd: 6500,
      tuition_display: 'Xalqaro talabalar uchun semestr to‘lovlari dasturga qarab farqlanadi; stipendiya/ozod qilish imkoniyatlari rasmiy sahifada',
      has_scholarship: 1,
      scholarship_summary: 'DAAD stipendiyalari, Deutschlandstipendium va TUM to‘lovdan ozod qilish (waiver) dasturlari.',
      deadline_info: 'Qishki va yozgi semestr uchun alohida muddatlar (aniq sanalarni tum.de dan tekshiring).',
      requirements_summary: 'Tan olingan o‘rta/bakalavr ta’limi, VPD (uni-assist), til sertifikati (IELTS/TOEFL yoki TestDaF/Goethe).',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-100 (rasmiy reytingdan tekshiring)',
      official_url: 'https://www.tum.de',
      admissions_url: 'https://www.tum.de/en/studies/application',
      source_url: 'https://www.tum.de/en/studies/application',
      image_url: '/assets/images/uni-top1000.svg',
    },
    {
      slug: 'kaist',
      name: 'KAIST (Korea Advanced Institute of Science & Technology)',
      short_name: 'KAIST',
      category: 'top1000',
      country: 'Janubiy Koreya',
      city: 'Daejeon',
      description: 'Janubiy Koreyaning fan, sun’iy intellekt, robototexnika va muhandislik bo‘yicha yetakchi tadqiqot universiteti. Ko‘plab dasturlar ingliz tilida o‘qitiladi. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 7000,
      tuition_display: 'Grantga qabul qilingan xalqaro talabalar uchun o‘qish to‘lovi qoplanishi mumkin (rasmiy sahifadan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'KAIST International Student Scholarship: o‘qish to‘lovi qoplamasi va oylik stipendiya imkoniyati.',
      deadline_info: 'Bahorgi va kuzgi qabul bosqichlari (admission.kaist.ac.kr sahifasidan tekshiring).',
      requirements_summary: 'Yuqori akademik ko‘rsatkichlar, ingliz tili sertifikati, tavsiyanomalar, esselar va zaruratda suhbat.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-100 (rasmiy reytingdan tekshiring)',
      official_url: 'https://www.kaist.ac.kr',
      admissions_url: 'https://admission.kaist.ac.kr',
      source_url: 'https://admission.kaist.ac.kr',
      image_url: '/assets/images/uni-top1000.svg',
    },
    {
      slug: 'nus',
      name: 'National University of Singapore (NUS)',
      short_name: 'NUS',
      category: 'top1000',
      country: 'Singapur',
      city: 'Singapur',
      description: 'Osiyodagi yetakchi tadqiqot universitetlaridan biri. Kompyuter fanlari, iqtisodiyot, muhandislik va biomeditsina bo‘yicha kuchli dasturlarga ega. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 13000,
      tuition_max_usd: 29000,
      tuition_display: 'Grant/Tuition Grant Scheme orqali sezilarli kamaytirilishi mumkin (nus.edu.sg dan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'ASEAN/International Undergraduate Scholarship, Science & Technology Scholarship va MOE Tuition Grant.',
      deadline_info: 'Xalqaro abituriyentlar uchun odatda kuz–qish oylarida (aniq muddat nus.edu.sg da).',
      requirements_summary: 'Yuqori GPA/xalqaro imtihon natijalari, IELTS/TOEFL, akademik tavsiyalar.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-50 (rasmiy reytingdan tekshiring)',
      official_url: 'https://www.nus.edu.sg',
      admissions_url: 'https://www.nus.edu.sg/oam',
      source_url: 'https://www.nus.edu.sg/oam',
      image_url: '/assets/images/uni-top1000.svg',
    },
    {
      slug: 'warsaw',
      name: 'University of Warsaw (Varshava universiteti)',
      short_name: 'UW',
      category: 'top1000',
      country: 'Polsha',
      city: 'Varshava',
      description: 'Polshaning yirik va qadimiy tadqiqot universiteti. Iqtisodiyot, xalqaro munosabatlar, informatika va Yevropa huquqi bo‘yicha ingliz tilidagi dasturlarni taklif etadi. (Demo katalog yozuvi)',
      languages: 'Ingliz, Polyak',
      tuition_min_usd: 2200,
      tuition_max_usd: 4500,
      tuition_display: 'Yevropa darajasidagi hamyonbop kontrakt (rasmiy admissions.uw.edu.pl dan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'NAWA (Banach / Anders) stipendiyalari va universitetning ichki ijtimoiy/akademik chegirmalari.',
      deadline_info: 'Yozgi va kuzgi qabul sanalari rasmiy portalda ko‘rsatiladi.',
      requirements_summary: 'Attestat/diplom (apostil bilan), ingliz tili B2+ sertifikati va suhbat/ballar tanlovi.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-500 (rasmiy reytingdan tekshiring)',
      official_url: 'https://en.uw.edu.pl',
      admissions_url: 'https://admissions.uw.edu.pl',
      source_url: 'https://admissions.uw.edu.pl',
      image_url: '/assets/images/uni-top1000.svg',
    },
    {
      slug: 'um',
      name: 'Universiti Malaya (UM)',
      short_name: 'UM',
      category: 'top1000',
      country: 'Malayziya',
      city: 'Kuala-Lumpur',
      description: 'Malayziyaning yetakchi davlat tadqiqot universiteti. Muhandislik, kompyuter fanlari, biznes va tibbiyot bo‘yicha ingliz tilida ta’lim beradi. (Demo katalog yozuvi)',
      languages: 'Ingliz',
      tuition_min_usd: 2500,
      tuition_max_usd: 5500,
      tuition_display: 'Xalqaro talabalar uchun hamyonbop kontrakt (study.um.edu.my dan tekshiring)',
      has_scholarship: 1,
      scholarship_summary: 'Malayziya xalqaro stipendiyasi (MIS) va universitet tadqiqot grantlari.',
      deadline_info: 'Yiliga ikki marta qabul (aniq sanalar study.um.edu.my da).',
      requirements_summary: 'Attestat/diplom, IELTS 6.0+ yoki ekvivalent til sertifikati.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-100 (rasmiy reytingdan tekshiring)',
      official_url: 'https://www.um.edu.my',
      admissions_url: 'https://study.um.edu.my',
      source_url: 'https://study.um.edu.my',
      image_url: '/assets/images/uni-top1000.svg',
    }
  ];

  const uniIds = {};
  for (const u of unis) {
    const id = insertUni.run(
      u.slug, u.name, u.short_name, u.category, u.country, u.city, u.description, u.languages,
      u.tuition_min_usd, u.tuition_max_usd, u.tuition_display, u.has_scholarship, u.scholarship_summary,
      u.deadline_info, u.requirements_summary, u.ranking_name, u.ranking_year, u.ranking_tier,
      u.official_url, u.admissions_url, u.source_url, checkedDate, u.image_url, now, now
    ).lastInsertRowid;
    uniIds[u.slug] = id;
  }

  // Dasturlar / Yo'nalishlar
  const insertProgram = db.prepare(`
    INSERT INTO programs (
      university_id, name, field, degree_level, language, tuition_display, tuition_usd,
      has_scholarship, min_ielts, min_gpa, subjects, requirements, deadline_info,
      official_url, source_url, last_checked_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const programs = [
    ['ozmu', 'Amaliy matematika va informatika', 'IT va Kompyuter fanlari', 'Bakalavr', 'O‘zbek / Rus', 'Davlat granti / Kontrakt', 700, 1, null, 3.8, 'Matematika, Informatika', 'Attestat va UzBMB davlat test sinovi', 'Yozgi davlat qabuli (rasmiy saytdan tekshiring)', 'https://nuu.uz'],
    ['ozmu', 'Iqtisodiyot', 'Iqtisodiyot va Moliya', 'Bakalavr', 'O‘zbek', 'Davlat granti / Kontrakt', 750, 1, null, 3.8, 'Matematika, Ingliz tili', 'Attestat va test sinovlari', 'Yozgi davlat qabuli', 'https://nuu.uz'],
    ['tatu', 'Dasturiy injiniring', 'IT va Kompyuter fanlari', 'Bakalavr', 'O‘zbek / Ingliz', 'Davlat granti / Kontrakt', 850, 1, 5.5, 4.0, 'Matematika, Fizika, Informatika', 'Attestat, test sinovi (til sertifikati qo‘shimcha imtiyoz berishi mumkin)', 'Yozgi davlat qabuli', 'https://tuit.uz'],
    ['tatu', 'Kiberxavfsizlik injiniringi', 'IT va Kompyuter fanlari', 'Bakalavr', 'O‘zbek / Rus', 'Davlat granti / Kontrakt', 850, 1, null, 4.0, 'Matematika, Fizika', 'Attestat va UzBMB test sinovlari', 'Yozgi davlat qabuli', 'https://tuit.uz'],
    ['tdiu', 'Moliya va moliyaviy texnologiyalar', 'Iqtisodiyot va Moliya', 'Bakalavr', 'O‘zbek / Ingliz', 'Davlat granti / Kontrakt', 900, 1, 5.5, 4.0, 'Matematika, Ingliz tili', 'Attestat va kirish testlari', 'Yozgi davlat qabuli', 'https://tsue.uz'],
    ['jidu', 'Xalqaro munosabatlar', 'Diplomatiya va Huquq', 'Bakalavr', 'O‘zbek / Ingliz', 'Davlat granti / Kontrakt', 2000, 1, 6.0, 4.3, 'Tarix, Ingliz tili, Ona tili', 'Attestat, chet tili sertifikati va kirish imtihonlari', 'Yozgi qabul (uwed.uz)', 'https://uwed.uz'],
    ['jidu', 'Xalqaro huquq', 'Diplomatiya va Huquq', 'Bakalavr', 'O‘zbek / Ingliz', 'Davlat granti / Kontrakt', 2200, 1, 6.0, 4.3, 'Huquqshunoslik, Ingliz tili', 'Attestat va kirish sinovlari', 'Yozgi qabul (uwed.uz)', 'https://uwed.uz'],
    ['wiut', 'Biznes boshqaruvi (BA Business Management)', 'Biznes boshqaruvi', 'Bakalavr', 'Ingliz', 'Rasmiy kontrakt (admission.wiut.uz)', 3400, 1, 6.0, 4.0, 'Matematika, Ingliz tili', 'IELTS 6.0+ va WIUT Matematika imtihoni', 'Bosqichma-bosqich qabul', 'https://admission.wiut.uz'],
    ['wiut', 'Biznes axborot tizimlari (BSc BIS)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Rasmiy kontrakt', 3400, 1, 6.0, 4.0, 'Matematika, Informatika, Ingliz tili', 'IELTS 6.0+ va Matematika imtihoni', 'Bosqichma-bosqich qabul', 'https://admission.wiut.uz'],
    ['iut', 'Kompyuter va dasturiy injiniring (SOCIE)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Grant / Rasmiy kontrakt', 3200, 1, 5.5, 4.0, 'Matematika, Fizika, Ingliz tili', 'IELTS 5.5+ va Matematika/Fizika kirish imtihoni', 'Bahor–yozgi qabul', 'https://inha.uz'],
    ['newuu', 'Sun’iy intellekt va robototexnika', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Grant / Kontrakt', 3000, 1, 6.0, 4.2, 'Matematika, Informatika, Ingliz tili', 'IELTS 6.0+ va Matematika kirish imtihoni', 'Bahor–yozgi qabul', 'https://newuu.uz'],
    ['newuu', 'Kimyo va materialshunoslik muhandisligi', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Grant / Kontrakt', 3000, 1, 6.0, 4.0, 'Kimyo, Matematika, Ingliz tili', 'Til sertifikati va fan imtihoni', 'Bahor–yozgi qabul', 'https://newuu.uz'],
    ['team-uni', 'Raqamli tadbirkorlik va innovatsiyalar', 'Biznes boshqaruvi', 'Bakalavr', 'Ingliz', 'Xususiy kontrakt', 2800, 1, 5.5, 3.5, 'Ingliz tili, Matematika', 'Ingliz tili testi va suhbat', 'Yil davomida qabul', 'https://teamuni.uz'],
    ['cau', 'Tibbiyot (MBBS / MD)', 'Tibbiyot va Biotexnologiya', 'Bakalavr', 'Ingliz', 'Xususiy kontrakt', 5500, 1, 6.0, 4.0, 'Biologiya, Kimyo, Ingliz tili', 'Ingliz tili va Biologiya/Kimyo kirish sinovi', 'Bahor–yozgi qabul', 'https://centralasian.uz'],
    ['kiut', 'Moliya va bank ishi', 'Iqtisodiyot va Moliya', 'Bakalavr', 'O‘zbek / Ingliz', 'Xususiy kontrakt', 2100, 1, 5.5, 3.5, 'Matematika, Ingliz tili', 'Attestat va ichki test', 'Yozgi qabul', 'https://kiut.uz'],
    ['tum', 'Information Engineering / Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz / Nemis', 'Grant yoki semestr to‘lovi (rasmiy saytda)', 0, 1, 6.5, 4.5, 'Matematika, Informatika, Ingliz tili', 'VPD (uni-assist), til sertifikati, motivatsion xat', 'tum.de qabul taqvimi', 'https://www.tum.de/en/studies/application'],
    ['tum', 'Data Engineering and Analytics', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'DAAD / TUM stipendiyalari imkoniyati', 0, 1, 6.5, 4.5, 'Matematika, Statistika, Dasturlash', 'Bakalavr diplomi, VPD, IELTS 6.5+, CV va esse', 'tum.de magistratura qabuli', 'https://www.tum.de/en/studies/application'],
    ['kaist', 'Computer Science & AI', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'KAIST granti bilan qoplanishi mumkin', 0, 1, 6.5, 4.6, 'Matematika, Fizika, Informatika', 'Yuqori GPA, IELTS/TOEFL, tavsiyalar, esselar', 'Bahor/Kuz bosqichlari (kaist.ac.kr)', 'https://admission.kaist.ac.kr'],
    ['kaist', 'Electrical Engineering', 'Muhandislik', 'Magistratura', 'Ingliz', 'KAIST stipendiyasi bilan qoplanishi mumkin', 0, 1, 6.5, 4.5, 'Fizika, Matematika, Elektronika', 'Bakalavr diplomi, ilmiy reja, professor roziligi', 'admission.kaist.ac.kr', 'https://admission.kaist.ac.kr'],
    ['nus', 'Computer Science (BComp)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Grant bilan pasaytirilishi mumkin', 15000, 1, 6.5, 4.7, 'Matematika, Informatika, Ingliz tili', 'Yuqori GPA/SAT, IELTS 6.5+, olimpiada/loyihalar ustunlik beradi', 'nus.edu.sg/oam', 'https://www.nus.edu.sg/oam'],
    ['warsaw', 'International Relations', 'Diplomatiya va Huquq', 'Bakalavr', 'Ingliz', 'Yillik ~2500–3500 USD (rasmiy saytda)', 3000, 1, 6.0, 3.8, 'Tarix, Ingliz tili, Geografiya', 'Attestat (apostil), B2 ingliz tili sertifikati', 'admissions.uw.edu.pl', 'https://admissions.uw.edu.pl'],
    ['um', 'Bachelor of Computer Science (AI)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Yillik ~3200 USD (rasmiy saytda)', 3200, 1, 6.0, 4.0, 'Matematika, Informatika, Ingliz tili', 'Attestat/Foundation va IELTS 6.0+', 'study.um.edu.my', 'https://study.um.edu.my']
  ];

  for (const p of programs) {
    const [slug, name, field, degree, lang, tuitionDisp, tuitionUsd, hasSch, minIelts, minGpa, subjects, req, deadline, url] = p;
    insertProgram.run(
      uniIds[slug], name, field, degree, lang, tuitionDisp, tuitionUsd, hasSch, minIelts, minGpa,
      subjects, req, deadline, url, url, checkedDate
    );
  }

  // Stipendiyalar
  const insertScholarship = db.prepare(`
    INSERT INTO scholarships (
      title, provider, country, university_id, coverage, degree_levels,
      eligibility, deadline_info, official_url, source_url, last_checked_at, is_verified, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
  `);

  const scholarships = [
    ['“El-yurt umidi” jamg‘armasi stipendiyasi (Demo yozuv)', 'El-yurt umidi jamg‘armasi', 'Xalqaro (Top-300 / Top-1000)', null, 'O‘qish to‘lovi, yashash xarajatlari va aviachipta (rasmiy nizomga ko‘ra)', 'Bakalavr, Magistratura, Doktorantura', 'O‘zbekiston fuqarolari, chet tili sertifikati va tanlov komissiyasi bosqichlaridan o‘tgan nomzodlar', 'Rasmiy tanlov e’lonlariga qarang (eyuf.uz)', 'https://eyuf.uz', 'https://eyuf.uz'],
    ['DAAD Stipendiyalari — Germaniya (Demo yozuv)', 'DAAD (German Academic Exchange Service)', 'Germaniya', uniIds['tum'], 'Oylik stipendiya, tibbiy sug‘urta va sayohat xarajatlari (dastur turiga qarab)', 'Magistratura, Tadqiqot', 'Bakalavr diplomi, yuqori GPA, til sertifikati va motivatsion xat', 'Dasturga qarab yiliga 1 marta (daad.de)', 'https://www.daad.de/en/', 'https://www.daad.de/en/'],
    ['KAIST International Student Scholarship (Demo yozuv)', 'KAIST', 'Janubiy Koreya', uniIds['kaist'], 'O‘qish to‘lovi qoplamasi + oylik yashash stipendiyasi imkoniyati', 'Bakalavr, Magistratura', 'KAISTga qabul qilingan va yuqori akademik natija ko‘rsatgan xalqaro talabalar', 'KAIST qabul muddatlari bilan birga (admission.kaist.ac.kr)', 'https://admission.kaist.ac.kr', 'https://admission.kaist.ac.kr'],
    ['Global Korea Scholarship — GKS (Demo yozuv)', 'NIIED / Koreya hukumati', 'Janubiy Koreya', null, 'To‘liq o‘qish to‘lovi, til kursi, aviachipta va oylik stipendiya', 'Bakalavr, Magistratura', 'O‘zbekiston fuqarolari, yuqori GPA va sog‘liq/til talablariga mos nomzodlar', 'Elchixona va universitet yo‘nalishi bo‘yicha bahor/kuzda', 'https://www.studyinkorea.go.kr', 'https://www.studyinkorea.go.kr'],
    ['Türkiye Bursları stipendiyasi (Demo yozuv)', 'YTB (Turkiya hukumati)', 'Turkiya', null, 'To‘liq kontrakt, turar joy, turk tili kursi, aviachipta va oylik stipendiya', 'Bakalavr, Magistratura', 'Yuqori akademik ko‘rsatkich va belgilangan yosh chegarasiga mos nomzodlar', 'Odatda yanvar–fevral oylarida (turkiyeburslari.gov.tr)', 'https://www.turkiyeburslari.gov.tr', 'https://www.turkiyeburslari.gov.tr'],
    ['O‘zbekiston davlat granti (Demo yozuv)', 'O‘zbekiston Respublikasi Oliy ta’lim tizimi', 'O‘zbekiston', uniIds['ozmu'], 'Davlat OTMlarida to‘liq o‘qish to‘lovidan ozod qilish va bazaviy stipendiya imkoniyati', 'Bakalavr, Magistratura', 'UzBMB / davlat kirish sinovlarida grant chegarasidan yuqori ball to‘plagan abituriyentlar', 'Yozgi davlat qabul kampaniyasi (my.uzbmb.uz)', 'https://uzbmb.uz', 'https://uzbmb.uz']
  ];

  for (const s of scholarships) {
    insertScholarship.run(...s, checkedDate);
  }

  // Demo abituriyent uchun saqlangan tanlovlar, arizalar, hujjatlar va eslatmalar
  const insertSaved = db.prepare(`INSERT INTO saved_items (user_id, item_type, item_id, created_at) VALUES (?, ?, ?, ?)`);
  insertSaved.run(studentId, 'university', uniIds['tatu'], now);
  insertSaved.run(studentId, 'university', uniIds['tum'], now);
  insertSaved.run(studentId, 'scholarship', 1, now);

  const app1Id = db.prepare(`
    INSERT INTO user_applications (user_id, university_id, university_name, program_name, status, deadline, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    studentId,
    uniIds['tum'],
    'Technical University of Munich (TUM)',
    'Information Engineering / Computer Science',
    'tayyorlanmoqda',
    '2027-05-31 (rasmiy saytdan tekshiring)',
    'VPD hujjatini uni-assist orqali tayyorlash rejalashtirilgan (demo ariza).',
    now,
    now
  ).lastInsertRowid;

  const app2Id = db.prepare(`
    INSERT INTO user_applications (user_id, university_id, university_name, program_name, status, deadline, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    studentId,
    uniIds['tatu'],
    'Muhammad al-Xorazmiy nomidagi TATU',
    'Dasturiy injiniring',
    'rejalashtirilgan',
    'Yozgi qabul (rasmiy e’longa qarang)',
    'Matematika va Fizika testlariga tayyorgarlik (demo ariza).',
    now,
    now
  ).lastInsertRowid;

  const insertDoc = db.prepare(`
    INSERT INTO user_documents (user_id, application_id, title, category, status, due_date, notes, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertDoc.run(studentId, app1Id, 'IELTS Akademik sertifikati (6.5+)', 'Til sertifikati', 'tayyor', '2027-02-01', 'Sertifikat mavjud (demo yozuv).', now);
  insertDoc.run(studentId, app1Id, 'Motivatsion xat (Statement of Purpose)', 'Motivatsion xat', 'tayyorlanmoqda', '2027-03-15', 'Mentor bilan birinchi qoralamani ko‘rib chiqish kerak.', now);
  insertDoc.run(studentId, app1Id, 'Maktab/Litsey attestati va tarjimasi', 'Attestat / Diplom', 'rejalashtirilgan', '2027-04-10', 'Notarial tasdiq va apostil talabini tekshirish.', now);
  insertDoc.run(studentId, app2Id, 'Xorijga chiqish / ID-karta nusxasi', 'Pasport', 'yuborildi', '2027-01-20', 'Elektron nusxa tayyorlandi.', now);

  db.prepare(`
    INSERT INTO user_notes (user_id, title, content, remind_at, is_done, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(
    studentId,
    'Rasmiy qabul muddatlarini qayta tekshirish',
    'TUM va TATU rasmiy qabul sahifalarida 2027-yilgi qabul sanalarini tekshirish.',
    '2027-01-15',
    now
  );

  // Demo abituriyent va Namuna mentor o'rtasida 1 ta tasdiqlangan suhbat
  const convId = db.prepare(`
    INSERT INTO conversations (student_user_id, mentor_user_id, topic, initiated_by, status, created_at, updated_at)
    VALUES (?, ?, ?, 'student', 'active', ?, ?)
  `).run(
    studentId,
    mentor1Id,
    'TUM Informatika yo‘nalishi va motivatsion xat bo‘yicha savol (Demo suhbat)',
    now,
    now
  ).lastInsertRowid;

  db.prepare(`
    INSERT INTO messages (conversation_id, sender_id, body, is_read, read_at, created_at)
    VALUES (?, ?, ?, 1, ?, ?)
  `).run(
    convId,
    studentId,
    'Assalomu alaykum! TUMga hujjat topshirishda VPD jarayoni qancha vaqt oladi? (Demo xabar)',
    now,
    now
  );

  db.prepare(`
    INSERT INTO messages (conversation_id, sender_id, body, is_read, read_at, created_at)
    VALUES (?, ?, ?, 0, NULL, ?)
  `).run(
    convId,
    mentor1Id,
    'Va alaykum assalom! Odatda VPD ko‘rib chiqilishi 4–6 hafta davom etishi mumkin, shuning uchun rasmiy muddatdan oldinroq topshirish maqsadga muvofiq. Aniq muddatlarni tum.de va uni-assist.de sahifalaridan tekshirib turing. (Demo javob)',
    now
  );

  // Bosh sahifa ko'rsatkichlari (Admin panelidan tahrirlanadi)
  const insertMetric = db.prepare(`
    INSERT INTO site_metrics (key, label, value, is_sample, note, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertMetric.run('users_count', 'Platforma foydalanuvchilari', '1 250+', 1, 'Namunaviy ma’lumot (admin panelidan tahrirlanadi)', 1);
  insertMetric.run('mentors_count', 'Tasdiqlangan mentorlar', '35+', 1, 'Namunaviy ma’lumot (admin panelidan tahrirlanadi)', 2);
  insertMetric.run('universities_count', 'Katalogdagi oliygohlar', '15 ta demo / 50+ maqsadli', 1, 'Namunaviy ma’lumot (admin panelidan tahrirlanadi)', 3);
  insertMetric.run('scholarship_winners', 'Grant dasturlarini o‘rganganlar', '420+', 1, 'Namunaviy ma’lumot — haqiqiy rasmiy statistika sifatida da’vo qilinmaydi', 4);

  // Boshqariladigan kontent
  const insertContent = db.prepare(`INSERT INTO site_content (key, value, updated_at) VALUES (?, ?, ?)`);
  insertContent.run('hero_badge', 'O‘zbekiston va xalqaro Top-1000 universitetlar yo‘lboshchisi', now);
  insertContent.run('hero_title', 'Oliy ta’lim sari aniq va ishonchli yo‘l', now);
  insertContent.run('hero_subtitle', 'O‘zbekistondagi davlat, xususiy va diplomatik oliygohlar hamda xalqaro Top-1000 universitetlarni solishtiring, hujjatlarni tartibga soling, stipendiyalarni toping va tasdiqlangan mentorlar bilan maslahatlashing.', now);
  insertContent.run('contact_email', 'aloqa@edupath.uz (namunaviy aloqa)', now);
  insertContent.run('contact_phone', '+998 71 000 00 00 (namunaviy raqam)', now);
  insertContent.run('contact_address', 'Toshkent shahri, O‘zbekiston (namunaviy manzil)', now);

  // Savol-javoblar
  const insertFaq = db.prepare(`INSERT INTO faqs (question, answer, sort_order) VALUES (?, ?, ?)`);
  insertFaq.run('EduPath qabul yoki grantni kafolatlaydimi?', 'Yo‘q. EduPath abituriyentlarga ma’lumot izlash, hujjatlarni rejalashtirish va mentorlardan maslahat olishda ko‘maklashadi. Qabul va stipendiya qarorlarini faqat tegishli universitet va grant tashkilotlari qabul qiladi.', 1);
  insertFaq.run('Mentor bo‘lish uchun ariza yuborilgach darhol mentorlik qilish mumkinmi?', 'Yo‘q. Xavfsizlik va ishonchlilik uchun har bir mentor arizasi administrator tomonidan tekshiriladi. Tasdiqlanmaguncha mentorlik va foydalanuvchilar bilan yozishish yopiq turadi.', 2);
  insertFaq.run('Universitet talablari va muddatlari qanchalik yangilanadi?', 'Har bir universitet va stipendiya kartasida manba URL va “oxirgi tekshirilgan sana” ko‘rsatilgan. Qabul shartlari o‘zgarishi mumkinligi sababli hujjat topshirishdan oldin rasmiy qabul sahifasini tekshirish tavsiya etiladi.', 3);
  insertFaq.run('Suhbatlar maxfiyligi qanday ta’minlanadi?', 'Har bir foydalanuvchi va mentor faqat o‘ziga tegishli suhbatlarni ko‘ra oladi. Mentor foydalanuvchiga birinchi bo‘lib faqat administrator ruxsat bergan taqdirda yoza oladi.', 4);

  // Namunaviy fikrlar (ochiqchasiga namunaviy deb belgilangan)
  const insertTesti = db.prepare(`INSERT INTO testimonials (author_name, author_role, quote, is_sample, sort_order) VALUES (?, ?, ?, 1, ?)`);
  insertTesti.run('Namunaviy foydalanuvchi — M. R.', 'Abituriyent (Namunaviy fikr)', '“Hujjatlar holatini rejalashtirilgandan yuborildigacha kuzatish va rasmiy havolalarni bir joyda saqlash tayyorgarlikni ancha tartibli qildi.”', 1);
  insertTesti.run('Namunaviy foydalanuvchi — B. T.', 'Magistratura nomzodi (Namunaviy fikr)', '“Tavsiya tizimi nima uchun aynan shu dastur mos kelishini sababi bilan ko‘rsatgani qaror qabul qilishda foydali bo‘ldi.”', 2);
  insertTesti.run('Namunaviy mentor — D. R.', 'Mentor (Namunaviy fikr)', '“Platforma ichidagi suhbatlar faqat tasdiqlangan so‘rovlar orqali ishlashi tartib va xavfsizlikni ta’minlaydi.”', 3);
}

function syncExpandedCatalog(db) {
  const now = '2026-12-03T18:00:00.000Z';
  const checkedDate = '2026-12-03';

  const expandedUnis = [
    {
      slug: 'oxford',
      name: 'University of Oxford',
      short_name: 'Oxford',
      category: 'top1000',
      country: 'Buyuk Britaniya',
      city: 'Oksford',
      description: 'Dunyodagi eng qadimiy va nufuzli tadqiqot universitetlaridan biri. Gumanitar fanlar, matematika, kompyuter fanlari, tibbiyot va huquq yo‘nalishlari bilan mashhur.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Xalqaro talabalar uchun to‘lov dastur va kollejga qarab belgilanadi — rasmiy qabul sahifasidan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Clarendon Fund, Rhodes va fakultet stipendiyalari haqidagi rasmiy shartlar qabul portalida e’lon qilinadi.',
      deadline_info: 'Dastur va bosqichga qarab alohida muddatlar (rasmiy qabul sahifasidan tekshiring).',
      requirements_summary: 'Tan olingan akademik tayyorgarlik, ingliz tili sertifikati (IELTS/TOEFL), test/suhbat talablari — aniq talablar dastur sahifasida.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#4 (QS 2025: =#3)',
      official_url: 'https://www.ox.ac.uk',
      admissions_url: 'https://www.ox.ac.uk/admissions/graduate/international-applicants',
      source_url: 'https://www.ox.ac.uk/admissions/graduate/international-applicants',
      programs: [
        ['Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.ox.ac.uk/admissions/undergraduate'],
        ['Economics and Management', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Ingliz', 'Matematika, Iqtisodiyot', 'https://www.ox.ac.uk/admissions/undergraduate'],
      ],
    },
    {
      slug: 'eth-zurich',
      name: 'ETH Zurich (Swiss Federal Institute of Technology)',
      short_name: 'ETH Zurich',
      category: 'top1000',
      country: 'Shveysariya',
      city: 'Syurix',
      description: 'Yevropaning yetakchi fan, muhandislik va texnologiya universitetlaridan biri.',
      languages: 'Nemis, Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Semestr to‘lovi va xalqaro talabalar stavkalari rasmiy qabul sahifasida ko‘rsatiladi',
      has_scholarship: 1,
      scholarship_summary: 'Excellence Scholarship & Opportunity Programme (ESOP) magistratura nomzodlari uchun rasmiy sahifada e’lon qilinadi.',
      deadline_info: 'Bakalavr va magistratura uchun alohida ariza oynalari — rasmiy sahifadan tekshiring.',
      requirements_summary: 'O‘rta yoki bakalavr diplomi tan olinishi, til talablari (bakalavrda odatda nemis tili, magistraturada ingliz tili) — rasmiy portaldan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '=#7 (QS 2025: =#7)',
      official_url: 'https://ethz.ch',
      admissions_url: 'https://ethz.ch/en/studies/international.html',
      source_url: 'https://ethz.ch/en/studies/international.html',
      programs: [
        ['Computer Science (MSc)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Matematika, Dasturlash, Algoritmlar', 'https://ethz.ch/en/studies/master/application/international-bachelor.html'],
        ['Mechanical Engineering', 'Muhandislik', 'Magistratura', 'Ingliz', 'Fizika, Matematika, Mexanika', 'https://ethz.ch/en/studies/international.html'],
      ],
    },
    {
      slug: 'tu-delft',
      name: 'Delft University of Technology (TU Delft)',
      short_name: 'TU Delft',
      category: 'top1000',
      country: 'Niderlandiya',
      city: 'Delft',
      description: 'Niderlandiyaning muhandislik, arxitektura, aerokosmik texnologiyalar va informatika bo‘yicha yetakchi texnika universiteti.',
      languages: 'Ingliz, Niderland',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Yevropa Ittifoqidan tashqari talabalar uchun yillik kontrakt dasturga qarab belgilanadi — rasmiy sahifadan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Justus & Louise van Effen Excellence Scholarships va NL Scholarship imkoniyatlari rasmiy sahifada keltirilgan.',
      deadline_info: 'Bakalavr (numerus fixus / oddiy) va magistratura uchun muddatlar rasmiy portalda e’lon qilinadi.',
      requirements_summary: 'Tan olingan diplom, ingliz tili sertifikati (IELTS/TOEFL) va fanlar bo‘yicha talablar — tudelft.nl dan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '=#47 (QS 2025: #49)',
      official_url: 'https://www.tudelft.nl',
      admissions_url: 'https://www.tudelft.nl/en/education/admission-and-application',
      source_url: 'https://www.tudelft.nl/en/education/admission-and-application',
      programs: [
        ['Computer Science and Engineering (BSc)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.tudelft.nl/en/education/admission-and-application'],
        ['Aerospace Engineering', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.tudelft.nl/en/education/admission-and-application'],
      ],
    },
    {
      slug: 'polimi',
      name: 'Politecnico di Milano',
      short_name: 'PoliMi',
      category: 'top1000',
      country: 'Italiya',
      city: 'Milan',
      description: 'Italiyaning muhandislik, arxitektura va dizayn sohalariga ixtisoslashgan yetakchi texnika universiteti.',
      languages: 'Ingliz, Italyan',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Xalqaro talabalar uchun to‘lov va imtiyozlar rasmiy qabul sahifasida ko‘rsatiladi',
      has_scholarship: 1,
      scholarship_summary: 'Merit-based stipendiyalar va DSU (Right to Study) dasturlari rasmiy sahifada e’lon qilinadi.',
      deadline_info: 'Qabul bosqichlari (Early Bird / birinchi va ikkinchi chaqiriqlar) polimi.it da e’lon qilinadi.',
      requirements_summary: 'Attestat/bakalavr diplomi, ingliz yoki italyan tili sertifikati, portfel/test (yo‘nalishga qarab).',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#98 (QS 2025: #111)',
      official_url: 'https://www.polimi.it',
      admissions_url: 'https://www.polimi.it/en/international-prospective-students',
      source_url: 'https://www.polimi.it/en/international-prospective-students',
      programs: [
        ['Computer Science and Engineering (MSc)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Informatika, Matematika', 'https://www.polimi.it/en/prospective-students/how-to-apply'],
        ['Mechanical Engineering', 'Muhandislik', 'Magistratura', 'Ingliz', 'Fizika, Matematika', 'https://www.polimi.it/en/prospective-students/how-to-apply'],
      ],
    },
    {
      slug: 'unimelb',
      name: 'University of Melbourne',
      short_name: 'UniMelb',
      category: 'top1000',
      country: 'Avstraliya',
      city: 'Melburn',
      description: 'Avstraliyaning yetakchi tadqiqot universitetlaridan biri (Group of Eight a’zosi). Biznes, IT, tibbiyot va muhandislik yo‘nalishlariga ega.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada kursga qarab belgilanadi — rasmiy qabul sahifasidan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Melbourne International Undergraduate Scholarship va Graduate Research Scholarships rasmiy portalda keltirilgan.',
      deadline_info: 'Semester 1 va Semester 2 uchun alohida muddatlar — study.unimelb.edu.au dan tekshiring.',
      requirements_summary: 'Akademik ko‘rsatkichlar, ingliz tili talabi (IELTS/TOEFL/PTE) va prerekvizit fanlar — rasmiy sahifada.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#19 (QS 2025: #13)',
      official_url: 'https://www.unimelb.edu.au',
      admissions_url: 'https://study.unimelb.edu.au/how-to-apply/international-applications',
      source_url: 'https://study.unimelb.edu.au/how-to-apply/international-applications',
      programs: [
        ['Bachelor of Science (Computing & Software Systems)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Ingliz tili', 'https://study.unimelb.edu.au/how-to-apply/international-applications'],
        ['Bachelor of Commerce', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Ingliz', 'Matematika, Ingliz tili', 'https://study.unimelb.edu.au/how-to-apply/international-applications'],
      ],
    },
    {
      slug: 'unsw-sydney',
      name: 'UNSW Sydney (University of New South Wales)',
      short_name: 'UNSW',
      category: 'top1000',
      country: 'Avstraliya',
      city: 'Sidney',
      description: 'Muhandislik, texnologiya, moliya va huquq yo‘nalishlari bilan tanilgan Avstraliyaning yetakchi tadqiqot universiteti.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada dasturga qarab belgilanadi — unsw.edu.au dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'UNSW International Scholarships haqidagi ma’lumotlar rasmiy stipendiya va qabul sahifalarida berilgan.',
      deadline_info: 'Uch trimestr tizimi (Term 1, 2, 3) bo‘yicha rasmiy muddatlarni tekshiring.',
      requirements_summary: 'Tan olingan akademik natijalar va ingliz tili sertifikati (IELTS/TOEFL) — rasmiy portaldan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#20 (QS 2025: #19)',
      official_url: 'https://www.unsw.edu.au',
      admissions_url: 'https://www.unsw.edu.au/study/international/how-to-apply',
      source_url: 'https://www.unsw.edu.au/study/international/how-to-apply',
      programs: [
        ['Bachelor of Engineering (Honours)', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.unsw.edu.au/study/international/how-to-apply'],
        ['Bachelor of Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.unsw.edu.au/study/international/how-to-apply'],
      ],
    },
    {
      slug: 'usyd',
      name: 'University of Sydney',
      short_name: 'USYD',
      category: 'top1000',
      country: 'Avstraliya',
      city: 'Sidney',
      description: 'Avstraliyaning eng qadimiy universitetlaridan biri bo‘lib, tibbiyot, muhandislik, biznes va gumanitar fanlar bo‘yicha dasturlarni taklif etadi.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada kursga qarab belgilanadi — sydney.edu.au dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Sydney Scholars India/International va Vice-Chancellor International Scholarships rasmiy saytda e’lon qilinadi.',
      deadline_info: 'Semester 1 va Semester 2 muddatlari rasmiy sahifada ko‘rsatiladi.',
      requirements_summary: 'O‘rta/bakalavr ta’limi va ingliz tili sertifikati — sydney.edu.au dan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#25 (QS 2025: #18)',
      official_url: 'https://www.sydney.edu.au',
      admissions_url: 'https://www.sydney.edu.au/study/how-to-apply/international-student-applications.html',
      source_url: 'https://www.sydney.edu.au/study/how-to-apply/international-student-applications.html',
      programs: [
        ['Bachelor of Advanced Computing', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.sydney.edu.au/study/how-to-apply/international-student-applications.html'],
        ['Master of Commerce', 'Biznes boshqaruvi', 'Magistratura', 'Ingliz', 'Iqtisodiyot, Ingliz tili', 'https://www.sydney.edu.au/study/how-to-apply/international-student-applications.html'],
      ],
    },
    {
      slug: 'anu',
      name: 'Australian National University (ANU)',
      short_name: 'ANU',
      category: 'top1000',
      country: 'Avstraliya',
      city: 'Kanberra',
      description: 'Avstraliya poytaxtida joylashgan milliy tadqiqot universiteti. Siyosatshunoslik, xalqaro munosabatlar, fizika va informatika bo‘yicha kuchli.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada dasturga qarab belgilanadi — anu.edu.au dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'ANU Chancellor’s International Scholarship va tadqiqot grantlari rasmiy portalda ko‘rsatilgan.',
      deadline_info: 'Qabul bosqichlari va muddatlar anu.edu.au da yangilanadi.',
      requirements_summary: 'Akademik talablar va ingliz tili sertifikati — rasmiy sahifadan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#32 (QS 2025: #30)',
      official_url: 'https://www.anu.edu.au',
      admissions_url: 'https://www.anu.edu.au/study/apply/international-undergraduate-postgraduate',
      source_url: 'https://www.anu.edu.au/study/apply/international-undergraduate-postgraduate',
      programs: [
        ['Bachelor of International Relations', 'Diplomatiya va Huquq', 'Bakalavr', 'Ingliz', 'Tarix, Ingliz tili', 'https://www.anu.edu.au/study/apply/international-undergraduate-postgraduate'],
        ['Master of Computing', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Matematika, Dasturlash', 'https://www.anu.edu.au/study/apply/international-undergraduate-postgraduate'],
      ],
    },
    {
      slug: 'snu',
      name: 'Seoul National University (SNU)',
      short_name: 'SNU',
      category: 'top1000',
      country: 'Janubiy Koreya',
      city: 'Seul',
      description: 'Janubiy Koreyaning eng nufuzli milliy universiteti. Muhandislik, tabiiy fanlar, biznes va xalqaro tadqiqotlar bo‘yicha yetakchi.',
      languages: 'Koreys, Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Kontrakt miqdori kollej va darajaga qarab farqlanadi — rasmiy qabul sahifasidan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'GKS (Global Korea Scholarship), SNU Global Scholarship va kollej grantlari rasmiy portalda ko‘rsatilgan.',
      deadline_info: 'Bahorgi (Spring) va kuzgi (Fall) qabul muddatlari en.snu.ac.kr da e’lon qilinadi.',
      requirements_summary: 'Attestat/diplom, til sertifikati (TOPIK yoki IELTS/TOEFL), tavsiyanomalar va esselar — rasmiy yo‘riqnomada.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#38 (QS 2025: #31)',
      official_url: 'https://en.snu.ac.kr',
      admissions_url: 'https://en.snu.ac.kr/apply/info',
      source_url: 'https://en.snu.ac.kr/apply/info',
      programs: [
        ['Computer Science and Engineering', 'IT va Kompyuter fanlari', 'Bakalavr', 'Koreys / Ingliz', 'Matematika, Informatika', 'https://en.snu.ac.kr/apply/info'],
        ['International Studies (GSIS)', 'Diplomatiya va Huquq', 'Magistratura', 'Ingliz', 'Iqtisodiyot, Xalqaro munosabatlar', 'https://en.snu.ac.kr/apply/info'],
      ],
    },
    {
      slug: 'yonsei',
      name: 'Yonsei University',
      short_name: 'Yonsei',
      category: 'top1000',
      country: 'Janubiy Koreya',
      city: 'Seul',
      description: 'Janubiy Koreyaning yetakchi xususiy tadqiqot universitetlaridan biri (SKY uchligidan). Underwood International College ingliz tilidagi dasturlarni taklif etadi.',
      languages: 'Ingliz, Koreys',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Fakultet va dasturga qarab farqlanadi — admission.yonsei.ac.kr dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Yonsei International Admissions stipendiyalari va GKS imkoniyatlari rasmiy portalda keltirilgan.',
      deadline_info: 'Bahor va kuzgi qabul sanalari admission.yonsei.ac.kr da e’lon qilinadi.',
      requirements_summary: 'Akademik transkriptlar, til sertifikati (IELTS/TOEFL yoki TOPIK), shaxsiy bayonot va tavsiyanomalar.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#50 (QS 2025: #56)',
      official_url: 'https://www.yonsei.ac.kr',
      admissions_url: 'https://admission.yonsei.ac.kr',
      source_url: 'https://admission.yonsei.ac.kr',
      programs: [
        ['Underwood International College (Economics / International Studies)', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Ingliz', 'Ingliz tili, Iqtisodiyot', 'https://admission.yonsei.ac.kr'],
        ['Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Koreys / Ingliz', 'Matematika, Informatika', 'https://admission.yonsei.ac.kr'],
      ],
    },
    {
      slug: 'korea-univ',
      name: 'Korea University',
      short_name: 'KU',
      category: 'top1000',
      country: 'Janubiy Koreya',
      city: 'Seul',
      description: 'Janubiy Koreyadagi yirik tadqiqot universitetlaridan biri. Biznes, xalqaro munosabatlar, huquq va muhandislik bo‘yicha kuchli.',
      languages: 'Koreys, Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada dasturga qarab belgilanadi — oia.korea.ac.kr dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Global Leader Scholarship va GKS dasturlari haqidagi shartlar rasmiy sahifada berilgan.',
      deadline_info: 'Bahor va kuzgi semestrlar uchun alohida muddatlar — rasmiy portaldan tekshiring.',
      requirements_summary: 'Akademik hujjatlar, til sertifikati (TOPIK yoki IELTS/TOEFL) — rasmiy yo‘riqnomadan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#61 (QS 2025: #67)',
      official_url: 'https://www.korea.edu',
      admissions_url: 'https://oia.korea.ac.kr',
      source_url: 'https://oia.korea.ac.kr',
      programs: [
        ['Business Administration', 'Biznes boshqaruvi', 'Bakalavr', 'Ingliz / Koreys', 'Matematika, Ingliz tili', 'https://oia.korea.ac.kr'],
        ['International Studies', 'Diplomatiya va Huquq', 'Bakalavr', 'Ingliz', 'Tarix, Ingliz tili', 'https://oia.korea.ac.kr'],
      ],
    },
    {
      slug: 'kfupm',
      name: 'King Fahd University of Petroleum & Minerals (KFUPM)',
      short_name: 'KFUPM',
      category: 'top1000',
      country: 'Saudiya Arabistoni',
      city: 'Zahron (Dhahran)',
      description: 'Yaqin Sharqdagi muhandislik, energetika, informatika va tabiiy fanlar bo‘yicha yetakchi universitet.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'To‘lov va xalqaro grant/stipendiya shartlari rasmiy qabul sahifasida e’lon qilinadi',
      has_scholarship: 1,
      scholarship_summary: 'Xalqaro talabalar (ayniqsa magistratura/PhD va iqtidorli bakalavr nomzodlari) uchun to‘liq yoki qisman stipendiyalar rasmiy saytda keltirilgan.',
      deadline_info: 'Qabul oynalari rasmiy kfupm.edu.sa portalida e’lon qilinadi.',
      requirements_summary: 'Yuqori akademik natijalar, SAT/GRE (dasturga qarab) va ingliz tili sertifikati — rasmiy sahifadan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#67 (QS 2025: #101)',
      official_url: 'https://www.kfupm.edu.sa',
      admissions_url: 'https://www.kfupm.edu.sa/study/international-students',
      source_url: 'https://www.kfupm.edu.sa/study/international-students',
      programs: [
        ['Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Fizika, Informatika', 'https://www.kfupm.edu.sa/study/international-students'],
        ['Petroleum & Chemical Engineering', 'Muhandislik', 'Magistratura', 'Ingliz', 'Kimyo, Fizika, Matematika', 'https://www.kfupm.edu.sa/study/international-students'],
      ],
    },
    {
      slug: 'ksu',
      name: 'King Saud University (KSU)',
      short_name: 'KSU',
      category: 'top1000',
      country: 'Saudiya Arabistoni',
      city: 'Ar-Riyod',
      description: 'Saudiya Arabistonining yirik davlat tadqiqot universiteti. Tibbiyot, muhandislik, fanlar va biznes yo‘nalishlarini o‘z ichiga oladi.',
      languages: 'Arab, Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada ma’lumot dastur va Study in Saudi portali orqali belgilanadi — rasmiy sahifadan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Saudiya Arabistonining Study in Saudi yagona portali va KSU stipendiyalari haqidagi shartlar rasmiy sahifada.',
      deadline_info: 'Study in Saudi va KSU qabul taqvimiga muvofiq — rasmiy sahifadan tekshiring.',
      requirements_summary: 'Attestat/diplom, tibbiy va akademik talablar (ba’zi dasturlar uchun til sertifikati) — rasmiy portalda.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#143 (QS 2025: #203)',
      official_url: 'https://ksu.edu.sa',
      admissions_url: 'https://portal.ksu.edu.sa/en/node/1429',
      source_url: 'https://portal.ksu.edu.sa/en/node/1429',
      programs: [
        ['Engineering Programs', 'Muhandislik', 'Bakalavr', 'Ingliz / Arab', 'Matematika, Fizika', 'https://portal.ksu.edu.sa/en/node/1429'],
        ['Computer & Information Sciences', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Informatika, Matematika', 'https://portal.ksu.edu.sa/en/node/1429'],
      ],
    },
    {
      slug: 'kau',
      name: 'King Abdulaziz University (KAU)',
      short_name: 'KAU',
      category: 'top1000',
      country: 'Saudiya Arabistoni',
      city: 'Jidda',
      description: 'Saudiya Arabistonining Jidda shahridagi yirik davlat universiteti; muhandislik, tibbiyot, iqtisodiyot va islomiy fanlar bo‘yicha dasturlarga ega.',
      languages: 'Arab, Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Rasmiy manbada dastur va stipendiya turiga qarab ko‘rsatiladi — kau.edu.sa dan tekshiring',
      has_scholarship: 1,
      scholarship_summary: 'Xalqaro talabalar uchun tashqi/ichki stipendiya dasturlari kau.edu.sa va Study in Saudi da e’lon qilinadi.',
      deadline_info: 'Rasmiy manbada muddatlar har yili yangilanadi — qabul portalidan tekshiring.',
      requirements_summary: 'O‘rta/bakalavr ta’limi hujjatlari, tavsiyalar va til talablari — kau.edu.sa da keltirilgan.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2025,
      ranking_tier: 'Top-250 (aniq joriy o‘rinni QS/rasmiy sahifadan tekshiring)',
      official_url: 'https://www.kau.edu.sa',
      admissions_url: 'https://kau.edu.sa/Pages-International-Admission.aspx',
      source_url: 'https://kau.edu.sa/Pages-International-Admission.aspx',
      programs: [
        ['Computer Science & IT', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz / Arab', 'Matematika, Informatika', 'https://kau.edu.sa/Pages-International-Admission.aspx'],
        ['Economics & Administration', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Arab / Ingliz', 'Matematika, Iqtisodiyot', 'https://kau.edu.sa/Pages-International-Admission.aspx'],
      ],
    },
    {
      slug: 'mit',
      name: 'Massachusetts Institute of Technology (MIT)',
      short_name: 'MIT',
      category: 'top1000',
      country: 'AQSh',
      city: 'Kembrij (Massachusets)',
      description: 'Muhandislik, kompyuter fanlari, sun’iy intellekt, fizika va iqtisodiyot bo‘yicha dunyoning yetakchi tadqiqot universiteti.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Yillik to‘lov va oila daromadiga asoslangan moliyaviy yordam (need-blind) rasmiy sahifada ko‘rsatiladi',
      has_scholarship: 1,
      scholarship_summary: 'MIT xalqaro bakalavr talabalari uchun ham need-based moliyaviy yordam siyosatini yuritadi (mitadmissions.org dan tekshiring).',
      deadline_info: 'Early Action va Regular Action muddatlari mitadmissions.org da e’lon qilinadi.',
      requirements_summary: 'Akademik transkriptlar, standartlashtirilgan testlar (SAT/ACT), ingliz tili va tavsiyanomalar — rasmiy sahifada.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#1 (QS 2025: #1)',
      official_url: 'https://www.mit.edu',
      admissions_url: 'https://mitadmissions.org/apply/prep/international/',
      source_url: 'https://mitadmissions.org/apply/prep/international/',
      programs: [
        ['Electrical Engineering and Computer Science (EECS)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Fizika, Informatika', 'https://mitadmissions.org/apply/prep/international/'],
        ['Mechanical Engineering', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Fizika, Matematika', 'https://mitadmissions.org/apply/prep/international/'],
      ],
    },
    {
      slug: 'stanford',
      name: 'Stanford University',
      short_name: 'Stanford',
      category: 'top1000',
      country: 'AQSh',
      city: 'Stenford (Kaliforniya)',
      description: 'Silikon vodiysi markazida joylashgan dunyoning yetakchi tadqiqot universitetlaridan biri. Texnologiya, biznes, tibbiyot va huquq sohalarida mashhur.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Yillik to‘lov va moliyaviy yordam shartlari admission.stanford.edu da keltirilgan',
      has_scholarship: 1,
      scholarship_summary: 'Magistratura/PhD uchun Knight-Hennessy Scholars hamda bakalavr uchun moliyaviy yordam dasturlari mavjud.',
      deadline_info: 'Restrictive Early Action va Regular Decision muddatlari rasmiy portalda e’lon qilinadi.',
      requirements_summary: 'Akademik ko‘rsatkichlar, esselar, tavsiyanomalar va xalqaro talablar — admission.stanford.edu dan tekshiring.',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#6 (QS 2025: #6)',
      official_url: 'https://www.stanford.edu',
      admissions_url: 'https://admission.stanford.edu/apply/international/',
      source_url: 'https://admission.stanford.edu/apply/international/',
      programs: [
        ['Computer Science', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://admission.stanford.edu/apply/international/'],
        ['Management Science & Engineering', 'Biznes boshqaruvi', 'Magistratura', 'Ingliz', 'Matematika, Iqtisodiyot', 'https://admission.stanford.edu/apply/international/'],
      ],
    },
    {
      slug: 'uc-berkeley',
      name: 'University of California, Berkeley (UC Berkeley)',
      short_name: 'UC Berkeley',
      category: 'top1000',
      country: 'AQSh',
      city: 'Berkli (Kaliforniya)',
      description: 'AQShning eng nufuzli davlat tadqiqot universiteti. Data Science, kompyuter fanlari, iqtisodiyot va muhandislik yo‘nalishlari bilan tanilgan.',
      languages: 'Ingliz',
      tuition_min_usd: 0,
      tuition_max_usd: 0,
      tuition_display: 'Kaliforniya shtatidan tashqari va xalqaro talabalar uchun to‘lov rasmiy sahifada ko‘rsatiladi',
      has_scholarship: 1,
      scholarship_summary: 'Xalqaro bakalavrlar uchun davlat moliyaviy yordami cheklangan; cheklangan merit stipendiyalar va magistratura grantlari rasmiy sahifada.',
      deadline_info: 'UC umumiy ariza oynasi (odatda kuzda) — admissions.berkeley.edu dan tekshiring.',
      requirements_summary: 'A-G kurs talablari ekvivalenti, GPA, Personal Insight Questions va ingliz tili sertifikati (IELTS/TOEFL).',
      ranking_name: 'QS World University Rankings',
      ranking_year: 2026,
      ranking_tier: '#17 (QS 2025: #12)',
      official_url: 'https://www.berkeley.edu',
      admissions_url: 'https://admissions.berkeley.edu/apply-to-berkeley/international-students/',
      source_url: 'https://admissions.berkeley.edu/apply-to-berkeley/international-students/',
      programs: [
        ['Electrical Engineering & Computer Sciences (EECS)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Fizika, Informatika', 'https://admissions.berkeley.edu/apply-to-berkeley/international-students/'],
        ['Data Science / Economics', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Ingliz', 'Matematika, Statistika', 'https://admissions.berkeley.edu/apply-to-berkeley/international-students/'],
      ],
    },
  ];

  const checkExists = db.prepare('SELECT id FROM universities WHERE slug = ?');
  const insertUni = db.prepare(`
    INSERT INTO universities (
      slug, name, short_name, category, country, city, description, languages,
      tuition_min_usd, tuition_max_usd, tuition_display, has_scholarship, scholarship_summary,
      deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
      official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo, image_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)
  `);
  const insertProg = db.prepare(`
    INSERT INTO programs (
      university_id, name, field, degree_level, language, tuition_display, tuition_usd,
      has_scholarship, min_ielts, min_gpa, subjects, requirements, deadline_info,
      official_url, source_url, last_checked_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, NULL, NULL, ?, ?, ?, ?, ?, ?, 0)
  `);

  for (const u of expandedUnis) {
    if (checkExists.get(u.slug)) continue;
    const uniId = insertUni.run(
      u.slug, u.name, u.short_name, u.category, u.country, u.city, u.description, u.languages,
      u.tuition_min_usd, u.tuition_max_usd, u.tuition_display, u.has_scholarship, u.scholarship_summary,
      u.deadline_info, u.requirements_summary, u.ranking_name, u.ranking_year, u.ranking_tier,
      u.official_url, u.admissions_url, u.source_url, checkedDate, '/assets/images/uni-top1000.svg', now, now
    ).lastInsertRowid;

    for (const [pName, pField, pDeg, pLang, pSubj, pUrl] of u.programs) {
      insertProg.run(
        uniId,
        pName,
        pField,
        pDeg,
        pLang,
        'Rasmiy manbada dasturga qarab ko‘rsatiladi — rasmiy sahifadan tekshiring',
        pSubj,
        'Rasmiy qabul talablari va til ballari universitetning rasmiy sahifasida ko‘rsatilgan',
        u.deadline_info,
        pUrl,
        pUrl,
        checkedDate
      );
    }
  }
}

function syncTenDiversifiedUniversities(db) {
  const now = '2026-12-03T19:00:00.000Z';
  const checkedDate = '2026-12-03';

  const newTen = [
    {
      slug: 'psl-paris',
      name: 'Université PSL (Paris Sciences & Lettres)',
      short_name: 'PSL',
      category: 'top1000',
      country: 'Fransiya',
      city: 'Parij',
      description: 'Fransiyaning yetakchi tadqiqot universitetlaridan biri bo‘lib, matematika, fizika, sun’iy intellekt, iqtisodiyot va gumanitar fanlar bo‘yicha kuchli dasturlarga ega.',
      languages: 'Fransuz, Ingliz',
      tuition_display: 'Rasmiy manbada ma’lumot topilmadi (dastur va darajaga qarab farqlanadi) — rasmiy qabul sahifasidan tekshiring',
      scholarship_summary: 'PSL stipendiyalari va Eiffel Excellence Scholarship imkoniyatlari haqida rasmiy qabul sahifasida ma’lumot beriladi.',
      deadline_info: 'Rasmiy manbada ma’lumot topilmadi (dasturga qarab farqlanadi) — rasmiy qabul sahifasidan tekshiring',
      requirements_summary: 'Akademik diplom/transkript, til sertifikati (fransuz yoki ingliz tili) va motivatsion hujjatlar — aniq talablar rasmiy sahifada.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#28 (QS 2025: #24)',
      official_url: 'https://psl.eu',
      admissions_url: 'https://psl.eu/en/education/international-students',
      source_url: 'https://psl.eu/en/education/international-students',
      programs: [
        ['Computer Science & AI (Master)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Matematika, Informatika', 'https://psl.eu/en/education/international-students'],
        ['Economics & Quantitative Finance', 'Iqtisodiyot va Moliya', 'Magistratura', 'Ingliz / Fransuz', 'Matematika, Iqtisodiyot', 'https://psl.eu/en/education/international-students'],
      ],
    },
    {
      slug: 'ku-leuven',
      name: 'KU Leuven (Katholieke Universiteit Leuven)',
      short_name: 'KU Leuven',
      category: 'top1000',
      country: 'Belgiya',
      city: 'Lyoven (Leuven)',
      description: 'Belgiyadagi eng nufuzli tadqiqot universiteti. Muhandislik, informatika, biotexnologiya, huquq va iqtisodiyot sohalarida ingliz tilidagi ko‘plab dasturlarni taklif etadi.',
      languages: 'Niderland, Ingliz',
      tuition_display: 'Rasmiy manbada dasturga qarab belgilanadi — kuleuven.be/english/apply sahifasidan tekshiring',
      scholarship_summary: 'Master Mind Scholarships va KU Leuven Science@Leuven stipendiyalari rasmiy sahifada e’lon qilinadi.',
      deadline_info: 'Xalqaro abituriyentlar uchun muddatlar dasturga qarab belgilanadi — rasmiy qabul sahifasidan tekshiring.',
      requirements_summary: 'Akademik transkriptlar, til sertifikati (IELTS/TOEFL — aniq ball dastur sahifasida), tavsiyalar va motivatsion xat.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#60 (QS 2025: #63)',
      official_url: 'https://www.kuleuven.be',
      admissions_url: 'https://www.kuleuven.be/english/apply',
      source_url: 'https://www.kuleuven.be/english/apply',
      programs: [
        ['Engineering Technology (Bachelor)', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.kuleuven.be/english/apply'],
        ['Artificial Intelligence (Master)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Informatika, Matematika', 'https://www.kuleuven.be/english/apply'],
      ],
    },
    {
      slug: 'kth-stockholm',
      name: 'KTH Royal Institute of Technology',
      short_name: 'KTH',
      category: 'top1000',
      country: 'Shvetsiya',
      city: 'Stokgolm',
      description: 'Skandinaviyadagi yetakchi texnika va muhandislik universitetlaridan biri. Informatika, barqaror energetika, arxitektura va mashinasozlik bo‘yicha kuchli.',
      languages: 'Ingliz, Shved',
      tuition_display: 'Yevropa Ittifoqidan tashqari talabalar uchun to‘lov dasturga qarab belgilanadi — rasmiy qabul sahifasidan tekshiring',
      scholarship_summary: 'KTH Scholarship va Swedish Institute (SI) stipendiyalari haqida rasmiy portalda ma’lumot beriladi.',
      deadline_info: 'Universityadmissions.se / KTH taqvimi bo‘yicha muddatlarni rasmiy sahifadan tekshiring.',
      requirements_summary: 'Bakalavr/o‘rta ta’lim hujjati, ingliz tili sertifikati (IELTS/TOEFL) va prerekvizit fanlar — aniq talablar dastur sahifasida.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#78 (QS 2025: #74)',
      official_url: 'https://www.kth.se',
      admissions_url: 'https://www.kth.se/en/studies/master/general/how-to-apply-1.68487',
      source_url: 'https://www.kth.se/en/studies/master/general/how-to-apply-1.68487',
      programs: [
        ['Information and Communication Technology (BSc)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.kth.se/en/studies/master/general/how-to-apply-1.68487'],
        ['Machine Learning (MSc)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Matematika, Dasturlash', 'https://www.kth.se/en/studies/master/general/how-to-apply-1.68487'],
      ],
    },
    {
      slug: 'copenhagen',
      name: 'University of Copenhagen',
      short_name: 'UCPH',
      category: 'top1000',
      country: 'Daniya',
      city: 'Kopengagen',
      description: 'Daniyaning eng yirik va qadimiy tadqiqot universiteti. Tabiiy fanlar, informatika, tibbiyot va ijtimoiy fanlar bo‘yicha xalqaro dasturlarga ega.',
      languages: 'Dan, Ingliz',
      tuition_display: 'Rasmiy manbada dasturga qarab ko‘rsatiladi — studies.ku.dk/masters/ sahifasidan tekshiring',
      scholarship_summary: 'Danish Government Scholarships (cheklangan o‘rinlar) haqidagi ma’lumotlar rasmiy sahifada e’lon qilinadi.',
      deadline_info: 'Kuzgi qabul uchun ariza muddatlari rasmiy sahifada ko‘rsatiladi.',
      requirements_summary: 'Tegishli bakalavr diplomi, ECTS kredit talablari va ingliz tili sertifikati — rasmiy sahifadan tekshiring.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#101 (QS 2025: #100)',
      official_url: 'https://www.ku.dk',
      admissions_url: 'https://studies.ku.dk/masters/',
      source_url: 'https://studies.ku.dk/masters/',
      programs: [
        ['Computer Science (MSc)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Informatika, Matematika', 'https://studies.ku.dk/masters/'],
        ['Economics (MSc)', 'Iqtisodiyot va Moliya', 'Magistratura', 'Ingliz', 'Iqtisodiyot, Statistika', 'https://studies.ku.dk/masters/'],
      ],
    },
    {
      slug: 'helsinki',
      name: 'University of Helsinki',
      short_name: 'UH',
      category: 'top1000',
      country: 'Finlandiya',
      city: 'Xelsinki',
      description: 'Finlandiyaning eng yirik va nufuzli tadqiqot universiteti. Data Science, ekologiya, ta’lim, huquq va biotexnologiya yo‘nalishlari bilan mashhur.',
      languages: 'Fin, Shved, Ingliz',
      tuition_display: 'Yevropa Ittifoqidan tashqari talabalar uchun to‘lov dasturga qarab belgilanadi — helsinki.fi dan tekshiring',
      scholarship_summary: 'University of Helsinki Scholarship Programme (to‘lovdan ozod qilish / grant) rasmiy sahifada keltirilgan.',
      deadline_info: 'Studyinfo.fi va universitet qabul taqvimi asosida — rasmiy sahifadan tekshiring.',
      requirements_summary: 'Akademik diplom, ingliz tili sertifikati va dasturga xos talablar — rasmiy sahifadan tekshiring.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#116 (QS 2025: #117)',
      official_url: 'https://www.helsinki.fi',
      admissions_url: 'https://www.helsinki.fi/en/admissions-and-education',
      source_url: 'https://www.helsinki.fi/en/admissions-and-education',
      programs: [
        ['Data Science (Master)', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz', 'Matematika, Statistika, Dasturlash', 'https://www.helsinki.fi/en/admissions-and-education'],
        ['International Business Law', 'Diplomatiya va Huquq', 'Magistratura', 'Ingliz', 'Huquqshunoslik, Ingliz tili', 'https://www.helsinki.fi/en/admissions-and-education'],
      ],
    },
    {
      slug: 'vienna',
      name: 'University of Vienna',
      short_name: 'UniVie',
      category: 'top1000',
      country: 'Avstriya',
      city: 'Vena',
      description: 'Markaziy Yevropaning eng yirik va qadimiy universitetlaridan biri. Gumanitar fanlar, iqtisodiyot, informatika va xalqaro huquq yo‘nalishlarini qamrab oladi.',
      languages: 'Nemis, Ingliz',
      tuition_display: 'Semestr to‘lovi fuqarolik va dasturga qarab belgilanadi — studieren.univie.ac.at dan tekshiring',
      scholarship_summary: 'OeAD (Avstriya) va universitet ichki grantlari haqida rasmiy qabul portalida ma’lumot beriladi.',
      deadline_info: 'Qishki va yozgi semestrlar uchun ariza muddatlari rasmiy portalda ko‘rsatilgan.',
      requirements_summary: 'O‘rta/bakalavr ta’limi tan olinishi, til talabi (nemis yoki ingliz — dasturga qarab) va zarur hollarda kirish imtihoni.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#140 (QS 2025: #152)',
      official_url: 'https://www.univie.ac.at',
      admissions_url: 'https://studieren.univie.ac.at/en/application-and-admission',
      source_url: 'https://studieren.univie.ac.at/en/application-and-admission',
      programs: [
        ['Business Analytics / Economics (Master)', 'Iqtisodiyot va Moliya', 'Magistratura', 'Ingliz', 'Matematika, Iqtisodiyot', 'https://studieren.univie.ac.at/en/application-and-admission'],
        ['Computer Science', 'IT va Kompyuter fanlari', 'Magistratura', 'Ingliz / Nemis', 'Informatika, Matematika', 'https://studieren.univie.ac.at/en/application-and-admission'],
      ],
    },
    {
      slug: 'barcelona',
      name: 'University of Barcelona (Universitat de Barcelona)',
      short_name: 'UB',
      category: 'top1000',
      country: 'Ispaniya',
      city: 'Barselona',
      description: 'Ispaniyaning yetakchi davlat tadqiqot universiteti. Tibbiyot, biologiya, iqtisodiyot, filologiya va ma’lumotlar ilmi sohalarida dasturlarga ega.',
      languages: 'Ispan, Katalan, Ingliz',
      tuition_display: 'Rasmiy manbada kredit va dastur turiga qarab ko‘rsatiladi — web.ub.edu dan tekshiring',
      scholarship_summary: 'UB stipendiyalari va Ispaniya hukumat grantlari haqidagi rasmiy ma’lumotlar qabul sahifasida keltirilgan.',
      deadline_info: 'Rasmiy manbada ma’lumot topilmadi (fakultet va darajaga qarab farqlanadi) — rasmiy qabul sahifasidan tekshiring.',
      requirements_summary: 'UNEDasiss / diplom ekvivalentligi, til talablari va fakultet mezonlari — rasmiy sahifada.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#160 (QS 2025: #165)',
      official_url: 'https://web.ub.edu',
      admissions_url: 'https://web.ub.edu/en/web/estudis/en-international-students',
      source_url: 'https://web.ub.edu/en/web/estudis/en-international-students',
      programs: [
        ['Biomedicine / Biotechnology', 'Tibbiyot va Biotexnologiya', 'Magistratura', 'Ingliz / Ispan', 'Biologiya, Kimyo', 'https://web.ub.edu/en/web/estudis/en-international-students'],
        ['International Business', 'Biznes boshqaruvi', 'Bakalavr', 'Ingliz', 'Matematika, Iqtisodiyot', 'https://web.ub.edu/en/web/estudis/en-international-students'],
      ],
    },
    {
      slug: 'ntu-singapore',
      name: 'Nanyang Technological University (NTU)',
      short_name: 'NTU',
      category: 'top1000',
      country: 'Singapur',
      city: 'Singapur',
      description: 'Osiyo va jahonning yetakchi texnologiya va tadqiqot universitetlaridan biri. Sun’iy intellekt, muhandislik, biznes va tabiiy fanlar bo‘yicha mashhur.',
      languages: 'Ingliz',
      tuition_display: 'MOE Tuition Grant va dastur turiga qarab belgilanadi — ntu.edu.sg/admissions sahifasidan tekshiring',
      scholarship_summary: 'Nanyang Scholarship, NTU Science and Engineering Undergraduate Scholarship va tadqiqot stipendiyalari rasmiy portalda.',
      deadline_info: 'Xalqaro abituriyentlar uchun taqdim etilgan imtihon turiga qarab muddatlar ntu.edu.sg/admissions da e’lon qilinadi.',
      requirements_summary: 'Akademik transkriptlar, ingliz tili sertifikati (IELTS/TOEFL) va zaruratda suhbat — rasmiy sahifada.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#12–#15 (QS 2025: #15)',
      official_url: 'https://www.ntu.edu.sg',
      admissions_url: 'https://www.ntu.edu.sg/admissions',
      source_url: 'https://www.ntu.edu.sg/admissions',
      programs: [
        ['Computer Science / Data Science & AI', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.ntu.edu.sg/admissions'],
        ['Electrical and Electronic Engineering', 'Muhandislik', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.ntu.edu.sg/admissions'],
      ],
    },
    {
      slug: 'uts-sydney',
      name: 'University of Technology Sydney (UTS)',
      short_name: 'UTS',
      category: 'top1000',
      country: 'Avstraliya',
      city: 'Sidney',
      description: 'Sidney markazida joylashgan zamonaviy texnologiya universiteti. Amaliy IT, muhandislik, dizayn va biznes dasturlari bilan tanilgan.',
      languages: 'Ingliz',
      tuition_display: 'Rasmiy manbada kurs va kredit soatiga qarab ko‘rsatiladi — uts.edu.au dan tekshiring',
      scholarship_summary: 'UTS International Academic Excellence va Undergraduate/Postgraduate stipendiyalari rasmiy sahifada berilgan.',
      deadline_info: 'Autumn va Spring semestrlari uchun ariza muddatlari rasmiy qabul sahifasida ko‘rsatiladi.',
      requirements_summary: 'Tan olingan o‘rta/bakalavr ta’limi va ingliz tili sertifikati (IELTS/TOEFL/PTE) — uts.edu.au dan tekshiring.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#96 (QS 2025: #88–#96)',
      official_url: 'https://www.uts.edu.au',
      admissions_url: 'https://www.uts.edu.au/study/international/how-apply',
      source_url: 'https://www.uts.edu.au/study/international/how-apply',
      programs: [
        ['Bachelor of Computing Science (Honours)', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Informatika', 'https://www.uts.edu.au/study/international/how-apply'],
        ['Master of Business Administration / Analytics', 'Biznes boshqaruvi', 'Magistratura', 'Ingliz', 'Iqtisodiyot, Ingliz tili', 'https://www.uts.edu.au/study/international/how-apply'],
      ],
    },
    {
      slug: 'koc-istanbul',
      name: 'Koç University',
      short_name: 'Koç',
      category: 'top1000',
      country: 'Turkiya',
      city: 'Istanbul',
      description: 'Istanbuldagi yetakchi xalqaro tadqiqot universiteti. Muhandislik, tibbiyot, huquq, iqtisodiyot va xalqaro munosabatlar bo‘yicha ingliz tilida ta’lim beradi.',
      languages: 'Ingliz',
      tuition_display: 'Xalqaro talabalar uchun yillik to‘lov va grant foizlari ku.edu.tr qabul sahifasida e’lon qilinadi',
      scholarship_summary: 'Koç University Merit-Based Scholarships (25%–100% chegirma) hamda Türkiye Bursları imkoniyati rasmiy sahifada.',
      deadline_info: 'Erta va asosiy qabul muddatlari ku.edu.tr/en/admissions/international-students/ da e’lon qilinadi.',
      requirements_summary: 'Attestat, SAT/ACT yoki milliy imtihon, ingliz tili sertifikati (TOEFL/IELTS — aniq talab rasmiy sahifada), esselar va tavsiyanoma.',
      ranking_name: 'QS World University Rankings (QS Quacquarelli Symonds)',
      ranking_year: 2026,
      ranking_tier: '#323 (QS 2025: #401)',
      official_url: 'https://www.ku.edu.tr',
      admissions_url: 'https://www.ku.edu.tr/en/admissions/international-students/',
      source_url: 'https://www.ku.edu.tr/en/admissions/international-students/',
      programs: [
        ['Computer Engineering', 'IT va Kompyuter fanlari', 'Bakalavr', 'Ingliz', 'Matematika, Fizika', 'https://www.ku.edu.tr/en/admissions/international-students/'],
        ['Economics & Business Administration', 'Iqtisodiyot va Moliya', 'Bakalavr', 'Ingliz', 'Matematika, Ingliz tili', 'https://www.ku.edu.tr/en/admissions/international-students/'],
      ],
    },
  ];

  const checkExists = db.prepare('SELECT id FROM universities WHERE slug = ?');
  const insertUni = db.prepare(`
    INSERT INTO universities (
      slug, name, short_name, category, country, city, description, languages,
      tuition_min_usd, tuition_max_usd, tuition_display, has_scholarship, scholarship_summary,
      deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
      official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo, image_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)
  `);
  const insertProg = db.prepare(`
    INSERT INTO programs (
      university_id, name, field, degree_level, language, tuition_display, tuition_usd,
      has_scholarship, min_ielts, min_gpa, subjects, requirements, deadline_info,
      official_url, source_url, last_checked_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, NULL, NULL, ?, ?, ?, ?, ?, ?, 0)
  `);

  for (const u of newTen) {
    if (checkExists.get(u.slug)) continue;
    const uniId = insertUni.run(
      u.slug, u.name, u.short_name, u.category, u.country, u.city, u.description, u.languages,
      u.tuition_display, u.scholarship_summary, u.deadline_info, u.requirements_summary,
      u.ranking_name, u.ranking_year, u.ranking_tier, u.official_url, u.admissions_url,
      u.source_url, checkedDate, '/assets/images/uni-top1000.svg', now, now
    ).lastInsertRowid;

    for (const [pName, pField, pDeg, pLang, pSubj, pUrl] of u.programs) {
      insertProg.run(
        uniId,
        pName,
        pField,
        pDeg,
        pLang,
        'Rasmiy manbada dasturga qarab ko‘rsatiladi — rasmiy sahifadan tekshiring',
        pSubj,
        'Rasmiy qabul talablari va til ballari universitetning rasmiy sahifasida ko‘rsatilgan',
        u.deadline_info,
        pUrl,
        pUrl,
        checkedDate
      );
    }
  }
}

function syncFullCatalog(db) {
  const { CHECKED_DATE, UZ_STATE_LIST, UZ_PRIVATE_LIST, TOP1000_LIST } = require('./catalogData');
  const now = new Date().toISOString();

  // Dastlabki 15 ta real universitetdagi ortiqcha "demo" belgisini tozalash va tasdiqlangan maqom berish
  db.prepare(`
    UPDATE universities
    SET description = REPLACE(description, ' (Demo katalog yozuvi)', ''),
        is_demo = 0,
        is_verified = 1
    WHERE slug IN ('ozmu','tatu','tdiu','jidu','wiut','iut','newuu','team-uni','cau','kiut','tum','kaist','nus','warsaw','um')
  `).run();

  db.prepare(`
    UPDATE universities SET ranking_name = 'QS World University Rankings', ranking_year = 2026, ranking_tier = '=#22 (QS 2025: #28)', last_checked_at = ?
    WHERE slug = 'tum'
  `).run(CHECKED_DATE);
  db.prepare(`
    UPDATE universities SET ranking_name = 'QS World University Rankings', ranking_year = 2025, ranking_tier = '#53 (2026 QS ro‘yxatida texnik sabab bilan qatnashmagan)', last_checked_at = ?
    WHERE slug = 'kaist'
  `).run(CHECKED_DATE);
  db.prepare(`
    UPDATE universities SET ranking_name = 'QS World University Rankings', ranking_year = 2026, ranking_tier = '#8 (QS 2025: #8)', last_checked_at = ?
    WHERE slug = 'nus'
  `).run(CHECKED_DATE);
  db.prepare(`
    UPDATE universities SET ranking_name = 'QS World University Rankings', ranking_year = 2026, ranking_tier = '#271 (QS 2025: #258)', last_checked_at = ?
    WHERE slug = 'warsaw'
  `).run(CHECKED_DATE);
  db.prepare(`
    UPDATE universities SET ranking_name = 'QS World University Rankings', ranking_year = 2026, ranking_tier = '#58 (QS 2025: #60)', last_checked_at = ?
    WHERE slug = 'um'
  `).run(CHECKED_DATE);

  db.prepare(`
    UPDATE site_metrics
    SET value = '210+ oliygoh', is_sample = 0, note = 'O‘zbekiston davlat/xususiy va xalqaro Top-1000 universitetlar katalogi'
    WHERE key = 'universities_count' AND value LIKE '%15 ta demo%'
  `).run();

  const checkExists = db.prepare('SELECT id FROM universities WHERE slug = ? OR lower(name) = lower(?)');
  const insertUni = db.prepare(`
    INSERT INTO universities (
      slug, name, short_name, category, country, city, description, languages,
      tuition_min_usd, tuition_max_usd, tuition_display, has_scholarship, scholarship_summary,
      deadline_info, requirements_summary, ranking_name, ranking_year, ranking_tier,
      official_url, admissions_url, source_url, last_checked_at, is_verified, is_demo, image_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)
  `);
  const insertProg = db.prepare(`
    INSERT INTO programs (
      university_id, name, field, degree_level, language, tuition_display, tuition_usd,
      has_scholarship, min_ielts, min_gpa, subjects, requirements, deadline_info,
      official_url, source_url, last_checked_at, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, NULL, NULL, ?, ?, ?, ?, ?, ?, 0)
  `);

  const addBatch = (list, category, imageUrl, tuitionText, schSummary, deadlineText, reqText) => {
    for (const row of list) {
      const [slug, name, shortName, country, city, languages, officialUrl, admissionsUrl, rankName, rankYear, rankTier, field, degree, subjects, desc] = row;
      if (checkExists.get(slug, name)) continue;
      const uniId = insertUni.run(
        slug, name, shortName, category, country, city, desc, languages,
        tuitionText, category === 'private' ? 0 : 1, schSummary,
        deadlineText, reqText, rankName, rankYear, rankTier,
        officialUrl, admissionsUrl, admissionsUrl, CHECKED_DATE, imageUrl, now, now
      ).lastInsertRowid;

      insertProg.run(
        uniId,
        `${field} dasturlari`,
        field,
        degree,
        languages,
        tuitionText,
        subjects,
        reqText,
        deadlineText,
        admissionsUrl,
        admissionsUrl,
        CHECKED_DATE
      );
    }
  };

  addBatch(
    UZ_STATE_LIST,
    'uz_state',
    '/assets/images/uni-state.svg',
    'Davlat granti yoki rasmiy tasdiqlangan to‘lov-kontrakt (aniq miqdor OTM rasmiy saytida)',
    'Davlat granti kvotalari va nomdor davlat stipendiyalari (my.uzbmb.uz / rasmiy sayt)',
    'O‘zbekiston davlat OTMlari yozgi qabuli (odatda iyun–iyul; aniq muddatni rasmiy sahifadan tekshiring)',
    'O‘rta ta’lim attestati/diplomi va UzBMB (DTM) yoki kasbiy-ijodiy imtihonlar — rasmiy sahifadan tekshiring.'
  );

  addBatch(
    UZ_PRIVATE_LIST,
    'private',
    '/assets/images/uni-private.svg',
    'Nodavlat OTM kontrakti — aniq narx va chegirmalarni universitet rasmiy saytidan tekshiring',
    'Universitet ichki grantlari yoki chegirmalari mavjud bo‘lishi mumkin (rasmiy saytdan tekshiring)',
    'Odatda bahor–yozgi qabul bosqichlari (aniq sanalarni universitet rasmiy sahifasidan tekshiring)',
    'Attestat/diplom va universitet kirish imtihoni yoki til sertifikati — litsenziyani license.gov.uz dan tekshiring.'
  );

  addBatch(
    TOP1000_LIST,
    'top1000',
    '/assets/images/uni-top1000.svg',
    'Rasmiy manbada dastur va darajaga qarab belgilanadi — rasmiy qabul sahifasidan tekshiring',
    'Xalqaro stipendiya va moliyaviy yordam imkoniyatlari haqida rasmiy qabul sahifasida ma’lumot beriladi',
    'Qabul muddatlari dastur va semestrga qarab farqlanadi — rasmiy qabul sahifasidan tekshiring',
    'Akademik diplom/transkript, til sertifikati (IELTS/TOEFL va b.) hamda qo‘shimcha hujjatlar — rasmiy qabul sahifasidan tekshiring.'
  );
}

module.exports = { seedDatabase, syncExpandedCatalog, syncTenDiversifiedUniversities, syncFullCatalog };
