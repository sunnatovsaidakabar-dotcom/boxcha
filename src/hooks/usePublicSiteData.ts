import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/dexie';
import { DEFAULT_SITE_SETTINGS, getSiteSettings } from '@/services/settings';
import { ensureAutoDemoSeeded } from '@/services/backup';
import { getMondayOfWeek } from '@/lib/format';
import type { PublishedSiteData } from '@/types';

const DEFAULT_PUBLISHED: PublishedSiteData = {
  published: false,
  publishedAt: '',
  settings: DEFAULT_SITE_SETTINGS,
  stats: {
    childrenCount: 0,
    employeesCount: 0,
    groupsCount: 0,
    experienceYears: DEFAULT_SITE_SETTINGS.experienceYears,
  },
  groups: [],
  employees: [],
  gallery: [],
  menu: [],
  lessons: [],
};

export function usePublicSiteData() {
  const [staticData, setStaticData] = React.useState<PublishedSiteData | null>(null);
  const [staticLoaded, setStaticLoaded] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    fetch('/site-data.json', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json()) as PublishedSiteData;
        if (json && json.published) return json;
        return null;
      })
      .catch(() => null)
      .then((json) => {
        if (!active) return;
        setStaticData(json);
        setStaticLoaded(true);
        if (!json) {
          ensureAutoDemoSeeded().catch(() => {});
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const idbData = useLiveQuery(async () => {
    const [settings, children, employees, groups, gallery, menuItems, lessons] = await Promise.all([
      getSiteSettings(),
      db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
      db.employees.filter((e) => !e.deletedAt && e.isActive && e.showOnSite).toArray(),
      db.groups.filter((g) => !g.deletedAt && g.isActive).toArray(),
      db.galleryImages.filter((g) => !g.deletedAt && g.isVisible).sortBy('sortOrder'),
      db.menuItems.filter((m) => !m.deletedAt && m.weekStartDate === getMondayOfWeek()).toArray(),
      db.lessons.filter((l) => !l.deletedAt).toArray(),
    ]);

    const hasLocalContent =
      Boolean(settings.updatedAt) ||
      children.length > 0 ||
      employees.length > 0 ||
      groups.length > 0 ||
      gallery.length > 0;

    if (!hasLocalContent) return null;

    const groupMap = new Map(groups.map((g) => [g.id, g.name]));

    return {
      published: false,
      publishedAt: settings.updatedAt || '',
      settings,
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
      employees: employees.map((e) => ({
        id: e.id,
        fullName: e.fullName,
        position: e.position,
        experienceYears: e.experienceYears,
        education: e.education,
        bio: e.bio,
        imagePath: e.photoId ? `idb:${e.photoId}` : e.fallbackPhotoUrl || null,
      })),
      gallery: gallery.map((item) => ({
        id: item.id,
        title: item.title,
        category: item.category,
        description: item.description,
        imagePath: item.imageId ? `idb:${item.imageId}` : item.fallbackUrl || null,
        sortOrder: item.sortOrder,
      })),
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
    } satisfies PublishedSiteData;
  }, []);

  // Prefer published static site-data.json when present (unless IndexedDB in this admin browser is strictly newer)
  const resolvedData = React.useMemo<PublishedSiteData>(() => {
    if (staticData && staticData.published) {
      if (
        idbData &&
        idbData.settings.updatedAt &&
        staticData.publishedAt &&
        idbData.settings.updatedAt > staticData.publishedAt
      ) {
        return idbData;
      }
      return staticData;
    }
    if (idbData) return idbData;
    return DEFAULT_PUBLISHED;
  }, [staticData, idbData]);

  return {
    data: resolvedData,
    loading: !staticLoaded && idbData === undefined,
    isFromPublishedFile: Boolean(staticData?.published && resolvedData === staticData),
  };
}
