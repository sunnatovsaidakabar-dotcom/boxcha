import type { UserRole } from '@/types';

export interface NavItemConfig {
  path: string;
  label: string;
  iconName: string;
  roles: UserRole[];
  section: 'main' | 'education' | 'finance' | 'system';
}

export const ADMIN_NAV_ITEMS: NavItemConfig[] = [
  { path: '/admin', label: 'Bosh sahifa', iconName: 'LayoutDashboard', roles: ['ADMIN', 'BUXGALTER', 'TARBIYACHI'], section: 'main' },
  { path: '/admin/bolalar', label: 'Bolalar', iconName: 'Baby', roles: ['ADMIN'], section: 'education' },
  { path: '/admin/guruhlar', label: 'Guruhlar', iconName: 'UsersRound', roles: ['ADMIN'], section: 'education' },
  { path: '/admin/davomat', label: 'Davomat', iconName: 'CalendarCheck', roles: ['ADMIN', 'TARBIYACHI'], section: 'education' },
  { path: '/admin/menyu', label: 'Menyu', iconName: 'Utensils', roles: ['ADMIN', 'TARBIYACHI'], section: 'education' },
  { path: '/admin/mashgulotlar', label: "Mashg'ulotlar", iconName: 'BookOpen', roles: ['ADMIN', 'TARBIYACHI'], section: 'education' },
  { path: '/admin/tolovlar', label: "To'lovlar", iconName: 'CreditCard', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/qarzdorlar', label: 'Qarzdorlar', iconName: 'AlertTriangle', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/kassa', label: 'Kassa', iconName: 'Wallet', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/xarajatlar', label: 'Xarajatlar', iconName: 'Receipt', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/sklad', label: 'Sklad (Ombor)', iconName: 'Package', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/statistika', label: 'Statistika', iconName: 'BarChart3', roles: ['ADMIN', 'BUXGALTER'], section: 'finance' },
  { path: '/admin/ishchilar', label: 'Ishchilar', iconName: 'Briefcase', roles: ['ADMIN'], section: 'system' },
  { path: '/admin/telegram', label: 'Telegram bot', iconName: 'Send', roles: ['ADMIN'], section: 'system' },
  { path: '/admin/galereya', label: 'Galereya', iconName: 'Image', roles: ['ADMIN'], section: 'system' },
  { path: '/admin/sozlamalar', label: 'Sozlamalar', iconName: 'Settings', roles: ['ADMIN'], section: 'system' },
  { path: '/admin/foydalanuvchilar', label: 'Foydalanuvchilar', iconName: 'ShieldCheck', roles: ['ADMIN'], section: 'system' },
  { path: '/admin/zaxira', label: 'Zaxira nusxa', iconName: 'DatabaseBackup', roles: ['ADMIN'], section: 'system' },
];

const ROUTE_ROLE_MAP: { prefix: string; roles: UserRole[] }[] = [
  { prefix: '/admin/bolalar', roles: ['ADMIN'] },
  { prefix: '/admin/guruhlar', roles: ['ADMIN'] },
  { prefix: '/admin/ishchilar', roles: ['ADMIN'] },
  { prefix: '/admin/telegram', roles: ['ADMIN'] },
  { prefix: '/admin/galereya', roles: ['ADMIN'] },
  { prefix: '/admin/sozlamalar', roles: ['ADMIN'] },
  { prefix: '/admin/foydalanuvchilar', roles: ['ADMIN'] },
  { prefix: '/admin/zaxira', roles: ['ADMIN'] },
  { prefix: '/admin/tolovlar', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/qarzdorlar', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/kassa', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/xarajatlar', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/sklad', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/statistika', roles: ['ADMIN', 'BUXGALTER'] },
  { prefix: '/admin/davomat', roles: ['ADMIN', 'TARBIYACHI'] },
  { prefix: '/admin/menyu', roles: ['ADMIN', 'TARBIYACHI'] },
  { prefix: '/admin/mashgulotlar', roles: ['ADMIN', 'TARBIYACHI'] },
  { prefix: '/admin', roles: ['ADMIN', 'BUXGALTER', 'TARBIYACHI'] },
];

export function canAccessAdminRoute(role: UserRole | undefined, pathname: string): boolean {
  if (!role) return false;
  if (role === 'ADMIN') return true;
  const cleanPath = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  for (const rule of ROUTE_ROLE_MAP) {
    if (cleanPath === rule.prefix || cleanPath.startsWith(`${rule.prefix}/`)) {
      return rule.roles.includes(role);
    }
  }
  return false;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  BUXGALTER: 'Buxgalter',
  TARBIYACHI: 'Tarbiyachi',
};
