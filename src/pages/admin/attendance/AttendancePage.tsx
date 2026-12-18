import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { CheckCheck, Save, FileSpreadsheet, Lock } from 'lucide-react';
import { db } from '@/db/dexie';
import {
  saveEmployeeAttendance,
  saveGroupAttendance,
  type ChildAttendanceEntry,
  type EmployeeAttendanceEntry,
} from '@/services/attendance';
import { useAuthStore } from '@/store/useAuthStore';
import { exportToExcel } from '@/lib/excel';
import { currentYearMonth, todayDateStr, UZ_MONTHS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AttendanceStatus, EmployeeAttendanceStatus } from '@/types';

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; short: string; color: string }[] = [
  { value: 'PRESENT', label: 'Keldi', short: 'K', color: 'bg-emerald-500 text-white' },
  { value: 'ABSENT', label: 'Kelmadi', short: "Y", color: 'bg-rose-500 text-white' },
  { value: 'SICK', label: 'Kasal', short: 'Ks', color: 'bg-sky-500 text-white' },
  { value: 'EXCUSED', label: 'Sababli', short: 'S', color: 'bg-slate-500 text-white' },
  { value: 'LATE', label: 'Kechikdi', short: 'Kch', color: 'bg-amber-500 text-white' },
];

const EMP_STATUS_OPTIONS: { value: EmployeeAttendanceStatus; label: string }[] = [
  { value: 'PRESENT', label: 'Keldi' },
  { value: 'LATE', label: 'Kechikdi' },
  { value: 'ABSENT', label: 'Kelmadi' },
  { value: 'VACATION', label: "Ta'til" },
];

export default function AttendancePage() {
  const session = useAuthStore((s) => s.user);
  const today = todayDateStr();
  const ym = currentYearMonth();

  const [tab, setTab] = React.useState('children');
  const [date, setDate] = React.useState(today);
  const [selectedGroupId, setSelectedGroupId] = React.useState('');
  const [draft, setDraft] = React.useState<Record<string, ChildAttendanceEntry>>({});
  const [empDraft, setEmpDraft] = React.useState<Record<string, EmployeeAttendanceEntry>>({});
  const [matrixYear, setMatrixYear] = React.useState(ym.year);
  const [matrixMonth, setMatrixMonth] = React.useState(ym.month);

  const allGroups = useLiveQuery(
    () => db.groups.filter((g) => !g.deletedAt && g.isActive).toArray(),
    []
  );
  const children = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );
  const employees = useLiveQuery(
    () => db.employees.filter((e) => !e.deletedAt && e.isActive).toArray(),
    []
  );
  const dayAttendance = useLiveQuery(
    () => db.attendance.filter((a) => !a.deletedAt && a.date === date).toArray(),
    [date]
  );
  const dayEmpAttendance = useLiveQuery(
    () => db.employeeAttendance.filter((a) => !a.deletedAt && a.date === date).toArray(),
    [date]
  );
  const monthAttendance = useLiveQuery(() => {
    const prefix = `${matrixYear}-${String(matrixMonth).padStart(2, '0')}`;
    return db.attendance.filter((a) => !a.deletedAt && a.date.startsWith(prefix)).toArray();
  }, [matrixYear, matrixMonth]);

  const availableGroups = React.useMemo(() => {
    if (!allGroups) return [];
    if (session?.role === 'TARBIYACHI' && session.employeeId) {
      return allGroups.filter(
        (g) => g.teacherId === session.employeeId || g.assistantId === session.employeeId
      );
    }
    return allGroups;
  }, [allGroups, session]);

  React.useEffect(() => {
    if (availableGroups.length > 0 && !availableGroups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(availableGroups[0].id);
    }
  }, [availableGroups, selectedGroupId]);

  const groupChildren = React.useMemo(
    () =>
      (children || [])
        .filter((c) => c.groupId === selectedGroupId)
        .sort((a, b) => a.lastName.localeCompare(b.lastName)),
    [children, selectedGroupId]
  );

  React.useEffect(() => {
    const map: Record<string, ChildAttendanceEntry> = {};
    groupChildren.forEach((c) => {
      const existing = dayAttendance?.find((a) => a.childId === c.id);
      map[c.id] = {
        childId: c.id,
        status: existing?.status || 'PRESENT',
        arrivalTime: existing?.arrivalTime || '08:30',
        note: existing?.note || '',
      };
    });
    setDraft(map);
  }, [groupChildren, dayAttendance]);

  React.useEffect(() => {
    const map: Record<string, EmployeeAttendanceEntry> = {};
    (employees || []).forEach((e) => {
      const existing = dayEmpAttendance?.find((a) => a.employeeId === e.id);
      map[e.id] = {
        employeeId: e.id,
        status: existing?.status || 'PRESENT',
        arrivalTime: existing?.arrivalTime || '08:00',
        hoursWorked: existing?.hoursWorked ?? 8,
        note: existing?.note || '',
      };
    });
    setEmpDraft(map);
  }, [employees, dayEmpAttendance]);

  const isLockedForTeacher = session?.role === 'TARBIYACHI' && date !== today;

  const markAllPresent = () => {
    const next = { ...draft };
    groupChildren.forEach((c) => {
      next[c.id] = { ...(next[c.id] || { childId: c.id }), status: 'PRESENT', arrivalTime: '08:30' };
    });
    setDraft(next);
    toast.info("Barcha bolalar 'Keldi' deb belgilandi. Saqlash tugmasini bosing.");
  };

  const handleSaveChildren = async () => {
    if (!selectedGroupId) return;
    try {
      const entries = Object.values(draft);
      const res = await saveGroupAttendance(selectedGroupId, date, entries);
      toast.success(
        `Davomat saqlandi (${res.savedCount} ta bola)${
          res.absentNotified > 0 ? `. ${res.absentNotified} ta ota-onaga Telegram xabar ketdi.` : ''
        }`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleSaveEmployees = async () => {
    try {
      const cnt = await saveEmployeeAttendance(date, Object.values(empDraft));
      toast.success(`Ishchilar davomati saqlandi (${cnt} xodim)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const daysInMonth = new Date(matrixYear, matrixMonth, 0).getDate();

  const handleExportMatrix = () => {
    const rows = groupChildren.map((c) => {
      const row: Record<string, unknown> = {
        'Bola F.I.O.': `${c.lastName} ${c.firstName}`,
      };
      let presentCnt = 0;
      let markedCnt = 0;
      for (let d = 1; d <= daysInMonth; d += 1) {
        const dStr = `${matrixYear}-${String(matrixMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const rec = monthAttendance?.find((a) => a.childId === c.id && a.date === dStr);
        if (rec) {
          markedCnt += 1;
          if (rec.status === 'PRESENT' || rec.status === 'LATE') presentCnt += 1;
          row[String(d)] = STATUS_OPTIONS.find((s) => s.value === rec.status)?.short || '-';
        } else {
          row[String(d)] = '';
        }
      }
      row['Foiz'] = markedCnt > 0 ? `${Math.round((presentCnt / markedCnt) * 100)}%` : '0%';
      return row;
    });
    exportToExcel(rows, `davomat-${matrixYear}-${matrixMonth}`, 'Davomat');
  };

  const statsSummary = React.useMemo(() => {
    const vals = Object.values(draft);
    const total = vals.length;
    const present = vals.filter((v) => v.status === 'PRESENT' || v.status === 'LATE').length;
    return {
      total,
      present,
      absent: total - present,
      pct: total > 0 ? Math.round((present / total) * 100) : 0,
    };
  }, [draft]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Davomat</h1>
          <p className="text-sm text-muted-foreground">
            Kunlik bolalar davomati, oylik matritsa va ishchilar davomati (oylik maoshga ta'sir qiladi)
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="children">Bolalar davomati</TabsTrigger>
          <TabsTrigger value="matrix">Oylik matritsa</TabsTrigger>
          {session?.role === 'ADMIN' && <TabsTrigger value="employees">Ishchilar davomati</TabsTrigger>}
        </TabsList>

        <TabsContent value="children" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <Input
                  type="date"
                  value={date}
                  max={session?.role === 'TARBIYACHI' ? today : undefined}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-44"
                />
                <Select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-52"
                >
                  {availableGroups.length === 0 && <option value="">Guruh biriktirilmagan</option>}
                  {availableGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.ageRange})
                    </option>
                  ))}
                </Select>
                <Badge variant="outline">
                  Keldi: {statsSummary.present}/{statsSummary.total} ({statsSummary.pct}%)
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                {isLockedForTeacher ? (
                  <Badge variant="warning" className="py-2 px-3">
                    <Lock className="mr-1.5 h-3.5 w-3.5" />
                    O'tgan kunlarni faqat Admin tahrirlaydi
                  </Badge>
                ) : (
                  <>
                    <Button variant="outline" onClick={markAllPresent} disabled={groupChildren.length === 0}>
                      <CheckCheck className="h-4 w-4" />
                      Hammasi keldi
                    </Button>
                    <Button onClick={handleSaveChildren} disabled={groupChildren.length === 0}>
                      <Save className="h-4 w-4" />
                      Saqlash
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Bola F.I.O.</th>
                    <th className="px-4 py-3">Holat</th>
                    <th className="px-4 py-3">Kelgan vaqti</th>
                    <th className="px-4 py-3">Izoh</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {groupChildren.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-muted-foreground">
                        Bu guruhda faol bolalar yo'q
                      </td>
                    </tr>
                  ) : (
                    groupChildren.map((c, idx) => {
                      const entry = draft[c.id] || { childId: c.id, status: 'PRESENT', arrivalTime: '08:30', note: '' };
                      return (
                        <tr key={c.id} className="hover:bg-muted/20">
                          <td className="px-4 py-3 text-muted-foreground">{idx + 1}</td>
                          <td className="px-4 py-3 font-semibold">
                            {c.lastName} {c.firstName}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {STATUS_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={isLockedForTeacher}
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [c.id]: { ...entry, status: opt.value },
                                    }))
                                  }
                                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-all ${
                                    entry.status === opt.value
                                      ? `${opt.color} border-transparent shadow-sm`
                                      : 'bg-background hover:bg-muted text-muted-foreground'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="time"
                              disabled={isLockedForTeacher || (entry.status !== 'PRESENT' && entry.status !== 'LATE')}
                              value={entry.arrivalTime || ''}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [c.id]: { ...entry, arrivalTime: e.target.value },
                                }))
                              }
                              className="w-28 h-8"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              disabled={isLockedForTeacher}
                              value={entry.note || ''}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [c.id]: { ...entry, note: e.target.value },
                                }))
                              }
                              placeholder="Sabab / izoh..."
                              className="h-8 min-w-[140px]"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="matrix" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-48"
                >
                  {availableGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={String(matrixMonth)}
                  onChange={(e) => setMatrixMonth(Number(e.target.value))}
                  className="w-36"
                >
                  {UZ_MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  value={matrixYear}
                  onChange={(e) => setMatrixYear(Number(e.target.value))}
                  className="w-24"
                />
              </div>
              <Button variant="outline" onClick={handleExportMatrix}>
                <FileSpreadsheet className="h-4 w-4" />
                Excel eksport
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left sticky left-0 bg-card z-10 min-w-[160px]">
                      Bola
                    </th>
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
                      <th key={d} className="px-1.5 py-2 text-center min-w-[28px]">
                        {d}
                      </th>
                    ))}
                    <th className="px-3 py-2 text-center">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {groupChildren.map((c) => {
                    let presentCnt = 0;
                    let totalMarked = 0;
                    return (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="px-3 py-2 font-semibold sticky left-0 bg-card z-10 whitespace-nowrap">
                          {c.lastName} {c.firstName}
                        </td>
                        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
                          const dStr = `${matrixYear}-${String(matrixMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                          const rec = monthAttendance?.find((a) => a.childId === c.id && a.date === dStr);
                          const opt = STATUS_OPTIONS.find((s) => s.value === rec?.status);
                          if (rec) {
                            totalMarked += 1;
                            if (rec.status === 'PRESENT' || rec.status === 'LATE') presentCnt += 1;
                          }
                          return (
                            <td key={d} className="p-1 text-center">
                              {opt ? (
                                <span
                                  className={`inline-block w-6 rounded py-0.5 text-[10px] font-bold ${opt.color}`}
                                  title={opt.label}
                                >
                                  {opt.short}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/40">·</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-center font-bold">
                          {totalMarked > 0 ? `${Math.round((presentCnt / totalMarked) * 100)}%` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {session?.role === 'ADMIN' && (
          <TabsContent value="employees" className="space-y-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Ishchilar kunlik davomati ({date})</CardTitle>
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-40"
                  />
                  <Button onClick={handleSaveEmployees}>
                    <Save className="h-4 w-4" />
                    Saqlash
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-4 py-3">Xodim</th>
                      <th className="px-4 py-3">Holat</th>
                      <th className="px-4 py-3">Kelgan vaqt</th>
                      <th className="px-4 py-3">Soat</th>
                      <th className="px-4 py-3">Izoh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(employees || []).map((emp) => {
                      const entry = empDraft[emp.id] || {
                        employeeId: emp.id,
                        status: 'PRESENT',
                        arrivalTime: '08:00',
                        hoursWorked: 8,
                        note: '',
                      };
                      return (
                        <tr key={emp.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold">{emp.fullName}</p>
                            <p className="text-xs text-muted-foreground">{emp.position}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              value={entry.status}
                              onChange={(e) => {
                                const st = e.target.value as EmployeeAttendanceStatus;
                                setEmpDraft((prev) => ({
                                  ...prev,
                                  [emp.id]: {
                                    ...entry,
                                    status: st,
                                    hoursWorked: st === 'ABSENT' ? 0 : entry.hoursWorked || 8,
                                  },
                                }));
                              }}
                              className="w-36 h-9"
                            >
                              {EMP_STATUS_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="time"
                              value={entry.arrivalTime || ''}
                              onChange={(e) =>
                                setEmpDraft((prev) => ({
                                  ...prev,
                                  [emp.id]: { ...entry, arrivalTime: e.target.value },
                                }))
                              }
                              className="w-28 h-9"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              type="number"
                              value={entry.hoursWorked ?? 8}
                              onChange={(e) =>
                                setEmpDraft((prev) => ({
                                  ...prev,
                                  [emp.id]: { ...entry, hoursWorked: Number(e.target.value) },
                                }))
                              }
                              className="w-20 h-9"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              value={entry.note || ''}
                              onChange={(e) =>
                                setEmpDraft((prev) => ({
                                  ...prev,
                                  [emp.id]: { ...entry, note: e.target.value },
                                }))
                              }
                              placeholder="Izoh..."
                              className="h-9"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
