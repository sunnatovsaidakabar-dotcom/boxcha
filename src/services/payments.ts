import { differenceInCalendarDays, parseISO } from 'date-fns';
import { db } from '@/db/dexie';
import { paymentSchema } from '@/db/validation';
import { createId, getEffectiveMonthlyFee, getMonthLabel, nowISO, todayDateStr } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { MonthlyCharge, Payment, PaymentMethod } from '@/types';
import { logAudit } from './audit';
import { notifyPaymentViaTelegram } from './telegram';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Naqd',
  CARD: 'Plastik karta',
  TRANSFER: "Bank o'tkazma",
  CLICK: 'Click',
  PAYME: 'Payme',
};

function nextMonthYear(year: number, month: number): { year: number; month: number } {
  if (month >= 12) return { year: year + 1, month: 1 };
  return { year, month: month + 1 };
}

export async function recalculateChildCharges(childId: string): Promise<void> {
  const child = await db.children.get(childId);
  if (!child) return;

  const charges = await db.monthlyCharges
    .filter((c) => !c.deletedAt && c.childId === childId)
    .toArray();
  charges.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));

  const payments = await db.payments
    .filter((p) => !p.deletedAt && p.childId === childId && p.status === 'COMPLETED')
    .toArray();
  payments.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));

  // Reset paid amounts
  const paidMap = new Map<string, number>();
  charges.forEach((c) => paidMap.set(c.id, 0));

  const findOrCreateCharge = async (yr: number, mo: number): Promise<MonthlyCharge> => {
    const existing = charges.find((c) => c.year === yr && c.month === mo);
    if (existing) return existing;

    const calc = getEffectiveMonthlyFee(
      child.monthlyFee,
      child.discountType,
      child.discountValue
    );
    const now = nowISO();
    const created: MonthlyCharge = {
      id: createId(),
      childId,
      year: yr,
      month: mo,
      baseAmount: calc.baseAmount,
      discountAmount: calc.discountAmount,
      finalAmount: calc.finalAmount,
      paidAmount: 0,
      status: calc.finalAmount === 0 ? 'PAID' : 'UNPAID',
      dueDate: `${yr}-${String(mo).padStart(2, '0')}-10`,
      notes: "Oldindan to'lov uchun yaratilgan hisob",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db.monthlyCharges.add(created);
    charges.push(created);
    charges.sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));
    paidMap.set(created.id, 0);
    return created;
  };

  for (const p of payments) {
    let remaining = p.amount;
    let curY = p.year;
    let curM = p.month;
    let guard = 0;

    while (remaining > 0 && guard < 24) {
      guard += 1;
      const ch = await findOrCreateCharge(curY, curM);
      const alreadyPaid = paidMap.get(ch.id) || 0;
      const space = Math.max(0, ch.finalAmount - alreadyPaid);

      if (space > 0) {
        const applied = Math.min(remaining, space);
        paidMap.set(ch.id, alreadyPaid + applied);
        remaining -= applied;
      }

      if (remaining > 0) {
        const nxt = nextMonthYear(curY, curM);
        curY = nxt.year;
        curM = nxt.month;
      }
    }
  }

  const now = nowISO();
  for (const ch of charges) {
    const paid = paidMap.get(ch.id) || 0;
    const status =
      paid >= ch.finalAmount ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';
    await db.monthlyCharges.update(ch.id, {
      paidAmount: paid,
      status,
      updatedAt: now,
    });
  }
}

export async function recordPayment(input: {
  childId: string;
  year: number;
  month: number;
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  notes?: string;
}): Promise<Payment> {
  const parsed = paymentSchema.parse(input);
  const child = await db.children.get(parsed.childId);
  if (!child || child.deletedAt) throw new Error('Bola topilmadi');

  const session = useAuthStore.getState().user;
  const createdById = session?.id || 'system';
  const now = nowISO();
  const receiptNumber = `CHK-${parsed.year}${String(parsed.month).padStart(2, '0')}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;

  const payment = await db.transaction(
    'rw',
    [db.children, db.monthlyCharges, db.payments, db.cashTransactions, db.auditLog],
    async () => {
      let targetCharge = await db.monthlyCharges
        .where('[childId+year+month]')
        .equals([parsed.childId, parsed.year, parsed.month])
        .first();

      if (!targetCharge || targetCharge.deletedAt) {
        const calc = getEffectiveMonthlyFee(
          child.monthlyFee,
          child.discountType,
          child.discountValue
        );
        targetCharge = {
          id: createId(),
          childId: parsed.childId,
          year: parsed.year,
          month: parsed.month,
          baseAmount: calc.baseAmount,
          discountAmount: calc.discountAmount,
          finalAmount: calc.finalAmount,
          paidAmount: 0,
          status: 'UNPAID',
          dueDate: `${parsed.year}-${String(parsed.month).padStart(2, '0')}-10`,
          notes: "To'lov vaqtida yaratilgan oylik hisob",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.monthlyCharges.add(targetCharge);
      }

      const paymentId = createId();
      const cashTxId = createId();
      const childFullName = `${child.lastName} ${child.firstName}`;

      await db.cashTransactions.add({
        id: cashTxId,
        type: 'IN',
        source: 'PAYMENT',
        amount: parsed.amount,
        method: parsed.method,
        channel: parsed.method === 'CASH' ? 'CASH' : 'BANK',
        date: parsed.paymentDate,
        description: `To'lov (${receiptNumber}): ${childFullName} — ${getMonthLabel(parsed.year, parsed.month)}`,
        referenceId: paymentId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      const createdPayment: Payment = {
        id: paymentId,
        receiptNumber,
        childId: parsed.childId,
        monthlyChargeId: targetCharge.id,
        year: parsed.year,
        month: parsed.month,
        amount: parsed.amount,
        method: parsed.method,
        paymentDate: parsed.paymentDate,
        notes: parsed.notes || '',
        status: 'COMPLETED',
        cancelReason: '',
        cancelledAt: null,
        cancelledById: null,
        createdById,
        cashTransactionId: cashTxId,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.payments.add(createdPayment);

      await recalculateChildCharges(parsed.childId);

      await logAudit({
        action: 'PAYMENT_CREATE',
        entity: 'Payment',
        entityId: paymentId,
        description: `To'lov qabul qilindi: ${childFullName}, ${parsed.amount} so'm (${receiptNumber})`,
        newData: createdPayment,
      });

      return createdPayment;
    }
  );

  // Fire and forget Telegram notification if enabled
  notifyPaymentViaTelegram({
    childId: payment.childId,
    receiptNumber: payment.receiptNumber,
    year: payment.year,
    month: payment.month,
    amount: payment.amount,
    method: PAYMENT_METHOD_LABELS[payment.method],
    paymentDate: payment.paymentDate,
  }).catch(() => {});

  return payment;
}

export async function cancelPayment(paymentId: string, cancelReason: string): Promise<void> {
  if (!cancelReason.trim()) {
    throw new Error('Bekor qilish sababi kiritilishi shart');
  }
  const payment = await db.payments.get(paymentId);
  if (!payment || payment.deletedAt) throw new Error("To'lov topilmadi");
  if (payment.status === 'CANCELLED') throw new Error("To'lov allaqachon bekor qilingan");

  const session = useAuthStore.getState().user;
  const now = nowISO();

  await db.transaction(
    'rw',
    [db.children, db.monthlyCharges, db.payments, db.cashTransactions, db.auditLog],
    async () => {
      await db.payments.update(paymentId, {
        status: 'CANCELLED',
        cancelReason: cancelReason.trim(),
        cancelledAt: now,
        cancelledById: session?.id || 'system',
        updatedAt: now,
      });

      if (payment.cashTransactionId) {
        await db.cashTransactions.update(payment.cashTransactionId, {
          deletedAt: now,
          updatedAt: now,
        });
      }

      await recalculateChildCharges(payment.childId);

      await logAudit({
        action: 'PAYMENT_CANCEL',
        entity: 'Payment',
        entityId: paymentId,
        description: `To'lov bekor qilindi (${payment.receiptNumber}): ${cancelReason.trim()}`,
        oldData: payment,
      });
    }
  );
}

export interface DebtorRow {
  childId: string;
  fullName: string;
  groupId: string | null;
  groupName: string;
  parentPhone: string;
  telegramId: string;
  totalDebt: number;
  unpaidMonthsCount: number;
  oldestDueDate: string;
  daysOverdue: number;
  lastCalledAt?: string;
  lastCallNote?: string;
}

export async function getDebtorsList(): Promise<DebtorRow[]> {
  const [children, parents, groups, charges, followUps] = await Promise.all([
    db.children.filter((c) => !c.deletedAt).toArray(),
    db.parents.filter((p) => !p.deletedAt).toArray(),
    db.groups.filter((g) => !g.deletedAt).toArray(),
    db.monthlyCharges.filter((m) => !m.deletedAt).toArray(),
    db.debtorFollowUps.filter((f) => !f.deletedAt).toArray(),
  ]);

  const parentMap = new Map(parents.map((p) => [p.id, p]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const today = parseISO(todayDateStr());

  const followUpsByChild = new Map<string, typeof followUps>();
  followUps.forEach((f) => {
    const arr = followUpsByChild.get(f.childId) || [];
    arr.push(f);
    followUpsByChild.set(f.childId, arr);
  });

  const result: DebtorRow[] = [];
  for (const c of children) {
    const unpaid = charges.filter(
      (ch) => ch.childId === c.id && ch.finalAmount - ch.paidAmount > 0
    );
    if (unpaid.length === 0) continue;

    unpaid.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const totalDebt = unpaid.reduce((s, ch) => s + Math.max(0, ch.finalAmount - ch.paidAmount), 0);
    const oldestDue = unpaid[0].dueDate;
    const daysOverdue = Math.max(0, differenceInCalendarDays(today, parseISO(oldestDue)));
    const p = parentMap.get(c.parentId);
    const g = c.groupId ? groupMap.get(c.groupId) : undefined;
    const calls = (followUpsByChild.get(c.id) || []).sort((a, b) =>
      b.calledAt.localeCompare(a.calledAt)
    );

    result.push({
      childId: c.id,
      fullName: `${c.lastName} ${c.firstName}`,
      groupId: c.groupId ?? null,
      groupName: g?.name || 'Guruhsiz',
      parentPhone: p?.motherPhone || p?.fatherPhone || p?.extraPhone || '',
      telegramId: c.telegramId || p?.telegramChatId || '',
      totalDebt,
      unpaidMonthsCount: unpaid.length,
      oldestDueDate: oldestDue,
      daysOverdue,
      lastCalledAt: calls[0]?.calledAt,
      lastCallNote: calls[0]?.note,
    });
  }

  return result.sort((a, b) => b.totalDebt - a.totalDebt);
}

export async function addDebtorFollowUp(childId: string, note: string): Promise<void> {
  const session = useAuthStore.getState().user;
  const now = nowISO();
  await db.debtorFollowUps.add({
    id: createId(),
    childId,
    note: note.trim() || "Qo'ng'iroq qilindi",
    calledAt: now,
    createdById: session?.id || 'system',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });
  await logAudit({
    action: 'DEBTOR_FOLLOWUP',
    entity: 'Child',
    entityId: childId,
    description: `Qarzdor ota-onasiga qo'ng'iroq qilindi: ${note.trim() || "Eslatildi"}`,
  });
}
