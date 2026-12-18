import { db } from '@/db/dexie';
import { createId, nowISO } from '@/lib/format';
import type { SiteSettingsData, TelegramConfig } from '@/types';
import { logAudit } from './audit';

export const DEFAULT_SITE_SETTINGS: SiteSettingsData = {
  name: "Leader Kids",
  slogan: "Kelajak liderlari mehr va bilim bilan kamol topadi",
  heroTitle: "Farzandingiz uchun zamonaviy, xavfsiz va mehrli Leader Kids bog'chasi",
  heroSubtitle:
    "2 yoshdan 7 yoshgacha bo'lgan bolajonlar uchun ingliz tili, mantiq, ijodiy mashg'ulotlar va 4 mahal sog'lom ovqatlanish dasturi.",
  heroImageId: null,
  heroImageUrl: '',
  phone: '+998 90 123 45 67',
  phoneSecondary: '+998 71 200 11 22',
  email: 'info@leaderkids.uz',
  address: "Toshkent shahri, Yunusobod tumani, Amir Temur ko'chasi, 45-uy",
  workingHours: 'Dushanba – Shanba: 07:30 – 18:30',
  telegramUsername: 'leaderkids_admin',
  instagramUrl: 'https://instagram.com',
  facebookUrl: 'https://facebook.com',
  youtubeUrl: 'https://youtube.com',
  mapLat: '41.3455',
  mapLng: '69.2845',
  mapEmbedUrl:
    'https://www.openstreetmap.org/export/embed.html?bbox=69.2745%2C41.3395%2C69.2945%2C41.3515&layer=mapnik&marker=41.3455%2C69.2845',
  experienceYears: 8,
  history:
    "\"Leader Kids\" xususiy maktabgacha ta'lim muassasasi 2018-yilda bolalarga zamonaviy va mehrli ta'lim berish maqsadida tashkil etilgan. Bugungi kunda bog'chamizda tajribali pedagoglar, logoped, psixolog va hamshiralar jamoasi faoliyat yuritadi.",
  mission:
    "Har bir bolaning shaxsiy qiziqishi, ijodkorligi va sog'lom rivojlanishini qo'llab-quvvatlash, maktabga intellektual va ruhiy jihatdan tayyorlash.",
  admissionRules:
    "Qabul uchun ota-ona pasport nusxasi, bolaning tug'ilganlik haqidagi guvohnomasi, 026/u tibbiy ma'lumotnoma va 2 dona 3x4 rasm talab etiladi. Boshlang'ich suhbat va moslashuv haftasi bepul tashkil etiladi.",
  programs: [
    {
      title: 'Montessori va mantiq',
      description: "Mustaqil fikrlash, mayda motorika va sensor qobiliyatlarni rivojlantiruvchi mashg'ulotlar.",
      icon: 'Brain',
    },
    {
      title: 'Ingliz va rus tillari',
      description: "O'yinlar, qo'shiqlar va interaktiv ertaklar orqali kundalik muloqot ko'nikmalari.",
      icon: 'Languages',
    },
    {
      title: 'Ijod va musiqa',
      description: "Rasm chizish, loydan yasash, ritmika va sahna ko'rinishlari orqali badiiy didni shakllantirish.",
      icon: 'Palette',
    },
    {
      title: "Sog'lom ovqatlanish",
      description: "Kundalik yangi mahsulotlardan tayyorlangan 4 mahal muvozanatli bolalar taomnomasi.",
      icon: 'Apple',
    },
  ],
  dailySchedule: [
    { time: '07:30 – 08:30', activity: 'Bolalarni kutib olish, ertalabki badantarbiya' },
    { time: '08:30 – 09:00', activity: 'Ertalabki nonushta' },
    { time: '09:15 – 11:00', activity: "Asosiy ta'limiy mashg'ulotlar (til, matematika, ijod)" },
    { time: '11:00 – 12:15', activity: "Toza havoda sayr va harakatli o'yinlar" },
    { time: '12:30 – 13:15', activity: 'Tushlik' },
    { time: '13:15 – 15:15', activity: 'Tushki uyqu' },
    { time: '15:30 – 16:00', activity: 'Poldnik (meva va pishiriqlar)' },
    { time: '16:00 – 17:30', activity: "To'garaklar, erkin o'yin va kitobxonlik" },
    { time: '17:30 – 18:30', activity: 'Kechki ovqat va bolalarni kuzatish' },
  ],
  prices: [
    {
      title: 'Kichik guruh',
      ageRange: '2 – 3 yosh',
      price: "1 600 000 so'm / oy",
      features: ['4 mahal ovqat', "Kunlik parvarish va o'yinlar", 'Sensor rivojlanish', 'Hamshira nazorati'],
    },
    {
      title: "O'rta guruh",
      ageRange: '3 – 5 yosh',
      price: "1 800 000 so'm / oy",
      features: ['4 mahal ovqat', 'Ingliz tili va mantiq', 'Rasm va musiqa', 'Logoped mashg‘uloti'],
    },
    {
      title: 'Maktabga tayyorlov',
      ageRange: '5 – 7 yosh',
      price: "2 000 000 so'm / oy",
      features: ['Savodxonlik va matematika', 'Ingliz tili chuqurlashtirilgan', 'Shaxmat va mental arifmetika', 'Psixolog tayyorlovi'],
    },
  ],
  faqs: [
    {
      question: "Bog'chaga necha yoshdan qabul qilinadi?",
      answer: "Bog'chamizga 2 yoshdan 7 yoshgacha bo'lgan bolalar yosh toifasi bo'yicha guruhlarga qabul qilinadi.",
    },
    {
      question: "Bir guruhda nechta bola bo'ladi?",
      answer: "Har bir guruhda o'rtacha 15–18 nafar bola bo'ladi va ularga 1 ta asosiy tarbiyachi hamda 1 ta yordamchi enaga qaraydi.",
    },
    {
      question: "Allergiyasi bor bolalar uchun alohida menyu bormi?",
      answer: "Ha, qabul vaqtida bolaning allergiya va tibbiy izohlari qayd etiladi va oshpazlar alohida taom tayyorlashadi.",
    },
    {
      question: "Aka-uka yoki opa-singillar uchun chegirma mavjudmi?",
      answer: "Ha, bir oiladan ikki va undan ortiq farzand qatnasa, har bir bola uchun oylik to'lovdan 10% chegirma beriladi.",
    },
  ],
  testimonials: [
    {
      parentName: 'Dilnoza Karimova',
      childGroup: "Kichkintoy guruhi (4 yosh)",
      text: "O'g'lim har kuni ertalab bog'chaga xursand bo'lib boradi. Tarbiyachilar juda mehribon, ingliz tili so'zlarini uyda ham aytib beradi.",
      rating: 5,
    },
    {
      parentName: 'Sardorbek Alimov',
      childGroup: "Bilimdon guruhi (6 yosh)",
      text: "Maktabga tayyorlov dasturi juda kuchli ekan. Qizim o'qish va sanashni tezda o'rganib oldi. Ovqatlari ham doim toza va mazali.",
      rating: 5,
    },
    {
      parentName: 'Madina Tursunova',
      childGroup: "Yulduzcha guruhi (3 yosh)",
      text: "Xonalar yorug', xavfsiz va toza. Har bir kun haqida suratlarni va menyuni ko'rib borish juda qulay.",
      rating: 5,
    },
  ],
};

export const DEFAULT_TELEGRAM_CONFIG: TelegramConfig = {
  botToken: '',
  adminChatId: '',
  notifyPayment: true,
  notifyDebt: true,
  notifyLowStock: true,
  notifyDailyReport: true,
  notifyAbsenceParent: false,
  lastUpdateOffset: 0,
};

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Oziq-ovqat', description: 'Oshxona va mahsulotlar xaridi', color: '#10B981', isSystem: true },
  { name: 'Maosh', description: 'Xodimlar oylik ish haqi va avanslar', color: '#3B82F6', isSystem: true },
  { name: "Kommunal to'lovlar", description: 'Elektr, gaz, suv va internet', color: '#F59E0B', isSystem: true },
  { name: 'Ijara', description: 'Bino va jihozlar ijarasi', color: '#8B5CF6', isSystem: true },
  { name: "Ta'mirlash", description: "Jihozlar va xonalarni ta'mirlash", color: '#EC4899', isSystem: true },
  { name: "O'yinchoq va o'quv qurollari", description: "Kitoblar, o'yinchoqlar va kanselyariya", color: '#06B6D4', isSystem: true },
  { name: 'Reklama', description: 'SMM va targ‘ibot xarajatlari', color: '#F97316', isSystem: true },
  { name: 'Boshqa', description: 'Turli xo‘jalik xarajatlari', color: '#64748B', isSystem: true },
];

export async function ensureSystemDefaults(): Promise<void> {
  const existingCats = await db.expenseCategories.count();
  if (existingCats === 0) {
    const now = nowISO();
    await db.expenseCategories.bulkAdd(
      DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        id: createId(),
        name: c.name,
        description: c.description,
        color: c.color,
        isSystem: c.isSystem,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      }))
    );
  }
}

export async function getSiteSettings(): Promise<SiteSettingsData> {
  const row = await db.settings.where('key').equals('site_settings').first();
  if (!row) return DEFAULT_SITE_SETTINGS;
  try {
    const parsed = JSON.parse(row.value) as Partial<SiteSettingsData>;
    const normalizedName =
      parsed.name === 'Quyoshcha Nuri' || parsed.name === 'Bolajon'
        ? DEFAULT_SITE_SETTINGS.name
        : parsed.name;
    return {
      ...DEFAULT_SITE_SETTINGS,
      ...parsed,
      name: normalizedName || DEFAULT_SITE_SETTINGS.name,
      updatedAt: row.updatedAt,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function saveSiteSettings(data: SiteSettingsData): Promise<void> {
  const now = nowISO();
  const payload = JSON.stringify({ ...data, updatedAt: now });
  const existing = await db.settings.where('key').equals('site_settings').first();
  if (existing) {
    await db.settings.update(existing.id, { value: payload, updatedAt: now });
  } else {
    await db.settings.add({
      id: createId(),
      key: 'site_settings',
      value: payload,
      category: 'site',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }
  await logAudit({
    action: 'UPDATE',
    entity: 'SiteSettings',
    description: "Bog'cha sayt sozlamalari yangilandi",
  });
}

export async function getTelegramConfig(): Promise<TelegramConfig> {
  const row = await db.settings.where('key').equals('telegram_config').first();
  if (!row) return DEFAULT_TELEGRAM_CONFIG;
  try {
    const parsed = JSON.parse(row.value) as Partial<TelegramConfig>;
    return { ...DEFAULT_TELEGRAM_CONFIG, ...parsed };
  } catch {
    return DEFAULT_TELEGRAM_CONFIG;
  }
}

export async function saveTelegramConfig(config: TelegramConfig): Promise<void> {
  const now = nowISO();
  const existing = await db.settings.where('key').equals('telegram_config').first();
  const payload = JSON.stringify(config);
  if (existing) {
    await db.settings.update(existing.id, { value: payload, updatedAt: now });
  } else {
    await db.settings.add({
      id: createId(),
      key: 'telegram_config',
      value: payload,
      category: 'telegram',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }
  await logAudit({
    action: 'UPDATE',
    entity: 'TelegramConfig',
    description: 'Telegram bot sozlamalari yangilandi',
  });
}
