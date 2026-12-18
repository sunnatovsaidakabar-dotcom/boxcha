import JSZip from 'jszip';
import { db } from '@/db/dexie';
import { getSiteSettings } from './settings';
import { blobToDataUrl } from '@/lib/image';
import { getMondayOfWeek, nowISO, todayDateStr } from '@/lib/format';
import type { PublishedSiteData } from '@/types';

async function buildBasePublishPayload() {
  const [settings, children, employees, groups, gallery, menuItems, lessons] = await Promise.all([
    getSiteSettings(),
    db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    db.employees.filter((e) => !e.deletedAt && e.isActive && e.showOnSite).toArray(),
    db.groups.filter((g) => !g.deletedAt && g.isActive).toArray(),
    db.galleryImages.filter((g) => !g.deletedAt && g.isVisible).sortBy('sortOrder'),
    db.menuItems.filter((m) => !m.deletedAt && m.weekStartDate === getMondayOfWeek()).toArray(),
    db.lessons.filter((l) => !l.deletedAt).toArray(),
  ]);

  const groupMap = new Map(groups.map((g) => [g.id, g.name]));
  return { settings, children, employees, groups, gallery, menuItems, lessons, groupMap };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPublishZip(): Promise<void> {
  const { settings, children, employees, groups, gallery, menuItems, lessons, groupMap } =
    await buildBasePublishPayload();

  const zip = new JSZip();
  const imagesFolder = zip.folder('images');

  const packMedia = async (mediaId?: string | null, fallback?: string | null): Promise<string | null> => {
    if (!mediaId) return fallback || null;
    const media = await db.mediaBlobs.get(mediaId);
    if (!media?.blob || !imagesFolder) return fallback || null;
    const ext = media.mimeType.includes('png')
      ? 'png'
      : media.mimeType.includes('jpeg') || media.mimeType.includes('jpg')
        ? 'jpg'
        : 'webp';
    const fileName = `${mediaId}.${ext}`;
    imagesFolder.file(fileName, media.blob);
    return `/images/${fileName}`;
  };

  const heroImageUrl = (await packMedia(settings.heroImageId, settings.heroImageUrl)) || '';
  const publishedEmployees = await Promise.all(
    employees.map(async (e) => ({
      id: e.id,
      fullName: e.fullName,
      position: e.position,
      experienceYears: e.experienceYears,
      education: e.education,
      bio: e.bio,
      imagePath: await packMedia(e.photoId, e.fallbackPhotoUrl),
    }))
  );
  const publishedGallery = await Promise.all(
    gallery.map(async (g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      description: g.description,
      sortOrder: g.sortOrder,
      imagePath: await packMedia(g.imageId, g.fallbackUrl),
    }))
  );

  const siteData: PublishedSiteData = {
    published: true,
    publishedAt: nowISO(),
    settings: {
      ...settings,
      heroImageId: null,
      heroImageUrl,
    },
    stats: {
      childrenCount: children.length,
      employeesCount: employees.length,
      groupsCount: groups.length,
      experienceYears: settings.experienceYears,
    },
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      ageRange: g.ageRange,
      capacity: g.capacity,
      monthlyFee: g.monthlyFee,
      description: g.description,
      color: g.color,
    })),
    employees: publishedEmployees,
    gallery: publishedGallery,
    menu: menuItems.map((m) => ({
      dayOfWeek: m.dayOfWeek,
      mealType: m.mealType,
      dishName: m.dishName,
      ingredients: m.ingredients,
      allergens: m.allergens,
    })),
    lessons: lessons.map((l) => ({
      groupName: groupMap.get(l.groupId) || 'Guruh',
      dayOfWeek: l.dayOfWeek,
      startTime: l.startTime,
      endTime: l.endTime,
      subject: l.subject,
      teacherName: l.teacherName,
      room: l.room,
    })),
  };

  zip.file('site-data.json', JSON.stringify(siteData, null, 2));
  const content = await zip.generateAsync({ type: 'blob' });
  triggerDownload(content, `bogcha-publish-${todayDateStr()}.zip`);
}

export async function downloadPublishSingleJson(): Promise<void> {
  const { settings, children, employees, groups, gallery, menuItems, lessons, groupMap } =
    await buildBasePublishPayload();

  const toInlineUrl = async (mediaId?: string | null, fallback?: string | null): Promise<string | null> => {
    if (!mediaId) return fallback || null;
    const media = await db.mediaBlobs.get(mediaId);
    if (!media?.blob) return fallback || null;
    return await blobToDataUrl(media.blob);
  };

  const heroImageUrl = (await toInlineUrl(settings.heroImageId, settings.heroImageUrl)) || '';
  const publishedEmployees = await Promise.all(
    employees.map(async (e) => ({
      id: e.id,
      fullName: e.fullName,
      position: e.position,
      experienceYears: e.experienceYears,
      education: e.education,
      bio: e.bio,
      imagePath: await toInlineUrl(e.photoId, e.fallbackPhotoUrl),
    }))
  );
  const publishedGallery = await Promise.all(
    gallery.map(async (g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      description: g.description,
      sortOrder: g.sortOrder,
      imagePath: await toInlineUrl(g.imageId, g.fallbackUrl),
    }))
  );

  const siteData: PublishedSiteData = {
    published: true,
    publishedAt: nowISO(),
    settings: {
      ...settings,
      heroImageId: null,
      heroImageUrl,
    },
    stats: {
      childrenCount: children.length,
      employeesCount: employees.length,
      groupsCount: groups.length,
      experienceYears: settings.experienceYears,
    },
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      ageRange: g.ageRange,
      capacity: g.capacity,
      monthlyFee: g.monthlyFee,
      description: g.description,
      color: g.color,
    })),
    employees: publishedEmployees,
    gallery: publishedGallery,
    menu: menuItems.map((m) => ({
      dayOfWeek: m.dayOfWeek,
      mealType: m.mealType,
      dishName: m.dishName,
      ingredients: m.ingredients,
      allergens: m.allergens,
    })),
    lessons: lessons.map((l) => ({
      groupName: groupMap.get(l.groupId) || 'Guruh',
      dayOfWeek: l.dayOfWeek,
      startTime: l.startTime,
      endTime: l.endTime,
      subject: l.subject,
      teacherName: l.teacherName,
      room: l.room,
    })),
  };

  const blob = new Blob([JSON.stringify(siteData, null, 2)], { type: 'application/json' });
  triggerDownload(blob, 'site-data.json');
}
