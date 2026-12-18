import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Pencil,
  Upload,
  Trash2,
  Phone,
  MapPin,
  HeartPulse,
  Calendar,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { addChildDocument, removeChildDocument } from '@/services/children';
import { saveCompressedMedia } from '@/lib/image';
import {
  createId,
  currentYearMonth,
  formatDate,
  formatDateTime,
  formatMoney,
  getAgeText,
  getEffectiveMonthlyFee,
  getMonthLabel,
  nowISO,
  UZ_MONTHS,
} from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MediaImage } from '@/components/shared/MediaImage';
import { ChildFormModal } from './ChildFormModal';

export default function ChildDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = React.useState('info');
  const [editOpen, setEditOpen] = React.useState(false);
  const [docName, setDocName] = React.useState('');

  const ym = currentYearMonth();
  const [attYear, setAttYear] = React.useState(ym.year);
  const [attMonth, setAttMonth] = React.useState(ym.month);

  const child = useLiveQuery(() => (id ? db.children.get(id) : undefined), [id]);
  const parent = useLiveQuery(
    () => (child?.parentId ? db.parents.get(child.parentId) : undefined),
    [child?.parentId]
  );
  const group = useLiveQuery(
    () => (child?.groupId ? db.groups.get(child.groupId) : undefined),
    [child?.groupId]
  );
  const charges = useLiveQuery(
    () =>
      id
        ? db.monthlyCharges
            .filter((c) => !c.deletedAt && c.childId === id)
            .toArray()
        : [],
    [id]
  );
  const payments = useLiveQuery(
    () =>
      id
        ? db.payments
            .filter((p) => !p.deletedAt && p.childId === id)
            .reverse()
            .sortBy('paymentDate')
        : [],
    [id]
  );
  const attendances = useLiveQuery(
    () =>
      id
        ? db.attendance.filter((a) => !a.deletedAt && a.childId === id).toArray()
        : [],
    [id]
  );
  const auditLogs = useLiveQuery(
    () =>
      id
        ? db.auditLog
            .filter((l) => !l.deletedAt && l.entityId === id)
            .reverse()
            .sortBy('createdAt')
        : [],
    [id]
  );

  if (child === undefined) {
    return <div className="p-8 text-center text-muted-foreground">Yuklanmoqda...</div>;
  }
  if (!child || child.deletedAt) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="font-bold">Bola topilmadi</p>
        <Link to="/admin/bolalar">
          <Button variant="outline">Orqaga</Button>
        </Link>
      </div>
    );
  }

  const totalDebt = (charges || []).reduce(
    (sum, c) => sum + Math.max(0, c.finalAmount - c.paidAmount),
    0
  );
  const feeCalc = getEffectiveMonthlyFee(child.monthlyFee, child.discountType, child.discountValue);

  const monthPrefix = `${attYear}-${String(attMonth).padStart(2, '0')}`;
  const daysInMonth = new Date(attYear, attMonth, 0).getDate();
  const monthAttMap = new Map(
    (attendances || [])
      .filter((a) => a.date.startsWith(monthPrefix))
      .map((a) => [Number(a.date.slice(8, 10)), a])
  );

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const mediaId = await saveCompressedMedia(file, 1000);
      await addChildDocument(child.id, {
        id: createId(),
        name: docName.trim() || file.name,
        mediaId,
        createdAt: nowISO(),
      });
      setDocName('');
      toast.success('Hujjat yuklandi');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/bolalar">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold">
              {child.lastName} {child.firstName} {child.middleName}
            </h1>
            <p className="text-sm text-muted-foreground">
              {getAgeText(child.birthDate)} • {group?.name || 'Guruhsiz'}
            </p>
          </div>
        </div>
        <Button onClick={() => setEditOpen(true)}>
          <Pencil className="h-4 w-4" />
          Tahrirlash
        </Button>
      </div>

      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <MediaImage
            mediaId={child.photoId}
            alt={`${child.firstName} ${child.lastName}`}
            className="h-24 w-24 rounded-2xl border shrink-0"
          />
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge
                variant={
                  child.status === 'ACTIVE'
                    ? 'success'
                    : child.status === 'INACTIVE'
                      ? 'warning'
                      : 'outline'
                }
              >
                {child.status === 'ACTIVE'
                  ? 'Faol'
                  : child.status === 'INACTIVE'
                    ? 'Nofaol'
                    : 'Chiqib ketgan'}
              </Badge>
              <Badge variant="default">
                Oylik: {formatMoney(feeCalc.finalAmount)}
                {feeCalc.discountAmount > 0 && ` (-${formatMoney(feeCalc.discountAmount)})`}
              </Badge>
              {totalDebt > 0 ? (
                <Badge variant="destructive">Qarz: {formatMoney(totalDebt)}</Badge>
              ) : (
                <Badge variant="success">Qarzdorlik yo'q</Badge>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-3 text-sm text-muted-foreground pt-1">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                Qabul: {formatDate(child.enrolledAt)}
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="h-4 w-4" />
                {parent?.motherPhone || parent?.fatherPhone || '—'}
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                {child.address || parent?.address || 'Manzil kiritilmagan'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="info">Umumiy ma'lumot</TabsTrigger>
          <TabsTrigger value="payments">To'lovlar va qarz</TabsTrigger>
          <TabsTrigger value="attendance">Davomat kalendari</TabsTrigger>
          <TabsTrigger value="docs">Hujjatlar va sog'liq</TabsTrigger>
          <TabsTrigger value="history">Faoliyat tarixi</TabsTrigger>
        </TabsList>

        <TabsContent value="info">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Bola ma'lumotlari</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tug'ilgan sana:</span>
                  <span className="font-semibold">{formatDate(child.birthDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jinsi:</span>
                  <span className="font-semibold">{child.gender === 'BOY' ? "O'g'il bola" : 'Qiz bola'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Guruh:</span>
                  <span className="font-semibold">{group?.name || 'Biriktirilmagan'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Allergiya:</span>
                  <span className="font-semibold">{child.allergies || "Yo'q"}</span>
                </div>
                {child.leaveReason && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Chiqish sababi:</span>
                    <span className="font-semibold text-amber-600">{child.leaveReason}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ota-ona ma'lumotlari</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Otasi</p>
                  <p className="font-semibold">
                    {parent?.fatherName || '—'} • {parent?.fatherPhone || '—'}
                  </p>
                  {parent?.fatherWorkplace && (
                    <p className="text-xs text-muted-foreground">Ish joyi: {parent.fatherWorkplace}</p>
                  )}
                </div>
                <div className="pt-2 border-t">
                  <p className="text-muted-foreground text-xs">Onasi</p>
                  <p className="font-semibold">
                    {parent?.motherName || '—'} • {parent?.motherPhone || '—'}
                  </p>
                  {parent?.motherWorkplace && (
                    <p className="text-xs text-muted-foreground">Ish joyi: {parent.motherWorkplace}</p>
                  )}
                </div>
                <div className="pt-2 border-t flex justify-between">
                  <span className="text-muted-foreground">Telegram ID:</span>
                  <span className="font-semibold">{child.telegramId || parent?.telegramChatId || '—'}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="payments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Oylik hisob-kitoblar</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Oy</th>
                    <th className="px-4 py-3">Hisoblangan</th>
                    <th className="px-4 py-3">To'langan</th>
                    <th className="px-4 py-3">Qoldiq</th>
                    <th className="px-4 py-3">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(charges || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        Oylik hisoblar yo'q
                      </td>
                    </tr>
                  ) : (
                    (charges || []).map((ch) => (
                      <tr key={ch.id}>
                        <td className="px-4 py-3 font-medium">{getMonthLabel(ch.year, ch.month)}</td>
                        <td className="px-4 py-3">{formatMoney(ch.finalAmount)}</td>
                        <td className="px-4 py-3 text-emerald-600 font-semibold">
                          {formatMoney(ch.paidAmount)}
                        </td>
                        <td className="px-4 py-3 text-destructive font-semibold">
                          {formatMoney(Math.max(0, ch.finalAmount - ch.paidAmount))}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              ch.status === 'PAID'
                                ? 'success'
                                : ch.status === 'PARTIAL'
                                  ? 'warning'
                                  : 'destructive'
                            }
                          >
                            {ch.status === 'PAID'
                              ? "To'langan"
                              : ch.status === 'PARTIAL'
                                ? 'Qisman'
                                : "To'lanmagan"}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>To'lovlar tarixi ({payments?.length || 0})</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Chek #</th>
                    <th className="px-4 py-3">Sana</th>
                    <th className="px-4 py-3">Oy</th>
                    <th className="px-4 py-3">Summa</th>
                    <th className="px-4 py-3">Usul</th>
                    <th className="px-4 py-3">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(payments || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-muted-foreground">
                        To'lovlar hali kiritilmagan
                      </td>
                    </tr>
                  ) : (
                    (payments || []).map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono text-xs">{p.receiptNumber}</td>
                        <td className="px-4 py-3">{formatDate(p.paymentDate)}</td>
                        <td className="px-4 py-3">{getMonthLabel(p.year, p.month)}</td>
                        <td className="px-4 py-3 font-bold">{formatMoney(p.amount)}</td>
                        <td className="px-4 py-3">{p.method}</td>
                        <td className="px-4 py-3">
                          <Badge variant={p.status === 'COMPLETED' ? 'success' : 'destructive'}>
                            {p.status === 'COMPLETED' ? 'Qabul qilindi' : 'Bekor qilingan'}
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
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Oylik davomat kalendari</CardTitle>
              <div className="flex gap-2">
                <Select
                  value={String(attMonth)}
                  onChange={(e) => setAttMonth(Number(e.target.value))}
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
                  value={attYear}
                  onChange={(e) => setAttYear(Number(e.target.value))}
                  className="w-24"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const rec = monthAttMap.get(day);
                  const style = !rec
                    ? 'bg-muted/40 text-muted-foreground'
                    : rec.status === 'PRESENT'
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400'
                      : rec.status === 'LATE'
                        ? 'bg-amber-500/20 text-amber-700 border-amber-400'
                        : rec.status === 'SICK'
                          ? 'bg-sky-500/20 text-sky-700 border-sky-400'
                          : 'bg-rose-500/20 text-rose-700 border-rose-400';

                  const code = !rec
                    ? '—'
                    : rec.status === 'PRESENT'
                      ? 'K'
                      : rec.status === 'LATE'
                        ? 'Kech'
                        : rec.status === 'SICK'
                          ? 'Kasal'
                          : rec.status === 'EXCUSED'
                            ? 'Sabab'
                            : 'Yoq';

                  return (
                    <div
                      key={day}
                      className={`rounded-xl border p-2 text-center text-xs ${style}`}
                      title={rec?.note || ''}
                    >
                      <div className="font-bold">{day}</div>
                      <div className="mt-0.5 text-[10px] font-semibold">{code}</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="docs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HeartPulse className="h-5 w-5 text-rose-500" />
                Sog'liq va izohlar
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <strong>Allergiya:</strong> {child.allergies || "Qayd etilmagan"}
              </p>
              <p>
                <strong>Tibbiy izohlar:</strong> {child.healthNotes || "Qayd etilmagan"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle>Hujjat rasmlari</CardTitle>
              <div className="flex items-center gap-2">
                <Input
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Hujjat nomi (masalan: 026/u)"
                  className="w-48"
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
                  <Upload className="h-4 w-4" />
                  Yuklash
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadDoc} />
                </label>
              </div>
            </CardHeader>
            <CardContent>
              {(child.documents || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Hujjat rasmlari hali yuklanmagan.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {child.documents.map((doc) => (
                    <div key={doc.id} className="rounded-xl border p-3 space-y-2">
                      <MediaImage mediaId={doc.mediaId} alt={doc.name} className="h-44 w-full rounded-lg" />
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-semibold">{doc.name}</p>
                          <p className="text-xs text-muted-foreground">{formatDate(doc.createdAt)}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={async () => {
                            await removeChildDocument(child.id, doc.id);
                            toast.success("Hujjat o'chirildi");
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Faoliyat tarixi</CardTitle>
            </CardHeader>
            <CardContent>
              {(auditLogs || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Tarix yozuvlari topilmadi</p>
              ) : (
                <div className="space-y-3">
                  {(auditLogs || []).map((log) => (
                    <div key={log.id} className="rounded-xl border p-3 text-sm flex justify-between gap-4">
                      <div>
                        <p className="font-semibold">{log.description}</p>
                        <p className="text-xs text-muted-foreground">Bajaruvchi: {log.userName}</p>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ChildFormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        editingChild={child}
        editingParent={parent}
      />
    </div>
  );
}
