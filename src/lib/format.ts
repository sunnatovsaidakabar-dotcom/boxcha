import { format, parseISO, differenceInYears, differenceInMonths, startOfWeek, addDays } from 'date-fns';

export function createId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function todayDateStr(): string {
  // Asia/Tashkent (UTC+5) date string YYYY-MM-DD
  const now = new Date();
  const tashkentMs = now.getTime() + 5 * 60 * 60 * 1000;
  return new Date(tashkentMs).toISOString().slice(0, 10);
}

export function currentYearMonth(): { year: number; month: number; key: string } {
  const d = todayDateStr();
  const year = Number(d.slice(0, 4));
  const month = Number(d.slice(5, 7));
  return { year, month, key: `${year}-${String(month).padStart(2, '0')}` };
}

export function formatMoney(amount: number | undefined | null): string {
  const num = Math.round(Number(amount || 0));
  const formatted = num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} so'm`;
}

export function formatNumber(val: number | undefined | null): string {
  const num = Number(val || 0);
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatDate(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return format(d, 'dd.MM.yyyy');
  } catch {
    return String(dateStr);
  }
}

export function formatDateTime(dateStr: string | Date | undefined | null): string {
  if (!dateStr) return '—';
  try {
    const d = typeof dateStr === 'string' ? parseISO(dateStr) : dateStr;
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return format(d, 'dd.MM.yyyy HH:mm');
  } catch {
    return String(dateStr);
  }
}

export function getAgeText(birthDateStr: string): string {
  try {
    const dob = parseISO(birthDateStr);
    if (Number.isNaN(dob.getTime())) return '—';
    const now = new Date();
    const years = differenceInYears(now, dob);
    if (years >= 1) return `${years} yosh`;
    const months = Math.max(1, differenceInMonths(now, dob));
    return `${months} oy`;
  } catch {
    return '—';
  }
}

export function getAgeNumber(birthDateStr: string): number {
  try {
    const dob = parseISO(birthDateStr);
    if (Number.isNaN(dob.getTime())) return 0;
    return differenceInYears(new Date(), dob);
  } catch {
    return 0;
  }
}

export const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

export const UZ_WEEKDAYS = [
  { day: 1, label: 'Dushanba', short: 'Du' },
  { day: 2, label: 'Seshanba', short: 'Se' },
  { day: 3, label: 'Chorshanba', short: 'Ch' },
  { day: 4, label: 'Payshanba', short: 'Pa' },
  { day: 5, label: 'Juma', short: 'Ju' },
  { day: 6, label: 'Shanba', short: 'Sh' },
];

export function getMonthLabel(year: number, month: number): string {
  return `${UZ_MONTHS[(month - 1) % 12] || ''} ${year}`;
}

export function getMondayOfWeek(dateStr?: string): string {
  const base = dateStr ? parseISO(dateStr) : parseISO(todayDateStr());
  const monday = startOfWeek(base, { weekStartsOn: 1 });
  return format(monday, 'yyyy-MM-dd');
}

export function addDaysStr(dateStr: string, days: number): string {
  const base = parseISO(dateStr);
  return format(addDays(base, days), 'yyyy-MM-dd');
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('998') && digits.length === 12) return `+${digits}`;
  if (digits.length === 9) return `+998${digits}`;
  return phone.trim();
}

export function formatPhoneHref(phone?: string | null): string {
  if (!phone) return '#';
  const norm = normalizePhone(phone);
  return `tel:${norm.replace(/[^\d+]/g, '')}`;
}

export function getEffectiveMonthlyFee(
  baseFee: number,
  discountType: 'NONE' | 'PERCENT' | 'AMOUNT',
  discountValue: number
): { baseAmount: number; discountAmount: number; finalAmount: number } {
  const base = Math.max(0, Number(baseFee || 0));
  const val = Math.max(0, Number(discountValue || 0));
  let discount = 0;
  if (discountType === 'PERCENT') {
    discount = Math.round((base * Math.min(100, val)) / 100);
  } else if (discountType === 'AMOUNT') {
    discount = Math.min(base, Math.round(val));
  }
  return {
    baseAmount: base,
    discountAmount: discount,
    finalAmount: Math.max(0, base - discount),
  };
}
