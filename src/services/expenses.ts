import { db } from '@/db/dexie';
import { expenseSchema } from '@/db/validation';
import { createId, nowISO, todayDateStr } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { Expense, ExpenseCategory, PaymentMethod, RecurringExpense } from '@/types';
import { logAudit } from './audit';
import { ensureSystemDefaults } from './settings';

export async function createExpense(input: {
  categoryId: string;
  title: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  notes?: string;
  receiptImageId?: string | null;
}): Promise<Expense> {
  await ensureSystemDefaults();
  const parsed = expenseSchema.parse(input);
  const session = useAuthStore.getState().user;
  const createdById = session?.id || 'system';
  const now = nowISO();

  return await db.transaction(
    'rw',
    [db.expenses, db.cashTransactions, db.auditLog],
    async () => {
      const expenseId = createId();
      const cashTxId = createId();

      await db.cashTransactions.add({
        id: cashTxId,
        type: 'OUT',
        source: 'EXPENSE',
        amount: parsed.amount,
        method: parsed.method,
        channel: parsed.method === 'CASH' ? 'CASH' : 'BANK',
        date: parsed.date,
        description: `Xarajat: ${parsed.title}`,
        referenceId: expenseId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      const expense: Expense = {
        id: expenseId,
        categoryId: parsed.categoryId,
        title: parsed.title,
        amount: parsed.amount,
        date: parsed.date,
        method: parsed.method,
        notes: parsed.notes || '',
        receiptImageId: parsed.receiptImageId ?? null,
        cashTransactionId: cashTxId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.expenses.add(expense);

      await logAudit({
        action: 'EXPENSE_CREATE',
        entity: 'Expense',
        entityId: expenseId,
        description: `Xarajat qo'shildi: ${parsed.title} — ${parsed.amount} so'm`,
      });

      return expense;
    }
  );
}

export async function softDeleteExpense(id: string): Promise<void> {
  const existing = await db.expenses.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();

  await db.transaction('rw', [db.expenses, db.cashTransactions, db.auditLog], async () => {
    await db.expenses.update(id, { deletedAt: now, updatedAt: now });
    if (existing.cashTransactionId) {
      await db.cashTransactions.update(existing.cashTransactionId, {
        deletedAt: now,
        updatedAt: now,
      });
    }
    await logAudit({
      action: 'EXPENSE_DELETE',
      entity: 'Expense',
      entityId: id,
      description: `Xarajat o'chirildi: ${existing.title} (${existing.amount} so'm)`,
    });
  });
}

export async function createExpenseCategory(input: {
  name: string;
  description?: string;
  color: string;
}): Promise<ExpenseCategory> {
  const now = nowISO();
  const cat: ExpenseCategory = {
    id: createId(),
    name: input.name.trim(),
    description: input.description?.trim() || '',
    color: input.color || '#EF4444',
    isSystem: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.expenseCategories.add(cat);
  return cat;
}

export async function deleteExpenseCategory(id: string): Promise<void> {
  const cat = await db.expenseCategories.get(id);
  if (!cat || cat.isSystem) {
    throw new Error("Tizim kategoriyasini o'chirib bo'lmaydi");
  }
  await db.expenseCategories.update(id, { deletedAt: nowISO(), updatedAt: nowISO() });
}

export async function createRecurringExpense(input: {
  categoryId: string;
  title: string;
  amount: number;
  method: PaymentMethod;
  dayOfMonth: number;
  notes?: string;
}): Promise<RecurringExpense> {
  const now = nowISO();
  const item: RecurringExpense = {
    id: createId(),
    categoryId: input.categoryId,
    title: input.title.trim(),
    amount: input.amount,
    method: input.method,
    dayOfMonth: Math.min(28, Math.max(1, input.dayOfMonth)),
    notes: input.notes || '',
    isActive: true,
    lastGeneratedMonth: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.recurringExpenses.add(item);
  return item;
}

export async function applyRecurringExpenseNow(templateId: string): Promise<Expense> {
  const tpl = await db.recurringExpenses.get(templateId);
  if (!tpl || tpl.deletedAt) throw new Error('Shablon topilmadi');
  const today = todayDateStr();
  const monthKey = today.slice(0, 7);

  const created = await createExpense({
    categoryId: tpl.categoryId,
    title: `${tpl.title} (${monthKey})`,
    amount: tpl.amount,
    date: today,
    method: tpl.method,
    notes: tpl.notes,
  });

  await db.recurringExpenses.update(tpl.id, {
    lastGeneratedMonth: monthKey,
    updatedAt: nowISO(),
  });
  return created;
}

export async function deleteRecurringExpense(id: string): Promise<void> {
  await db.recurringExpenses.update(id, { deletedAt: nowISO(), isActive: false, updatedAt: nowISO() });
}
