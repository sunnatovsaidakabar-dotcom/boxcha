import { db } from '@/db/dexie';
import { createId, nowISO } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';

export interface AuditEntryInput {
  action: string;
  entity: string;
  entityId?: string | null;
  description: string;
  oldData?: unknown;
  newData?: unknown;
  userId?: string | null;
  userName?: string;
}

export async function logAudit(input: AuditEntryInput): Promise<void> {
  const session = useAuthStore.getState().user;
  const now = nowISO();
  await db.auditLog.add({
    id: createId(),
    userId: input.userId ?? session?.id ?? null,
    userName: input.userName ?? session?.fullName ?? 'Tizim',
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    description: input.description,
    oldData: input.oldData,
    newData: input.newData,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });
}
