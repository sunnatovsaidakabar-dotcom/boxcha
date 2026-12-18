import * as React from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { type ColumnDef } from '@tanstack/react-table';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  Calculator,
  Upload,
  CheckCircle2,
  Banknote,
  FileSpreadsheet,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { employeeSchema } from '@/db/validation';
import {
  computeSalaryPreview,
  createEmployee,
  saveOrPaySalary,
  softDeleteEmployee,
  updateEmployee,
} from '@/services/employees';
import { createUser } from '@/services/auth';
import { saveCompressedMedia } from '@/lib/image';
import {
  currentYearMonth,
  formatDate,
  formatMoney,
  getMonthLabel,
  todayDateStr,
  UZ_MONTHS,
} from '@/lib/format';
import { exportToExcel } from '@/lib/excel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/tables/DataTable';
import { MediaImage } from '@/components/shared/MediaImage';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { Employee, PaymentMethod, UserRole } from '@/types';

const formSchema = employeeSchema.extend({
  createAccount: z.boolean().default(false),
  accountUsername: z.string().optional(),
  accountPassword: z.string().optional(),
  accountRole: z.enum(['ADMIN', 'BUXGALTER', 'TARBIYACHI']).default('TARBIYACHI'),
});
type EmployeeFormValues = z.infer<typeof formSchema>;

export default function EmployeesPage() {
  const [tab, setTab] = React.useState('list');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Employee | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Employee | null>(null);
  const [photoPreviewId, setPhotoPreviewId] = React.useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);

  // Salary calculation state
  const ym = currentYearMonth();
  const [salaryYear, setSalaryYear] = React.useState(ym.year);
  const [salaryMonth, setSalaryMonth] = React.useState(ym.month);
  const [salaryModalEmp, setSalaryModalEmp] = React.useState<Employee | null>(null);
  const [workedDays, setWorkedDays] = React.useState(22);
  const [totalDays, setTotalDays] = React.useState(22);
  const [workedHours, setWorkedHours] = React.useState(176);
  const [attendanceCalc, setAttendanceCalc] = React.useState(0);
  const [advanceAmt, setAdvanceAmt] = React.useState(0);
  const [bonusAmt, setBonusAmt] = React.useState(0);
  const [penaltyAmt, setPenaltyAmt] = React.useState(0);
  const [payMethod, setPayMethod] = React.useState<PaymentMethod>('CASH');
  const [salaryNote, setSalaryNote] = React.useState('');

  const employees = useLiveQuery(
    () => db.employees.filter((e) => !e.deletedAt).reverse().sortBy('createdAt'),
    []
  );
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const users = useLiveQuery(() => db.users.filter((u) => !u.deletedAt).toArray(), []);
  const salaries = useLiveQuery(
    () =>
      db.salaries
        .filter((s) => !s.deletedAt && s.year === salaryYear && s.month === salaryMonth)
        .toArray(),
    [salaryYear, salaryMonth]
  );

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: '',
      position: 'Tarbiyachi',
      phone: '+998 ',
      hireDate: todayDateStr(),
      education: '',
      experienceYears: 1,
      bio: '',
      salaryType: 'FIXED',
      baseSalary: 3000000,
      hourlyRate: 0,
      showOnSite: true,
      isActive: true,
      notes: '',
      createAccount: false,
      accountUsername: '',
      accountPassword: '',
      accountRole: 'TARBIYACHI',
    },
  });

  const openCreate = () => {
    setEditing(null);
    setPhotoPreviewId(null);
    form.reset({
      fullName: '',
      position: 'Tarbiyachi',
      phone: '+998 ',
      hireDate: todayDateStr(),
      education: '',
      experienceYears: 1,
      bio: '',
      salaryType: 'FIXED',
      baseSalary: 3000000,
      hourlyRate: 0,
      showOnSite: true,
      isActive: true,
      notes: '',
      createAccount: false,
      accountUsername: '',
      accountPassword: '',
      accountRole: 'TARBIYACHI',
    });
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setPhotoPreviewId(emp.photoId ?? null);
    form.reset({
      fullName: emp.fullName,
      position: emp.position,
      phone: emp.phone,
      photoId: emp.photoId ?? null,
      fallbackPhotoUrl: emp.fallbackPhotoUrl ?? null,
      birthDate: emp.birthDate || '',
      hireDate: emp.hireDate,
      education: emp.education || '',
      experienceYears: emp.experienceYears,
      bio: emp.bio || '',
      salaryType: emp.salaryType,
      baseSalary: emp.baseSalary,
      hourlyRate: emp.hourlyRate,
      showOnSite: emp.showOnSite,
      isActive: emp.isActive,
      notes: emp.notes || '',
      createAccount: false,
      accountUsername: '',
      accountPassword: '',
      accountRole: 'TARBIYACHI',
    });
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const id = await saveCompressedMedia(file, 800);
      setPhotoPreviewId(id);
      form.setValue('photoId', id);
      toast.success('Rasm siqildi va saqlandi');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rasm yuklashda xatolik');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onSubmit = async (values: EmployeeFormValues) => {
    try {
      const payload = {
        fullName: values.fullName,
        position: values.position,
        phone: values.phone,
        photoId: photoPreviewId ?? null,
        fallbackPhotoUrl: values.fallbackPhotoUrl ?? null,
        birthDate: values.birthDate || null,
        hireDate: values.hireDate,
        education: values.education,
        experienceYears: values.experienceYears,
        bio: values.bio,
        salaryType: values.salaryType,
        baseSalary: values.baseSalary,
        hourlyRate: values.hourlyRate,
        showOnSite: values.showOnSite,
        isActive: values.isActive,
        notes: values.notes,
      };

      if (editing) {
        await updateEmployee(editing.id, payload);
        toast.success("Xodim ma'lumotlari yangilandi");
      } else {
        const created = await createEmployee(payload);
        if (values.createAccount) {
          if (!values.accountUsername || !values.accountPassword) {
            toast.warning("Xodim saqlandi, lekin login/parol kiritilmagani uchun akkaunt yaratilmadi");
          } else {
            await createUser({
              username: values.accountUsername,
              fullName: created.fullName,
              password: values.accountPassword,
              role: values.accountRole as UserRole,
              employeeId: created.id,
              isActive: true,
            });
            toast.success("Xodim va tizim akkaunti yaratildi");
          }
        } else {
          toast.success("Yangi xodim qo'shildi");
        }
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saqlashda xatolik');
    }
  };

  const openSalaryModal = async (emp: Employee) => {
    const existing = salaries?.find((s) => s.employeeId === emp.id);
    const preview = await computeSalaryPreview(emp.id, salaryYear, salaryMonth, 22);
    setSalaryModalEmp(emp);
    setWorkedDays(existing?.workedDays ?? preview.workedDays);
    setTotalDays(existing?.totalDays ?? preview.totalDays);
    setWorkedHours(existing?.workedHours ?? preview.workedHours);
    setAttendanceCalc(existing?.attendanceCalculated ?? preview.attendanceCalculated);
    setAdvanceAmt(existing?.advanceAmount ?? 0);
    setBonusAmt(existing?.bonusAmount ?? 0);
    setPenaltyAmt(existing?.penaltyAmount ?? 0);
    setPayMethod(existing?.paymentMethod ?? 'CASH');
    setSalaryNote(existing?.note ?? '');
  };

  const handleSaveSalary = async (markAsPaid: boolean) => {
    if (!salaryModalEmp) return;
    try {
      await saveOrPaySalary({
        employeeId: salaryModalEmp.id,
        year: salaryYear,
        month: salaryMonth,
        workedDays,
        totalDays,
        workedHours,
        attendanceCalculated: attendanceCalc,
        advanceAmount: advanceAmt,
        bonusAmount: bonusAmt,
        penaltyAmount: penaltyAmt,
        paymentMethod: payMethod,
        note: salaryNote,
        markAsPaid,
      });
      toast.success(
        markAsPaid ? "Oylik to'landi va kassa/xarajatga yozildi" : 'Oylik hisob-kitobi saqlandi'
      );
      setSalaryModalEmp(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const salaryTypeWatch = form.watch('salaryType');
  const createAccountWatch = form.watch('createAccount');

  const groupNameByEmp = React.useMemo(() => {
    const map = new Map<string, string[]>();
    (groups || []).forEach((g) => {
      if (g.teacherId) map.set(g.teacherId, [...(map.get(g.teacherId) || []), g.name]);
      if (g.assistantId) map.set(g.assistantId, [...(map.get(g.assistantId) || []), `${g.name} (yord.)`]);
    });
    return map;
  }, [groups]);

  const columns = React.useMemo<ColumnDef<Employee>[]>(
    () => [
      {
        accessorKey: 'fullName',
        header: 'Xodim',
        cell: ({ row }) => {
          const emp = row.original;
          const hasUser = users?.some((u) => u.employeeId === emp.id);
          return (
            <div className="flex items-center gap-3">
              <MediaImage
                mediaId={emp.photoId}
                fallbackUrl={emp.fallbackPhotoUrl}
                alt={emp.fullName}
                className="h-10 w-10 rounded-full shrink-0"
              />
              <div>
                <Link
                  to={`/admin/ishchilar/${emp.id}`}
                  className="font-semibold hover:text-primary transition-colors"
                >
                  {emp.fullName}
                </Link>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span>{emp.position}</span>
                  {hasUser && <Badge variant="outline">Akkaunt</Badge>}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'phone',
        header: 'Telefon',
      },
      {
        id: 'groups',
        header: 'Guruh',
        cell: ({ row }) => {
          const list = groupNameByEmp.get(row.original.id);
          return list && list.length > 0 ? list.join(', ') : <span className="text-muted-foreground">—</span>;
        },
      },
      {
        accessorKey: 'baseSalary',
        header: 'Maosh',
        cell: ({ row }) =>
          row.original.salaryType === 'FIXED'
            ? formatMoney(row.original.baseSalary)
            : `${formatMoney(row.original.hourlyRate)} / soat`,
      },
      {
        accessorKey: 'showOnSite',
        header: 'Saytda',
        cell: ({ row }) => (
          <Badge variant={row.original.showOnSite ? 'success' : 'outline'}>
            {row.original.showOnSite ? "Ko'rinadi" : 'Yashirin'}
          </Badge>
        ),
      },
      {
        accessorKey: 'isActive',
        header: 'Holat',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'destructive'}>
            {row.original.isActive ? 'Faol' : 'Nofaol'}
          </Badge>
        ),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Link to={`/admin/ishchilar/${row.original.id}`}>
              <Button variant="ghost" size="icon" title="Profil">
                <Eye className="h-4 w-4" />
              </Button>
            </Link>
            <Button variant="ghost" size="icon" title="Tahrirlash" onClick={() => openEdit(row.original)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="O'chirish"
              onClick={() => setDeleteTarget(row.original)}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ),
      },
    ],
    [groupNameByEmp, users]
  );

  const handleExportExcel = () => {
    const rows = (employees || []).map((e) => ({
      'F.I.O.': e.fullName,
      Lavozim: e.position,
      Telefon: e.phone,
      'Ishga kirgan sana': formatDate(e.hireDate),
      "Maosh turi": e.salaryType === 'FIXED' ? 'Belgilangan' : 'Soatbay',
      Maosh: e.salaryType === 'FIXED' ? e.baseSalary : e.hourlyRate,
      'Tajriba (yil)': e.experienceYears,
      Saytda: e.showOnSite ? 'Ha' : "Yo'q",
      Holat: e.isActive ? 'Faol' : 'Nofaol',
    }));
    exportToExcel(rows, `ishchilar-${todayDateStr()}`, 'Ishchilar');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Ishchilar va Oylik</h1>
          <p className="text-sm text-muted-foreground">
            Pedagoglar, tarbiyachilar, yordamchilar va oylik ish haqi hisob-kitobi
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Ishchi qo'shish
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="list">Ishchilar ro'yxati</TabsTrigger>
          <TabsTrigger value="payroll">Oylik hisoblash ({getMonthLabel(salaryYear, salaryMonth)})</TabsTrigger>
        </TabsList>

        <TabsContent value="list">
          <DataTable
            data={employees || []}
            columns={columns}
            searchPlaceholder="Ism, lavozim yoki telefon..."
            emptyTitle="Hozircha ishchilar yo'q"
            emptyDescription="Birinchi xodimni qo'shish uchun 'Ishchi qo'shish' tugmasini bosing."
          />
        </TabsContent>

        <TabsContent value="payroll" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Select
                  value={String(salaryMonth)}
                  onChange={(e) => setSalaryMonth(Number(e.target.value))}
                  className="w-40"
                >
                  {UZ_MONTHS.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </Select>
                <Input
                  type="number"
                  value={salaryYear}
                  onChange={(e) => setSalaryYear(Number(e.target.value))}
                  className="w-28"
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Oylik to'langanda avtomatik ravishda Xarajat va Kassa chiqimiga yoziladi.
              </p>
            </CardContent>
          </Card>

          <div className="overflow-x-auto rounded-2xl border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Xodim</th>
                  <th className="px-4 py-3">Asosiy stavka</th>
                  <th className="px-4 py-3">Avans</th>
                  <th className="px-4 py-3">Bonus / Jarima</th>
                  <th className="px-4 py-3">Yakuniy summa</th>
                  <th className="px-4 py-3">Holat</th>
                  <th className="px-4 py-3">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(employees || [])
                  .filter((e) => e.isActive)
                  .map((emp) => {
                    const sal = salaries?.find((s) => s.employeeId === emp.id);
                    return (
                      <tr key={emp.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <p className="font-semibold">{emp.fullName}</p>
                          <p className="text-xs text-muted-foreground">{emp.position}</p>
                        </td>
                        <td className="px-4 py-3">
                          {emp.salaryType === 'FIXED'
                            ? formatMoney(emp.baseSalary)
                            : `${formatMoney(emp.hourlyRate)}/soat`}
                        </td>
                        <td className="px-4 py-3">{sal ? formatMoney(sal.advanceAmount) : '—'}</td>
                        <td className="px-4 py-3">
                          {sal ? `+${formatMoney(sal.bonusAmount)} / -${formatMoney(sal.penaltyAmount)}` : '—'}
                        </td>
                        <td className="px-4 py-3 font-bold">
                          {sal ? formatMoney(sal.netAmount) : formatMoney(emp.baseSalary)}
                        </td>
                        <td className="px-4 py-3">
                          {sal?.status === 'PAID' ? (
                            <Badge variant="success">
                              <CheckCircle2 className="mr-1 h-3 w-3" /> To'langan
                            </Badge>
                          ) : (
                            <Badge variant="warning">Kutilmoqda</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {sal?.status === 'PAID' ? (
                            <span className="text-xs text-muted-foreground">
                              {formatDate(sal.paidAt)}
                            </span>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => openSalaryModal(emp)}>
                              <Calculator className="h-3.5 w-3.5" />
                              Hisoblash / To'lash
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Employee Modal */}
      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Xodimni tahrirlash' : "Yangi xodim qo'shish"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="flex items-center gap-4">
            <MediaImage
              mediaId={photoPreviewId}
              alt={form.watch('fullName') || 'Xodim'}
              className="h-16 w-16 rounded-2xl border"
            />
            <div>
              <Label className="block mb-1.5">Rasm yuklash (maks. 800px siqiladi)</Label>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                {uploadingPhoto ? 'Yuklanmoqda...' : 'Rasm tanlash'}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>F.I.O. *</Label>
              <Input {...form.register('fullName')} placeholder="Malika Karimova" />
              {form.formState.errors.fullName && (
                <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label>Lavozim *</Label>
              <Input {...form.register('position')} placeholder="Katta tarbiyachi" />
            </div>
            <div className="space-y-1">
              <Label>Telefon *</Label>
              <Input {...form.register('phone')} placeholder="+998 90 123 45 67" />
            </div>
            <div className="space-y-1">
              <Label>Ishga kirgan sana *</Label>
              <Input type="date" {...form.register('hireDate')} />
            </div>
            <div className="space-y-1">
              <Label>Tug'ilgan sana</Label>
              <Input type="date" {...form.register('birthDate')} />
            </div>
            <div className="space-y-1">
              <Label>Tajriba (yil)</Label>
              <Input type="number" {...form.register('experienceYears')} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Ma'lumoti</Label>
              <Input {...form.register('education')} placeholder="TDPU, Maktabgacha ta'lim fakulteti" />
            </div>
            <div className="space-y-1">
              <Label>Maosh turi</Label>
              <Select {...form.register('salaryType')}>
                <option value="FIXED">Belgilangan (oylik)</option>
                <option value="HOURLY">Soatbay</option>
              </Select>
            </div>
            {salaryTypeWatch === 'FIXED' ? (
              <div className="space-y-1">
                <Label>Oylik maosh (so'm)</Label>
                <Input type="number" {...form.register('baseSalary')} />
              </div>
            ) : (
              <div className="space-y-1">
                <Label>Soatlik stavka (so'm)</Label>
                <Input type="number" {...form.register('hourlyRate')} />
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <Label>Qisqa ma'lumot (sayt uchun)</Label>
              <Textarea {...form.register('bio')} placeholder="Pedagog haqida qisqacha..." />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 rounded-xl border p-3">
            <div className="flex items-center gap-2.5">
              <Switch
                checked={form.watch('showOnSite')}
                onCheckedChange={(v) => form.setValue('showOnSite', v)}
              />
              <Label>Saytda ko'rsatish</Label>
            </div>
            <div className="flex items-center gap-2.5">
              <Switch
                checked={form.watch('isActive')}
                onCheckedChange={(v) => form.setValue('isActive', v)}
              />
              <Label>Faol xodim</Label>
            </div>
          </div>

          {!editing && (
            <div className="rounded-xl border p-3 space-y-3">
              <div className="flex items-center gap-2.5">
                <Switch
                  checked={createAccountWatch}
                  onCheckedChange={(v) => form.setValue('createAccount', v)}
                />
                <Label>Tizimga kirish akkauntini yaratish</Label>
              </div>
              {createAccountWatch && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Login</Label>
                    <Input {...form.register('accountUsername')} placeholder="malika" />
                  </div>
                  <div className="space-y-1">
                    <Label>Parol</Label>
                    <Input type="password" {...form.register('accountPassword')} placeholder="••••••" />
                  </div>
                  <div className="space-y-1">
                    <Label>Rol</Label>
                    <Select {...form.register('accountRole')}>
                      <option value="TARBIYACHI">Tarbiyachi</option>
                      <option value="BUXGALTER">Buxgalter</option>
                      <option value="ADMIN">Admin</option>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      {/* Salary Modal */}
      <Dialog
        open={Boolean(salaryModalEmp)}
        onOpenChange={(o) => !o && setSalaryModalEmp(null)}
        title={`Oylik hisoblash: ${salaryModalEmp?.fullName || ''}`}
        description={getMonthLabel(salaryYear, salaryMonth)}
      >
        {salaryModalEmp && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Ishlangan kunlar</Label>
                <Input
                  type="number"
                  value={workedDays}
                  onChange={(e) => {
                    const wd = Number(e.target.value);
                    setWorkedDays(wd);
                    if (salaryModalEmp.salaryType === 'FIXED' && totalDays > 0) {
                      setAttendanceCalc(Math.round((salaryModalEmp.baseSalary / totalDays) * wd));
                    }
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label>Jami ish kunlari</Label>
                <Input
                  type="number"
                  value={totalDays}
                  onChange={(e) => setTotalDays(Number(e.target.value))}
                />
              </div>
              {salaryModalEmp.salaryType === 'HOURLY' && (
                <div className="space-y-1 sm:col-span-2">
                  <Label>Ishlangan soatlar</Label>
                  <Input
                    type="number"
                    value={workedHours}
                    onChange={(e) => {
                      const h = Number(e.target.value);
                      setWorkedHours(h);
                      setAttendanceCalc(Math.round(salaryModalEmp.hourlyRate * h));
                    }}
                  />
                </div>
              )}
              <div className="space-y-1 sm:col-span-2">
                <Label>Davomat bo'yicha hisoblangan summa</Label>
                <Input
                  type="number"
                  value={attendanceCalc}
                  onChange={(e) => setAttendanceCalc(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Avans (ayiriladi)</Label>
                <Input
                  type="number"
                  value={advanceAmt}
                  onChange={(e) => setAdvanceAmt(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Bonus (qo'shiladi)</Label>
                <Input
                  type="number"
                  value={bonusAmt}
                  onChange={(e) => setBonusAmt(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Jarima (ayiriladi)</Label>
                <Input
                  type="number"
                  value={penaltyAmt}
                  onChange={(e) => setPenaltyAmt(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>To'lov usuli</Label>
                <Select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                >
                  <option value="CASH">Naqd</option>
                  <option value="CARD">Karta</option>
                  <option value="TRANSFER">O'tkazma</option>
                </Select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Izoh</Label>
                <Input value={salaryNote} onChange={(e) => setSalaryNote(e.target.value)} />
              </div>
            </div>

            <div className="rounded-xl bg-muted p-3 flex items-center justify-between">
              <span className="text-sm font-medium">Qo'lga beriladigan summa:</span>
              <span className="text-lg font-extrabold text-primary">
                {formatMoney(Math.max(0, attendanceCalc + bonusAmt - penaltyAmt - advanceAmt))}
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => handleSaveSalary(false)}>
                Saqlash (Kutilmoqda)
              </Button>
              <Button onClick={() => handleSaveSalary(true)}>
                <Banknote className="h-4 w-4" />
                To'lash (Xarajat + Kassa)
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Xodimni o'chirish"
        description={`${deleteTarget?.fullName} ro'yxatdan o'chiriladi (soft-delete). Davom etasizmi?`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteEmployee(deleteTarget.id);
          toast.success("Xodim o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
