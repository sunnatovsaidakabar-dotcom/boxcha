import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import {
  Plus,
  Lock,
  Banknote,
  CreditCard,
  Wallet,
  FileSpreadsheet,
  FileDown,
  Trash2,
} from 'lucide-react';
import { db } from '@/db/dexie';
import {
  closeDailyCashShift,
  computeShiftExpected,
  createManualCashTransaction,
  softDeleteCashTransaction,
} from '@/services/cash';
import { PAYMENT_METHOD_LABELS } from '@/services/payments';
import { exportToExcel } from '@/lib/excel';
import { exportTableToPdf } from '@/lib/pdf';
import { formatDate, formatDateTime, formatMoney, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/tables/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { CashTransaction, CashType, PaymentMethod } from '@/types';

const SOURCE_LABELS: Record<string, string> = {
  PAYMENT: "To'lov",
  EXPENSE: 'Xarajat',
  SALARY: 'Maosh',
  STOCK: 'Sklad xarid',
  MANUAL: "Qo'lda",
};

export default function CashPage() {
  const [tab, setTab] = React.useState('journal');
  const [typeFilter, setTypeFilter] = React.useState('ALL');
  const [channelFilter, setChannelFilter] = React.useState('ALL');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualType, setManualType] = React.useState<CashType>('IN');
  const [manualAmount, setManualAmount] = React.useState('');
  const [manualMethod, setManualMethod] = React.useState<PaymentMethod>('CASH');
  const [manualDate, setManualDate] = React.useState(todayDateStr());
  const [manualDesc, setManualDesc] = React.useState('');

  const [shiftOpen, setShiftOpen] = React.useState(false);
  const [shiftDate, setShiftDate] = React.useState(todayDateStr());
  const [expectedPreview, setExpectedPreview] = React.useState({ expectedCash: 0, expectedBank: 0 });
  const [actualCash, setActualCash] = React.useState('');
  const [actualBank, setActualBank] = React.useState('');
  const [diffNote, setDiffNote] = React.useState('');

  const [deleteTarget, setDeleteTarget] = React.useState<CashTransaction | null>(null);

  const transactions = useLiveQuery(
    () => db.cashTransactions.filter((t) => !t.deletedAt).reverse().sortBy('date'),
    []
  );
  const shifts = useLiveQuery(
    () => db.cashShifts.filter((s) => !s.deletedAt).reverse().sortBy('date'),
    []
  );

  const balances = React.useMemo(() => {
    let cash = 0;
    let bank = 0;
    let periodIn = 0;
    let periodOut = 0;
    (transactions || []).forEach((t) => {
      const val = t.type === 'IN' ? t.amount : -t.amount;
      if (t.channel === 'CASH') cash += val;
      else bank += val;
    });

    const filtered = (transactions || []).filter((t) => {
      if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
      if (channelFilter !== 'ALL' && t.channel !== channelFilter) return false;
      if (dateFrom && t.date < dateFrom) return false;
      if (dateTo && t.date > dateTo) return false;
      return true;
    });

    filtered.forEach((t) => {
      if (t.type === 'IN') periodIn += t.amount;
      else periodOut += t.amount;
    });

    return { cash, bank, total: cash + bank, periodIn, periodOut, filtered };
  }, [transactions, typeFilter, channelFilter, dateFrom, dateTo]);

  const openCloseShift = async () => {
    const exp = await computeShiftExpected(shiftDate);
    setExpectedPreview({ expectedCash: exp.expectedCash, expectedBank: exp.expectedBank });
    setActualCash(String(exp.expectedCash));
    setActualBank(String(exp.expectedBank));
    setDiffNote('');
    setShiftOpen(true);
  };

  React.useEffect(() => {
    if (!shiftOpen) return;
    computeShiftExpected(shiftDate).then((exp) => {
      setExpectedPreview({ expectedCash: exp.expectedCash, expectedBank: exp.expectedBank });
    });
  }, [shiftDate, shiftOpen]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createManualCashTransaction({
        type: manualType,
        amount: Number(manualAmount),
        method: manualMethod,
        date: manualDate,
        description: manualDesc,
      });
      toast.success("Kassa operatsiyasi qo'shildi");
      setManualOpen(false);
      setManualAmount('');
      setManualDesc('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await closeDailyCashShift({
        date: shiftDate,
        actualCash: Number(actualCash),
        actualBank: Number(actualBank),
        differenceNote: diffNote,
      });
      toast.success(`${formatDate(shiftDate)} kunlik smena yopildi`);
      setShiftOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Smena yopishda xatolik');
    }
  };

  const columns = React.useMemo<ColumnDef<CashTransaction>[]>(
    () => [
      {
        accessorKey: 'date',
        header: 'Sana',
        cell: ({ row }) => formatDate(row.original.date),
      },
      {
        accessorKey: 'type',
        header: 'Tur',
        cell: ({ row }) => (
          <Badge variant={row.original.type === 'IN' ? 'success' : 'destructive'}>
            {row.original.type === 'IN' ? 'Kirim' : 'Chiqim'}
          </Badge>
        ),
      },
      {
        accessorKey: 'source',
        header: 'Manba',
        cell: ({ row }) => <Badge variant="outline">{SOURCE_LABELS[row.original.source] || row.original.source}</Badge>,
      },
      {
        accessorKey: 'description',
        header: 'Tavsif',
      },
      {
        accessorKey: 'method',
        header: 'Usul / Kanal',
        cell: ({ row }) => (
          <span className="text-xs">
            {PAYMENT_METHOD_LABELS[row.original.method]} ({row.original.channel === 'CASH' ? 'Naqd' : 'Bank'})
          </span>
        ),
      },
      {
        accessorKey: 'amount',
        header: 'Summa',
        cell: ({ row }) => (
          <span
            className={`font-bold ${
              row.original.type === 'IN' ? 'text-emerald-600' : 'text-destructive'
            }`}
          >
            {row.original.type === 'IN' ? '+' : '-'}
            {formatMoney(row.original.amount)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          row.original.source === 'MANUAL' ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDeleteTarget(row.original)}
              title="O'chirish"
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          ) : null,
      },
    ],
    []
  );

  const handleExportExcel = () => {
    exportToExcel(
      balances.filtered.map((t) => ({
        Sana: formatDate(t.date),
        Tur: t.type === 'IN' ? 'Kirim' : 'Chiqim',
        Manba: SOURCE_LABELS[t.source],
        Tavsif: t.description,
        Usul: PAYMENT_METHOD_LABELS[t.method],
        Kanal: t.channel,
        Summa: t.amount,
      })),
      `kassa-${todayDateStr()}`,
      'Kassa'
    );
  };

  const handleExportPdf = () => {
    exportTableToPdf(
      "Kassa hisoboti",
      ['Sana', 'Tur', 'Manba', 'Tavsif', 'Usul', 'Summa'],
      balances.filtered.map((t) => [
        formatDate(t.date),
        t.type === 'IN' ? 'Kirim' : 'Chiqim',
        SOURCE_LABELS[t.source] || t.source,
        t.description,
        PAYMENT_METHOD_LABELS[t.method],
        `${t.type === 'IN' ? '+' : '-'}${formatMoney(t.amount)}`,
      ]),
      `kassa-${todayDateStr()}.pdf`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Kassa</h1>
          <p className="text-sm text-muted-foreground">
            Naqd va bank/karta qoldig'i, yagona kirim-chiqim jurnali va kunlik smenani yopish
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <FileDown className="h-4 w-4" />
            PDF
          </Button>
          <Button variant="secondary" onClick={openCloseShift}>
            <Lock className="h-4 w-4" />
            Smenani yopish
          </Button>
          <Button onClick={() => setManualOpen(true)}>
            <Plus className="h-4 w-4" />
            Qo'lda kirim / chiqim
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Naqd kassa balansi</p>
              <p className="text-2xl font-extrabold mt-1">{formatMoney(balances.cash)}</p>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <Banknote className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Karta / Bank balansi</p>
              <p className="text-2xl font-extrabold mt-1">{formatMoney(balances.bank)}</p>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
              <CreditCard className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Umumiy kassa qoldig'i</p>
              <p className="text-2xl font-extrabold text-primary mt-1">{formatMoney(balances.total)}</p>
            </div>
            <div className="h-11 w-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
              <Wallet className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="journal">Yagona jurnal</TabsTrigger>
          <TabsTrigger value="shifts">Yopilgan smenalar ({shifts?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="journal" className="space-y-4">
          <div className="flex flex-wrap gap-4 rounded-2xl border bg-card p-4 text-sm">
            <div>
              Davr kirimi: <strong className="text-emerald-600">{formatMoney(balances.periodIn)}</strong>
            </div>
            <div>
              Davr chiqimi: <strong className="text-destructive">{formatMoney(balances.periodOut)}</strong>
            </div>
            <div>
              Sof farq: <strong>{formatMoney(balances.periodIn - balances.periodOut)}</strong>
            </div>
          </div>

          <DataTable
            data={balances.filtered}
            columns={columns}
            searchPlaceholder="Tavsif bo'yicha qidirish..."
            toolbarExtra={
              <div className="flex flex-wrap gap-2">
                <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-32">
                  <option value="ALL">Barchasi</option>
                  <option value="IN">Kirim</option>
                  <option value="OUT">Chiqim</option>
                </Select>
                <Select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="w-32"
                >
                  <option value="ALL">Barcha kanal</option>
                  <option value="CASH">Naqd</option>
                  <option value="BANK">Bank / Karta</option>
                </Select>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-36"
                />
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-36"
                />
              </div>
            }
          />
        </TabsContent>

        <TabsContent value="shifts">
          <Card>
            <CardHeader>
              <CardTitle>Kunlik smena yopish tarixi</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Sana</th>
                    <th className="px-4 py-3">Kutilgan (Naqd / Bank)</th>
                    <th className="px-4 py-3">Haqiqiy (Naqd / Bank)</th>
                    <th className="px-4 py-3">Farq</th>
                    <th className="px-4 py-3">Izoh</th>
                    <th className="px-4 py-3">Yopilgan vaqt</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(shifts || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-muted-foreground">
                        Hali smenalar yopilmagan
                      </td>
                    </tr>
                  ) : (
                    (shifts || []).map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-semibold">{formatDate(s.date)}</td>
                        <td className="px-4 py-3">
                          {formatMoney(s.expectedCash)} / {formatMoney(s.expectedBank)}
                        </td>
                        <td className="px-4 py-3">
                          {formatMoney(s.actualCash)} / {formatMoney(s.actualBank)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              s.differenceCash === 0 && s.differenceBank === 0 ? 'success' : 'warning'
                            }
                          >
                            {formatMoney((s.differenceCash || 0) + (s.differenceBank || 0))}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs">{s.differenceNote || '—'}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {formatDateTime(s.closedAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Manual Cash Entry Modal */}
      <Dialog open={manualOpen} onOpenChange={setManualOpen} title="Qo'lda kassa operatsiyasi">
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Tur</Label>
              <Select value={manualType} onChange={(e) => setManualType(e.target.value as CashType)}>
                <option value="IN">Kirim (+)</option>
                <option value="OUT">Chiqim (-)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Usul</Label>
              <Select
                value={manualMethod}
                onChange={(e) => setManualMethod(e.target.value as PaymentMethod)}
              >
                <option value="CASH">Naqd</option>
                <option value="CARD">Plastik karta</option>
                <option value="TRANSFER">Bank o'tkazma</option>
                <option value="CLICK">Click</option>
                <option value="PAYME">Payme</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Summa (so'm) *</Label>
              <Input
                type="number"
                required
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Sana</Label>
              <Input
                type="date"
                required
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Tavsif *</Label>
            <Textarea
              required
              value={manualDesc}
              onChange={(e) => setManualDesc(e.target.value)}
              placeholder="Masalan: Ta'sischi kiritgan boshlang'ich mablag'"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setManualOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      {/* Close Shift Modal */}
      <Dialog open={shiftOpen} onOpenChange={setShiftOpen} title="Kunlik kassa smenasini yopish">
        <form onSubmit={handleShiftSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label>Sana</Label>
            <Input type="date" value={shiftDate} onChange={(e) => setShiftDate(e.target.value)} />
          </div>
          <div className="rounded-xl bg-muted p-3 text-sm space-y-1">
            <p className="flex justify-between">
              <span>Kutilgan naqd qoldiq:</span>
              <strong>{formatMoney(expectedPreview.expectedCash)}</strong>
            </p>
            <p className="flex justify-between">
              <span>Kutilgan bank/karta qoldiq:</span>
              <strong>{formatMoney(expectedPreview.expectedBank)}</strong>
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Haqiqiy naqd (so'm)</Label>
              <Input
                type="number"
                required
                value={actualCash}
                onChange={(e) => setActualCash(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Haqiqiy bank/karta (so'm)</Label>
              <Input
                type="number"
                required
                value={actualBank}
                onChange={(e) => setActualBank(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Farq bo'lsa sabab/izoh</Label>
            <Textarea
              value={diffNote}
              onChange={(e) => setDiffNote(e.target.value)}
              placeholder="Agar kutilgan va haqiqiy summa farq qilsa, izoh kiriting..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShiftOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Smenani yopish</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Kassa yozuvini o'chirish"
        description={`${deleteTarget?.description} (${formatMoney(deleteTarget?.amount)}) o'chiriladi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await softDeleteCashTransaction(deleteTarget.id);
            toast.success("Yozuv o'chirildi");
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Xatolik');
          } finally {
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
