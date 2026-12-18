import Dexie, { type Table } from 'dexie';
import type {
  Attendance,
  AuditLog,
  BroadcastMessage,
  CashShift,
  CashTransaction,
  Child,
  DebtorFollowUp,
  Dish,
  Employee,
  EmployeeAttendance,
  Expense,
  ExpenseCategory,
  GalleryImage,
  Group,
  MediaBlob,
  MenuItem,
  MonthlyCharge,
  Parent,
  Payment,
  Product,
  RecurringExpense,
  Salary,
  ScheduleLesson,
  SettingItem,
  StockMovement,
  User,
} from '@/types';
import { DB_SCHEMA_V1, DB_SCHEMA_V2, migrateV1ToV2 } from './migrations';

export class BogchaDB extends Dexie {
  users!: Table<User, string>;
  employees!: Table<Employee, string>;
  groups!: Table<Group, string>;
  parents!: Table<Parent, string>;
  children!: Table<Child, string>;
  monthlyCharges!: Table<MonthlyCharge, string>;
  payments!: Table<Payment, string>;
  debtorFollowUps!: Table<DebtorFollowUp, string>;
  attendance!: Table<Attendance, string>;
  employeeAttendance!: Table<EmployeeAttendance, string>;
  salaries!: Table<Salary, string>;
  products!: Table<Product, string>;
  stockMovements!: Table<StockMovement, string>;
  expenseCategories!: Table<ExpenseCategory, string>;
  expenses!: Table<Expense, string>;
  recurringExpenses!: Table<RecurringExpense, string>;
  cashTransactions!: Table<CashTransaction, string>;
  cashShifts!: Table<CashShift, string>;
  dishes!: Table<Dish, string>;
  menuItems!: Table<MenuItem, string>;
  lessons!: Table<ScheduleLesson, string>;
  galleryImages!: Table<GalleryImage, string>;
  settings!: Table<SettingItem, string>;
  broadcasts!: Table<BroadcastMessage, string>;
  auditLog!: Table<AuditLog, string>;
  mediaBlobs!: Table<MediaBlob, string>;

  constructor() {
    super('BogchaAdminDB');
    this.version(1).stores(DB_SCHEMA_V1);
    this.version(2).stores(DB_SCHEMA_V2).upgrade(migrateV1ToV2);
  }
}

export const db = new BogchaDB();

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
    return false;
  } catch {
    return false;
  }
}
