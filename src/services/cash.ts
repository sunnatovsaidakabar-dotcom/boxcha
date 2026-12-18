import { db } from '@/db/dexie';
import { createId, nowISO } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { CashShift, CashTransaction, CashType, PaymentMethod } from '@/types';
import { logAudit } from './audit';

export async function createManualCashTransaction(input: {
  type: CashType;
  amount: number;
  method: PaymentMethod;
  date: string;
  description: string;
}): Promise<CashTransaction> {
  if (input.amount <= 0) throw new Error("Summa 0 dan katta bo'lishi kerak");
  if (!input.description.trim()) throw new Error('Tavsif kiritilishi shart');

  const session = useAuthStore.getState().user;
  const closedShift = await db.cashShifts
    .filter((s) => !s.deletedAt && s.date === input.date && s.status === 'CLOSED')
    .first();

  if (closedShift && session?.role !== 'ADMIN') {
    throw new Error("Bu kun smenasi yopilgan. Faqat Administrator tahrirlashi mumkin");
  }

  const now = nowISO();
  const tx: CashTransaction = {
    id: createId(),
    type: input.type,
    source: 'MANUAL',
    amount: input.amount,
    method: input.method,
    channel: input.method === 'CASH' ? 'CASH' : 'BANK',
    date: input.date,
    description: input.description.trim(),
    referenceId: null,
    createdById: session?.id || 'system',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.cashTransactions.add(tx);
  await logAudit({
    action: closedShift ? 'CASH_EDIT_CLOSED_DAY' : 'CASH_MANUAL',
    entity: 'CashTransaction',
    entityId: tx.id,
    description: `Qo'lda kassa amali (${tx.type}): ${tx.amount} so'm — ${tx.description}`,
  });

  return tx;
}

export async function softDeleteCashTransaction(id: string): Promise<void> {
  const existing = await db.cashTransactions.get(id);
  if (!existing || existing.deletedAt) return;
  const session = useAuthStore.getState().user;
  const closedShift = await db.cashShifts
    .filter((s) => !s.deletedAt && s.date === existing.date && s.status === 'CLOSED')
    .first();

  if (closedShift && session?.role !== 'ADMIN') {
    throw new Error("Yopilgan kun yozuvini faqat Administrator o'chira oladi");
  }
  if (existing.source !== 'MANUAL') {
    throw new Error("Avtomatik yaratilgan kassa yozuvini o'z modulidan (To'lov/Xarajat) bekor qiling");
  }

  const now = nowISO();
  await db.cashTransactions.update(id, { deletedAt: now, updatedAt: now });
  await logAudit({
    action: 'CASH_DELETE',
    entity: 'CashTransaction',
    entityId: id,
    description: `Kassa yozuvi o'chirildi: ${existing.description} (${existing.amount} so'm)`,
  });
}

export async function computeShiftExpected(dateStr: string): Promise<{
  openingCash: number;
  openingBank: number;
  todayInCash: number;
  todayOutCash: number;
  todayInBank: number;
  todayOutBank: number;
  expectedCash: number;
  expectedBank: number;
}> {
  const all = await db.cashTransactions.filter((t) => !t.deletedAt && t.date <= dateStr).toArray();

  let openingCash = 0;
  let openingBank = 0;
  let todayInCash = 0;
  let todayOutCash = 0;
  let todayInBank = 0;
  let todayOutBank = 0;

  for (const t of all) {
    const signAmt = t.type === 'IN' ? t.amount : -t.amount;
    if (t.date < dateStr) {
      if (t.channel === 'CASH') openingCash += signAmt;
      else openingBank += signAmt;
    } else {
      if (t.channel === 'CASH') {
        if (t.type === 'IN') todayInCash += t.amount;
        else todayOutCash += t.amount;
      } else {
        if (t.type === 'IN') todayInBank += t.amount;
        else todayOutBank += t.amount;
      }
    }
  }

  return {
    openingCash,
    openingBank,
    todayInCash,
    todayOutCash,
    todayInBank,
    todayOutBank,
    expectedCash: openingCash + todayInCash - todayOutCash,
    expectedBank: openingBank + todayInBank - todayOutBank,
  };
}

export async function closeDailyCashShift(params: {
  date: string;
  actualCash: number;
  actualBank: number;
  differenceNote?: string;
}): Promise<CashShift> {
  const session = useAuthStore.getState().user;
  const existing = await db.cashShifts
    .filter((s) => !s.deletedAt && s.date === params.date)
    .first();

  if (existing?.status === 'CLOSED' && session?.role !== 'ADMIN') {
    throw new Error('Bu kun smenasi allaqachon yopilgan');
  }

  const calc = await computeShiftExpected(params.date);
  const diffCash = params.actualCash - calc.expectedCash;
  const diffBank = params.actualBank - calc.expectedBank;

  if ((diffCash !== 0 || diffBank !== 0) && !params.differenceNote?.trim()) {
    throw new Error("Kutilgan va haqiqiy summa o'rtasida farq bor. Farq sababini yozing!");
  }

  const now = nowISO();
  const shift: CashShift = {
    id: existing?.id || createId(),
    date: params.date,
    openingCash: calc.openingCash,
    openingBank: calc.openingBank,
    expectedCash: calc.expectedCash,
    expectedBank: calc.expectedBank,
    actualCash: params.actualCash,
    actualBank: params.actualBank,
    differenceCash: diffCash,
    differenceBank: diffBank,
    differenceNote: params.differenceNote?.trim() || '',
    status: 'CLOSED',
    closedById: session?.id || 'system',
    closedAt: now,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.cashShifts.put(shift);
  await logAudit({
    action: 'CASH_SHIFT_CLOSE',
    entity: 'CashShift',
    entityId: shift.id,
    description: `${params.date} kunlik kassa smenasi yopildi. Farq: naqd ${diffCash}, bank ${diffBank}`,
  });

  return shift;
}
