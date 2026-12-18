import { db } from '@/db/dexie';
import { lessonSchema } from '@/db/validation';
import { createId, nowISO } from '@/lib/format';
import type { LessonParticipant, ScheduleLesson } from '@/types';
import { logAudit } from './audit';

function timeRangesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

export async function saveLessonWithConflictCheck(input: {
  id?: string;
  groupId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId?: string | null;
  teacherName: string;
  room: string;
  isPaidClub: boolean;
  clubPrice: number;
  participants?: LessonParticipant[];
  color: string;
}): Promise<ScheduleLesson> {
  const parsed = lessonSchema.parse(input);
  if (parsed.startTime >= parsed.endTime) {
    throw new Error("Tugash vaqti boshlanish vaqtidan keyin bo'lishi kerak");
  }

  const sameDayLessons = await db.lessons
    .filter((l) => !l.deletedAt && l.dayOfWeek === parsed.dayOfWeek && l.id !== input.id)
    .toArray();

  for (const other of sameDayLessons) {
    if (!timeRangesOverlap(parsed.startTime, parsed.endTime, other.startTime, other.endTime)) {
      continue;
    }

    if (other.groupId === parsed.groupId) {
      throw new Error(
        `Vaqt konflikti: bu guruhda ${other.startTime}–${other.endTime} oralig'ida "${other.subject}" mashg'uloti bor!`
      );
    }

    if (other.room.trim().toLowerCase() === parsed.room.trim().toLowerCase()) {
      throw new Error(
        `Xona konflikti: "${parsed.room}" xonasi ${other.startTime}–${other.endTime} oralig'ida band!`
      );
    }

    const sameTeacher =
      (parsed.teacherId && other.teacherId && parsed.teacherId === other.teacherId) ||
      other.teacherName.trim().toLowerCase() === parsed.teacherName.trim().toLowerCase();

    if (sameTeacher) {
      throw new Error(
        `O'qituvchi konflikti: ${parsed.teacherName} ${other.startTime}–${other.endTime} oralig'ida boshqa guruhda darsda!`
      );
    }
  }

  const now = nowISO();
  const existing = input.id ? await db.lessons.get(input.id) : undefined;
  const lesson: ScheduleLesson = {
    id: input.id || createId(),
    ...parsed,
    teacherId: parsed.teacherId ?? null,
    participants: input.participants ?? existing?.participants ?? [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.lessons.put(lesson);
  await logAudit({
    action: input.id ? 'LESSON_UPDATE' : 'LESSON_CREATE',
    entity: 'ScheduleLesson',
    entityId: lesson.id,
    description: `Mashg'ulot saqlandi: ${lesson.subject} (${lesson.startTime}–${lesson.endTime}, ${lesson.room})`,
  });

  return lesson;
}

export async function updateLessonParticipants(
  lessonId: string,
  participants: LessonParticipant[]
): Promise<void> {
  await db.lessons.update(lessonId, { participants, updatedAt: nowISO() });
}

export async function softDeleteLesson(id: string): Promise<void> {
  await db.lessons.update(id, { deletedAt: nowISO(), updatedAt: nowISO() });
}
