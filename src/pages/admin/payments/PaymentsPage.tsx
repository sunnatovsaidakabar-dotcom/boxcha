import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { useReactToPrint } from 'react-to-print';
import { toast } from 'sonner';
import {
  Plus,
  Printer,
  FileDown,
  Send,
  XCircle,
  FileSpreadsheet,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { cancelPayment, PAYMENT_METHOD_LABELS } from '@/services/payments';
import { sendTelegramMessage } from '@/services/telegram';
import { getSiteSettings } from '@/services/settings';
import { useAuthStore } from '@/store/useAuthStore';
import { exportToExcel } from '@/lib/excel';
import { downloadPaymentReceiptPdf } from '@/lib/pdf';
import { formatDate, formatMoney, getMonthLabel, todayDateStr, UZ_MONTHS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { DataTable } from '@/components/tables/DataTable';
import { PaymentModal } from './PaymentModal';
import type { Payment, PaymentMethod } from '@/types';

interface PaymentRow extends Payment {
  childName: string;
  groupId: string | null;
  groupName: string;
  telegramId: string;
}

export default function PaymentsPage() {
  const session = useAuthStore((s) => s.user);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [receiptPayment, setReceiptPayment] = React.useState<PaymentRow | null>(null);
  const [cancelTarget, setCancelTarget] = React.useState<PaymentRow | null>(null);
  const [cancelReason, setCancelReason] = React.useState('');

  const [monthFilter, setMonthFilter] = React.useState('ALL');
  const [groupFilter, setGroupFilter] = React.useState('ALL');
  const [methodFilter, setMethodFilter] = React.useState('ALL');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  const printRef = React.useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({ contentRef: printRef });

  const payments = useLiveQuery(
    () => db.payments.filter((p) => !p.deletedAt).reverse().sortBy('paymentDate'),
    []
  );
  const children = useLiveQuery(() => db.children.filter((c) => !c.deletedAt).toArray(), []);
  const parents = useLiveQuery(() => db.parents.filter((p) => !p.deletedAt).toArray(), []);
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const charges = useLiveQuery(() => db.monthlyCharges.filter((m) => !m.deletedAt).toArray(), []);
  const settings = useLiveQuery(() => getSiteSettings(), []);

  const childMap = React.useMemo(() => new Map((children || []).map((c) => [c.id, c])), [children]);
  const parentMap = React.useMemo(() => new Map((parents || []).map((p) => [p.id, p])), [parents]);
  const groupMap = React.useMemo(() => new Map((groups || []).map((g) => [g.id, g])), [groups]);

  const rows = React.useMemo<PaymentRow[]>(() => {
    return (payments || [])
      .map((p) => {
        const c = childMap.get(p.childId);
        const par = c ? parentMap.get(c.parentId) : undefined;
        const grp = c?.groupId ? groupMap.get(c.groupId) : undefined;
        return {
          ...p,
          childName: c ? `${c.lastName} ${c.firstName}` : "O'chirilgan bola",
          groupId: c?.groupId || null,
          groupName: grp?.name || 'Guruhsiz',
          telegramId: c?.telegramId || par?.telegramChatId || '',
        };
      })
      .filter((r) => {
        if (monthFilter !== 'ALL' && String(r.month) !== monthFilter) return false;
        if (groupFilter !== 'ALL' && r.groupId !== groupFilter) return false;
        if (methodFilter !== 'ALL' && r.method !== methodFilter) return false;
        if (dateFrom && r.paymentDate < dateFrom) return false;
        if (dateTo && r.paymentDate > dateTo) return false;
        return true;
      });
  }, [payments, childMap, parentMap, groupMap, monthFilter, groupFilter, methodFilter, dateFrom, dateTo]);

  const totalCompleted = React.useMemo(
    () => rows.filter((r) => r.status === 'COMPLETED').reduce((s, r) => s + r.amount, 0),
    [rows]
  );

  const getChildRemainingDebt = (childId: string) =>
    (charges || [])
      .filter((c) => c.childId === childId)
      .reduce((s, c) => s + Math.max(0, c.finalAmount - c.paidAmount), 0);

  const handleSendTelegramReceipt = async (row: PaymentRow) => {
    if (!row.telegramId) {
      toast.error("Bu bolaning ota-onasida Telegram ID kiritilmagan");
      return;
    }
    const text = [
      `🧾 <b>To'lov cheki #${row.receiptNumber}</b>`,
      `Bog'cha: ${settings?.name || 'Leader Kids'}`,
      `Bola: <b>${row.childName}</b> (${row.groupName})`,
      `Oy: ${getMonthLabel(row.year, row.month)}`,
      `Summa: <b>${formatMoney(row.amount)}</b>`,
      `Usul: ${PAYMENT_METHOD_LABELS[row.method]}`,
      `Sana: ${formatDate(row.paymentDate)}`,
      `Qarz qoldig'i: ${formatMoney(getChildRemainingDebt(row.childId))}`,
    ].join('\n');

    const res = await sendTelegramMessage(row.telegramId, text);
    if (res.ok) toast.success('Chek Telegramga yuborildi');
    else toast.error(res.error || 'Yuborishda xatolik');
  };

  const handleDownloadPdf = (row: PaymentRow) => {
    downloadPaymentReceiptPdf({
      kindergartenName: settings?.name || 'Leader Kids',
      address: settings?.address || '',
      phone: settings?.phone || '',
      receiptNumber: row.receiptNumber,
      childName: row.childName,
      groupName: row.groupName,
      year: row.year,
      month: row.month,
      amount: row.amount,
      methodLabel: PAYMENT_METHOD_LABELS[row.method],
      paymentDate: row.paymentDate,
      notes: row.notes,
      remainingDebt: getChildRemainingDebt(row.childId),
      cashierName: session?.fullName || 'Kassir',
    });
  };

  const columns = React.useMemo<ColumnDef<PaymentRow>[]>(
    () => [
      {
        accessorKey: 'receiptNumber',
        header: 'Chek #',
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.receiptNumber}</span>,
      },
      {
        accessorKey: 'childName',
        header: 'Bola',
        cell: ({ row }) => (
          <div>
            <p className="font-semibold">{row.original.childName}</p>
            <p className="text-xs text-muted-foreground">{row.original.groupName}</p>
          </div>
        ),
      },
      {
        id: 'period',
        header: 'Oy',
        accessorFn: (r) => `${r.year}-${r.month}`,
        cell: ({ row }) => getMonthLabel(row.original.year, row.original.month),
      },
      {
        accessorKey: 'amount',
        header: 'Summa',
        cell: ({ row }) => (
          <span
            className={`font-bold ${
              row.original.status === 'CANCELLED' ? 'line-through text-muted-foreground' : 'text-emerald-600'
            }`}
          >
            {formatMoney(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: 'method',
        header: 'Usul',
        cell: ({ row }) => (
          <Badge variant="outline">{PAYMENT_METHOD_LABELS[row.original.method]}</Badge>
        ),
      },
      {
        accessorKey: 'paymentDate',
        header: 'Sana',
        cell: ({ row }) => formatDate(row.original.paymentDate),
      },
      {
        accessorKey: 'status',
        header: 'Holat',
        cell: ({ row }) =>
          row.original.status === 'COMPLETED' ? (
            <Badge variant="success">Qabul qilindi</Badge>
          ) : (
            <Badge variant="destructive" title={row.original.cancelReason}>
              Bekor qilingan
            </Badge>
          ),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                title="Chek ko'rish / chop etish"
                onClick={() => setReceiptPayment(p)}
              >
                <ReceiptIcon className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="PDF yuklab olish"
                onClick={() => handleDownloadPdf(p)}
              >
                <FileDown className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Telegramga chek yuborish"
                onClick={() => handleSendTelegramReceipt(p)}
              >
                <Send className="h-4 w-4 text-sky-500" />
              </Button>
              {p.status === 'COMPLETED' && (
                <Button
                  variant="ghost"
                  size="icon"
                  title="Bekor qilish"
                  onClick={() => {
                    setCancelTarget(p);
                    setCancelReason('');
                  }}
                >
                  <XCircle className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [settings, charges]
  );

  const handleExport = () => {
    exportToExcel(
      rows.map((r) => ({
        Chek: r.receiptNumber,
        Bola: r.childName,
        Guruh: r.groupName,
        Oy: getMonthLabel(r.year, r.month),
        Summa: r.amount,
        Usul: PAYMENT_METHOD_LABELS[r.method],
        Sana: formatDate(r.paymentDate),
        Holat: r.status === 'COMPLETED' ? 'Qabul qilindi' : `Bekor (${r.cancelReason})`,
        Izoh: r.notes || '',
      })),
      `tolovlar-${todayDateStr()}`,
      "To'lovlar"
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">To'lovlar</h1>
          <p className="text-sm text-muted-foreground">
            Qisman va oldindan to'lovlar, cheklar va kassa bilan avtomatik bog'lanish
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            To'lov qabul qilish
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            Filtr bo'yicha faol to'lovlar jami ({rows.filter((r) => r.status === 'COMPLETED').length} ta):
          </div>
          <div className="text-xl font-extrabold text-emerald-600">{formatMoney(totalCompleted)}</div>
        </CardContent>
      </Card>

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Bola ismi yoki chek raqami..."
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-36"
            >
              <option value="ALL">Barcha oylar</option>
              {UZ_MONTHS.map((m, i) => (
                <option key={m} value={String(i + 1)}>
                  {m}
                </option>
              ))}
            </Select>
            <Select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-36"
            >
              <option value="ALL">Barcha guruhlar</option>
              {(groups || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="w-36"
            >
              <option value="ALL">Barcha usullar</option>
              {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((k) => (
                <option key={k} value={k}>
                  {PAYMENT_METHOD_LABELS[k]}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-36"
              title="Sanadan"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-36"
              title="Sanagacha"
            />
          </div>
        }
      />

      <PaymentModal open={modalOpen} onOpenChange={setModalOpen} />

      {/* Receipt Print / Preview Dialog */}
      <Dialog
        open={Boolean(receiptPayment)}
        onOpenChange={(o) => !o && setReceiptPayment(null)}
        title="To'lov cheki"
      >
        {receiptPayment && (
          <div className="space-y-4">
            <div ref={printRef} className="rounded-xl border p-5 bg-white text-slate-900 space-y-3 text-sm">
              <div className="text-center border-b pb-3">
                <h3 className="text-lg font-extrabold">{settings?.name || 'Leader Kids'}</h3>
                <p className="text-xs text-slate-500">{settings?.address}</p>
                <p className="text-xs text-slate-500">{settings?.phone}</p>
              </div>
              <div className="flex justify-between font-mono text-xs">
                <span>Chek #: {receiptPayment.receiptNumber}</span>
                <span>{formatDate(receiptPayment.paymentDate)}</span>
              </div>
              <div className="space-y-1.5 border-y py-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">Bola:</span>
                  <span className="font-bold">{receiptPayment.childName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Guruh:</span>
                  <span>{receiptPayment.groupName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">To'lov oyi:</span>
                  <span>{getMonthLabel(receiptPayment.year, receiptPayment.month)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Usul:</span>
                  <span>{PAYMENT_METHOD_LABELS[receiptPayment.method]}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold pt-2 border-t">
                  <span>To'langan summa:</span>
                  <span>{formatMoney(receiptPayment.amount)}</span>
                </div>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Qarz qoldig'i: {formatMoney(getChildRemainingDebt(receiptPayment.childId))}</span>
                <span>Qabul qildi: {session?.fullName || 'Admin'}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => handleDownloadPdf(receiptPayment)}>
                <FileDown className="h-4 w-4" />
                PDF
              </Button>
              <Button variant="outline" onClick={() => handleSendTelegramReceipt(receiptPayment)}>
                <Send className="h-4 w-4" />
                Telegram
              </Button>
              <Button onClick={() => handlePrint()}>
                <Printer className="h-4 w-4" />
                Chop etish
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Cancel Payment Dialog */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        title={`To'lovni bekor qilish (${cancelTarget?.receiptNumber || ''})`}
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Bekor qilish sababi *</Label>
            <Input
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Masalan: Noto'g'ri summa kiritilgan"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Yopish
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!cancelTarget) return;
                try {
                  await cancelPayment(cancelTarget.id, cancelReason);
                  toast.success("To'lov bekor qilindi va kassa/qarz qayta hisoblandi");
                  setCancelTarget(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Xatolik');
                }
              }}
            >
              Tasdiqlash
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
