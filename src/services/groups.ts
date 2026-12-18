import { db } from '@/db/dexie';
import { groupSchema } from '@/db/validation';
import { createId, nowISO } from '@/lib/format';
import type { Group } from '@/types';
import { logAudit } from './audit';

export type GroupInput = Omit<Group, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>;

export async function createGroup(input: GroupInput): Promise<Group> {
  const parsed = groupSchema.parse(input);
  const now = nowISO();
  const group: Group = {
    id: createId(),
    ...parsed,
    teacherId: parsed.teacherId ?? null,
    assistantId: parsed.assistantId ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.groups.add(group);
  await logAudit({
    action: 'CREATE',
    entity: 'Group',
    entityId: group.id,
    description: `Yangi guruh yaratildi: ${group.name} (${group.ageRange})`,
  });
  return group;
}

export async function updateGroup(id: string, input: Partial<GroupInput>): Promise<void> {
  const existing = await db.groups.get(id);
  if (!existing || existing.deletedAt) throw new Error('Guruh topilmadi');
  const merged = groupSchema.parse({ ...existing, ...input });
  await db.groups.update(id, {
    ...merged,
    teacherId: merged.teacherId ?? null,
    assistantId: merged.assistantId ?? null,
    updatedAt: nowISO(),
  });
  await logAudit({
    action: 'UPDATE',
    entity: 'Group',
    entityId: id,
    description: `Guruh yangilandi: ${merged.name}`,
  });
}

export async function softDeleteGroup(id: string): Promise<void> {
  const existing = await db.groups.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();
  await db.transaction('rw', [db.groups, db.children, db.auditLog], async () => {
    await db.groups.update(id, { deletedAt: now, isActive: false, updatedAt: now });
    const members = await db.children.filter((c) => !c.deletedAt && c.groupId === id).toArray();
    for (const child of members) {
      await db.children.update(child.id, { groupId: null, updatedAt: now });
    }
    await logAudit({
      action: 'DELETE',
      entity: 'Group',
      entityId: id,
      description: `Guruh o'chirildi: ${existing.name}`,
    });
  });
}

export async function moveChildToGroup(childId: string, targetGroupId: string | null): Promise<void> {
  const child = await db.children.get(childId);
  if (!child || child.deletedAt) throw new Error('Bola topilmadi');
  const targetGroup = targetGroupId ? await db.groups.get(targetGroupId) : null;
  if (targetGroupId && (!targetGroup || targetGroup.deletedAt)) {
    throw new Error('Tanlangan guruh topilmadi');
  }
  await db.children.update(childId, { groupId: targetGroupId, updatedAt: nowISO() });
  await logAudit({
    action: 'TRANSFER_GROUP',
    entity: 'Child',
    entityId: childId,
    description: `${child.lastName} ${child.firstName} guruhi o'zgartirildi: ${
      targetGroup ? targetGroup.name : 'Guruhsiz'
    }`,
  });
}
