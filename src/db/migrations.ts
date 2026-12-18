import type { Transaction } from 'dexie';

export const DB_SCHEMA_V1 = {
  users: 'id, username, role, employeeId, isActive, deletedAt, createdAt',
  employees: 'id, fullName, position, phone, showOnSite, isActive, deletedAt, createdAt',
  groups: 'id, name, teacherId, assistantId, isActive, deletedAt, createdAt',
  parents: 'id, fatherPhone, motherPhone, extraPhone, telegramChatId, deletedAt, createdAt',
  children: 'id, firstName, lastName, groupId, parentId, status, birthDate, deletedAt, createdAt',
  monthlyCharges: 'id, childId, year, month, [childId+year+month], status, deletedAt, createdAt',
  payments: 'id, receiptNumber, childId, monthlyChargeId, year, month, method, paymentDate, status, cashTransactionId, deletedAt, createdAt',
  debtorFollowUps: 'id, childId, calledAt, createdById, deletedAt, createdAt',
  attendance: 'id, childId, groupId, date, status, [childId+date], [groupId+date], deletedAt, createdAt',
  employeeAttendance: 'id, employeeId, date, status, [employeeId+date], deletedAt, createdAt',
  salaries: 'id, employeeId, year, month, [employeeId+year+month], status, expenseId, deletedAt, createdAt',
  products: 'id, name, category, unit, deletedAt, createdAt',
  stockMovements: 'id, productId, type, date, expenseId, deletedAt, createdAt',
  expenseCategories: 'id, name, isSystem, deletedAt, createdAt',
  expenses: 'id, categoryId, date, method, cashTransactionId, deletedAt, createdAt',
  recurringExpenses: 'id, categoryId, isActive, deletedAt, createdAt',
  cashTransactions: 'id, type, source, method, channel, date, referenceId, deletedAt, createdAt',
  cashShifts: 'id, date, status, deletedAt, createdAt',
  dishes: 'id, name, mealType, deletedAt, createdAt',
  menuItems: 'id, weekStartDate, dayOfWeek, mealType, [weekStartDate+dayOfWeek+mealType], deletedAt, createdAt',
  lessons: 'id, groupId, dayOfWeek, startTime, teacherId, room, deletedAt, createdAt',
  galleryImages: 'id, category, sortOrder, isVisible, deletedAt, createdAt',
  settings: 'id, key, category, updatedAt',
  broadcasts: 'id, targetType, groupId, deletedAt, createdAt',
  auditLog: 'id, userId, action, entity, entityId, deletedAt, createdAt',
  mediaBlobs: 'id, mimeType, createdAt',
};

export const DB_SCHEMA_V2 = {
  ...DB_SCHEMA_V1,
  children: 'id, firstName, lastName, groupId, parentId, status, birthDate, telegramId, deletedAt, createdAt',
  settings: 'id, key, category, updatedAt',
};

export async function migrateV1ToV2(tx: Transaction): Promise<void> {
  // v1 -> v2: ensure all settings records have createdAt/updatedAt and unique key normalization
  const settingsTable = tx.table('settings');
  const seenKeys = new Set<string>();
  const all = await settingsTable.toArray();
  const now = new Date().toISOString();
  for (const row of all) {
    if (seenKeys.has(row.key)) {
      await settingsTable.delete(row.id);
    } else {
      seenKeys.add(row.key);
      if (!row.createdAt || !row.updatedAt) {
        await settingsTable.update(row.id, {
          createdAt: row.createdAt || now,
          updatedAt: row.updatedAt || now,
        });
      }
    }
  }
}
