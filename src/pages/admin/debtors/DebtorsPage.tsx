import * as React from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import {
  Send,
  Phone,
  PhoneCall,
  CreditCard,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { addDebtorFollowUp, getDebtorsList, type DebtorRow } from '@/services/payments';
import { sendTelegramMessage } from '@/services/telegram';
import { getSiteSettings } from '@/services/settings';
import { exportToExcel } from '@/lib/excel';
import { formatDateTime, formatMoney, formatPhoneHref, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { DataTable } from '@/components/tables/DataTable';
import { PaymentModal } from '@/pages/admin/payments/PaymentModal';

export default function DebtorsPage() {
  const [groupFilter, setGroupFilter] = React.useState('ALL');
  const [minDaysFilter, setMinDaysFilter] = React.useState('0');
  const [payChildId, setPayChildId] = React.useState<string | null>(null);
  const [callTarget, setCallTarget] = React.useState<DebtorRow | null>(null);
  const [callNote, setCallNote] = React.useState('');
  const [sendingAll, setSendingAll] = React.useState(false);

  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const settings = useLiveQuery(() => getSiteSettings(), []);
  const debtors = useLiveQuery(() => getDebtorsList(), []);

  const filtered = React.useMemo(() => {
    const minDays = Number(minDaysFilter || 0);
    return (debtors || []).filter((d) => {
      if (groupFilter !== 'ALL' && d.groupId !== groupFilter) return false;
      if (d.daysOverdue < minDays) return false;
      return true;
    });
  }, [debtors, groupFilter, minDaysFilter]);

  const totalDebtSum = React.useMemo(
    () => filtered.reduce((s, d) => s + d.totalDebt, 0),
    [filtered]
  );

  const sendReminderToDebtor = async (d: DebtorRow): Promise<boolean> => {
    if (!d.telegramId) {
      toast.error(`${d.fullName} uchun Telegram ID kiritilmagan`);
      return false;
    }
    const text = [
      `🔔 <b>To'lov eslatmasi — ${settings?.name || 'Leader Kids'}</b>`,
      `Hurmatli ota-ona!`,
      `Farzandingiz <b>${d.fullName}</b> (${d.groupName}) bo'yicha joriy qarzdorlik: <b>${formatMoney(d.totalDebt)}</b>.`,
      `To'lovni o'z vaqtida amalga oshirishingizni so'raymiz. Rahmat!`,
    ].join('\n');

    const res = await sendTelegramMessage(d.telegramId, text);
    if (res.ok) {
      toast.success(`${d.fullName} ga Telegram eslatma yuborildi`);
      return true;
    }
    toast.error(res.error || 'Telegram xabar yuborilmadi');
    return false;
  };

  const handleBulkReminders = async () => {
    const withTg = filtered.filter((d) => Boolean(d.telegramId));
    if (withTg.length === 0) {
      toast.warning("Tanlangan ro'yxatda Telegram ID kiritilgan qarzdorlar yo'q");
      return;
    }
    setSendingAll(true);
    let okCount = 0;
    for (const d of withTg) {
      const ok = await sendReminderToDebtor(d);
      if (ok) okCount += 1;
    }
    setSendingAll(false);
    toast.info(`Ommaviy eslatma yakunlandi: ${okCount} / ${withTg.length} ta yuborildi`);
  };

  const columns = React.useMemo<ColumnDef<DebtorRow>[]>(
    () => [
      {
        accessorKey: 'fullName',
        header: 'Bola',
        cell: ({ row }) => (
          <div>
            <Link to={`/admin/bolalar/${row.original.childId}`} className="font-semibold hover:text-primary">
              {row.original.fullName}
            </Link>
            <p className="text-xs text-muted-foreground">{row.original.groupName}</p>
          </div>
        ),
      },
      {
        accessorKey: 'parentPhone',
        header: 'Telefon',
        cell: ({ row }) =>
          row.original.parentPhone ? (
            <a
              href={formatPhoneHref(row.original.parentPhone)}
              className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium"
            >
              <Phone className="h-3.5 w-3.5" />
              {row.original.parentPhone}
            </a>
          ) : (
            '—'
          ),
      },
      {
        accessorKey: 'totalDebt',
        header: 'Qarz summasi',
        cell: ({ row }) => (
          <span className="font-extrabold text-destructive">{formatMoney(row.original.totalDebt)}</span>
        ),
      },
      {
        accessorKey: 'daysOverdue',
        header: 'Muddat',
        cell: ({ row }) => (
          <Badge variant={row.original.daysOverdue > 15 ? 'destructive' : 'warning'}>
            {row.original.daysOverdue > 0 ? `${row.original.daysOverdue} kun kechikkan` : 'Joriy oy'}
          </Badge>
        ),
      },
      {
        id: 'lastCall',
        header: "Qo'ng'iroq holati",
        cell: ({ row }) =>
          row.original.lastCalledAt ? (
            <div className="text-xs">
              <p className="font-medium text-emerald-600">
                Qo'ng'iroq: {formatDateTime(row.original.lastCalledAt)}
              </p>
              <p className="text-muted-foreground truncate max-w-[160px]">{row.original.lastCallNote}</p>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Belgilanmagan</span>
          ),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => {
          const d = row.original;
          return (
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                onClick={() => setPayChildId(d.childId)}
                title="To'lov qabul qilish"
              >
                <CreditCard className="h-3.5 w-3.5" />
                To'lov
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => sendReminderToDebtor(d)}
                title="Telegram eslatma"
              >
                <Send className="h-3.5 w-3.5 text-sky-500" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  setCallTarget(d);
                  setCallNote('');
                }}
                title="Qo'ng'iroq qilindi deb belgilash"
              >
                <PhoneCall className="h-3.5 w-3.5 text-emerald-600" />
              </Button>
            </div>
          );
        },
      },
    ],
    [settings]
  );

  const handleExport = () => {
    exportToExcel(
      filtered.map((d) => ({
        Bola: d.fullName,
        Guruh: d.groupName,
        Telefon: d.parentPhone,
        'Qarz summasi': d.totalDebt,
        "To'lanmagan oylar": d.unpaidMonthsCount,
        'Kechikkan kun': d.daysOverdue,
        "Oxirgi qo'ng'iroq": d.lastCallNote || '',
      })),
      `qarzdorlar-${todayDateStr()}`,
      'Qarzdorlar'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Qarzdorlar</h1>
          <p className="text-sm text-muted-foreground">
            Qarzdor bolalar, telefon qo'ng'iroqlari tarixi va Telegram orqali eslatma yuborish
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button variant="secondary" disabled={sendingAll} onClick={handleBulkReminders}>
            <Send className="h-4 w-4" />
            {sendingAll ? 'Yuborilmoqda...' : 'Ommaviy Telegram eslatma'}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Qarzdorlar soni</p>
              <p className="text-2xl font-extrabold mt-1">{filtered.length} nafar</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-amber-500" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Umumiy qarz summasi</p>
              <p className="text-2xl font-extrabold text-destructive mt-1">{formatMoney(totalDebtSum)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Bola ismi yoki telefon..."
        emptyTitle="Qarzdorlar yo'q"
        emptyDescription="Barcha oylik to'lovlar to'liq qoplangan!"
        toolbarExtra={
          <div className="flex flex-wrap gap-2">
            <Select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">Barcha guruhlar</option>
              {(groups || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={minDaysFilter}
              onChange={(e) => setMinDaysFilter(e.target.value)}
              className="w-44"
            >
              <option value="0">Barcha muddatlar</option>
              <option value="5">5+ kun kechikkan</option>
              <option value="15">15+ kun kechikkan</option>
              <option value="30">30+ kun kechikkan</option>
            </Select>
          </div>
        }
      />

      <PaymentModal
        open={Boolean(payChildId)}
        onOpenChange={(o) => !o && setPayChildId(null)}
        preselectedChildId={payChildId || undefined}
      />

      <Dialog
        open={Boolean(callTarget)}
        onOpenChange={(o) => !o && setCallTarget(null)}
        title={`Qo'ng'iroq qaydi: ${callTarget?.fullName || ''}`}
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Natija / Izoh</Label>
            <Input
              value={callNote}
              onChange={(e) => setCallNote(e.target.value)}
              placeholder="Masalan: Ertaga to'lashini aytdi"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCallTarget(null)}>
              Bekor qilish
            </Button>
            <Button
              onClick={async () => {
                if (!callTarget) return;
                await addDebtorFollowUp(callTarget.childId, callNote);
                toast.success("Qo'ng'iroq qaydi saqlandi");
                setCallTarget(null);
              }}
            >
              Saqlash
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
