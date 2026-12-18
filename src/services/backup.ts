import { z } from 'zod';
import type { Table } from 'dexie';
import { db } from '@/db/dexie';
import { blobToDataUrl, compressImage, dataUrlToBlob, type CompressedImageResult } from '@/lib/image';
import { hashPassword } from '@/lib/crypto';
import { addDaysStr, createId, currentYearMonth, getMondayOfWeek, nowISO, todayDateStr } from '@/lib/format';
import { ensureSystemDefaults, getSiteSettings, saveSiteSettings, DEFAULT_SITE_SETTINGS } from './settings';
import { logAudit } from './audit';
import { useAuthStore } from '@/store/useAuthStore';
import type {
  Attendance,
  AttendanceStatus,
  CashTransaction,
  Child,
  DebtorFollowUp,
  Dish,
  Employee,
  EmployeeAttendance,
  Expense,
  GalleryImage,
  Group,
  MealType,
  MenuItem,
  MonthlyCharge,
  Parent,
  Payment,
  PaymentMethod,
  Product,
  ScheduleLesson,
  StockMovement,
} from '@/types';

const DEMO_SEED_STORAGE_KEY = 'leader_kids_demo_seeded_v2';
const REAL_PHOTOS_UPGRADE_KEY = 'leader_kids_real_photos_v3';

const backupSchema = z.object({
  app: z.literal('bogcha-admin'),
  version: z.number(),
  exportedAt: z.string(),
  tables: z.record(z.array(z.record(z.unknown()))),
  media: z
    .array(
      z.object({
        id: z.string(),
        mimeType: z.string(),
        fileName: z.string(),
        width: z.number().optional(),
        height: z.number().optional(),
        createdAt: z.string(),
        dataUrl: z.string(),
      })
    )
    .default([]),
});

export async function exportFullBackupJson(): Promise<void> {
  const [
    users,
    employees,
    groups,
    parents,
    children,
    monthlyCharges,
    payments,
    debtorFollowUps,
    attendance,
    employeeAttendance,
    salaries,
    products,
    stockMovements,
    expenseCategories,
    expenses,
    recurringExpenses,
    cashTransactions,
    cashShifts,
    dishes,
    menuItems,
    lessons,
    galleryImages,
    settings,
    broadcasts,
    auditLog,
    mediaBlobs,
  ] = await Promise.all([
    db.users.toArray(),
    db.employees.toArray(),
    db.groups.toArray(),
    db.parents.toArray(),
    db.children.toArray(),
    db.monthlyCharges.toArray(),
    db.payments.toArray(),
    db.debtorFollowUps.toArray(),
    db.attendance.toArray(),
    db.employeeAttendance.toArray(),
    db.salaries.toArray(),
    db.products.toArray(),
    db.stockMovements.toArray(),
    db.expenseCategories.toArray(),
    db.expenses.toArray(),
    db.recurringExpenses.toArray(),
    db.cashTransactions.toArray(),
    db.cashShifts.toArray(),
    db.dishes.toArray(),
    db.menuItems.toArray(),
    db.lessons.toArray(),
    db.galleryImages.toArray(),
    db.settings.toArray(),
    db.broadcasts.toArray(),
    db.auditLog.toArray(),
    db.mediaBlobs.toArray(),
  ]);

  const media = await Promise.all(
    mediaBlobs.map(async (m) => ({
      id: m.id,
      mimeType: m.mimeType,
      fileName: m.fileName,
      width: m.width,
      height: m.height,
      createdAt: m.createdAt,
      dataUrl: await blobToDataUrl(m.blob),
    }))
  );

  const payload = {
    app: 'bogcha-admin',
    version: 2,
    exportedAt: nowISO(),
    tables: {
      users,
      employees,
      groups,
      parents,
      children,
      monthlyCharges,
      payments,
      debtorFollowUps,
      attendance,
      employeeAttendance,
      salaries,
      products,
      stockMovements,
      expenseCategories,
      expenses,
      recurringExpenses,
      cashTransactions,
      cashShifts,
      dishes,
      menuItems,
      lessons,
      galleryImages,
      settings,
      broadcasts,
      auditLog,
    },
    media,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bogcha-zaxira-${todayDateStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  await logAudit({
    action: 'BACKUP_EXPORT',
    entity: 'Backup',
    description: `To'liq zaxira nusxa eksport qilindi (${children.length} bola, ${media.length} rasm)`,
  });
}

export async function importFullBackupJson(file: File): Promise<{ records: number; media: number }> {
  const text = await file.text();
  const parsed = backupSchema.parse(JSON.parse(text));

  const decodedMedia = await Promise.all(
    parsed.media.map(async (m) => ({
      id: m.id,
      mimeType: m.mimeType,
      fileName: m.fileName,
      width: m.width,
      height: m.height,
      createdAt: m.createdAt,
      blob: await dataUrlToBlob(m.dataUrl),
    }))
  );

  const allTables = db.tables;
  let totalRecords = 0;

  await db.transaction('rw', allTables, async () => {
    for (const table of allTables) {
      await table.clear();
    }

    const t = parsed.tables;
    const bulkPutSafe = async <T>(tableName: keyof typeof t, tableObj: Table<T, string>) => {
      const rows = t[tableName];
      if (Array.isArray(rows) && rows.length > 0) {
        await tableObj.bulkPut(rows as T[]);
        totalRecords += rows.length;
      }
    };

    await bulkPutSafe('users', db.users);
    await bulkPutSafe('employees', db.employees);
    await bulkPutSafe('groups', db.groups);
    await bulkPutSafe('parents', db.parents);
    await bulkPutSafe('children', db.children);
    await bulkPutSafe('monthlyCharges', db.monthlyCharges);
    await bulkPutSafe('payments', db.payments);
    await bulkPutSafe('debtorFollowUps', db.debtorFollowUps);
    await bulkPutSafe('attendance', db.attendance);
    await bulkPutSafe('employeeAttendance', db.employeeAttendance);
    await bulkPutSafe('salaries', db.salaries);
    await bulkPutSafe('products', db.products);
    await bulkPutSafe('stockMovements', db.stockMovements);
    await bulkPutSafe('expenseCategories', db.expenseCategories);
    await bulkPutSafe('expenses', db.expenses);
    await bulkPutSafe('recurringExpenses', db.recurringExpenses);
    await bulkPutSafe('cashTransactions', db.cashTransactions);
    await bulkPutSafe('cashShifts', db.cashShifts);
    await bulkPutSafe('dishes', db.dishes);
    await bulkPutSafe('menuItems', db.menuItems);
    await bulkPutSafe('lessons', db.lessons);
    await bulkPutSafe('galleryImages', db.galleryImages);
    await bulkPutSafe('settings', db.settings);
    await bulkPutSafe('broadcasts', db.broadcasts);
    await bulkPutSafe('auditLog', db.auditLog);

    if (decodedMedia.length > 0) {
      await db.mediaBlobs.bulkPut(decodedMedia);
    }
  });

  localStorage.setItem(DEMO_SEED_STORAGE_KEY, 'true');
  localStorage.removeItem(REAL_PHOTOS_UPGRADE_KEY);

  const currentSession = useAuthStore.getState().user;
  if (currentSession) {
    const matched = await db.users
      .filter((u) => !u.deletedAt && u.username === currentSession.username)
      .first();
    if (matched) {
      useAuthStore.getState().setUser(matched);
    }
  }

  return { records: totalRecords, media: decodedMedia.length };
}

export async function clearAllOperationalData(): Promise<void> {
  const currentUser = useAuthStore.getState().user;
  const usersToKeep = currentUser ? await db.users.get(currentUser.id) : undefined;

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }
    if (usersToKeep) {
      await db.users.put(usersToKeep);
    }
  });
  localStorage.setItem(DEMO_SEED_STORAGE_KEY, 'cleared');
  localStorage.removeItem(REAL_PHOTOS_UPGRADE_KEY);
  await ensureSystemDefaults();
}

const demoPhotoCache = new Map<string, Promise<CompressedImageResult>>();

function loadDemoPhoto(publicPath: string): Promise<CompressedImageResult> {
  const existing = demoPhotoCache.get(publicPath);
  if (existing) return existing;

  const task = (async () => {
    const res = await fetch(publicPath);
    if (!res.ok) {
      throw new Error(`Demo rasm yuklanmadi (${res.status}): ${publicPath}`);
    }
    const rawBlob = await res.blob();
    return await compressImage(rawBlob, 800, 0.84);
  })().catch((err) => {
    demoPhotoCache.delete(publicPath);
    throw err;
  });

  demoPhotoCache.set(publicPath, task);
  return task;
}

const GALLERY_PHOTO_PATHS: string[] = [
  '/demo/gal-4.jpg',
  '/demo/hero.jpg',
  '/demo/gal-7.jpg',
  '/demo/gal-6.jpg',
  '/demo/gal-1.jpg',
  '/demo/gal-2.jpg',
  '/demo/gal-13.jpg',
  '/demo/gal-10.jpg',
  '/demo/gal-2.jpg',
  '/demo/gal-8.jpg',
  '/demo/gal-12.jpg',
  '/demo/child-3.jpg',
  '/demo/gal-3.jpg',
  '/demo/gal-1.jpg',
  '/demo/gal-6.jpg',
  '/demo/gal-10.jpg',
  '/demo/gal-11.jpg',
  '/demo/gal-5.jpg',
  '/demo/gal-12.jpg',
  '/demo/hero.jpg',
];

function getGalleryDemoPhotoPath(idx: number, category?: string): string {
  if (idx >= 0 && idx < GALLERY_PHOTO_PATHS.length) {
    return GALLERY_PHOTO_PATHS[idx];
  }
  if (category === 'Ovqatlanish') return '/demo/gal-3.jpg';
  if (category === 'Hovli' || category === 'Sport') return '/demo/gal-6.jpg';
  if (category === 'Xonalar') return '/demo/gal-13.jpg';
  return GALLERY_PHOTO_PATHS[idx % GALLERY_PHOTO_PATHS.length];
}

function getEmployeeDemoPhotoPath(fullName: string, position: string, idx: number): string {
  const pos = position.toLowerCase();
  if (pos.includes('oshpaz')) return '/demo/emp-8.jpg';
  if (pos.includes('hamshira')) return '/demo/emp-7.jpg';
  if (pos.includes('musiqa')) return '/demo/emp-6.jpg';
  if (pos.includes('metodist')) return '/demo/emp-4.jpg';

  if (isLikelyMaleName(fullName)) {
    if (pos.includes('shaxmat')) return '/demo/emp-9.jpg';
    if (pos.includes("qo'riqchi") || pos.includes('qoriqchi')) return '/demo/emp-10.jpg';
    const malePool = ['/demo/emp-3.jpg', '/demo/emp-9.jpg', '/demo/emp-10.jpg'];
    return malePool[idx % malePool.length];
  }

  const femalePool = ['/demo/emp-1.jpg', '/demo/emp-2.jpg', '/demo/emp-5.jpg', '/demo/emp-4.jpg'];
  return femalePool[idx % femalePool.length];
}

function getChildDemoPhotoPath(gender: 'BOY' | 'GIRL', idx: number): string {
  if (gender === 'BOY') {
    const boyPool = ['/demo/child-1.jpg', '/demo/child-4.jpg'];
    return boyPool[idx % boyPool.length];
  }
  const girlPool = [
    '/demo/child-2.jpg',
    '/demo/child-3.jpg',
    '/demo/child-5.jpg',
    '/demo/child-6.jpg',
    '/demo/child-7.jpg',
  ];
  return girlPool[idx % girlPool.length];
}

function isLegacyCartoonBlob(rec?: { fileName?: string; width?: number }): boolean {
  if (!rec) return true;
  if (rec.width && rec.width > 0) return false;
  return /^(hero|gal-\d+|emp-[^/]+|child-[^/]+)\.webp$/i.test(rec.fileName || '');
}

function isLikelyMaleName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('jasur') ||
    lower.includes('otabek') ||
    lower.includes('sardor') ||
    lower.includes('amirbek') ||
    lower.includes('muhammad') ||
    lower.includes('bobur') ||
    lower.includes('behruz') ||
    lower.includes('azizbek') ||
    lower.includes('temur') ||
    lower.includes('islom') ||
    lower.includes('diyor') ||
    lower.includes('bilol')
  );
}

export async function upgradeToRealPhotosIfNeeded(): Promise<number> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  if (localStorage.getItem(REAL_PHOTOS_UPGRADE_KEY) === 'true') return 0;

  const [employees, children, gallery, settings, allBlobs] = await Promise.all([
    db.employees.filter((e) => !e.deletedAt).toArray(),
    db.children.filter((c) => !c.deletedAt).toArray(),
    db.galleryImages.filter((g) => !g.deletedAt).sortBy('sortOrder'),
    getSiteSettings(),
    db.mediaBlobs.toArray(),
  ]);

  const blobMap = new Map(allBlobs.map((b) => [b.id, b]));
  const now = nowISO();
  const newBlobs: {
    id: string;
    blob: Blob;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    createdAt: string;
  }[] = [];
  const oldIdsToDelete: string[] = [];
  let updated = 0;

  const currentHeroBlob = settings.heroImageId ? blobMap.get(settings.heroImageId) : undefined;
  if (!settings.heroImageId || isLegacyCartoonBlob(currentHeroBlob)) {
    const comp = await loadDemoPhoto('/demo/hero.jpg');
    const newHeroId = createId();
    newBlobs.push({
      id: newHeroId,
      blob: comp.blob,
      mimeType: comp.mimeType,
      fileName: 'real-hero.webp',
      width: comp.width,
      height: comp.height,
      createdAt: now,
    });
    if (settings.heroImageId) oldIdsToDelete.push(settings.heroImageId);
    await saveSiteSettings({ ...settings, heroImageId: newHeroId, heroImageUrl: '/demo/hero.jpg' });
    updated += 1;
  }

  for (let i = 0; i < gallery.length; i += 1) {
    const item = gallery[i];
    const rec = item.imageId ? blobMap.get(item.imageId) : undefined;
    if (!item.imageId || isLegacyCartoonBlob(rec)) {
      const demoPath = getGalleryDemoPhotoPath(i, item.category);
      const comp = await loadDemoPhoto(demoPath);
      const newId = createId();
      newBlobs.push({
        id: newId,
        blob: comp.blob,
        mimeType: comp.mimeType,
        fileName: `real-gal-${i + 1}.webp`,
        width: comp.width,
        height: comp.height,
        createdAt: now,
      });
      if (item.imageId) oldIdsToDelete.push(item.imageId);
      await db.galleryImages.update(item.id, {
        imageId: newId,
        fallbackUrl: demoPath,
        updatedAt: now,
      });
      updated += 1;
    }
  }

  for (let i = 0; i < employees.length; i += 1) {
    const emp = employees[i];
    const rec = emp.photoId ? blobMap.get(emp.photoId) : undefined;
    if (!emp.photoId || isLegacyCartoonBlob(rec)) {
      const demoPath = getEmployeeDemoPhotoPath(emp.fullName, emp.position, i);
      const comp = await loadDemoPhoto(demoPath);
      const newId = createId();
      newBlobs.push({
        id: newId,
        blob: comp.blob,
        mimeType: comp.mimeType,
        fileName: `real-emp-${i + 1}.webp`,
        width: comp.width,
        height: comp.height,
        createdAt: now,
      });
      if (emp.photoId) oldIdsToDelete.push(emp.photoId);
      await db.employees.update(emp.id, {
        photoId: newId,
        fallbackPhotoUrl: demoPath,
        updatedAt: now,
      });
      updated += 1;
    }
  }

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    const rec = child.photoId ? blobMap.get(child.photoId) : undefined;
    if (!child.photoId || isLegacyCartoonBlob(rec)) {
      const demoPath = getChildDemoPhotoPath(child.gender, i);
      const comp = await loadDemoPhoto(demoPath);
      const newId = createId();
      newBlobs.push({
        id: newId,
        blob: comp.blob,
        mimeType: comp.mimeType,
        fileName: `real-child-${i + 1}.webp`,
        width: comp.width,
        height: comp.height,
        createdAt: now,
      });
      if (child.photoId) oldIdsToDelete.push(child.photoId);
      await db.children.update(child.id, {
        photoId: newId,
        updatedAt: now,
      });
      updated += 1;
    }
  }

  if (newBlobs.length > 0) {
    await db.mediaBlobs.bulkPut(newBlobs);
  }
  if (oldIdsToDelete.length > 0) {
    await db.mediaBlobs.bulkDelete(oldIdsToDelete);
  }

  localStorage.setItem(REAL_PHOTOS_UPGRADE_KEY, 'true');
  return updated;
}

export async function ensureMissingDemoPhotos(): Promise<number> {
  if (typeof document === 'undefined') return 0;
  const [employees, children] = await Promise.all([
    db.employees.filter((e) => !e.deletedAt).toArray(),
    db.children.filter((c) => !c.deletedAt).toArray(),
  ]);

  const now = nowISO();
  const newBlobs: {
    id: string;
    blob: Blob;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    createdAt: string;
  }[] = [];
  let updated = 0;

  for (let i = 0; i < employees.length; i += 1) {
    const emp = employees[i];
    if (emp.photoId || emp.fallbackPhotoUrl) continue;
    const demoPath = getEmployeeDemoPhotoPath(emp.fullName, emp.position, i);
    const comp = await loadDemoPhoto(demoPath);
    const mId = createId();
    newBlobs.push({
      id: mId,
      blob: comp.blob,
      mimeType: comp.mimeType,
      fileName: `real-emp-${emp.id}.webp`,
      width: comp.width,
      height: comp.height,
      createdAt: now,
    });
    await db.employees.update(emp.id, {
      photoId: mId,
      fallbackPhotoUrl: demoPath,
      updatedAt: now,
    });
    updated += 1;
  }

  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (child.photoId) continue;
    const demoPath = getChildDemoPhotoPath(child.gender, i);
    const comp = await loadDemoPhoto(demoPath);
    const mId = createId();
    newBlobs.push({
      id: mId,
      blob: comp.blob,
      mimeType: comp.mimeType,
      fileName: `real-child-${child.id}.webp`,
      width: comp.width,
      height: comp.height,
      createdAt: now,
    });
    await db.children.update(child.id, { photoId: mId, updatedAt: now });
    updated += 1;
  }

  if (newBlobs.length > 0) {
    await db.mediaBlobs.bulkPut(newBlobs);
  }
  return updated;
}

let autoSeedLock: Promise<void> | null = null;

export async function ensureAutoDemoSeeded(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const flag = localStorage.getItem(DEMO_SEED_STORAGE_KEY);
  if (flag === 'cleared') return false;

  if (!autoSeedLock) {
    autoSeedLock = (async () => {
      const existingChildren = await db.children.filter((c) => !c.deletedAt).count();
      if (!flag && existingChildren === 0) {
        await loadDemoKindergartenData();
      } else {
        await upgradeToRealPhotosIfNeeded();
        await ensureMissingDemoPhotos();
      }
      localStorage.setItem(DEMO_SEED_STORAGE_KEY, 'true');
    })().finally(() => {
      autoSeedLock = null;
    });
  }

  await autoSeedLock;
  return true;
}

export async function loadDemoKindergartenData(): Promise<{
  childrenCount: number;
  groupsCount: number;
  employeesCount: number;
}> {
  await ensureSystemDefaults();
  const session = useAuthStore.getState().user;
  const createdById = session?.id || 'demo-admin';
  const now = nowISO();
  const today = todayDateStr();
  const todayMD = today.slice(5);
  const ym = currentYearMonth();
  const prevMonth = ym.month === 1 ? { year: ym.year - 1, month: 12 } : { year: ym.year, month: ym.month - 1 };
  const weekStart = getMondayOfWeek(today);

  // Hero + 20 Gallery blobs
  const gallerySpecs: [string, string, string, string, string][] = [
    ['Ingliz tili mashg‘uloti', "Mashg'ulotlar", '📚', '#bbf7d0', '#bae6fd'],
    ["Navro'z bayram tadbiri", 'Bayramlar', '🎉', '#fecdd3', '#fef08a'],
    ["Sog'lom tushlik va mevalar", 'Ovqatlanish', '🥗', '#fde68a', '#fed7aa'],
    ["Hovlida quvnoq o'yinlar", 'Hovli', '⚽', '#ddd6fe', '#bfdbfe'],
    ['Rasm chizish darsi', "Mashg'ulotlar", '🎨', '#fbcfe8', '#bae6fd'],
    ['Mental arifmetika klubi', "Mashg'ulotlar", '🧮', '#a7f3d0', '#fef08a'],
    ['Yorug‘ va shinam xonalar', 'Xonalar', '🧸', '#bae6fd', '#e0e7ff'],
    ['Musiqa va ritmika', "Mashg'ulotlar", '🎵', '#fde68a', '#fbcfe8'],
    ['Shaxmat musobaqasi', 'Sport', '♟️', '#cbd5e1', '#bae6fd'],
    ['Kuz hosili bayrami', 'Bayramlar', '🍁', '#fed7aa', '#fde68a'],
    ['Ertalabki badantarbiya', 'Sport', '🤸', '#bbf7d0', '#a7f3d0'],
    ['Ertak o‘qish burchagi', 'Xonalar', '📖', '#e0e7ff', '#fce7f3'],
    ['Nonushta — sutli bo‘tqa', 'Ovqatlanish', '🥣', '#fef08a', '#fed7aa'],
    ['Loydan haykalchalar yasash', "Mashg'ulotlar", '🏺', '#fed7aa', '#fecdd3'],
    ['Yozgi suv o‘yinlari', 'Hovli', '💦', '#bae6fd', '#a7f3d0'],
    ['Bitiruv kechasi', 'Bayramlar', '🎓', '#ddd6fe', '#fde68a'],
    ['Lego va konstruktor', "Mashg'ulotlar", '🧱', '#fecdd3', '#bae6fd'],
    ['Poldnik — meva assorti', 'Ovqatlanish', '🍓', '#bbf7d0', '#fecdd3'],
    ['Sport estafetasi', 'Sport', '🏅', '#fef08a', '#bae6fd'],
    ['Yangi o‘quv xonasi', 'Xonalar', '✨', '#e0e7ff', '#bbf7d0'],
  ];

  const heroComp = await loadDemoPhoto('/demo/hero.jpg');
  const heroMediaId = createId();
  const mediaBatch: {
    id: string;
    blob: Blob;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    createdAt: string;
  }[] = [
    {
      id: heroMediaId,
      blob: heroComp.blob,
      mimeType: heroComp.mimeType,
      fileName: 'real-hero.webp',
      width: heroComp.width,
      height: heroComp.height,
      createdAt: now,
    },
  ];

  const galleryRows: GalleryImage[] = [];
  for (let i = 0; i < gallerySpecs.length; i += 1) {
    const [title, category] = gallerySpecs[i];
    const demoPath = getGalleryDemoPhotoPath(i, category);
    const mId = createId();
    const comp = await loadDemoPhoto(demoPath);
    mediaBatch.push({
      id: mId,
      blob: comp.blob,
      mimeType: comp.mimeType,
      fileName: `real-gal-${i + 1}.webp`,
      width: comp.width,
      height: comp.height,
      createdAt: now,
    });
    galleryRows.push({
      id: createId(),
      title,
      category,
      imageId: mId,
      fallbackUrl: demoPath,
      description: `Leader Kids — ${title.toLowerCase()}`,
      sortOrder: i + 1,
      isVisible: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }
  await db.mediaBlobs.bulkPut(mediaBatch);
  await db.galleryImages.bulkPut(galleryRows);
  await saveSiteSettings({
    ...DEFAULT_SITE_SETTINGS,
    heroImageId: heroMediaId,
    heroImageUrl: '/demo/hero.jpg',
  });

  // 20 Employees
  const empSpecs: Array<[string, string, number, 'FIXED' | 'HOURLY', number, boolean, string]> = [
    ['Malika Karimova', 'Katta tarbiyachi', 8, 'FIXED', 4500000, true, "TDPU, Maktabgacha ta'lim"],
    ['Nodira Toshmatova', "Ingliz tili o'qituvchisi", 6, 'FIXED', 4000000, true, "O'zDJTU, Filologiya"],
    ['Zilola Abdullayeva', 'Tarbiyachi', 5, 'FIXED', 3600000, true, 'Pedagogika kolleji'],
    ['Dilfuza Mirzayeva', 'Logoped-defektolog', 9, 'HOURLY', 75000, true, 'TDPU, Defektologiya'],
    ['Shahnoza Qosimova', 'Tarbiyachi', 4, 'FIXED', 3500000, true, 'JDPU, Pedagogika'],
    ['Kamola Yusupova', 'Rus tili o‘qituvchisi', 7, 'FIXED', 3800000, true, "O'zMU, Rus filologiyasi"],
    ['Aziza Raxmatullayeva', 'Musiqa rahbari', 6, 'FIXED', 3400000, true, 'Konservatoriya'],
    ['Jasur Xolmatov', 'Sport va gimnastika murabbiyi', 5, 'FIXED', 3600000, true, "O'zDJTSU"],
    ['Nigora Ismoilova', 'Bolalar psixologi', 7, 'FIXED', 4100000, true, 'O‘zMU, Psixologiya'],
    ['Gulnora Saidova', 'Bosh oshpaz', 10, 'FIXED', 4200000, false, 'Oshpazlik kolleji'],
    ['Sevara Raximova', 'Tarbiyachi yordamchisi', 3, 'FIXED', 2600000, false, "O'rta maxsus"],
    ['Feruza Alimova', 'Tarbiyachi yordamchisi', 4, 'FIXED', 2650000, false, "O'rta maxsus"],
    ['Madina Tursunova', 'Mental arifmetika ustozi', 4, 'HOURLY', 70000, true, 'TATU, Matematika'],
    ['Barno Nazarova', 'Hamshira', 8, 'FIXED', 3500000, true, 'Tibbiyot kolleji'],
    ['Otabek Normurodov', 'Shaxmat murabbiyi', 6, 'HOURLY', 65000, true, 'Respublika shaxmat maktabi'],
    ['Mohira Rustamova', 'Tarbiyachi', 5, 'FIXED', 3550000, false, 'TDPU'],
    ['Dildora Ergasheva', 'Oshpaz yordamchisi', 3, 'FIXED', 2500000, false, "O'rta maxsus"],
    ['Sardorbek Mamatov', "Qo'riqchi", 6, 'FIXED', 2800000, false, "O'rta maxsus"],
    ['Zuhra Zokirova', 'Tozalik xodimasi', 4, 'FIXED', 2300000, false, "O'rta maxsus"],
    ['Umida G‘aniyeva', 'Metodist', 11, 'FIXED', 4600000, true, 'TDPU Magistratura'],
  ];

  const employeesData: Employee[] = [];
  const empMediaBatch: {
    id: string;
    blob: Blob;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    createdAt: string;
  }[] = [];
  for (let idx = 0; idx < empSpecs.length; idx += 1) {
    const [fullName, position, exp, salaryType, pay, showOnSite, education] = empSpecs[idx];
    const demoPath = getEmployeeDemoPhotoPath(fullName, position, idx);
    const photoId = createId();
    const comp = await loadDemoPhoto(demoPath);
    empMediaBatch.push({
      id: photoId,
      blob: comp.blob,
      mimeType: comp.mimeType,
      fileName: `real-emp-${idx + 1}.webp`,
      width: comp.width,
      height: comp.height,
      createdAt: now,
    });
    employeesData.push({
      id: createId(),
      fullName,
      position,
      phone: `+998 90 ${210 + idx} 11 ${String(10 + idx).padStart(2, '0')}`,
      photoId,
      fallbackPhotoUrl: demoPath,
      hireDate: `202${idx % 4}-0${(idx % 8) + 1}-10`,
      birthDate: idx === 0 ? `1992-${todayMD}` : `199${idx % 9}-0${(idx % 8) + 1}-14`,
      education,
      experienceYears: exp,
      bio: `${position} sifatida ${exp} yillik tajribaga ega mutaxassis.`,
      salaryType,
      baseSalary: salaryType === 'FIXED' ? pay : 0,
      hourlyRate: salaryType === 'HOURLY' ? pay : 0,
      showOnSite,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }
  await db.mediaBlobs.bulkPut(empMediaBatch);
  await db.employees.bulkPut(employeesData);

  // Employee attendance for today (20 records)
  const empAttRows: EmployeeAttendance[] = employeesData.map((emp, idx) => ({
    id: createId(),
    employeeId: emp.id,
    date: today,
    status: idx === 17 ? 'LATE' : 'PRESENT',
    arrivalTime: idx === 17 ? '08:25' : '07:50',
    hoursWorked: 8,
    markedById: createdById,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }));
  await db.employeeAttendance.bulkPut(empAttRows);

  // Create demo buxgalter & tarbiyachi accounts if missing
  const existingUsers = await db.users.toArray();
  if (!existingUsers.some((u) => u.username === 'buxgalter')) {
    await db.users.add({
      id: createId(),
      username: 'buxgalter',
      fullName: 'Otabek Buxgalter',
      role: 'BUXGALTER',
      passwordHash: await hashPassword('7777'),
      employeeId: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }
  if (!existingUsers.some((u) => u.username === 'tarbiyachi')) {
    await db.users.add({
      id: createId(),
      username: 'tarbiyachi',
      fullName: employeesData[0].fullName,
      role: 'TARBIYACHI',
      passwordHash: await hashPassword('7777'),
      employeeId: employeesData[0].id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
  }

  // 6 Groups
  const groupsData: Group[] = [
    {
      id: createId(),
      name: 'Ilk qadam',
      ageRange: '2-3 yosh',
      minAge: 2,
      maxAge: 3,
      capacity: 14,
      room: '101-xona',
      monthlyFee: 1600000,
      color: '#F59E0B',
      description: 'Kichik yoshdagi bolalar uchun moslashuv va sensor rivojlanish guruhi.',
      teacherId: employeesData[2].id,
      assistantId: employeesData[10].id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      name: 'Kichkintoy',
      ageRange: '3-4 yosh',
      minAge: 3,
      maxAge: 4,
      capacity: 16,
      room: '102-xona',
      monthlyFee: 1700000,
      color: '#EC4899',
      description: "Nutq o'stirish, ijod va o'yinlar guruhi.",
      teacherId: employeesData[4].id,
      assistantId: employeesData[11].id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      name: 'Yulduzcha',
      ageRange: '4-5 yosh',
      minAge: 4,
      maxAge: 5,
      capacity: 18,
      room: '103-xona',
      monthlyFee: 1850000,
      color: '#0EA5E9',
      description: "Ingliz tili, mantiq va musiqiy mashg'ulotlar guruhi.",
      teacherId: employeesData[0].id,
      assistantId: employeesData[10].id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      name: 'Kamalak',
      ageRange: '4-5 yosh',
      minAge: 4,
      maxAge: 5,
      capacity: 18,
      room: '201-xona',
      monthlyFee: 1850000,
      color: '#8B5CF6',
      description: "Rasm, ijodkorlik va rus tili yo'nalishidagi guruh.",
      teacherId: employeesData[15].id,
      assistantId: employeesData[11].id,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      name: 'Bilimdon',
      ageRange: '5-6 yosh',
      minAge: 5,
      maxAge: 6,
      capacity: 20,
      room: '202-xona',
      monthlyFee: 2000000,
      color: '#10B981',
      description: 'Maktabgacha tayyorlov, matematika va savodxonlik.',
      teacherId: employeesData[1].id,
      assistantId: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: createId(),
      name: 'Leader Kids Pro',
      ageRange: '6-7 yosh',
      minAge: 6,
      maxAge: 7,
      capacity: 20,
      room: '203-xona',
      monthlyFee: 2200000,
      color: '#06B6D4',
      description: 'Chuqurlashtirilgan ingliz tili, mental arifmetika va shaxmat.',
      teacherId: employeesData[19].id,
      assistantId: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];
  await db.groups.bulkPut(groupsData);

  // 20 Children + Parents + Charges + 25+ Payments + Debtors
  const demoKids: Array<[string, string, string, 'BOY' | 'GIRL', number, string]> = [
    ['Alimov', 'Amirbek', "Farhod o'g'li", 'BOY', 0, '2023-06-15'],
    ['Karimova', 'Yasmina', 'Dilshod qizi', 'GIRL', 0, '2023-03-22'],
    ['Tursunov', 'Muhammadali', "Sardor o'g'li", 'BOY', 0, '2023-01-10'],
    ['Ismoilova', 'Imona', 'Aziz qizi', 'GIRL', 1, '2022-08-05'],
    ['Rasulov', 'Boburbek', "Akmal o'g'li", 'BOY', 1, '2022-11-18'],
    ['Xolmatova', 'Madina', 'Rustam qizi', 'GIRL', 1, `2022-${todayMD}`],
    ['Rustamov', 'Sardor', "Jahongir o'g'li", 'BOY', 2, '2021-09-28'],
    ['Qodirova', 'Rayhona', 'Olim qizi', 'GIRL', 2, '2021-12-09'],
    ['Saidov', 'Behruz', "Sherzod o'g'li", 'BOY', 2, '2021-07-19'],
    ['Nazarova', 'Muslima', 'Sanjar qizi', 'GIRL', 2, '2021-09-25'],
    ['Yusupov', 'Azizbek', "Baxtiyor o'g'li", 'BOY', 3, '2021-05-14'],
    ['Ganieva', 'Shukrona', 'Timur qizi', 'GIRL', 3, '2021-08-30'],
    ['Mamatov', 'Temurbek', "Jasur o'g'li", 'BOY', 3, '2021-03-11'],
    ['Zokirova', 'Laylo', 'Ravshan qizi', 'GIRL', 4, '2020-04-20'],
    ['Ergashev', 'Islombek', "Ulug'bek o'g'li", 'BOY', 4, '2020-10-04'],
    ['Abdullayeva', 'Soliha', 'Umid qizi', 'GIRL', 4, '2020-06-12'],
    ['Raximov', 'Diyorbek', "Anvar o'g'li", 'BOY', 5, '2019-11-08'],
    ['Mirzayeva', 'Malika', 'Jamshid qizi', 'GIRL', 5, '2019-09-17'],
    ['Toshmatov', 'Bilol', "Nodir o'g'li", 'BOY', 5, '2020-01-23'],
    ['Xasanova', 'Sofiya', 'Kamol qizi', 'GIRL', 5, '2019-12-02'],
  ];

  const parentsList: Parent[] = [];
  const childrenList: Child[] = [];
  const childMediaBatch: {
    id: string;
    blob: Blob;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    createdAt: string;
  }[] = [];
  const chargesList: MonthlyCharge[] = [];
  const paymentsList: Payment[] = [];
  const cashList: CashTransaction[] = [];
  const followUpsList: DebtorFollowUp[] = [];

  const methods: PaymentMethod[] = ['CASH', 'CARD', 'CLICK', 'PAYME', 'TRANSFER'];

  for (let idx = 0; idx < demoKids.length; idx += 1) {
    const [lastName, firstName, middleName, gender, gIdx, dob] = demoKids[idx];
    const parentId = createId();
    const childId = createId();
    const group = groupsData[gIdx];
    const fatherPhone = `+998 90 ${310 + idx} 12 ${String(10 + idx).padStart(2, '0')}`;
    const motherPhone = `+998 91 ${410 + idx} 45 ${String(20 + idx).padStart(2, '0')}`;
    const childDemoPath = getChildDemoPhotoPath(gender, idx);
    const childComp = await loadDemoPhoto(childDemoPath);
    const childPhotoId = createId();
    childMediaBatch.push({
      id: childPhotoId,
      blob: childComp.blob,
      mimeType: childComp.mimeType,
      fileName: `real-child-${idx + 1}.webp`,
      width: childComp.width,
      height: childComp.height,
      createdAt: now,
    });

    parentsList.push({
      id: parentId,
      fatherName: `${lastName} Farhod`,
      fatherPhone,
      fatherWorkplace: idx % 2 === 0 ? 'IT Park' : 'Tadbirkor',
      motherName: `${lastName} Dilnoza`,
      motherPhone,
      motherWorkplace: idx % 3 === 0 ? "O'qituvchi" : 'Shifokor',
      address: `Toshkent, Yunusobod tumani, ${idx + 12}-uy`,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    childrenList.push({
      id: childId,
      firstName,
      lastName,
      middleName,
      birthDate: dob,
      gender,
      photoId: childPhotoId,
      groupId: group.id,
      parentId,
      enrolledAt: '2025-09-01',
      monthlyFee: group.monthlyFee,
      discountType: idx % 5 === 0 ? 'PERCENT' : 'NONE',
      discountValue: idx % 5 === 0 ? 10 : 0,
      status: 'ACTIVE',
      documents: [],
      allergies: idx === 2 || idx === 11 ? 'Asalga yengil allergiya' : '',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    const discountAmt = idx % 5 === 0 ? Math.round(group.monthlyFee * 0.1) : 0;
    const finalAmt = group.monthlyFee - discountAmt;

    // Previous month paid charges for 12 children (so Payments > 20 items & charts are rich)
    if (idx < 12) {
      const prevChargeId = createId();
      const prevPayId = createId();
      const prevCashId = createId();
      const prevDate = `${prevMonth.year}-${String(prevMonth.month).padStart(2, '0')}-0${(idx % 8) + 1}`;
      const prevReceipt = `CHK-${prevMonth.year}${String(prevMonth.month).padStart(2, '0')}-${1001 + idx}`;
      const prevMethod = methods[(idx + 1) % methods.length];

      chargesList.push({
        id: prevChargeId,
        childId,
        year: prevMonth.year,
        month: prevMonth.month,
        baseAmount: group.monthlyFee,
        discountAmount: discountAmt,
        finalAmount: finalAmt,
        paidAmount: finalAmt,
        status: 'PAID',
        dueDate: `${prevMonth.year}-${String(prevMonth.month).padStart(2, '0')}-10`,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      cashList.push({
        id: prevCashId,
        type: 'IN',
        source: 'PAYMENT',
        amount: finalAmt,
        method: prevMethod,
        channel: prevMethod === 'CASH' ? 'CASH' : 'BANK',
        date: prevDate,
        description: `To'lov (${prevReceipt}): ${lastName} ${firstName}`,
        referenceId: prevPayId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      paymentsList.push({
        id: prevPayId,
        receiptNumber: prevReceipt,
        childId,
        monthlyChargeId: prevChargeId,
        year: prevMonth.year,
        month: prevMonth.month,
        amount: finalAmt,
        method: prevMethod,
        paymentDate: prevDate,
        status: 'COMPLETED',
        createdById,
        cashTransactionId: prevCashId,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }

    // Current month charges: 12 full paid, 4 partial, 4 unpaid (8 debtors!)
    let paidAmt = finalAmt;
    let status: 'PAID' | 'PARTIAL' | 'UNPAID' = 'PAID';
    if (idx >= 12 && idx < 16) {
      paidAmt = Math.round(finalAmt * 0.5);
      status = 'PARTIAL';
    } else if (idx >= 16) {
      paidAmt = 0;
      status = 'UNPAID';
    }

    const chargeId = createId();
    chargesList.push({
      id: chargeId,
      childId,
      year: ym.year,
      month: ym.month,
      baseAmount: group.monthlyFee,
      discountAmount: discountAmt,
      finalAmount: finalAmt,
      paidAmount: paidAmt,
      status,
      dueDate: addDaysStr(today, -(6 + (idx % 12))),
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    if (paidAmt > 0) {
      const paymentId = createId();
      const cashTxId = createId();
      const method = methods[idx % methods.length];
      const payDate = addDaysStr(today, -(idx % 9));
      const receipt = `CHK-${ym.year}${String(ym.month).padStart(2, '0')}-${2001 + idx}`;

      cashList.push({
        id: cashTxId,
        type: 'IN',
        source: 'PAYMENT',
        amount: paidAmt,
        method,
        channel: method === 'CASH' ? 'CASH' : 'BANK',
        date: payDate,
        description: `To'lov (${receipt}): ${lastName} ${firstName}`,
        referenceId: paymentId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      paymentsList.push({
        id: paymentId,
        receiptNumber: receipt,
        childId,
        monthlyChargeId: chargeId,
        year: ym.year,
        month: ym.month,
        amount: paidAmt,
        method,
        paymentDate: payDate,
        status: 'COMPLETED',
        createdById,
        cashTransactionId: cashTxId,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }

    if (idx === 14 || idx === 17) {
      followUpsList.push({
        id: createId(),
        childId,
        note: "Ota-onaga qo'ng'iroq qilindi, shu hafta to'lashini aytdi",
        calledAt: addDaysStr(today, -1) + 'T10:30:00.000Z',
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    }
  }

  await db.mediaBlobs.bulkPut(childMediaBatch);
  await db.parents.bulkPut(parentsList);
  await db.children.bulkPut(childrenList);
  await db.monthlyCharges.bulkPut(chargesList);
  await db.payments.bulkPut(paymentsList);
  await db.debtorFollowUps.bulkPut(followUpsList);

  // Attendance for last 5 days × 20 children = 100 records
  const attRows: Attendance[] = [];
  for (let d = 4; d >= 0; d -= 1) {
    const dStr = addDaysStr(today, -d);
    childrenList.forEach((ch, idx) => {
      const statuses: AttendanceStatus[] = ['PRESENT', 'PRESENT', 'PRESENT', 'PRESENT', 'LATE', 'SICK', 'ABSENT'];
      const st = statuses[(idx + d) % statuses.length];
      attRows.push({
        id: createId(),
        childId: ch.id,
        groupId: ch.groupId!,
        date: dStr,
        status: st,
        arrivalTime: st === 'PRESENT' ? '08:25' : st === 'LATE' ? '09:15' : '',
        markedById: createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    });
  }
  await db.attendance.bulkPut(attRows);

  // 20 Warehouse Products + 20 Stock Movements
  const productSpecs: Array<[string, string, string, number, number, number]> = [
    ['Guruch (Lazer)', 'Don mahsulotlari', 'kg', 10, 35, 22000],
    ['Sut (tabiiy)', 'Sut mahsulotlari', 'litr', 15, 12, 11000],
    ['Olma', 'Mevalar', 'kg', 10, 28, 14000],
    ["Mol go'shti", "Go'sht", 'kg', 8, 16, 95000],
    ["Sariyog'", 'Sut mahsulotlari', 'kg', 5, 4, 88000],
    ['Tovuq filesi', "Go'sht", 'kg', 10, 18, 48000],
    ['Tuxum', 'Oziq-ovqat', 'dona', 60, 120, 1500],
    ['Kartoshka', 'Sabzavot', 'kg', 20, 45, 7000],
    ['Sabzi', 'Sabzavot', 'kg', 15, 30, 6000],
    ['Piyoz', 'Sabzavot', 'kg', 15, 25, 5000],
    ['Grechka', 'Don mahsulotlari', 'kg', 10, 22, 18000],
    ['Makaron', 'Don mahsulotlari', 'kg', 10, 24, 14000],
    ['Shakar', 'Oziq-ovqat', 'kg', 10, 8, 15500],
    ['Un (oliy nav)', 'Oziq-ovqat', 'kg', 20, 40, 8500],
    ['Banan', 'Mevalar', 'kg', 8, 15, 24000],
    ['Tvorog', 'Sut mahsulotlari', 'kg', 6, 11, 38000],
    ['Salfetka', "Xo'jalik", 'pachka', 15, 10, 9000],
    ['Suyuq sovun', "Xo'jalik", 'litr', 5, 12, 22000],
    ['A4 qog‘oz', "O'quv qurollari", 'pachka', 4, 9, 52000],
    ['Rangli qalamlar', "O'quv qurollari", 'quti', 10, 18, 19000],
  ];

  const productsData: Product[] = productSpecs.map(([name, category, unit, minQ, curQ, price]) => ({
    id: createId(),
    name,
    category,
    unit,
    minQuantity: minQ,
    currentQuantity: curQ,
    lastPrice: price,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }));
  await db.products.bulkPut(productsData);

  const movs: StockMovement[] = productsData.map((p, idx) => ({
    id: createId(),
    productId: p.id,
    type: 'IN',
    quantity: p.currentQuantity,
    unitPrice: p.lastPrice,
    totalPrice: p.currentQuantity * p.lastPrice,
    supplier: idx % 2 === 0 ? 'Yunusobod Dehqon Bozori' : 'Metro Market Ulgurji',
    date: addDaysStr(today, -(idx % 7)),
    linkToExpense: false,
    createdById,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }));
  await db.stockMovements.bulkPut(movs);

  // 20 Expenses + Cash Transactions
  const cats = await db.expenseCategories.toArray();
  const catByName = (part: string) =>
    cats.find((c) => c.name.toLowerCase().includes(part.toLowerCase())) || cats[0];

  const expenseSpecs: Array<[string, string, number, PaymentMethod, number]> = [
    ['Oziq-ovqat', 'Haftalik meva va sabzavotlar', 1450000, 'CASH', 1],
    ['Oziq-ovqat', "Go'sht va sut mahsulotlari xaridi", 2200000, 'CASH', 2],
    ['Kommunal', "Elektr energiyasi to'lovi", 850000, 'TRANSFER', 3],
    ['Kommunal', "Tabiiy gaz va issiq suv to'lovi", 620000, 'TRANSFER', 4],
    ['Ijara', 'Bino oylik ijarasi', 8500000, 'TRANSFER', 5],
    ["O'yinchoq", 'Montessori sensor to‘plamlari', 980000, 'CARD', 6],
    ['Reklama', 'Instagram va Telegram target reklama', 550000, 'CARD', 7],
    ["Ta'mirlash", '102-xona eshik qulfi va bo‘yoq', 380000, 'CASH', 8],
    ['Oziq-ovqat', 'Ichimlik suvi (19L butilka 20 dona)', 360000, 'CASH', 9],
    ['Boshqa', 'Tozalik va dezinfeksiya vositalari', 440000, 'CASH', 10],
    ['Kommunal', 'Yuqori tezlikdagi internet', 280000, 'TRANSFER', 11],
    ["O'yinchoq", 'Bolalar kitoblari va rasmli ensiklopediya', 670000, 'CARD', 12],
    ['Oziq-ovqat', 'Non va shirinlik mahsulotlari', 510000, 'CASH', 13],
    ['Reklama', 'Tashqi banner va flayerlar chop etish', 490000, 'TRANSFER', 14],
    ["Ta'mirlash", 'Hovli o‘yin maydonchasi ta’miri', 760000, 'CASH', 15],
    ['Boshqa', 'Dori qutisi va birinchi yordam jihozlari', 310000, 'CASH', 16],
    ["O'yinchoq", 'Rasm chizish bo‘yoqlari va albomlar', 420000, 'CARD', 17],
    ['Oziq-ovqat', 'Oshxona idish-tovoqlari yangilash', 640000, 'CASH', 18],
    ['Boshqa', 'Tadbir uchun sharlar va bezaklar', 290000, 'CASH', 19],
    ['Maosh', 'Tarbiyachilar uchun avans to‘lovi', 3200000, 'CASH', 20],
  ];

  const demoExpenses: Expense[] = expenseSpecs.map(([catKey, title, amount, method, daysAgo]) => {
    const expId = createId();
    const ctxId = createId();
    const date = addDaysStr(today, -daysAgo);

    cashList.push({
      id: ctxId,
      type: 'OUT',
      source: 'EXPENSE',
      amount,
      method,
      channel: method === 'CASH' ? 'CASH' : 'BANK',
      date,
      description: `Xarajat: ${title}`,
      referenceId: expId,
      createdById,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    return {
      id: expId,
      categoryId: catByName(catKey).id,
      title,
      amount,
      date,
      method,
      cashTransactionId: ctxId,
      createdById,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  });

  await db.cashTransactions.bulkPut(cashList);
  await db.expenses.bulkPut(demoExpenses);

  // 20 Dishes + 24 Weekly Menu Items (Mon-Sat x 4 meals)
  const dishSpecs: Array<[string, MealType, string, string, number]> = [
    ["Sutli guruch bo'tqasi", 'BREAKFAST', "Guruch, sut, sariyog'", 'Laktoza', 280],
    ["Sabzavotli tovuq sho'rva", 'LUNCH', "Tovuq go'shti, kartoshka, sabzi", '', 350],
    ['Olma va tvorogli pishiriq', 'SNACK', 'Olma, tvorog, un', 'Gluten, laktoza', 210],
    ['Grechka va bug‘da kotlet', 'DINNER', "Grechka, mol go'shti", '', 320],
    ['Manniy bo‘tqa va asal', 'BREAKFAST', 'Manniy yorma, sut', 'Laktoza, gluten', 270],
    ['Mastava (mol go‘shti bilan)', 'LUNCH', "Guruch, mol go'shti, sabzavot", '', 380],
    ['Banan va kefir', 'SNACK', 'Banan, kefir', 'Laktoza', 180],
    ['Kartoshka pyuresi va baliq', 'DINNER', 'Kartoshka, sudak baliq', 'Baliq', 310],
    ['Ovsyan bo‘tqa mevalar bilan', 'BREAKFAST', 'Suli yormasi, sut, olma', 'Laktoza', 260],
    ['Moshxo‘rda', 'LUNCH', 'Mosh, guruch, sabzi', '', 340],
    ['Olma sharbati va pechenye', 'SNACK', 'Tabiiy sharbat, pechenye', 'Gluten', 190],
    ['Makaron va tovuq tefteli', 'DINNER', 'Makaron, tovuq qiymasi', 'Gluten', 330],
    ['Omlet va pishloqli non', 'BREAKFAST', 'Tuxum, sut, pishloq', 'Tuxum, laktoza', 290],
    ['Teftelli sho‘rva', 'LUNCH', "Mol go'shti, kartoshka", '', 360],
    ['Meva assorti', 'SNACK', 'Olma, banan, nok', '', 160],
    ['Sabzavotli ragu va go‘sht', 'DINNER', "Qovoqcha, sabzi, go'sht", '', 300],
    ['Tvorogli zapekanka', 'BREAKFAST', 'Tvorog, tuxum, smetana', 'Laktoza, tuxum', 285],
    ['Lag‘mon (bolalar uslubida)', 'LUNCH', "Ugra, mol go'shti, bulg‘or", 'Gluten', 370],
    ['Kisel va bulochka', 'SNACK', 'Gilos, kraxmal, bulochka', 'Gluten', 200],
    ['Guruchli kotlet va salat', 'DINNER', 'Guruch, sabzi salati', '', 315],
  ];

  const dishesData: Dish[] = dishSpecs.map(([name, mealType, ingredients, allergens, calories]) => ({
    id: createId(),
    name,
    mealType,
    ingredients,
    allergens,
    calories,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }));
  await db.dishes.bulkPut(dishesData);

  const menuRows: MenuItem[] = [];
  const mealsOrder: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'];
  for (let d = 1; d <= 6; d += 1) {
    mealsOrder.forEach((mt) => {
      const candidates = dishesData.filter((x) => x.mealType === mt);
      const dish = candidates[(d - 1) % candidates.length];
      menuRows.push({
        id: createId(),
        weekStartDate: weekStart,
        dayOfWeek: d,
        mealType: mt,
        dishId: dish.id,
        dishName: dish.name,
        ingredients: dish.ingredients,
        allergens: dish.allergens,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
    });
  }
  await db.menuItems.bulkPut(menuRows);

  // 20 Conflict-free Schedule Lessons
  const lessonSpecs: Array<[number, number, string, string, string, number, string, boolean, number, string]> = [
    [0, 1, '09:00', '09:30', 'Sensorika va ranglar', 2, '101-xona', false, 0, '#F59E0B'],
    [1, 1, '09:00', '09:40', 'Nutq o‘stirish', 4, '102-xona', false, 0, '#EC4899'],
    [2, 1, '09:00', '09:45', 'Ingliz tili', 1, '103-xona', false, 0, '#0EA5E9'],
    [3, 1, '09:00', '09:45', 'Rus tili', 5, '201-xona', false, 0, '#8B5CF6'],
    [4, 1, '09:00', '09:45', 'Matematika asoslari', 12, '202-xona', false, 0, '#10B981'],
    [5, 1, '09:00', '09:45', 'Savodxonlik', 19, '203-xona', false, 0, '#06B6D4'],
    [0, 2, '10:00', '10:30', 'Musiqa va ritmika', 6, 'Musiqa zali', false, 0, '#F59E0B'],
    [1, 2, '10:00', '10:40', 'Gimnastika', 7, 'Sport zali', false, 0, '#10B981'],
    [2, 2, '10:00', '10:45', 'Logoped mashg‘uloti', 3, '103-xona', false, 0, '#0EA5E9'],
    [3, 2, '10:00', '10:45', 'Rasm va ijod', 15, '201-xona', false, 0, '#EC4899'],
    [4, 2, '10:00', '10:45', 'Mental arifmetika', 12, '202-xona', true, 250000, '#10B981'],
    [5, 2, '10:00', '10:45', 'Shaxmat klubi', 14, '203-xona', true, 200000, '#8B5CF6'],
    [0, 3, '09:30', '10:00', 'Loydan yasash', 2, '101-xona', false, 0, '#F59E0B'],
    [1, 3, '09:30', '10:10', 'Ingliz tili o‘yinlari', 1, '102-xona', false, 0, '#0EA5E9'],
    [2, 4, '10:30', '11:15', 'Musiqa va qo‘shiq', 6, 'Musiqa zali', false, 0, '#EC4899'],
    [3, 4, '10:30', '11:15', 'Atrof-muhit bilan tanishuv', 15, '201-xona', false, 0, '#10B981'],
    [4, 5, '09:30', '10:15', 'Ingliz tili (Speaking)', 1, '202-xona', true, 220000, '#0EA5E9'],
    [5, 5, '10:30', '11:15', 'Sport va karate', 7, 'Sport zali', true, 240000, '#F59E0B'],
    [4, 6, '10:00', '10:45', 'Mantiqiy o‘yinlar', 8, '202-xona', false, 0, '#8B5CF6'],
    [5, 6, '10:00', '10:45', 'Logika va nutq', 3, '203-xona', false, 0, '#06B6D4'],
  ];

  const lessonsRows: ScheduleLesson[] = lessonSpecs.map(
    ([gIdx, dayOfWeek, startTime, endTime, subject, empIdx, room, isPaidClub, clubPrice, color], idx) => ({
      id: createId(),
      groupId: groupsData[gIdx].id,
      dayOfWeek,
      startTime,
      endTime,
      subject,
      teacherId: employeesData[empIdx].id,
      teacherName: employeesData[empIdx].fullName,
      room,
      isPaidClub,
      clubPrice,
      participants: isPaidClub
        ? [
            {
              childId: childrenList[13 + (idx % 6)].id,
              childName: `${childrenList[13 + (idx % 6)].lastName} ${childrenList[13 + (idx % 6)].firstName}`,
            },
          ]
        : [],
      color,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    })
  );
  await db.lessons.bulkPut(lessonsRows);

  localStorage.setItem(DEMO_SEED_STORAGE_KEY, 'true');
  localStorage.setItem(REAL_PHOTOS_UPGRADE_KEY, 'true');

  await logAudit({
    action: 'DEMO_SEED',
    entity: 'System',
    description: "20 tadan demo ma'lumotlar yuklandi (20 bola, 20 ishchi, 20+ to'lov/xarajat/sklad/dars/galereya)",
  });

  return {
    childrenCount: childrenList.length,
    groupsCount: groupsData.length,
    employeesCount: employeesData.length,
  };
}
