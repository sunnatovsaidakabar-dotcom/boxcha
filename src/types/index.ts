export type UserRole = 'ADMIN' | 'BUXGALTER' | 'TARBIYACHI';

export type Gender = 'BOY' | 'GIRL';
export type ChildStatus = 'ACTIVE' | 'INACTIVE' | 'GRADUATED';
export type DiscountType = 'NONE' | 'PERCENT' | 'AMOUNT';
export type SalaryType = 'FIXED' | 'HOURLY';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER' | 'CLICK' | 'PAYME';
export type PaymentStatus = 'COMPLETED' | 'CANCELLED';
export type ChargeStatus = 'UNPAID' | 'PARTIAL' | 'PAID';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'SICK' | 'EXCUSED' | 'LATE';
export type EmployeeAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'VACATION';
export type SalaryStatus = 'PENDING' | 'PAID';
export type StockMovementType = 'IN' | 'OUT' | 'ADJUSTMENT';
export type CashType = 'IN' | 'OUT';
export type CashSource = 'PAYMENT' | 'EXPENSE' | 'SALARY' | 'STOCK' | 'MANUAL';
export type CashChannel = 'CASH' | 'BANK';
export type CashShiftStatus = 'OPEN' | 'CLOSED';
export type MealType = 'BREAKFAST' | 'LUNCH' | 'SNACK' | 'DINNER';

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface MediaBlob {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface User extends BaseEntity {
  username: string;
  fullName: string;
  role: UserRole;
  passwordHash: string; // "salt:sha256hex"
  employeeId?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
}

export interface Employee extends BaseEntity {
  fullName: string;
  position: string;
  phone: string;
  photoId?: string | null;
  fallbackPhotoUrl?: string | null;
  birthDate?: string | null;
  hireDate: string;
  education?: string;
  experienceYears: number;
  bio?: string;
  salaryType: SalaryType;
  baseSalary: number;
  hourlyRate: number;
  showOnSite: boolean;
  isActive: boolean;
  notes?: string;
}

export interface Group extends BaseEntity {
  name: string;
  ageRange: string;
  minAge: number;
  maxAge: number;
  capacity: number;
  room?: string;
  monthlyFee: number;
  color: string;
  description?: string;
  teacherId?: string | null;
  assistantId?: string | null;
  isActive: boolean;
}

export interface Parent extends BaseEntity {
  fatherName?: string;
  fatherPhone?: string;
  fatherWorkplace?: string;
  motherName?: string;
  motherPhone?: string;
  motherWorkplace?: string;
  extraPhone?: string;
  address?: string;
  telegramChatId?: string;
  telegramUsername?: string;
}

export interface ChildDocument {
  id: string;
  name: string;
  mediaId: string;
  createdAt: string;
}

export interface Child extends BaseEntity {
  firstName: string;
  lastName: string;
  middleName?: string;
  birthDate: string;
  gender: Gender;
  photoId?: string | null;
  groupId?: string | null;
  parentId: string;
  enrolledAt: string;
  monthlyFee: number;
  discountType: DiscountType;
  discountValue: number;
  status: ChildStatus;
  leaveReason?: string;
  leftAt?: string | null;
  address?: string;
  allergies?: string;
  healthNotes?: string;
  documents: ChildDocument[];
  notes?: string;
  telegramId?: string;
}

export interface MonthlyCharge extends BaseEntity {
  childId: string;
  year: number;
  month: number; // 1..12
  baseAmount: number;
  discountAmount: number;
  finalAmount: number;
  paidAmount: number;
  status: ChargeStatus;
  dueDate: string;
  notes?: string;
}

export interface Payment extends BaseEntity {
  receiptNumber: string;
  childId: string;
  monthlyChargeId?: string | null;
  year: number;
  month: number;
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  notes?: string;
  status: PaymentStatus;
  cancelReason?: string;
  cancelledAt?: string | null;
  cancelledById?: string | null;
  createdById: string;
  cashTransactionId?: string | null;
}

export interface DebtorFollowUp extends BaseEntity {
  childId: string;
  note: string;
  calledAt: string;
  createdById: string;
}

export interface Attendance extends BaseEntity {
  childId: string;
  groupId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  arrivalTime?: string;
  note?: string;
  markedById: string;
}

export interface EmployeeAttendance extends BaseEntity {
  employeeId: string;
  date: string; // YYYY-MM-DD
  status: EmployeeAttendanceStatus;
  arrivalTime?: string;
  hoursWorked?: number;
  note?: string;
  markedById: string;
}

export interface Salary extends BaseEntity {
  employeeId: string;
  year: number;
  month: number;
  baseAmount: number;
  workedDays: number;
  totalDays: number;
  workedHours: number;
  attendanceCalculated: number;
  advanceAmount: number;
  bonusAmount: number;
  penaltyAmount: number;
  netAmount: number;
  status: SalaryStatus;
  paidAt?: string | null;
  paymentMethod: PaymentMethod;
  note?: string;
  expenseId?: string | null;
  createdById: string;
}

export interface Product extends BaseEntity {
  name: string;
  category: string;
  unit: string;
  minQuantity: number;
  currentQuantity: number;
  lastPrice: number;
  description?: string;
}

export interface StockMovement extends BaseEntity {
  productId: string;
  type: StockMovementType;
  quantity: number;
  unitPrice?: number;
  totalPrice?: number;
  supplier?: string;
  destination?: string;
  reason?: string;
  date: string; // YYYY-MM-DD
  linkToExpense: boolean;
  expenseId?: string | null;
  createdById: string;
}

export interface ExpenseCategory extends BaseEntity {
  name: string;
  description?: string;
  color: string;
  isSystem: boolean;
}

export interface Expense extends BaseEntity {
  categoryId: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  notes?: string;
  receiptImageId?: string | null;
  cashTransactionId?: string | null;
  createdById: string;
}

export interface RecurringExpense extends BaseEntity {
  categoryId: string;
  title: string;
  amount: number;
  method: PaymentMethod;
  dayOfMonth: number;
  notes?: string;
  isActive: boolean;
  lastGeneratedMonth?: string | null; // YYYY-MM
}

export interface CashTransaction extends BaseEntity {
  type: CashType;
  source: CashSource;
  amount: number;
  method: PaymentMethod;
  channel: CashChannel;
  date: string; // YYYY-MM-DD
  description: string;
  referenceId?: string | null;
  createdById: string;
}

export interface CashShift extends BaseEntity {
  date: string; // YYYY-MM-DD
  openingCash: number;
  openingBank: number;
  expectedCash: number;
  expectedBank: number;
  actualCash?: number | null;
  actualBank?: number | null;
  differenceCash?: number | null;
  differenceBank?: number | null;
  differenceNote?: string;
  status: CashShiftStatus;
  closedById?: string | null;
  closedAt?: string | null;
}

export interface Dish extends BaseEntity {
  name: string;
  mealType: MealType;
  ingredients?: string;
  allergens?: string;
  calories?: number;
}

export interface MenuProductLink {
  productId: string;
  productName: string;
  quantityPerChild: number;
  unit: string;
}

export interface MenuItem extends BaseEntity {
  weekStartDate: string; // YYYY-MM-DD (Monday)
  dayOfWeek: number; // 1..6
  mealType: MealType;
  dishId?: string | null;
  dishName: string;
  ingredients?: string;
  allergens?: string;
  productLinks?: MenuProductLink[];
}

export interface LessonParticipant {
  childId: string;
  childName: string;
}

export interface ScheduleLesson extends BaseEntity {
  groupId: string;
  dayOfWeek: number; // 1..6
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  subject: string;
  teacherId?: string | null;
  teacherName: string;
  room: string;
  isPaidClub: boolean;
  clubPrice: number;
  participants: LessonParticipant[];
  color: string;
}

export interface GalleryImage extends BaseEntity {
  title: string;
  category: string;
  imageId?: string | null;
  fallbackUrl?: string | null;
  description?: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface SettingItem extends BaseEntity {
  key: string;
  value: string;
  category: string;
}

export interface BroadcastMessage extends BaseEntity {
  targetType: 'ALL' | 'GROUP' | 'DEBTORS';
  groupId?: string | null;
  title?: string;
  message: string;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  errors?: string[];
  sentById: string;
}

export interface AuditLog extends BaseEntity {
  userId?: string | null;
  userName: string;
  action: string;
  entity: string;
  entityId?: string | null;
  description: string;
  oldData?: unknown;
  newData?: unknown;
}

export interface TelegramConfig {
  botToken: string;
  adminChatId: string;
  notifyPayment: boolean;
  notifyDebt: boolean;
  notifyLowStock: boolean;
  notifyDailyReport: boolean;
  notifyAbsenceParent: boolean;
  lastUpdateOffset?: number;
}

export interface SiteProgramItem {
  title: string;
  description: string;
  icon: string;
}

export interface DailyScheduleItem {
  time: string;
  activity: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface TestimonialItem {
  parentName: string;
  childGroup: string;
  text: string;
  rating: number;
}

export interface PriceTierItem {
  title: string;
  ageRange: string;
  price: string;
  features: string[];
}

export interface SiteSettingsData {
  name: string;
  slogan: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageId?: string | null;
  heroImageUrl?: string;
  phone: string;
  phoneSecondary: string;
  email: string;
  address: string;
  workingHours: string;
  telegramUsername: string;
  instagramUrl: string;
  facebookUrl: string;
  youtubeUrl: string;
  mapLat: string;
  mapLng: string;
  mapEmbedUrl: string;
  experienceYears: number;
  history: string;
  mission: string;
  admissionRules: string;
  programs: SiteProgramItem[];
  dailySchedule: DailyScheduleItem[];
  prices: PriceTierItem[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  updatedAt?: string;
}

export interface PublishedEmployee {
  id: string;
  fullName: string;
  position: string;
  experienceYears: number;
  education?: string;
  bio?: string;
  imagePath?: string | null;
}

export interface PublishedGalleryItem {
  id: string;
  title: string;
  category: string;
  description?: string;
  imagePath?: string | null;
  sortOrder: number;
}

export interface PublishedMenuItem {
  dayOfWeek: number;
  mealType: MealType;
  dishName: string;
  ingredients?: string;
  allergens?: string;
}

export interface PublishedLessonItem {
  groupName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherName: string;
  room: string;
}

export interface PublishedGroupItem {
  id: string;
  name: string;
  ageRange: string;
  capacity: number;
  monthlyFee: number;
  description?: string;
  color: string;
}

export interface PublishedSiteData {
  published: boolean;
  publishedAt: string;
  settings: SiteSettingsData;
  stats: {
    childrenCount: number;
    employeesCount: number;
    groupsCount: number;
    experienceYears: number;
  };
  groups: PublishedGroupItem[];
  employees: PublishedEmployee[];
  gallery: PublishedGalleryItem[];
  menu: PublishedMenuItem[];
  lessons: PublishedLessonItem[];
}
