# Leader Kids — Xususiy Bog'cha (Landing Page + Admin Panel)

Faqat frontend (**React 18 + TypeScript + Vite + React Router + IndexedDB/Dexie.js**) asosida qurilgan xususiy bog'cha boshqaruv tizimi va ommaviy landing sayt. **Backend serveri yo'q**: barcha ma'lumotlar foydalanuvchi brauzerining IndexedDB xotirasida saqlanadi.

---

## Texnologiyalar

- **React 18 + TypeScript + Vite**
- **React Router v7** (`createBrowserRouter`, lazy route'lar, `ProtectedRoute`, `errorElement`, 403 va 404 sahifalar)
- **Tailwind CSS** + **shadcn/ui** uslubidagi komponentlar + **lucide-react**
- **Dexie.js** (`dexie` + `dexie-react-hooks`) — IndexedDB ma'lumotlar bazasi va siqilgan `Blob` rasmlar
- **Zustand** — autentifikatsiya sessiyasi va UI holati (dark/light mode, sidebar)
- **react-hook-form + zod** — forma va ma'lumot validatsiyasi
- **@tanstack/react-table** — qidiruv, filtr, sortlash va sahifalash
- **Recharts** — moliyaviy va davomat grafiklari
- **xlsx**, **jsPDF / jspdf-autotable**, **react-to-print**, **jszip**
- **react-helmet-async**, **framer-motion**, **sonner**

---

## Muhim cheklovlar (O'qib chiqing!)

1. **Ma'lumotlar faqat shu brauzer va qurilmada saqlanadi.**
   - Boshqa kompyuter, telefon yoki boshqa brauzerda admin panel ochilsa, ma'lumotlar bo'sh ko'rinadi.
   - Har kuni **Admin panel → Zaxira nusxa** bo'limidan `.json` zaxira faylini yuklab oling va boshqa qurilmaga ko'chirishda "Fayldan tiklash" tugmasidan foydalaning.
   - Tizim `navigator.storage.persist()` orqali brauzerdan ma'lumotlarni avtomatik o'chirmaslikni so'raydi.

2. **Kirish (Login) tizimi haqiqiy server xavfsizligi emas, faqat foydalanish qulayligi.**
   - Ilk kirishda administrator o'z login va parolini yaratadi (parollar brauzerda WebCrypto `SHA-256 + salt` yordamida hash qilinadi).
   - **Ogohlantirish:** Bu klient tomonidagi himoya bo'lib, ushbu kompyuterdan brauzer DevTools (`Application → IndexedDB`) orqali mahalliy ma'lumotlarga kirish mumkin.

3. **Landing page va "Saytga chiqarish (Publish)" jarayoni.**
   - Mahalliy brauzerda admin o'zgartirgan matnlar, xodimlar, galereya va menyu darhol shu brauzerdagi landing sahifalarda ko'rinadi.
   - Ommaviy deploy qilganda tashrif buyuruvchilar ham kontentni ko'rishi uchun **Admin panel → Zaxira nusxa → Saytga chiqarish (Publish)** bo'limidan `ZIP` (yoki bitta `site-data.json`) faylni yuklab oling va `public/` papkasiga (`public/site-data.json` va kerak bo'lsa `public/images/`) joylashtirib qayta build/deploy qiling.
   - Landing sahifalar avval `/site-data.json` faylini tekshiradi; agar u nashr etilmagan bo'lsa, joriy brauzerdagi IndexedDB'dan o'qiydi.

4. **Telegram bot (bir tomonlama bildirishnoma).**
   - Bot tokeni va chat ID **kodga, `.env` ga yoki build'ga YOZILMAYDI**.
   - Admin token va Admin Chat ID ni **Admin panel → Telegram bot** bo'limida o'zi kiritadi (faqat shu qurilmadagi IndexedDB'da saqlanadi).
   - Ommaviy landing sahifadan Telegram Bot API'ga so'rov yuborilmaydi; ariza formasi matn tayyorlab `https://t.me/<username>?text=...` havolasiga yoki `tel:` qo'ng'iroqqa yo'naltiradi.

5. **Avtomatik cron yo'q.**
   - Yangi oy boshlanganda admin panelga kirilishi bilan faol bolalar uchun oylik to'lov hisoblari (`monthlyCharges`) avtomatik yaratiladi.
   - Kunlik hisobotni **Telegram bot → Kunlik hisobotni yuborish** tugmasi orqali yuborish mumkin.

---

## O'rnatish va ishga tushirish

```bash
# 1. Paketlarni o'rnatish
npm install

# 2. Dasturni ishga tushirish (development)
# Windows PowerShell'da npm bloklansa: npm.cmd run dev yoki start.bat faylini ishga tushiring
npm run dev

# 3. Tip tekshiruvi va production build
npm run typecheck
npm run build
```

### Birinchi kirish va Demo ma'lumotlar
1. Brauzerda `http://localhost:5173/admin` yoki `http://localhost:5173/admin/login` sahifasini oching.
2. Standart administrator kirish ma'lumotlari:
   - **Login:** `salom`
   - **Parol:** `7777`
3. Tez sinov uchun **Admin panel → Zaxira nusxa** sahifasiga o'tib **"Demo ma'lumot yuklash"** tugmasini bosing (15 ta bola, 3 ta guruh, 5 ta xodim, to'lovlar, kassa, davomat, menyu va galereya yaratiladi; shuningdek `buxgalter` va `tarbiyachi` demo hisoblari, parol: `123456`).

---

## Telegram botni sozlash

1. Telegramda `@BotFather` orqali yangi bot oching va token oling.
2. O'zingizning Chat ID ingizni bilish uchun `@userinfobot` ga yozing.
3. **Admin panel → Telegram bot → Sozlamalar** bo'limiga kirib Bot Token va Admin Chat ID ni kiriting, **"Ulanishni tekshirish"** tugmasini bosing.
4. Ota-onalarni botga ulash uchun ota-ona botga `/start` bosib telefon raqamini ulashgandan so'ng, admin panelda **"Yangi /start larni tekshirish"** tugmasini bosing (yoki bolalar profilida Telegram Chat ID ni qo'lda kiriting).

---

## Deploy qo'llanmasi (SPA fallback bilan)

React Router `createBrowserRouter` ishlatilgani uchun sahifa yangilanganda (`F5`) 404 chiqmasligi uchun barcha yo'nalishlar `/index.html` ga yo'naltirilishi kerak:

- **Netlify:** `public/_redirects` fayli loyihaga qo'shilgan (`/* /index.html 200`). Build command: `npm run build`, Publish directory: `dist`.
- **Vercel:** `vercel.json` fayli qo'shilgan (`"source": "/(.*)", "destination": "/index.html"`).
- **GitHub Pages:** `vite.config.ts` da `base` ni repo nomiga moslang va `404.html` sifatida `index.html` nusxasini qo'ying.
- **Nginx:**
  ```nginx
  server {
      listen 80;
      server_name bogcha.uz;
      root /var/www/bogcha/dist;
      index index.html;

      location / {
          try_files $uri $uri/ /index.html;
      }
  }
  ```
