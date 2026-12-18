import { z } from 'zod';

export const userCreateSchema = z.object({
  username: z.string().trim().min(3, "Login kamida 3 ta belgi bo'lsin").max(40),
  fullName: z.string().trim().min(2, "To'liq ism kiritilsin").max(100),
  password: z.string().min(4, "Parol kamida 4 ta belgi bo'lsin"),
  role: z.enum(['ADMIN', 'BUXGALTER', 'TARBIYACHI']),
  employeeId: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const employeeSchema = z.object({
  fullName: z.string().trim().min(2, "F.I.O. kiritilsin"),
  position: z.string().trim().min(2, "Lavozim kiritilsin"),
  phone: z.string().trim().min(7, "Telefon raqam kiritilsin"),
  photoId: z.string().nullable().optional(),
  fallbackPhotoUrl: z.string().nullable().optional(),
  birthDate: z.string().nullable().optional(),
  hireDate: z.string().min(4, "Ishga kirgan sana kiritilsin"),
  education: z.string().optional().default(''),
  experienceYears: z.coerce.number().min(0).max(60).default(0),
  bio: z.string().optional().default(''),
  salaryType: z.enum(['FIXED', 'HOURLY']).default('FIXED'),
  baseSalary: z.coerce.number().min(0).default(0),
  hourlyRate: z.coerce.number().min(0).default(0),
  showOnSite: z.boolean().default(false),
  isActive: z.boolean().default(true),
  notes: z.string().optional().default(''),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2, "Guruh nomi kiritilsin"),
  ageRange: z.string().trim().min(1, "Yosh oralig'i kiritilsin"),
  minAge: z.coerce.number().min(0).max(10).default(2),
  maxAge: z.coerce.number().min(1).max(12).default(7),
  capacity: z.coerce.number().min(1, "Sig'im kamida 1 bo'lsin").max(100),
  room: z.string().optional().default(''),
  monthlyFee: z.coerce.number().min(0, "Oylik to'lov manfiy bo'lmasin"),
  color: z.string().default('#3B82F6'),
  description: z.string().optional().default(''),
  teacherId: z.string().nullable().optional(),
  assistantId: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const childSchema = z.object({
  firstName: z.string().trim().min(2, "Ism kiritilsin"),
  lastName: z.string().trim().min(2, "Familiya kiritilsin"),
  middleName: z.string().optional().default(''),
  birthDate: z.string().min(4, "Tug'ilgan sana kiritilsin"),
  gender: z.enum(['BOY', 'GIRL']),
  photoId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  enrolledAt: z.string().min(4, "Qabul sanasi kiritilsin"),
  monthlyFee: z.coerce.number().min(0),
  discountType: z.enum(['NONE', 'PERCENT', 'AMOUNT']).default('NONE'),
  discountValue: z.coerce.number().min(0).default(0),
  status: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED']).default('ACTIVE'),
  leaveReason: z.string().optional().default(''),
  address: z.string().optional().default(''),
  allergies: z.string().optional().default(''),
  healthNotes: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  telegramId: z.string().optional().default(''),
  fatherName: z.string().optional().default(''),
  fatherPhone: z.string().optional().default(''),
  fatherWorkplace: z.string().optional().default(''),
  motherName: z.string().optional().default(''),
  motherPhone: z.string().optional().default(''),
  motherWorkplace: z.string().optional().default(''),
  extraPhone: z.string().optional().default(''),
});

export const paymentSchema = z.object({
  childId: z.string().min(1, "Bolani tanlang"),
  year: z.coerce.number().min(2020).max(2100),
  month: z.coerce.number().min(1).max(12),
  amount: z.coerce.number().positive("Summa 0 dan katta bo'lishi kerak"),
  method: z.enum(['CASH', 'CARD', 'TRANSFER', 'CLICK', 'PAYME']),
  paymentDate: z.string().min(4, "Sana kiritilsin"),
  notes: z.string().optional().default(''),
});

export const expenseSchema = z.object({
  categoryId: z.string().min(1, "Kategoriya tanlang"),
  title: z.string().trim().min(2, "Xarajat nomi kiritilsin"),
  amount: z.coerce.number().positive("Summa 0 dan katta bo'lishi kerak"),
  date: z.string().min(4),
  method: z.enum(['CASH', 'CARD', 'TRANSFER', 'CLICK', 'PAYME']).default('CASH'),
  notes: z.string().optional().default(''),
  receiptImageId: z.string().nullable().optional(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Mahsulot nomi kiritilsin"),
  category: z.string().trim().min(1, "Kategoriya kiritilsin"),
  unit: z.string().trim().min(1, "O'lchov birligi kiritilsin"),
  minQuantity: z.coerce.number().min(0),
  currentQuantity: z.coerce.number().min(0).default(0),
  lastPrice: z.coerce.number().min(0).default(0),
  description: z.string().optional().default(''),
});

export const stockMovementSchema = z.object({
  productId: z.string().min(1, "Mahsulot tanlang"),
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.coerce.number().positive("Miqdor 0 dan katta bo'lsin"),
  unitPrice: z.coerce.number().min(0).optional(),
  supplier: z.string().optional().default(''),
  destination: z.string().optional().default(''),
  reason: z.string().optional().default(''),
  date: z.string().min(4),
  linkToExpense: z.boolean().default(false),
  expenseMethod: z.enum(['CASH', 'CARD', 'TRANSFER']).default('CASH'),
});

export const lessonSchema = z.object({
  groupId: z.string().min(1, "Guruhni tanlang"),
  dayOfWeek: z.coerce.number().min(1).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Format HH:mm bo'lsin"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Format HH:mm bo'lsin"),
  subject: z.string().trim().min(2, "Mashg'ulot nomi kiritilsin"),
  teacherId: z.string().nullable().optional(),
  teacherName: z.string().trim().min(2, "O'qituvchi kiritilsin"),
  room: z.string().trim().min(1, "Xona kiritilsin"),
  isPaidClub: z.boolean().default(false),
  clubPrice: z.coerce.number().min(0).default(0),
  color: z.string().default('#10B981'),
});
