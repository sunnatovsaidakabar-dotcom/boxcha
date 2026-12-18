import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'sonner';
import { Plus, Printer, Trash2, Users, Pencil } from 'lucide-react';
import { db } from '@/db/dexie';
import {
  saveLessonWithConflictCheck,
  softDeleteLesson,
  updateLessonParticipants,
} from '@/services/lessons';
import { formatMoney, UZ_WEEKDAYS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ScheduleLesson } from '@/types';

const LESSON_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

export default function LessonsPage() {
  const [tab, setTab] = React.useState('schedule');
  const [groupFilter, setGroupFilter] = React.useState('ALL');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ScheduleLesson | null>(null);
  const [clubModalLesson, setClubModalLesson] = React.useState<ScheduleLesson | null>(null);

  const [groupId, setGroupId] = React.useState('');
  const [dayOfWeek, setDayOfWeek] = React.useState('1');
  const [startTime, setStartTime] = React.useState('09:30');
  const [endTime, setEndTime] = React.useState('10:15');
  const [subject, setSubject] = React.useState('');
  const [teacherId, setTeacherId] = React.useState('');
  const [teacherName, setTeacherName] = React.useState('');
  const [room, setRoom] = React.useState('101-xona');
  const [isPaidClub, setIsPaidClub] = React.useState(false);
  const [clubPrice, setClubPrice] = React.useState('0');
  const [color, setColor] = React.useState('#10B981');

  const printRef = React.useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: printRef });

  const lessons = useLiveQuery(() => db.lessons.filter((l) => !l.deletedAt).toArray(), []);
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const employees = useLiveQuery(
    () => db.employees.filter((e) => !e.deletedAt && e.isActive).toArray(),
    []
  );
  const children = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );

  const groupMap = React.useMemo(
    () => new Map((groups || []).map((g) => [g.id, g])),
    [groups]
  );

  const openCreate = () => {
    setEditing(null);
    setGroupId(groupFilter !== 'ALL' ? groupFilter : groups?.[0]?.id || '');
    setDayOfWeek('1');
    setStartTime('09:30');
    setEndTime('10:15');
    setSubject('');
    setTeacherId(employees?.[0]?.id || '');
    setTeacherName(employees?.[0]?.fullName || '');
    setRoom('101-xona');
    setIsPaidClub(false);
    setClubPrice('0');
    setColor('#10B981');
    setModalOpen(true);
  };

  const openEdit = (l: ScheduleLesson) => {
    setEditing(l);
    setGroupId(l.groupId);
    setDayOfWeek(String(l.dayOfWeek));
    setStartTime(l.startTime);
    setEndTime(l.endTime);
    setSubject(l.subject);
    setTeacherId(l.teacherId || '');
    setTeacherName(l.teacherName);
    setRoom(l.room);
    setIsPaidClub(l.isPaidClub);
    setClubPrice(String(l.clubPrice));
    setColor(l.color);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveLessonWithConflictCheck({
        id: editing?.id,
        groupId,
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        subject,
        teacherId: teacherId || null,
        teacherName,
        room,
        isPaidClub,
        clubPrice: Number(clubPrice || 0),
        color,
      });
      toast.success("Mashg'ulot saqlandi");
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Konflikt yoki xatolik');
    }
  };

  const filteredLessons = React.useMemo(() => {
    return (lessons || [])
      .filter((l) => (groupFilter === 'ALL' ? true : l.groupId === groupFilter))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [lessons, groupFilter]);

  const paidClubs = React.useMemo(
    () => (lessons || []).filter((l) => l.isPaidClub),
    [lessons]
  );

  const toggleClubParticipant = async (lesson: ScheduleLesson, childId: string, childName: string) => {
    const exists = lesson.participants.some((p) => p.childId === childId);
    const updated = exists
      ? lesson.participants.filter((p) => p.childId !== childId)
      : [...lesson.participants, { childId, childName }];
    await updateLessonParticipants(lesson.id, updated);
    setClubModalLesson({ ...lesson, participants: updated });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Mashg'ulotlar jadvali</h1>
          <p className="text-sm text-muted-foreground">
            Haftalik dars jadvali, o'qituvchi/xona konfliktini avtomatik tekshirish va pullik to'garaklar
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => handlePrint()}>
            <Printer className="h-4 w-4" />
            Chop etish
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Mashg'ulot qo'shish
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="schedule">Haftalik kalendar</TabsTrigger>
          <TabsTrigger value="clubs">Pullik to'garaklar ({paidClubs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Label>Guruh bo'yicha filtr:</Label>
                <Select
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  className="w-52"
                >
                  <option value="ALL">Barcha guruhlar</option>
                  {(groups || []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.ageRange})
                    </option>
                  ))}
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                Bir vaqtda bitta xonada yoki bitta o'qituvchida ikkita dars qo'yishga tizim yo'l qo'ymaydi.
              </p>
            </CardContent>
          </Card>

          <div ref={printRef} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {UZ_WEEKDAYS.map((wd) => {
              const dayLessons = filteredLessons.filter((l) => l.dayOfWeek === wd.day);
              return (
                <Card key={wd.day}>
                  <CardHeader className="pb-3 border-b bg-muted/30">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span>{wd.label}</span>
                      <Badge variant="outline">{dayLessons.length} ta</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-3 space-y-2.5">
                    {dayLessons.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        Mashg'ulotlar belgilanmagan
                      </p>
                    ) : (
                      dayLessons.map((l) => (
                        <div
                          key={l.id}
                          className="rounded-xl border p-3 space-y-1.5 relative overflow-hidden"
                          style={{ borderLeftWidth: '4px', borderLeftColor: l.color }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-primary">
                                {l.startTime} – {l.endTime}
                              </span>
                              <h4 className="font-bold text-sm">{l.subject}</h4>
                            </div>
                            <div className="flex gap-1 no-print">
                              <Button size="icon" variant="ghost" onClick={() => openEdit(l)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={async () => {
                                  await softDeleteLesson(l.id);
                                  toast.success("Mashg'ulot o'chirildi");
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                            <Badge variant="outline">{groupMap.get(l.groupId)?.name || 'Guruh'}</Badge>
                            <span>• {l.teacherName}</span>
                            <span>• {l.room}</span>
                          </div>
                          {l.isPaidClub && (
                            <Badge variant="secondary" className="text-[11px]">
                              To'garak: {formatMoney(l.clubPrice)} ({l.participants.length} bola)
                            </Badge>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="clubs">
          <div className="grid gap-4 md:grid-cols-2">
            {paidClubs.length === 0 ? (
              <Card className="md:col-span-2">
                <CardContent className="p-8 text-center text-muted-foreground text-sm">
                  Pullik to'garaklar hali yaratilmagan. Mashg'ulot qo'shishda "Pullik to'garak" belgisini yoqing.
                </CardContent>
              </Card>
            ) : (
              paidClubs.map((club) => (
                <Card key={club.id}>
                  <CardHeader className="pb-2 flex flex-row items-start justify-between">
                    <div>
                      <CardTitle className="text-base">{club.subject}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-1">
                        {UZ_WEEKDAYS.find((w) => w.day === club.dayOfWeek)?.label}, {club.startTime}–{club.endTime} •{' '}
                        {club.teacherName}
                      </p>
                    </div>
                    <Badge variant="secondary">{formatMoney(club.clubPrice)}</Badge>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Qatnashuvchilar ({club.participants.length} nafar):{' '}
                      {club.participants.map((p) => p.childName).join(', ') || 'Hali tanlanmagan'}
                    </p>
                    <Button size="sm" variant="outline" onClick={() => setClubModalLesson(club)}>
                      <Users className="h-4 w-4" />
                      Qatnashuvchilarni boshqarish
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Lesson Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? "Mashg'ulotni tahrirlash" : "Yangi mashg'ulot"}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Guruh *</Label>
              <Select value={groupId} onChange={(e) => setGroupId(e.target.value)} required>
                <option value="">Tanlang...</option>
                {(groups || []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Hafta kuni *</Label>
              <Select value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
                {UZ_WEEKDAYS.map((wd) => (
                  <option key={wd.day} value={wd.day}>
                    {wd.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Boshlanish vaqti *</Label>
              <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Tugash vaqti *</Label>
              <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Mashg'ulot nomi *</Label>
              <Input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Masalan: Ingliz tili"
              />
            </div>
            <div className="space-y-1">
              <Label>Xodim (o'qituvchi)</Label>
              <Select
                value={teacherId}
                onChange={(e) => {
                  const id = e.target.value;
                  setTeacherId(id);
                  const emp = employees?.find((x) => x.id === id);
                  if (emp) setTeacherName(emp.fullName);
                }}
              >
                <option value="">Tashqi o'qituvchi</option>
                {(employees || []).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>O'qituvchi F.I.O. *</Label>
              <Input
                required
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Xona *</Label>
              <Input required value={room} onChange={(e) => setRoom(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Rang</Label>
              <div className="flex gap-2 pt-1">
                {LESSON_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-7 w-7 rounded-full border-2 ${
                      color === c ? 'border-foreground scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border p-3 space-y-2">
            <div className="flex items-center gap-2.5">
              <Switch checked={isPaidClub} onCheckedChange={setIsPaidClub} />
              <Label>Pullik qo'shimcha to'garak</Label>
            </div>
            {isPaidClub && (
              <div className="space-y-1">
                <Label>Oylik to'garak narxi (so'm)</Label>
                <Input type="number" value={clubPrice} onChange={(e) => setClubPrice(e.target.value)} />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      {/* Club Participants Modal */}
      <Dialog
        open={Boolean(clubModalLesson)}
        onOpenChange={(o) => !o && setClubModalLesson(null)}
        title={`Qatnashuvchilar: ${clubModalLesson?.subject || ''}`}
      >
        {clubModalLesson && (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {(children || []).map((c) => {
              const name = `${c.lastName} ${c.firstName}`;
              const checked = clubModalLesson.participants.some((p) => p.childId === c.id);
              return (
                <label
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border p-2.5 cursor-pointer hover:bg-muted/40 text-sm"
                >
                  <span>{name}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleClubParticipant(clubModalLesson, c.id, name)}
                    className="h-4 w-4 accent-primary"
                  />
                </label>
              );
            })}
          </div>
        )}
      </Dialog>
    </div>
  );
}
