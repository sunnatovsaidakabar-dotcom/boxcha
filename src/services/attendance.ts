import { db } from '@/db/dexie';
import { createId, formatDate, nowISO, todayDateStr } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { Attendance, AttendanceStatus, EmployeeAttendance, EmployeeAttendanceStatus } from '@/types';
import { getSiteSettings, getTelegramConfig } from './settings';
import { sendTelegramMessage } from './telegram';
import { logAudit } from './audit';

export interface ChildAttendanceEntry {
  childId: string;
  status: AttendanceStatus;
  arrivalTime?: string;
  note?: string;
}

export async function saveGroupAttendance(
  groupId: string,
  date: string,
  entries: ChildAttendanceEntry[]
): Promise<{ savedCount: number; absentNotified: number }> {
  const session = useAuthStore.getState().user;
  const today = todayDateStr();

  if (session?.role === 'TARBIYACHI') {
    if (date !== today) {
      throw new Error("Tarbiyachi faqat bugungi kun davomatini belgilashi mumkin. O'tgan kunlarni faqat Admin tahrirlaydi.");
    }
    const group = await db.groups.get(groupId);
    if (
      session.employeeId &&
      group &&
      group.teacherId !== session.employeeId &&
      group.assistantId !== session.employeeId
    ) {
      throw new Error("Siz faqat o'zingizga biriktirilgan guruh davomatini belgilay olasiz.");
    }
  }

  const now = nowISO();
  const markedById = session?.id || 'system';
  const newlyAbsentChildIds: string[] = [];

  await db.transaction('rw', [db.attendance, db.auditLog], async () => {
    for (const entry of entries) {
      const existing = await db.attendance
        .where('[childId+date]')
        .equals([entry.childId, date])
        .first();

      if (existing) {
        if (existing.status !== 'ABSENT' && entry.status === 'ABSENT') {
          newlyAbsentChildIds.push(entry.childId);
        }
        await db.attendance.update(existing.id, {
          groupId,
          status: entry.status,
          arrivalTime: entry.arrivalTime || '',
          note: entry.note || '',
          markedById,
          updatedAt: now,
          deletedAt: null,
        });
      } else {
        if (entry.status === 'ABSENT') {
          newlyAbsentChildIds.push(entry.childId);
        }
        const rec: Attendance = {
          id: createId(),
          childId: entry.childId,
          groupId,
          date,
          status: entry.status,
          arrivalTime: entry.arrivalTime || '',
          note: entry.note || '',
          markedById,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.attendance.add(rec);
      }
    }

    await logAudit({
      action: 'ATTENDANCE_SAVE',
      entity: 'Attendance',
      entityId: groupId,
      description: `${formatDate(date)} sanasi uchun guruh davomati saqlandi (${entries.length} bola)`,
    });
  });

  // Notify parents of absent children if configured
  let absentNotified = 0;
  const tgCfg = await getTelegramConfig();
  if (tgCfg.botToken && tgCfg.notifyAbsenceParent && newlyAbsentChildIds.length > 0) {
    const settings = await getSiteSettings();
    for (const childId of newlyAbsentChildIds) {
      const child = await db.children.get(childId);
      if (!child) continue;
      const parent = await db.parents.get(child.parentId);
      const chatId = child.telegramId || parent?.telegramChatId || '';
      if (!chatId) continue;
      const res = await sendTelegramMessage(
        chatId,
        `ℹ️ <b>Davomat xabari — ${settings.name}</b>\nBugun (${formatDate(date)}) farzandingiz <b>${child.lastName} ${child.firstName}</b> bog'chaga kelmagani qayd etildi.`
      );
      if (res.ok) absentNotified += 1;
    }
  }

  return { savedCount: entries.length, absentNotified };
}

export interface EmployeeAttendanceEntry {
  employeeId: string;
  status: EmployeeAttendanceStatus;
  arrivalTime?: string;
  hoursWorked?: number;
  note?: string;
}

export async function saveEmployeeAttendance(
  date: string,
  entries: EmployeeAttendanceEntry[]
): Promise<number> {
  const session = useAuthStore.getState().user;
  const now = nowISO();
  const markedById = session?.id || 'system';

  await db.transaction('rw', [db.employeeAttendance, db.auditLog], async () => {
    for (const entry of entries) {
      const existing = await db.employeeAttendance
        .where('[employeeId+date]')
        .equals([entry.employeeId, date])
        .first();

      const hours =
        entry.hoursWorked !== undefined
          ? entry.hoursWorked
          : entry.status === 'ABSENT'
            ? 0
            : 8;

      if (existing) {
        await db.employeeAttendance.update(existing.id, {
          status: entry.status,
          arrivalTime: entry.arrivalTime || '',
          hoursWorked: hours,
          note: entry.note || '',
          markedById,
          updatedAt: now,
          deletedAt: null,
        });
      } else {
        const rec: EmployeeAttendance = {
          id: createId(),
          employeeId: entry.employeeId,
          date,
          status: entry.status,
          arrivalTime: entry.arrivalTime || '',
          hoursWorked: hours,
          note: entry.note || '',
          markedById,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        await db.employeeAttendance.add(rec);
      }
    }

    await logAudit({
      action: 'EMPLOYEE_ATTENDANCE_SAVE',
      entity: 'EmployeeAttendance',
      description: `${formatDate(date)} ishchilar davomati saqlandi (${entries.length} xodim)`,
    });
  });

  return entries.length;
}
