import { db } from '@/db/dexie';
import { childSchema } from '@/db/validation';
import { createId, currentYearMonth, getEffectiveMonthlyFee, nowISO, todayDateStr } from '@/lib/format';
import type { Child, ChildDocument, ChildStatus, DiscountType, Gender, Parent } from '@/types';
import { logAudit } from './audit';

export interface ChildFormInput {
  firstName: string;
  lastName: string;
  middleName?: string;
  birthDate: string;
  gender: Gender;
  photoId?: string | null;
  groupId?: string | null;
  enrolledAt: string;
  monthlyFee: number;
  discountType: DiscountType;
  discountValue: number;
  status: ChildStatus;
  leaveReason?: string;
  address?: string;
  allergies?: string;
  healthNotes?: string;
  notes?: string;
  telegramId?: string;
  fatherName?: string;
  fatherPhone?: string;
  fatherWorkplace?: string;
  motherName?: string;
  motherPhone?: string;
  motherWorkplace?: string;
  extraPhone?: string;
}

export async function createChildWithParent(input: ChildFormInput): Promise<Child> {
  const parsed = childSchema.parse(input);
  const now = nowISO();
  const ym = currentYearMonth();

  return await db.transaction(
    'rw',
    [db.parents, db.children, db.monthlyCharges, db.auditLog],
    async () => {
      const parentId = createId();
      const parent: Parent = {
        id: parentId,
        fatherName: parsed.fatherName || '',
        fatherPhone: parsed.fatherPhone || '',
        fatherWorkplace: parsed.fatherWorkplace || '',
        motherName: parsed.motherName || '',
        motherPhone: parsed.motherPhone || '',
        motherWorkplace: parsed.motherWorkplace || '',
        extraPhone: parsed.extraPhone || '',
        address: parsed.address || '',
        telegramChatId: parsed.telegramId || '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.parents.add(parent);

      const childId = createId();
      const child: Child = {
        id: childId,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        middleName: parsed.middleName || '',
        birthDate: parsed.birthDate,
        gender: parsed.gender,
        photoId: parsed.photoId ?? null,
        groupId: parsed.groupId || null,
        parentId,
        enrolledAt: parsed.enrolledAt,
        monthlyFee: parsed.monthlyFee,
        discountType: parsed.discountType,
        discountValue: parsed.discountValue,
        status: parsed.status,
        leaveReason: parsed.leaveReason || '',
        leftAt: parsed.status !== 'ACTIVE' ? now : null,
        address: parsed.address || '',
        allergies: parsed.allergies || '',
        healthNotes: parsed.healthNotes || '',
        documents: [],
        notes: parsed.notes || '',
        telegramId: parsed.telegramId || '',
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.children.add(child);

      // If active, automatically generate current month's charge
      if (child.status === 'ACTIVE') {
        const calc = getEffectiveMonthlyFee(
          child.monthlyFee,
          child.discountType,
          child.discountValue
        );
        await db.monthlyCharges.add({
          id: createId(),
          childId,
          year: ym.year,
          month: ym.month,
          baseAmount: calc.baseAmount,
          discountAmount: calc.discountAmount,
          finalAmount: calc.finalAmount,
          paidAmount: 0,
          status: calc.finalAmount === 0 ? 'PAID' : 'UNPAID',
          dueDate: `${ym.year}-${String(ym.month).padStart(2, '0')}-10`,
          notes: "Qabul vaqtida hisoblangan oylik to'lov",
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      await logAudit({
        action: 'CREATE',
        entity: 'Child',
        entityId: childId,
        description: `Yangi bola qo'shildi: ${child.lastName} ${child.firstName}`,
      });

      return child;
    }
  );
}

export async function updateChildWithParent(id: string, input: ChildFormInput): Promise<void> {
  const existing = await db.children.get(id);
  if (!existing || existing.deletedAt) throw new Error('Bola topilmadi');

  const parsed = childSchema.parse(input);
  const now = nowISO();

  await db.transaction('rw', [db.children, db.parents, db.auditLog], async () => {
    await db.parents.update(existing.parentId, {
      fatherName: parsed.fatherName || '',
      fatherPhone: parsed.fatherPhone || '',
      fatherWorkplace: parsed.fatherWorkplace || '',
      motherName: parsed.motherName || '',
      motherPhone: parsed.motherPhone || '',
      motherWorkplace: parsed.motherWorkplace || '',
      extraPhone: parsed.extraPhone || '',
      address: parsed.address || '',
      telegramChatId: parsed.telegramId || '',
      updatedAt: now,
    });

    await db.children.update(id, {
      firstName: parsed.firstName,
      lastName: parsed.lastName,
      middleName: parsed.middleName || '',
      birthDate: parsed.birthDate,
      gender: parsed.gender,
      photoId: parsed.photoId ?? null,
      groupId: parsed.groupId || null,
      enrolledAt: parsed.enrolledAt,
      monthlyFee: parsed.monthlyFee,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      status: parsed.status,
      leaveReason: parsed.leaveReason || '',
      leftAt: parsed.status !== 'ACTIVE' ? existing.leftAt || now : null,
      address: parsed.address || '',
      allergies: parsed.allergies || '',
      healthNotes: parsed.healthNotes || '',
      notes: parsed.notes || '',
      telegramId: parsed.telegramId || '',
      updatedAt: now,
    });

    await logAudit({
      action: 'UPDATE',
      entity: 'Child',
      entityId: id,
      description: `Bola ma'lumotlari yangilandi: ${parsed.lastName} ${parsed.firstName}`,
    });
  });
}

export async function changeChildStatus(
  id: string,
  status: ChildStatus,
  leaveReason?: string
): Promise<void> {
  const existing = await db.children.get(id);
  if (!existing || existing.deletedAt) throw new Error('Bola topilmadi');
  const now = nowISO();
  await db.children.update(id, {
    status,
    leaveReason: leaveReason || '',
    leftAt: status === 'ACTIVE' ? null : now,
    updatedAt: now,
  });
  await logAudit({
    action: 'STATUS_CHANGE',
    entity: 'Child',
    entityId: id,
    description: `${existing.lastName} ${existing.firstName} holati o'zgardi: ${status}${
      leaveReason ? ` (${leaveReason})` : ''
    }`,
  });
}

export async function addChildDocument(childId: string, doc: ChildDocument): Promise<void> {
  const existing = await db.children.get(childId);
  if (!existing || existing.deletedAt) throw new Error('Bola topilmadi');
  const updatedDocs = [...(existing.documents || []), doc];
  await db.children.update(childId, { documents: updatedDocs, updatedAt: nowISO() });
  await logAudit({
    action: 'ADD_DOCUMENT',
    entity: 'Child',
    entityId: childId,
    description: `${existing.lastName} ${existing.firstName} uchun hujjat yuklandi: ${doc.name}`,
  });
}

export async function removeChildDocument(childId: string, docId: string): Promise<void> {
  const existing = await db.children.get(childId);
  if (!existing || existing.deletedAt) return;
  const updatedDocs = (existing.documents || []).filter((d) => d.id !== docId);
  await db.children.update(childId, { documents: updatedDocs, updatedAt: nowISO() });
}

export async function softDeleteChild(id: string): Promise<void> {
  const existing = await db.children.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();
  await db.children.update(id, { deletedAt: now, status: 'INACTIVE', updatedAt: now });
  await logAudit({
    action: 'DELETE',
    entity: 'Child',
    entityId: id,
    description: `Bola o'chirildi (soft-delete): ${existing.lastName} ${existing.firstName}`,
  });
}

export async function importChildrenFromExcel(
  rows: Record<string, unknown>[]
): Promise<{ imported: number; skipped: number }> {
  const groups = await db.groups.filter((g) => !g.deletedAt).toArray();
  const groupByName = new Map(groups.map((g) => [g.name.trim().toLowerCase(), g]));
  let imported = 0;
  let skipped = 0;

  for (const row of rows) {
    const firstName = String(row['Ism'] ?? row['firstName'] ?? '').trim();
    const lastName = String(row['Familiya'] ?? row['lastName'] ?? '').trim();
    if (!firstName || !lastName) {
      skipped += 1;
      continue;
    }

    const middleName = String(row['Otasining ismi'] ?? row['middleName'] ?? '').trim();
    const birthDateRaw = String(row["Tug'ilgan sana"] ?? row['birthDate'] ?? '2022-01-01').trim();
    const birthDate = /^\d{4}-\d{2}-\d{2}$/.test(birthDateRaw) ? birthDateRaw : '2022-01-01';
    const genderRaw = String(row['Jinsi'] ?? row['gender'] ?? "O'g'il").toLowerCase();
    const gender: Gender = genderRaw.includes('qiz') || genderRaw === 'girl' ? 'GIRL' : 'BOY';
    const groupName = String(row['Guruh'] ?? row['group'] ?? '').trim().toLowerCase();
    const matchedGroup = groupByName.get(groupName);
    const feeRaw = Number(row["Oylik to'lov"] ?? row['monthlyFee'] ?? matchedGroup?.monthlyFee ?? 1800000);
    const fatherName = String(row['Ota F.I.O.'] ?? row['fatherName'] ?? '').trim();
    const fatherPhone = String(row['Ota telefoni'] ?? row['fatherPhone'] ?? '').trim();
    const motherName = String(row['Ona F.I.O.'] ?? row['motherName'] ?? '').trim();
    const motherPhone = String(row['Ona telefoni'] ?? row['motherPhone'] ?? '').trim();
    const address = String(row['Manzil'] ?? row['address'] ?? '').trim();

    await createChildWithParent({
      firstName,
      lastName,
      middleName,
      birthDate,
      gender,
      groupId: matchedGroup?.id ?? null,
      enrolledAt: todayDateStr(),
      monthlyFee: Number.isFinite(feeRaw) && feeRaw >= 0 ? feeRaw : 1800000,
      discountType: 'NONE',
      discountValue: 0,
      status: 'ACTIVE',
      fatherName,
      fatherPhone,
      motherName,
      motherPhone,
      address,
    });
    imported += 1;
  }

  return { imported, skipped };
}
