import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import {
  Baby,
  CalendarCheck,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Wallet,
  Plus,
  CreditCard,
  Receipt,
  Cake,
  DatabaseBackup,
  Package,
} from 'lucide-react';
import { subMonths, format, subDays } from 'date-fns';
import { db } from '@/db/dexie';
import { useAuthStore } from '@/store/useAuthStore';
import { PAYMENT_METHOD_LABELS } from '@/services/payments';
import { addDaysStr, currentYearMonth, formatDate, formatMoney, todayDateStr, UZ_MONTHS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChildFormModal } from '@/pages/admin/children/ChildFormModal';
import { PaymentModal } from '@/pages/admin/payments/PaymentModal';
import { ExpenseModal } from '@/pages/admin/expenses/ExpensesPage';

export default function DashboardPage() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.user);
  const role = session?.role;

  const [childModalOpen, setChildModalOpen] = React.useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = React.useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);

  const today = todayDateStr();
  const ym = currentYearMonth();
  const monthPrefix = ym.key;

  const children = useLiveQuery(() => db.children.filter((c) => !c.deletedAt).toArray(), []);
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt && g.isActive).toArray(), []);
  const employees = useLiveQuery(() => db.employees.filter((e) => !e.deletedAt && e.isActive).toArray(), []);
  const attendance = useLiveQuery(() => db.attendance.filter((a) => !a.deletedAt).toArray(), []);
  const cashTxs = useLiveQuery(() => db.cashTransactions.filter((t) => !t.deletedAt).toArray(), []);
  const payments = useLiveQuery(
    () => db.payments.filter((p) => !p.deletedAt && p.status === 'COMPLETED').reverse().sortBy('paymentDate'),
    []
  );
  const charges = useLiveQuery(() => db.monthlyCharges.filter((m) => !m.deletedAt).toArray(), []);
  const products = useLiveQuery(() => db.products.filter((p) => !p.deletedAt).toArray(), []);

  const activeChildren = React.useMemo(
    () => (children || []).filter((c) => c.status === 'ACTIVE'),
    [children]
  );

  const todayStats = React.useMemo(() => {
    const todayAtt = (attendance || []).filter((a) => a.date === today);
    const present = todayAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const absent = todayAtt.filter(
      (a) => a.status === 'ABSENT' || a.status === 'SICK' || a.status === 'EXCUSED'
    ).length;

    const todayIn = (cashTxs || [])
      .filter((t) => t.date === today && t.type === 'IN')
      .reduce((s, t) => s + t.amount, 0);
    const todayOut = (cashTxs || [])
      .filter((t) => t.date === today && t.type === 'OUT')
      .reduce((s, t) => s + t.amount, 0);

    const monthRevenue = (cashTxs || [])
      .filter((t) => t.date.startsWith(monthPrefix) && t.type === 'IN')
      .reduce((s, t) => s + t.amount, 0);

    const cashBalance = (cashTxs || []).reduce(
      (s, t) => (t.type === 'IN' ? s + t.amount : s - t.amount),
      0
    );

    const debtByChild = new Map<string, number>();
    (charges || []).forEach((ch) => {
      const rem = Math.max(0, ch.finalAmount - ch.paidAmount);
      if (rem > 0) debtByChild.set(ch.childId, (debtByChild.get(ch.childId) || 0) + rem);
    });
    const debtorsCount = debtByChild.size;
    const totalDebt = Array.from(debtByChild.values()).reduce((s, v) => s + v, 0);

    return {
      present,
      absent,
      todayIn,
      todayOut,
      monthRevenue,
      cashBalance,
      debtorsCount,
      totalDebt,
    };
  }, [attendance, cashTxs, charges, today, monthPrefix]);

  // 6-month revenue vs expense chart
  const sixMonthsChart = React.useMemo(() => {
    const res: { name: string; Kirim: number; Chiqim: number }[] = [];
    const base = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = subMonths(base, i);
      const key = format(d, 'yyyy-MM');
      const mIdx = d.getMonth();
      const label = UZ_MONTHS[mIdx].slice(0, 3);
      const income = (cashTxs || [])
        .filter((t) => t.date.startsWith(key) && t.type === 'IN')
        .reduce((s, t) => s + t.amount, 0);
      const expense = (cashTxs || [])
        .filter((t) => t.date.startsWith(key) && t.type === 'OUT')
        .reduce((s, t) => s + t.amount, 0);
      res.push({ name: label, Kirim: income, Chiqim: expense });
    }
    return res;
  }, [cashTxs]);

  // Group sizes chart
  const groupChart = React.useMemo(() => {
    return (groups || []).map((g) => ({
      name: g.name,
      Bolalar: activeChildren.filter((c) => c.groupId === g.id).length,
      Sigim: g.capacity,
    }));
  }, [groups, activeChildren]);

  // Weekly attendance % chart (last 7 days)
  const weeklyAttChart = React.useMemo(() => {
    const arr: { kun: string; Foiz: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const dStr = addDaysStr(today, -i);
      const dayRecs = (attendance || []).filter((a) => a.date === dStr);
      const present = dayRecs.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
      const pct = dayRecs.length > 0 ? Math.round((present / dayRecs.length) * 100) : 0;
      arr.push({ kun: dStr.slice(5).split('-').reverse().join('.'), Foiz: pct });
    }
    return arr;
  }, [attendance, today]);

  // Today's birthdays
  const birthdays = React.useMemo(() => {
    const md = today.slice(5); // MM-DD
    const childBdays = activeChildren
      .filter((c) => c.birthDate && c.birthDate.slice(5) === md)
      .map((c) => ({ id: c.id, name: `${c.lastName} ${c.firstName}`, role: 'Tarbiyalanuvchi' }));
    const empBdays = (employees || [])
      .filter((e) => e.birthDate && e.birthDate.slice(5) === md)
      .map((e) => ({ id: e.id, name: e.fullName, role: e.position }));
    return [...childBdays, ...empBdays];
  }, [activeChildren, employees, today]);

  const lowStockProducts = React.useMemo(
    () => (products || []).filter((p) => p.currentQuantity <= p.minQuantity),
    [products]
  );

  const childMap = React.useMemo(() => new Map((children || []).map((c) => [c.id, c])), [children]);
  const recentPayments = (payments || []).slice(0, 5);

  const showFinance = role === 'ADMIN' || role === 'BUXGALTER';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Bosh sahifa (Dashboard)</h1>
          <p className="text-sm text-muted-foreground">
            Bugungi holat: {formatDate(today)} • Xush kelibsiz, {session?.fullName}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {role === 'ADMIN' && (
            <Button size="sm" onClick={() => setChildModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Bola qo'shish
            </Button>
          )}
          {showFinance && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setPaymentModalOpen(true)}>
                <CreditCard className="h-4 w-4" />
                To'lov qabul qilish
              </Button>
              <Button size="sm" variant="outline" onClick={() => setExpenseModalOpen(true)}>
                <Receipt className="h-4 w-4" />
                Xarajat qo'shish
              </Button>
            </>
          )}
          {(role === 'ADMIN' || role === 'TARBIYACHI') && (
            <Button size="sm" variant="outline" onClick={() => navigate('/admin/davomat')}>
              <CalendarCheck className="h-4 w-4" />
              Davomat belgilash
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Jami faol bolalar</p>
              <p className="text-2xl font-extrabold mt-1">{activeChildren.length} nafar</p>
              <p className="text-xs text-muted-foreground mt-1">{groups?.length || 0} ta faol guruh</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
              <Baby className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Bugungi davomat</p>
              <p className="text-2xl font-extrabold mt-1">
                {todayStats.present} / {todayStats.present + todayStats.absent}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Kelgan: {todayStats.present} • Kelmagan: {todayStats.absent}
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <CalendarCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {showFinance && (
          <>
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Bugungi kirim / chiqim</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-1">
                    +{formatMoney(todayStats.todayIn)}
                  </p>
                  <p className="text-sm font-bold text-destructive">
                    -{formatMoney(todayStats.todayOut)}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Oylik tushum ({UZ_MONTHS[ym.month - 1]})</p>
                  <p className="text-2xl font-extrabold mt-1">{formatMoney(todayStats.monthRevenue)}</p>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-indigo-500/15 text-indigo-600 flex items-center justify-center">
                  <TrendingDown className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Qarzdorlar ({todayStats.debtorsCount} nafar)</p>
                  <p className="text-2xl font-extrabold text-destructive mt-1">
                    {formatMoney(todayStats.totalDebt)}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Kassa qoldig'i (Jami)</p>
                  <p className="text-2xl font-extrabold text-primary mt-1">
                    {formatMoney(todayStats.cashBalance)}
                  </p>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
                  <Wallet className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {showFinance && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">6 oylik tushum va xarajat</CardTitle>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sixMonthsChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="name" />
                  <YAxis tickFormatter={(v) => `${Math.round(v / 1000000)}M`} />
                  <Tooltip formatter={(val: number) => formatMoney(val)} />
                  <Legend />
                  <Bar dataKey="Kirim" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Chiqim" fill="#EF4444" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Haftalik davomat foizi (%)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyAttChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="kun" />
                <YAxis domain={[0, 100]} />
                <Tooltip formatter={(v: number) => `${v}%`} />
                <Line type="monotone" dataKey="Foiz" stroke="#0EA5E9" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Guruhlar bo'yicha bolalar soni</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="Bolalar" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Sigim" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Recent Payments / Alerts */}
        <div className="space-y-4">
          {showFinance && (
            <Card>
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base">Oxirgi to'lovlar</CardTitle>
                <Link to="/admin/tolovlar" className="text-xs font-semibold text-primary hover:underline">
                  Barchasi
                </Link>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                {recentPayments.length === 0 ? (
                  <p className="text-muted-foreground text-xs">Hali to'lovlar yo'q</p>
                ) : (
                  recentPayments.map((p) => {
                    const c = childMap.get(p.childId);
                    return (
                      <div key={p.id} className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0">
                        <div>
                          <p className="font-semibold">
                            {c ? `${c.lastName} ${c.firstName}` : 'Bola'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(p.paymentDate)} • {PAYMENT_METHOD_LABELS[p.method]}
                          </p>
                        </div>
                        <span className="font-bold text-emerald-600">{formatMoney(p.amount)}</span>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Cake className="h-4 w-4 text-pink-500" />
                Bugungi tug'ilgan kunlar
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              {birthdays.length === 0 ? (
                <p className="text-xs text-muted-foreground">Bugun tug'ilgan kunlar yo'q</p>
              ) : (
                <div className="space-y-1.5">
                  {birthdays.map((b) => (
                    <div key={b.id} className="flex items-center justify-between">
                      <span className="font-semibold">{b.name}</span>
                      <Badge variant="secondary">{b.role}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {showFinance && lowStockProducts.length > 0 && (
            <Card className="border-amber-300">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-amber-700 dark:text-amber-300">
                  <Package className="h-4 w-4" />
                  Skladda kam qolgan mahsulotlar ({lowStockProducts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs space-y-1">
                {lowStockProducts.slice(0, 4).map((p) => (
                  <p key={p.id}>
                    • {p.name}: <strong>{p.currentQuantity} {p.unit}</strong> (min: {p.minQuantity})
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          {role === 'ADMIN' && (
            <Card className="bg-sky-50/70 dark:bg-sky-950/20">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <DatabaseBackup className="h-5 w-5 text-sky-600 shrink-0" />
                  <span>Ma'lumotlar xavfsizligi uchun zaxira nusxani muntazam saqlang.</span>
                </div>
                <Link to="/admin/zaxira">
                  <Button size="sm" variant="outline">
                    Zaxira
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ChildFormModal open={childModalOpen} onOpenChange={setChildModalOpen} />
      <PaymentModal open={paymentModalOpen} onOpenChange={setPaymentModalOpen} />
      <ExpenseModal open={expenseModalOpen} onOpenChange={setExpenseModalOpen} />
    </div>
  );
}
