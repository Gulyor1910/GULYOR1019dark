# UniUfq — qabul va ta’lim platformasi

UniUfq O‘zbekiston va xorijdagi universitetlar hamda stipendiyalar katalogi, tavsiyalar, ariza/hujjat kuzatuvi, Gemini AI maslahatchisi, mentorlar va real vaqt chatini bir web-platformada jamlaydi. Backend Node.js 22+ va ichki `node:sqlite` asosida ishlaydi; tashqi npm kutubxonalari talab qilinmaydi.

## Fayllar tahlili va birlashtirish

- Faol sayt `public/index.html` va uning `public/js/pages/` modullaridan quriladi. Unda katalog, taqqoslash, stipendiyalar, foydalanuvchi kabineti, mentor/admin panellari, hujjatlar, chat, auth va AI yordamchi bor.
- `src/` dagi backend birinchi manbadagi ma’lumotlar va biznes oqimlarini SQLite, sessiya cookie’lari, email tasdiqlash, parolni tiklash, ruxsatlar va Gemini server endpointlari bilan amalga oshiradi.
- Ikkinchi manbadagi `edupath-standalone.html` hamda `js/data.js`, `js/ai-engine.js`, `js/student-panel.js`, `js/mentor-panel.js`, `js/admin-panel.js`, `js/app.js` prototipi AI moslashtirish, SOP, mentor va admin paneli g‘oyalarini beradi. U alohida Tailwind/localStorage ilovasi bo‘lib, o‘z serveri backend API’larini ishlatmaydi; undagi demo/simulyatsiya oqimlari production saytga ko‘chirilmagan. Mazmuniy imkoniyatlar mavjud haqiqiy backend va modulli UI bilan birlashtirilgan.
- Root’dagi ikkinchi `index.html` prototip uchun statik kirish sahifasi; faol backend `public/index.html` ni serve qiladi. `edupath-standalone.html` va uning JS’i faol marshrut emas.
- Email/Telegram auth, Gemini, user/mentor/admin API’lari va DB yagona UniUfq serveri orqali ishlaydi. Bot alohida `bot/` process bo‘lib, faqat backend internal endpointi bilan maxfiy kalit orqali gaplashadi.

## Tuzilma

```text
server.js                  # Sayt, API va frontend uchun HTTP entry point
src/
  app.js, config.js, db.js  # Server, xavfsiz config va SQLite sxemasi/migratsiyalar
  auth.js, mailer.js       # Sessiyalar, parol xeshlash, email
  routes/                  # Auth, katalog, foydalanuvchi, mentor, chat, admin, AI, Telegram API
  telegram.js              # Saytdan Telegram xabarlari
public/                    # Production SPA va CSS/JS modullari
bot/
  server.js                # Telegram webhook qabul qiluvchi alohida process
  setup-webhook.js         # Telegram webhookni ro‘yxatdan o‘tkazish
data/                      # SQLite DB va WAL fayllari (gitga kiritilmaydi)
tests/api.test.js          # Mavjud API testlari
```

## Mahalliy ishga tushirish

1. Node.js 22 yoki undan yangisini o‘rnating.
2. `.env.example` nusxasini `.env` qiling va qiymatlarni kiriting:
   ```powershell
   Copy-Item .env.example .env
   ```
3. `node server.js` buyrug‘ini bajaring va `http://127.0.0.1:3000` sahifasini oching.
4. Bot sozlangach, boshqa terminalda `npm run start:bot` ni bajaring. `npm install` shart emas.

## Muhit o‘zgaruvchilari

`.env` faqat serverda saqlanadi va `.gitignore` da yashirilgan. Hech bir maxfiy qiymat `public/` fayllariga yoki Git’ga yozilmasin. Hostingda `.env` faylini yuklash o‘rniga provider’ning **Environment Variables/Secrets** maydonlaridan foydalaning.

Asosiy qiymatlar:

| O‘zgaruvchi | Maqsadi |
| --- | --- |
| `PORT`, `HOST` | Sayt/API bind porti va interfeysi |
| `TRUST_PROXY` | Reverse proxy `X-Forwarded-For` ni ishonchli tarzda qayta yozsa `true` qiling; aks holda `false` qoldiring |
| `APP_BASE_URL` | Saytning ommaviy origin’i; email, Telegram login va CORS uchun |
| `ALLOWED_ORIGINS` | Qo‘shimcha ruxsat etilgan originlar; Firebase’da `web.app` va `firebaseapp.com` domenlarini vergul bilan yozing |
| `EDUPATH_DB` | SQLite fayl yo‘li; persistent diskda joylashtiring |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Faqat backenddan ishlatiladigan Gemini kaliti va model nomi |
| `RESEND_API_KEY` yoki `SMTP_*`, `EMAIL_FROM` | Email tasdiqlash va parolni tiklash |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` | Bot tokeni va `@` siz username |
| `TELEGRAM_WEBHOOK_SECRET` | Telegram yuborgan webhookni tekshirish siri |
| `BOT_INTERNAL_SECRET` | Bot processi va sayt backend’i orasidagi ichki autentifikatsiya |
| `BOT_PORT`, `API_BASE_URL`, `TELEGRAM_WEBHOOK_URL` | Bot listeneri, backend manzili va HTTPS webhook manzili |

### Gemini kalitini xavfsiz sozlash

Google AI Studio’dan kalit oling. Mahalliy muhitda uni `.env` dagi `GEMINI_API_KEY` ga kiriting; production’da hosting secret’iga kiriting. Frontend faqat `/api/ai/...` endpointlariga murojaat qiladi. Server kalitni provider API’ga uzatadi; kalit browser response, JS bundle, log yoki repo’da bo‘lmasin.

### Email tasdiqlash

Email ro‘yxatdan o‘tish va parolni tiklash uchun Resend (`RESEND_API_KEY`, `EMAIL_FROM`) yoki SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) sozlang. Mahalliy email ishlatishda `APP_BASE_URL` ni to‘g‘ri kiriting. Pochta provider sozlanmasa production email tasdiqlash faol bo‘lmaydi.

## Telegram bot

1. Telegram’da **@BotFather** ni ochib `/newbot` yuboring, nom va username tanlang. Berilgan tokenni faqat `.env` yoki hosting Secrets’dagi `TELEGRAM_BOT_TOKEN` ga yozing; `TELEGRAM_BOT_USERNAME` ga `@` siz username kiriting.
2. `TELEGRAM_WEBHOOK_SECRET` va `BOT_INTERNAL_SECRET` uchun alohida, tasodifiy, uzun qiymatlar yarating. Ikkalasi ham faqat server/bot muhitida bo‘ladi.
3. Saytni HTTPS URL’ga deploy qiling. Bot webhook processini `https://bot.example.uz` kabi HTTPS qo‘llaydigan URL’ga deploy qiling va `TELEGRAM_WEBHOOK_URL=https://bot.example.uz/telegram/webhook`, `API_BASE_URL=https://api.example.uz` (yoki bitta origin bo‘lsa sayt URL’i) kiriting.
4. Deploy muhitida `npm run setup:telegram-webhook` bajaring. Telegram’dan webhook kelganda bot `X-Telegram-Bot-Api-Secret-Token` ni tekshiradi va update’ni `BOT_INTERNAL_SECRET` bilan sayt backend’iga yuboradi.
5. Saytga email bilan kiring → **Kabinet → Profil → Telegram’ni ulash** → botda **Start** bosing. Link 10 daqiqada expire bo‘ladi va bir marta ishlaydi. Saytdan boshlanmagan `/start` bot userini DB’da ro‘yxatga oladi; bot javobidagi 5 daqiqalik bir martalik kirish havolasi unga web sessiya ochadi.
6. Buyruqlar menyusini alohida `npm run setup:telegram-commands` bilan o‘rnating va qayta tekshiring: `/start`, `/profile`, `/notifications`, `/mentor`, `/suhbatlar`, `/javob`, `/help`. To‘liq deploydan so‘ng `npm run setup:telegram-webhook` webhookni ro‘yxatga oladi va buyruqlarni ham yangilaydi. Yangi mentor chat so‘rovi/xabari ulangan Telegram akkauntiga yuboriladi. Botdan yuborilgan matn buyruqlari backend orqali qayta ishlanadi; bot tokeni frontendga berilmaydi.

### Mentor bilan bog‘lanish

- Foydalanuvchi `/mentor` yuborib botga ulangan faol mentorlar ro‘yxatidan tanlaydi yoki `/mentor Xabaringiz matni` yuboradi. Mentor ham o‘z sayt akkauntidan botni **Kabinet → Profil → Telegram’ni ulash** orqali ulagan bo‘lishi kerak. Tanlangan mentor bilan suhbat va xabar `conversations`/`messages` jadvallarida saqlanib, saytning **Suhbatlar** bo‘limida ko‘rinadi.
- Yangi suhbat saytdagi mavjud ruxsat oqimini saqlash uchun `pending` holatda ochiladi. Mentor uni saytda qabul qilgach, botda `/suhbatlar` bilan suhbat ID’sini ko‘radi va `/javob <ID> <xabar>` bilan javob beradi. Javob sayt chatiga ham yoziladi.

### Rasm va hujjat tahlili

Telegram bot rasm (PNG/JPG/WEBP), PDF, TXT, Markdown, CSV, TSV, JSON hamda DOCX, XLSX va PPTX fayllarini **10 MB gacha** qabul qiladi. DOCX/XLSX/PPTX matni backendda ajratiladi, PDF va rasm esa Gemini’ga serverdan yuboriladi. Tahlil natijasi Telegram javobida keladi va sayt kabinetining **Eslatmalar** bo‘limida saqlanadi. Qo‘llanmaydigan format, noto‘g‘ri kengaytma, buzilgan fayl, hajm limiti yoki AI sozlanmagan holatida bot tushunarli xato qaytaradi. Fayl diskka yozilmaydi: baytlar xotirada tahlil qilinib, so‘rov tugagach bo‘shatiladi.

### Tezkor qo‘lda tekshirish

1. Saytda akkauntga kiring, **Kabinet → Profil → Telegram’ni ulash** orqali botga ulang va botda **Start** bosing.
2. `/mentor` yuboring, mentorni tanlang va xabar yozing. Saytning **Suhbatlar** bo‘limida suhbat va xabar paydo bo‘lishi kerak.
3. Mentor akkauntini ham Telegram botga ulang, sayt orqali yangi so‘rovni qabul qiling; botda `/suhbatlar` va `/javob <ID> Javob matni` yuboring. Javob foydalanuvchining sayt chatida ko‘rinishi kerak.
4. Botga JPG, PDF, DOCX yoki XLSX yuboring. Tahlil javobi botda kelishi va sayt kabinetidagi **Eslatmalar** bo‘limida saqlanishi kerak. 10 MB dan katta yoki qo‘llanmaydigan fayl uchun xato xabari ko‘rsatiladi.

Bot service va sayt backend alohida process bo‘lishi mumkin, lekin `BOT_INTERNAL_SECRET` ikkala tomonda bir xil bo‘lishi shart. Bot processi backend manziliga tarmoq orqali yetishi kerak.

## Deploy

1. Loyiha kodini Git hostingga yuklang; `.env`, `data/`, `*.db`, `*.db-wal` va `*.db-shm` ni qo‘shmang.
2. Node.js 22+ qo‘llaydigan hostingda web service yarating: build bosqichi shart emas, start command `node server.js`. `HOST=0.0.0.0` va provider bergan `PORT` ishlatiladi.
3. Persistent disk ulang va `EDUPATH_DB` ni shu disk ichidagi `edupath.db` yo‘liga sozlang. SQLite’ni vaqtinchalik filesystem’da saqlamang. Bir nechta server replica ishlatmang; SQLite bu yagona instance arxitekturasiga mo‘ljallangan. Hosting ishonchli reverse proxy ishlatsa va `X-Forwarded-For` ni almashtirib uzatsa, `TRUST_PROXY=true` qilib IP rate limitni foydalanuvchi IP bo‘yicha ishlating.
4. HTTPS/custom domain yoqing, `APP_BASE_URL=https://example.uz` va production secrets’ni hosting paneliga qo‘shing. `NODE_ENV=production` secure HttpOnly sessiya cookie’larini yoqadi. Bitta origin ostida serve qilish tavsiya etiladi; boshqa origin ishlatilsa, `APP_BASE_URL` front/API originiga mos bo‘lsin.
5. Resend/SMTP ni production domeningiz bilan tasdiqlang. Telegram uchun yuqoridagi bot webhook setup’ini bajaring.
6. Bot uchun ikkinchi web service yoki process yarating: start command `node bot/server.js`, `BOT_PORT` provider portiga, `API_BASE_URL` ichki yoki ommaviy backend URL’iga mos bo‘lsin. Webhook URL ommaviy HTTPS bo‘lishi kerak.
7. `https://example.uz` va botning `/health` URL’ini tekshiring; bot webhookni `npm run setup:telegram-webhook` bilan ro‘yxatdan o‘tkazing.

Sayt va botni bitta serverda process manager bilan yuritish ham mumkin; reverse proxy orqali HTTPS va `/telegram/webhook` yo‘lini bot portiga yo‘naltiring. Node processini internetga teskari proxy/load balancer ortida ishlating.

### Railway’da bepul sinov deploy’i

Loyiha bitta backend service va bitta Telegram webhook service’dan iborat:

1. GitHub repozitoriyani Railway’ga ulang va root katalogdan Node service oching. Backend start command `npm start` (`node server.js`) bo‘ladi.
2. Backend service’ga Volume qo‘shib mount path’ni `/data` qiling. `EDUPATH_DB=/data/edupath.db` variable kiriting; SQLite fayli volume ichida saqlanishi shart.
3. Alohida service’da shu GitHub repo/branch’ni tanlab, start command’ni `npm run start:bot` qiling. Bu service’ga volume kerak emas; `API_BASE_URL` ni backend service’ning HTTPS domainiga yo‘naltiring.
4. Bot service uchun public HTTPS domain ochib, `TELEGRAM_WEBHOOK_URL=https://<bot-domain>/telegram/webhook` ni sozlang. Backend service uchun `APP_BASE_URL=https://uniufq.web.app` va `ALLOWED_ORIGINS=https://uniufq.web.app,https://uniufq.firebaseapp.com` qiymatlarini kiriting.
5. Backend va bot service’larda `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `BOT_INTERNAL_SECRET` ni sozlang; backend’ga `GEMINI_API_KEY` va email provider secrets’larini ham kiriting.
6. Deploydan keyin live saytning `/api/home` va bot service’ning `/health` manzillarini tekshiring. BotFather webhook va buyruqlarini live HTTPS URL tayyor bo‘lgach `npm run setup:telegram-webhook` bilan yangilang.

`Procfile` нь `web` ба `bot` start command-уудыг жагсаасан. Railway service тус бүрт өөр start command шаардлагатай тул хоёр service-ийг тус тусад нь үүсгэнэ. Free tier нь idle үед унтах, хэрэглээ/хадгалах багтаамжийн лимиттэй байж болно; live үнэ, лимитээ provider дээр шалгаж сонго.

## Xavfsizlik

- Session cookie `HttpOnly`, `SameSite=Lax`; production’da `Secure` flag bor. Parollar `scrypt` bilan xeshlanadi.
- AI kaliti faqat server config’da; user ma’lumotlaridan PII Gemini’ga yuborilmaydi.
- API origin nazorati va umumiy IP rate limit mavjud; AI endpointining alohida cheklovi ham bor.
- Telegram link/login tokenlari muddati qisqa va bir martalik. Bot webhook Telegram secret header’ini, bot-backend so‘rovi esa alohida ichki secret’ni tekshiradi.
- Production uchun SQLite fayli persistent diskda bo‘lishi va muntazam backup qilinishi kerak.

## Tekshiruv

Mavjud test to‘plamini qo‘lda ishga tushirish: `npm test`.
