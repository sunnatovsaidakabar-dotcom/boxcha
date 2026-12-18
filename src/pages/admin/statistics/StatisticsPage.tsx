import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { FileSpreadsheet, FileDown } from 'lucide-react';
import { format, startOfMonth, startOfWeek, startOfYear } from 'date-fns';
import { db } from '@/db/dexie';
import { PAYMENT_METHOD_LABELS } from '@/services/payments';
import { exportToExcel } from '@/lib/excel';
import { exportTableToPdf } from '@/lib/pdf';
import { formatDate, formatMoney, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { PaymentMethod } from '@/types';

type PeriodType = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM';
const COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#EF4444'];

export default function StatisticsPage() {
  const today = todayDateStr();
  const [period, setPeriod] = React.useState<PeriodType>('MONTH');
  const [dateFrom, setDateFrom] = React.useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [dateTo, setDateTo] = React.useState(today);

  const handlePeriodChange = (p: PeriodType) => {
    setPeriod(p);
    const now = new Date();
    if (p === 'DAY') {
      setDateFrom(today);
      setDateTo(today);
    } else if (p === 'WEEK') {
      setDateFrom(format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
      setDateTo(today);
    } else if (p === 'MONTH') {
      setDateFrom(format(startOfMonth(now), 'yyyy-MM-dd'));
      setDateTo(today);
    } else if (p === 'YEAR') {
      setDateFrom(format(startOfYear(now), 'yyyy-MM-dd'));
      setDateTo(today);
    }
  };

  const cashTxs = useLiveQuery(() => db.cashTransactions.filter((t) => !t.deletedAt).toArray(), []);
  const payments = useLiveQuery(
    () => db.payments.filter((p) => !p.deletedAt && p.status === 'COMPLETED').toArray(),
    []
  );
  const expenses = useLiveQuery(() => db.expenses.filter((e) => !e.deletedAt).toArray(), []);
  const categories = useLiveQuery(
    () => db.expenseCategories.filter((c) => !c.deletedAt).toArray(),
    []
  );
  const children = useLiveQuery(() => db.children.filter((c) => !c.deletedAt).toArray(), []);
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const attendance = useLiveQuery(() => db.attendance.filter((a) => !a.deletedAt).toArray(), []);

  const stats = React.useMemo(() => {
    const inRange = (d: string) => d >= dateFrom && d <= dateTo;

    const periodTxs = (cashTxs || []).filter((t) => inRange(t.date));
    const totalIncome = periodTxs
      .filter((t) => t.type === 'IN')
      .reduce((s, t) => s + t.amount, 0);
    const totalExpense = periodTxs
      .filter((t) => t.type === 'OUT')
      .reduce((s, t) => s + t.amount, 0);
    const netProfit = totalIncome - totalExpense;

    const enrolledInPeriod = (children || []).filter((c) => inRange(c.enrolledAt)).length;
    const leftInPeriod = (children || []).filter(
      (c) => c.leftAt && inRange(c.leftAt.slice(0, 10))
    ).length;

    // Daily income/expense chart
    const byDate = new Map<string, { date: string; Kirim: number; Chiqim: number }>();
    periodTxs.forEach((t) => {
      const cur = byDate.get(t.date) || { date: formatDate(t.date), Kirim: 0, Chiqim: 0 };
      if (t.type === 'IN') cur.Kirim += t.amount;
      else cur.Chiqim += t.amount;
      byDate.set(t.date, cur);
    });
    const financeTimeline = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    // Payment methods breakdown
    const methodSums = new Map<PaymentMethod, number>();
    (payments || [])
      .filter((p) => inRange(p.paymentDate))
      .forEach((p) => {
        methodSums.set(p.method, (methodSums.get(p.method) || 0) + p.amount);
      });
    const paymentMethodsData = Array.from(methodSums.entries()).map(([m, val]) => ({
      name: PAYMENT_METHOD_LABELS[m],
      value: val,
    }));

    // Expense categories breakdown
    const catMap = new Map((categories || []).map((c) => [c.id, c]));
    const expSums = new Map<string, { name: string; value: number; color: string }>();
    (expenses || [])
      .filter((e) => inRange(e.date))
      .forEach((e) => {
        const cat = catMap.get(e.categoryId);
        const cur = expSums.get(e.categoryId) || {
          name: cat?.name || 'Boshqa',
          value: 0,
          color: cat?.color || '#64748B',
        };
        cur.value += e.amount;
        expSums.set(e.categoryId, cur);
      });
    const expenseCatData = Array.from(expSums.values());

    // Group comparison
    const periodAtt = (attendance || []).filter((a) => inRange(a.date));
    const groupComparison = (groups || []).map((g) => {
      const gKids = (children || []).filter((c) => c.groupId === g.id && c.status === 'ACTIVE');
      const gAtt = periodAtt.filter((a) => a.groupId === g.id);
      const gPresent = gAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const attPct = gAtt.length > 0 ? Math.round((gPresent / gAtt.length) * 100) : 0;
      return {
        name: g.name,
        bolalar: gKids.length,
        sigim: g.capacity,
        davomatPct: attPct,
        kutilganOylik: gKids.reduce((s, c) => s + c.monthlyFee, 0),
      };
    });

    const totalPresent = periodAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const totalAttPct = periodAtt.length > 0 ? Math.round((totalPresent / periodAtt.length) * 100) : 0;

    return {
      totalIncome,
      totalExpense,
      netProfit,
      enrolledInPeriod,
      leftInPeriod,
      financeTimeline,
      paymentMethodsData,
      expenseCatData,
      groupComparison,
      totalAttPct,
    };
  }, [cashTxs, payments, expenses, categories, children, groups, attendance, dateFrom, dateTo]);

  const handleExportExcel = () => {
    exportToExcel(
      stats.groupComparison.map((g) => ({
        Guruh: g.name,
        'Faol bolalar': g.bolalar,
        "Sig'im": g.sigim,
        'Davomat %': `${g.davomatPct}%`,
        'Oylik tushum salohiyati': g.kutilganOylik,
      })),
      `statistika-${dateFrom}-${dateTo}`,
      'Statistika'
    );
  };

  const handleExportPdf = () => {
    exportTableToPdf(
      `Statistika hisoboti (${formatDate(dateFrom)} - ${formatDate(dateTo)})`,
      ['Guruh', 'Bolalar', "Sig'im", 'Davomat %', 'Oylik salohiyat'],
      stats.groupComparison.map((g) => [
        g.name,
        g.bolalar,
        g.sigim,
        `${g.davomatPct}%`,
        formatMoney(g.kutilganOylik),
      ]),
      `statistika-${dateFrom}-${dateTo}.pdf`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Statistika va Hisobotlar</h1>
          <p className="text-sm text-muted-foreground">
            Tushum, xarajat, sof foyda, guruhlar taqqoslovi va davomat tahlili
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel
          </Button>
          <Button variant="outline" onClick={handleExportPdf}>
            <FileDown className="h-4 w-4" />
            PDF
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <Select
            value={period}
            onChange={(e) => handlePeriodChange(e.target.value as PeriodType)}
            className="w-40"
          >
            <option value="DAY">Bugun</option>
            <option value="WEEK">Shu hafta</option>
            <option value="MONTH">Shu oy</option>
            <option value="YEAR">Shu yil</option>
            <option value="CUSTOM">Oraliq tanlash</option>
          </Select>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setPeriod('CUSTOM');
              setDateFrom(e.target.value);
            }}
            className="w-40"
          />
          <span className="text-muted-foreground">—</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setPeriod('CUSTOM');
              setDateTo(e.target.value);
            }}
            className="w-40"
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Tushum (Kirim)</p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1">
              {formatMoney(stats.totalIncome)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Xarajat (Chiqim)</p>
            <p className="text-xl font-extrabold text-destructive mt-1">
              {formatMoney(stats.totalExpense)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Sof foyda</p>
            <p
              className={`text-xl font-extrabold mt-1 ${
                stats.netProfit >= 0 ? 'text-primary' : 'text-destructive'
              }`}
            >
              {formatMoney(stats.netProfit)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Bolalar oqimi</p>
            <p className="text-xl font-extrabold mt-1">
              +{stats.enrolledInPeriod} / -{stats.leftInPeriod}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">O'rtacha davomat</p>
            <p className="text-xl font-extrabold text-sky-600 mt-1">{stats.totalAttPct}%</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Kirim va chiqim dinamikasi</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stats.financeTimeline.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Tanlangan davrda moliyaviy operatsiyalar yo'q
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.financeTimeline}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip formatter={(val: number) => formatMoney(val)} />
                  <Legend />
                  <Bar dataKey="Kirim" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Chiqim" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">To'lov usullari ulushi</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stats.paymentMethodsData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Ma'lumot yo'q
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.paymentMethodsData}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={90}
                    label
                  >
                    {stats.paymentMethodsData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatMoney(val)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Xarajat kategoriyalari</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {stats.expenseCatData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Ma'lumot yo'q
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats.expenseCatData} dataKey="value" nameKey="name" outerRadius={90}>
                    {stats.expenseCatData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatMoney(val)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guruhlar taqqoslash jadvali</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Guruh</th>
                  <th className="px-4 py-3">Bolalar</th>
                  <th className="px-4 py-3">Davomat</th>
                  <th className="px-4 py-3">Oylik salohiyat</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {stats.groupComparison.map((g) => (
                  <tr key={g.name}>
                    <td className="px-4 py-3 font-semibold">{g.name}</td>
                    <td className="px-4 py-3">
                      {g.bolalar} / {g.sigim}
                    </td>
                    <td className="px-4 py-3">{g.davomatPct}%</td>
                    <td className="px-4 py-3 font-bold">{formatMoney(g.kutilganOylik)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
