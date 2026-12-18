import { db, requestPersistentStorage } from '@/db/dexie';
import { createId, currentYearMonth, getEffectiveMonthlyFee, nowISO, todayDateStr } from '@/lib/format';
import { ensureSystemDefaults } from './settings';
import { ensureAutoDemoSeeded } from './backup';
import { logAudit } from './audit';

export async function ensureMonthlyChargesForMonth(year?: number, month?: number): Promise<number> {
  const ym = currentYearMonth();
  const targetYear = year ?? ym.year;
  const targetMonth = month ?? ym.month;

  const activeChildren = await db.children
    .filter((c) => !c.deletedAt && c.status === 'ACTIVE')
    .toArray();

  if (activeChildren.length === 0) return 0;

  let createdCount = 0;
  const now = nowISO();
  const dueDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-10`;

  await db.transaction('rw', [db.monthlyCharges, db.auditLog], async () => {
    for (const child of activeChildren) {
      const existing = await db.monthlyCharges
        .where('[childId+year+month]')
        .equals([child.id, targetYear, targetMonth])
        .first();

      if (existing && !existing.deletedAt) continue;

      const calc = getEffectiveMonthlyFee(
        child.monthlyFee,
        child.discountType,
        child.discountValue
      );

      await db.monthlyCharges.add({
        id: createId(),
        childId: child.id,
        year: targetYear,
        month: targetMonth,
        baseAmount: calc.baseAmount,
        discountAmount: calc.discountAmount,
        finalAmount: calc.finalAmount,
        paidAmount: 0,
        status: calc.finalAmount === 0 ? 'PAID' : 'UNPAID',
        dueDate,
        notes: 'Avtomatik oylik hisob-kitob',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });
      createdCount += 1;
    }

    if (createdCount > 0) {
      await logAudit({
        action: 'AUTO_BILLING',
        entity: 'MonthlyCharge',
        description: `${targetYear}-${String(targetMonth).padStart(2, '0')} oyi uchun ${createdCount} ta bolaga avtomatik to'lov hisoblandi`,
      });
    }
  });

  return createdCount;
}

export async function runAdminStartupChecks(): Promise<{
  persisted: boolean;
  newChargesCreated: number;
  today: string;
}> {
  const persisted = await requestPersistentStorage();
  await ensureSystemDefaults();
  await ensureAutoDemoSeeded();
  const newChargesCreated = await ensureMonthlyChargesForMonth();
  return {
    persisted,
    newChargesCreated,
    today: todayDateStr(),
  };
}
