import { db } from '@/db/dexie';
import { employeeSchema } from '@/db/validation';
import { createId, getMonthLabel, nowISO, todayDateStr } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { Employee, PaymentMethod, Salary } from '@/types';
import { logAudit } from './audit';
import { ensureSystemDefaults } from './settings';

export type EmployeeInput = Omit<Employee, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export async function createEmployee(input: EmployeeInput): Promise<Employee> {
  const parsed = employeeSchema.parse(input);
  const now = nowISO();
  const employee: Employee = {
    id: createId(),
    ...parsed,
    photoId: parsed.photoId ?? null,
    fallbackPhotoUrl: parsed.fallbackPhotoUrl ?? null,
    birthDate: parsed.birthDate ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.employees.add(employee);
  await logAudit({
    action: 'CREATE',
    entity: 'Employee',
    entityId: employee.id,
    description: `Yangi ishchi qo'shildi: ${employee.fullName} (${employee.position})`,
  });
  return employee;
}

export async function updateEmployee(id: string, input: Partial<EmployeeInput>): Promise<void> {
  const existing = await db.employees.get(id);
  if (!existing || existing.deletedAt) throw new Error('Ishchi topilmadi');

  const merged = employeeSchema.parse({ ...existing, ...input });
  await db.employees.update(id, {
    ...merged,
    photoId: merged.photoId ?? null,
    fallbackPhotoUrl: merged.fallbackPhotoUrl ?? null,
    birthDate: merged.birthDate ?? null,
    updatedAt: nowISO(),
  });

  await logAudit({
    action: 'UPDATE',
    entity: 'Employee',
    entityId: id,
    description: `Ishchi ma'lumotlari yangilandi: ${merged.fullName}`,
  });
}

export async function softDeleteEmployee(id: string): Promise<void> {
  const existing = await db.employees.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();
  await db.transaction('rw', [db.employees, db.groups, db.auditLog], async () => {
    await db.employees.update(id, { deletedAt: now, isActive: false, updatedAt: now });
    // Detach from any groups where assigned
    const groups = await db.groups.filter((g) => !g.deletedAt && (g.teacherId === id || g.assistantId === id)).toArray();
    for (const g of groups) {
      await db.groups.update(g.id, {
        teacherId: g.teacherId === id ? null : g.teacherId,
        assistantId: g.assistantId === id ? null : g.assistantId,
        updatedAt: now,
      });
    }
    await logAudit({
      action: 'DELETE',
      entity: 'Employee',
      entityId: id,
      description: `Ishchi o'chirildi: ${existing.fullName}`,
    });
  });
}

export async function computeSalaryPreview(
  employeeId: string,
  year: number,
  month: number,
  totalWorkingDays = 22
): Promise<{
  baseAmount: number;
  workedDays: number;
  totalDays: number;
  workedHours: number;
  attendanceCalculated: number;
}> {
  const emp = await db.employees.get(employeeId);
  if (!emp || emp.deletedAt) throw new Error('Ishchi topilmadi');

  const prefix = `${year}-${String(month).padStart(2, '0')}`;
  const attendances = await db.employeeAttendance
    .filter((a) => !a.deletedAt && a.employeeId === employeeId && a.date.startsWith(prefix))
    .toArray();

  const workedRecords = attendances.filter(
    (a) => a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'VACATION'
  );
  const workedDays = attendances.length > 0 ? workedRecords.length : totalWorkingDays;
  const workedHours =
    attendances.length > 0
      ? workedRecords.reduce((sum, a) => sum + Number(a.hoursWorked || 8), 0)
      : totalWorkingDays * 8;

  let attendanceCalculated = emp.baseSalary;
  if (emp.salaryType === 'FIXED') {
    attendanceCalculated =
      totalWorkingDays > 0
        ? Math.round((emp.baseSalary / totalWorkingDays) * Math.min(workedDays, totalWorkingDays))
        : emp.baseSalary;
  } else {
    attendanceCalculated = Math.round(emp.hourlyRate * workedHours);
  }

  return {
    baseAmount: emp.salaryType === 'FIXED' ? emp.baseSalary : emp.hourlyRate,
    workedDays,
    totalDays: totalWorkingDays,
    workedHours,
    attendanceCalculated,
  };
}

export async function saveOrPaySalary(params: {
  employeeId: string;
  year: number;
  month: number;
  workedDays: number;
  totalDays: number;
  workedHours: number;
  attendanceCalculated: number;
  advanceAmount: number;
  bonusAmount: number;
  penaltyAmount: number;
  paymentMethod: PaymentMethod;
  note?: string;
  markAsPaid: boolean;
}): Promise<Salary> {
  await ensureSystemDefaults();
  const emp = await db.employees.get(params.employeeId);
  if (!emp || emp.deletedAt) throw new Error('Ishchi topilmadi');

  const session = useAuthStore.getState().user;
  const createdById = session?.id || 'system';
  const now = nowISO();

  const netAmount = Math.max(
    0,
    Math.round(
      params.attendanceCalculated +
        params.bonusAmount -
        params.penaltyAmount -
        params.advanceAmount
    )
  );

  return await db.transaction(
    'rw',
    [db.salaries, db.expenses, db.expenseCategories, db.cashTransactions, db.auditLog],
    async () => {
      const existing = await db.salaries
        .where('[employeeId+year+month]')
        .equals([params.employeeId, params.year, params.month])
        .first();

      if (existing && existing.status === 'PAID') {
        throw new Error("Bu oy uchun oylik allaqachon to'langan");
      }

      let expenseId: string | null = existing?.expenseId ?? null;
      const salaryId = existing?.id ?? createId();

      if (params.markAsPaid && netAmount > 0) {
        const maoshCat =
          (await db.expenseCategories.filter((c) => !c.deletedAt && c.name === 'Maosh').first()) ||
          (await db.expenseCategories.filter((c) => !c.deletedAt).first());

        if (!maoshCat) throw new Error('Maosh xarajat kategoriyasi topilmadi');

        const cashTxId = createId();
        expenseId = createId();
        const dateStr = todayDateStr();
        const desc = `Oylik maosh: ${emp.fullName} (${getMonthLabel(params.year, params.month)})`;

        await db.cashTransactions.add({
          id: cashTxId,
          type: 'OUT',
          source: 'SALARY',
          amount: netAmount,
          method: params.paymentMethod,
          channel: params.paymentMethod === 'CASH' ? 'CASH' : 'BANK',
          date: dateStr,
          description: desc,
          referenceId: salaryId,
          createdById,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });

        await db.expenses.add({
          id: expenseId,
          categoryId: maoshCat.id,
          title: desc,
          amount: netAmount,
          date: dateStr,
          method: params.paymentMethod,
          notes: params.note || '',
          receiptImageId: null,
          cashTransactionId: cashTxId,
          createdById,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      const record: Salary = {
        id: salaryId,
        employeeId: params.employeeId,
        year: params.year,
        month: params.month,
        baseAmount: emp.salaryType === 'FIXED' ? emp.baseSalary : emp.hourlyRate,
        workedDays: params.workedDays,
        totalDays: params.totalDays,
        workedHours: params.workedHours,
        attendanceCalculated: params.attendanceCalculated,
        advanceAmount: params.advanceAmount,
        bonusAmount: params.bonusAmount,
        penaltyAmount: params.penaltyAmount,
        netAmount,
        status: params.markAsPaid ? 'PAID' : 'PENDING',
        paidAt: params.markAsPaid ? now : null,
        paymentMethod: params.paymentMethod,
        note: params.note || '',
        expenseId,
        createdById,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        deletedAt: null,
      };

      await db.salaries.put(record);
      await logAudit({
        action: params.markAsPaid ? 'SALARY_PAID' : 'SALARY_CALC',
        entity: 'Salary',
        entityId: salaryId,
        description: `${emp.fullName} — ${getMonthLabel(params.year, params.month)} oyligi ${
          params.markAsPaid ? "to'landi" : 'hisoblandi'
        }: ${netAmount}`,
      });

      return record;
    }
  );
}
