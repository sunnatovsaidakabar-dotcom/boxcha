import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Phone, Calendar, Award, Save } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/db/dexie';
import { updateEmployee } from '@/services/employees';
import { formatDate, formatMoney, getMonthLabel } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MediaImage } from '@/components/shared/MediaImage';

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = React.useState('info');
  const [noteText, setNoteText] = React.useState('');

  const employee = useLiveQuery(() => (id ? db.employees.get(id) : undefined), [id]);
  const salaries = useLiveQuery(
    () => (id ? db.salaries.filter((s) => !s.deletedAt && s.employeeId === id).toArray() : []),
    [id]
  );
  const attendances = useLiveQuery(
    () =>
      id
        ? db.employeeAttendance
            .filter((a) => !a.deletedAt && a.employeeId === id)
            .reverse()
            .sortBy('date')
        : [],
    [id]
  );
  const groups = useLiveQuery(
    () =>
      id
        ? db.groups.filter((g) => !g.deletedAt && (g.teacherId === id || g.assistantId === id)).toArray()
        : [],
    [id]
  );

  React.useEffect(() => {
    if (employee?.notes !== undefined) {
      setNoteText(employee.notes || '');
    }
  }, [employee?.notes]);

  if (employee === undefined) {
    return <div className="p-8 text-center text-muted-foreground">Yuklanmoqda...</div>;
  }

  if (!employee || employee.deletedAt) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="font-bold">Xodim topilmadi</p>
        <Link to="/admin/ishchilar">
          <Button variant="outline">Orqaga</Button>
        </Link>
      </div>
    );
  }

  const saveNotes = async () => {
    await updateEmployee(employee.id, { notes: noteText });
    toast.success('Izoh saqlandi');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/admin/ishchilar">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-extrabold">{employee.fullName}</h1>
          <p className="text-sm text-muted-foreground">{employee.position}</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <MediaImage
            mediaId={employee.photoId}
            fallbackUrl={employee.fallbackPhotoUrl}
            alt={employee.fullName}
            className="h-24 w-24 rounded-2xl border shrink-0"
          />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={employee.isActive ? 'success' : 'destructive'}>
                {employee.isActive ? 'Faol' : 'Nofaol'}
              </Badge>
              {employee.showOnSite && <Badge variant="default">Saytda ko'rsatiladi</Badge>}
            </div>
            <div className="grid gap-2 sm:grid-cols-3 text-sm text-muted-foreground pt-1">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                <span>{employee.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span>Ishga kirgan: {formatDate(employee.hireDate)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4" />
                <span>Tajriba: {employee.experienceYears} yil</span>
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs text-muted-foreground">Asosiy stavka</p>
            <p className="text-xl font-extrabold text-primary">
              {employee.salaryType === 'FIXED'
                ? formatMoney(employee.baseSalary)
                : `${formatMoney(employee.hourlyRate)}/soat`}
            </p>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="info">Umumiy ma'lumot</TabsTrigger>
          <TabsTrigger value="salaries">Oylik tarixi ({salaries?.length || 0})</TabsTrigger>
          <TabsTrigger value="attendance">Davomat ({attendances?.length || 0})</TabsTrigger>
          <TabsTrigger value="notes">Izohlar</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <Card>
            <CardHeader>
              <CardTitle>Shaxsiy va kasbiy ma'lumotlar</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-muted-foreground">Tug'ilgan sana</p>
                <p className="font-semibold">{formatDate(employee.birthDate)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Ma'lumoti</p>
                <p className="font-semibold">{employee.education || '—'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Biriktirilgan guruhlar</p>
                <p className="font-semibold">
                  {groups && groups.length > 0 ? groups.map((g) => g.name).join(', ') : 'Biriktirilmagan'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-muted-foreground">Qisqacha tarjimai hol</p>
                <p className="mt-1">{employee.bio || 'Kiritilmagan'}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="salaries">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Oy</th>
                    <th className="px-4 py-3">Kun/Soat</th>
                    <th className="px-4 py-3">Avans</th>
                    <th className="px-4 py-3">Bonus / Jarima</th>
                    <th className="px-4 py-3">To'langan</th>
                    <th className="px-4 py-3">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(salaries || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-muted-foreground">
                        Oylik yozuvlari hali yo'q
                      </td>
                    </tr>
                  ) : (
                    (salaries || []).map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-medium">{getMonthLabel(s.year, s.month)}</td>
                        <td className="px-4 py-3">
                          {s.workedDays}/{s.totalDays} kun ({s.workedHours} soat)
                        </td>
                        <td className="px-4 py-3">{formatMoney(s.advanceAmount)}</td>
                        <td className="px-4 py-3">
                          +{formatMoney(s.bonusAmount)} / -{formatMoney(s.penaltyAmount)}
                        </td>
                        <td className="px-4 py-3 font-bold">{formatMoney(s.netAmount)}</td>
                        <td className="px-4 py-3">
                          <Badge variant={s.status === 'PAID' ? 'success' : 'warning'}>
                            {s.status === 'PAID' ? `To'langan (${formatDate(s.paidAt)})` : 'Kutilmoqda'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Sana</th>
                    <th className="px-4 py-3">Holat</th>
                    <th className="px-4 py-3">Kelgan vaqt</th>
                    <th className="px-4 py-3">Soat</th>
                    <th className="px-4 py-3">Izoh</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(attendances || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        Davomat qaydlari topilmadi
                      </td>
                    </tr>
                  ) : (
                    (attendances || []).map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3">{formatDate(a.date)}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              a.status === 'PRESENT'
                                ? 'success'
                                : a.status === 'LATE'
                                  ? 'warning'
                                  : 'destructive'
                            }
                          >
                            {a.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">{a.arrivalTime || '—'}</td>
                        <td className="px-4 py-3">{a.hoursWorked || 8}</td>
                        <td className="px-4 py-3">{a.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notes">
          <Card>
            <CardHeader>
              <CardTitle>Ichki izohlar</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={5}
                placeholder="Xodim bo'yicha eslatma yoki izohlar..."
              />
              <Button onClick={saveNotes}>
                <Save className="h-4 w-4" />
                Izohni saqlash
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
