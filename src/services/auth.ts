import { db } from '@/db/dexie';
import { userCreateSchema } from '@/db/validation';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { createId, nowISO } from '@/lib/format';
import type { User, UserRole } from '@/types';
import { logAudit } from './audit';
import { ensureSystemDefaults } from './settings';

export async function ensureDefaultAdmin(): Promise<void> {
  const flag = await db.settings.where('key').equals('default_admin_seeded').first();
  if (flag) return;

  const existingSalom = await db.users
    .filter((u) => !u.deletedAt && u.username.toLowerCase() === 'salom')
    .first();

  const now = nowISO();
  if (!existingSalom) {
    const passwordHash = await hashPassword('7777');
    const user: User = {
      id: createId(),
      username: 'salom',
      fullName: 'Administrator',
      role: 'ADMIN',
      passwordHash,
      employeeId: null,
      isActive: true,
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db.users.add(user);
  }

  await db.settings.add({
    id: createId(),
    key: 'default_admin_seeded',
    value: 'true',
    category: 'auth',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });
  await ensureSystemDefaults();
}

export async function hasAnyUsers(): Promise<boolean> {
  await ensureDefaultAdmin();
  const all = await db.users.filter((u) => !u.deletedAt).count();
  return all > 0;
}

export async function setupInitialAdmin(input: {
  username: string;
  fullName: string;
  password: string;
}): Promise<User> {
  const existingCount = await db.users.filter((u) => !u.deletedAt).count();
  if (existingCount > 0) {
    throw new Error('Administrator allaqachon yaratilgan');
  }

  const parsed = userCreateSchema.parse({
    username: input.username,
    fullName: input.fullName,
    password: input.password,
    role: 'ADMIN',
    isActive: true,
  });

  const passwordHash = await hashPassword(parsed.password);
  const now = nowISO();
  const user: User = {
    id: createId(),
    username: parsed.username.toLowerCase(),
    fullName: parsed.fullName,
    role: 'ADMIN',
    passwordHash,
    employeeId: null,
    isActive: true,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.users.add(user);
  await ensureSystemDefaults();
  await logAudit({
    userId: user.id,
    userName: user.fullName,
    action: 'CREATE',
    entity: 'User',
    entityId: user.id,
    description: `Dastlabki administrator yaratildi: ${user.username}`,
  });

  return user;
}

export async function loginUser(username: string, password: string): Promise<User> {
  const cleanUsername = username.trim().toLowerCase();
  const user = await db.users
    .filter((u) => !u.deletedAt && u.username.toLowerCase() === cleanUsername)
    .first();

  if (!user) {
    throw new Error("Login yoki parol noto'g'ri");
  }
  if (!user.isActive) {
    throw new Error('Foydalanuvchi faolsizlantirilgan');
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new Error("Login yoki parol noto'g'ri");
  }

  const now = nowISO();
  await db.users.update(user.id, { lastLoginAt: now, updatedAt: now });
  await ensureSystemDefaults();
  await logAudit({
    userId: user.id,
    userName: user.fullName,
    action: 'LOGIN',
    entity: 'Auth',
    entityId: user.id,
    description: `Tizimga kirdi (${user.role})`,
  });

  return { ...user, lastLoginAt: now };
}

export async function createUser(input: {
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
  employeeId?: string | null;
  isActive?: boolean;
}): Promise<User> {
  const parsed = userCreateSchema.parse(input);
  const cleanUsername = parsed.username.toLowerCase();

  const duplicate = await db.users
    .filter((u) => !u.deletedAt && u.username.toLowerCase() === cleanUsername)
    .first();
  if (duplicate) {
    throw new Error('Bu login band');
  }

  const now = nowISO();
  const passwordHash = await hashPassword(parsed.password);
  const user: User = {
    id: createId(),
    username: cleanUsername,
    fullName: parsed.fullName,
    role: parsed.role,
    passwordHash,
    employeeId: parsed.employeeId ?? null,
    isActive: parsed.isActive ?? true,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.users.add(user);
  await logAudit({
    action: 'CREATE',
    entity: 'User',
    entityId: user.id,
    description: `Yangi foydalanuvchi yaratildi: ${user.fullName} (${user.role})`,
  });

  return user;
}

export async function updateUser(
  id: string,
  updates: {
    fullName?: string;
    role?: UserRole;
    employeeId?: string | null;
    isActive?: boolean;
    newPassword?: string;
  }
): Promise<void> {
  const existing = await db.users.get(id);
  if (!existing || existing.deletedAt) throw new Error('Foydalanuvchi topilmadi');

  const patch: Partial<User> = { updatedAt: nowISO() };
  if (updates.fullName !== undefined) patch.fullName = updates.fullName.trim();
  if (updates.role !== undefined) patch.role = updates.role;
  if (updates.employeeId !== undefined) patch.employeeId = updates.employeeId;
  if (updates.isActive !== undefined) patch.isActive = updates.isActive;
  if (updates.newPassword && updates.newPassword.trim().length > 0) {
    if (updates.newPassword.trim().length < 4) {
      throw new Error("Yangi parol kamida 4 ta belgi bo'lishi kerak");
    }
    patch.passwordHash = await hashPassword(updates.newPassword.trim());
  }

  await db.users.update(id, patch);
  await logAudit({
    action: 'UPDATE',
    entity: 'User',
    entityId: id,
    description: `Foydalanuvchi yangilandi: ${existing.username}`,
  });
}

export async function softDeleteUser(id: string): Promise<void> {
  const existing = await db.users.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();
  await db.users.update(id, { deletedAt: now, isActive: false, updatedAt: now });
  await logAudit({
    action: 'DELETE',
    entity: 'User',
    entityId: id,
    description: `Foydalanuvchi o'chirildi: ${existing.username}`,
  });
}
