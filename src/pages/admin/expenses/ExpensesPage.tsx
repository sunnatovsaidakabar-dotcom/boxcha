import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Plus,
  Trash2,
  FileSpreadsheet,
  Upload,
  Tags,
  Repeat,
  Play,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { expenseSchema } from '@/db/validation';
import {
  applyRecurringExpenseNow,
  createExpense,
  createExpenseCategory,
  createRecurringExpense,
  deleteExpenseCategory,
  deleteRecurringExpense,
  softDeleteExpense,
} from '@/services/expenses';
import { PAYMENT_METHOD_LABELS } from '@/services/payments';
import { ensureSystemDefaults } from '@/services/settings';
import { saveCompressedMedia } from '@/lib/image';
import { exportToExcel } from '@/lib/excel';
import { formatDate, formatMoney, todayDateStr } from '@/lib/format';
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
import { MediaImage } from '@/components/shared/MediaImage';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { Expense, PaymentMethod } from '@/types';

type ExpenseFormValues = z.infer<typeof expenseSchema>;

export function ExpenseModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [receiptId, setReceiptId] = React.useState<string | null>(null);
  const categories = useLiveQuery(
    () => db.expenseCategories.filter((c) => !c.deletedAt).toArray(),
    []
  );

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      categoryId: '',
      title: '',
      amount: 0,
      date: todayDateStr(),
      method: 'CASH',
      notes: '',
      receiptImageId: null,
    },
  });

  React.useEffect(() => {
    if (open) {
      ensureSystemDefaults();
      setReceiptId(null);
      form.reset({
        categoryId: categories?.[0]?.id || '',
        title: '',
        amount: 0,
        date: todayDateStr(),
        method: 'CASH',
        notes: '',
        receiptImageId: null,
      });
    }
  }, [open, categories, form]);

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = await saveCompressedMedia(file, 800);
    setReceiptId(id);
    form.setValue('receiptImageId', id);
    toast.success('Chek rasmi yuklandi');
  };

  const onSubmit = async (values: ExpenseFormValues) => {
    try {
      await createExpense({ ...values, receiptImageId: receiptId });
      toast.success('Xarajat saqlandi va kassadan chiqim yozildi');
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Yangi xarajat qo'shish">
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Kategoriya *</Label>
            <Select {...form.register('categoryId')}>
              <option value="">Tanlang...</option>
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>To'lov usuli *</Label>
            <Select {...form.register('method')}>
              <option value="CASH">Naqd</option>
              <option value="CARD">Plastik karta</option>
              <option value="TRANSFER">Bank o'tkazma</option>
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Xarajat nomi *</Label>
            <Input {...form.register('title')} placeholder="Masalan: Elektr energiyasi to'lovi" />
          </div>
          <div className="space-y-1">
            <Label>Summa (so'm) *</Label>
            <Input type="number" {...form.register('amount')} />
          </div>
          <div className="space-y-1">
            <Label>Sana *</Label>
            <Input type="date" {...form.register('date')} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Izoh</Label>
            <Textarea {...form.register('notes')} rows={2} />
          </div>
          <div className="sm:col-span-2">
            <Label className="block mb-1.5">Chek rasmi (ixtiyoriy)</Label>
            <div className="flex items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                Rasm yuklash
                <input type="file" accept="image/*" className="hidden" onChange={handleReceiptUpload} />
              </label>
              {receiptId && <Badge variant="success">Chek biriktirildi</Badge>}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button type="submit">Saqlash</Button>
        </div>
      </form>
    </Dialog>
  );
}

export default function ExpensesPage() {
  const [tab, setTab] = React.useState('list');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [catOpen, setCatOpen] = React.useState(false);
  const [catName, setCatName] = React.useState('');
  const [catColor, setCatColor] = React.useState('#EF4444');
  const [previewReceiptId, setPreviewReceiptId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Expense | null>(null);

  // Filters
  const [catFilter, setCatFilter] = React.useState('ALL');
  const [dateFrom, setDateFrom] = React.useState('');
  const [dateTo, setDateTo] = React.useState('');

  // Recurring template form
  const [recCatId, setRecCatId] = React.useState('');
  const [recTitle, setRecTitle] = React.useState('');
  const [recAmount, setRecAmount] = React.useState('');
  const [recMethod, setRecMethod] = React.useState<PaymentMethod>('TRANSFER');
  const [recDay, setRecDay] = React.useState('5');

  const expenses = useLiveQuery(
    () => db.expenses.filter((e) => !e.deletedAt).reverse().sortBy('date'),
    []
  );
  const categories = useLiveQuery(
    () => db.expenseCategories.filter((c) => !c.deletedAt).toArray(),
    []
  );
  const recurring = useLiveQuery(
    () => db.recurringExpenses.filter((r) => !r.deletedAt).toArray(),
    []
  );

  React.useEffect(() => {
    ensureSystemDefaults();
  }, []);

  const catMap = React.useMemo(
    () => new Map((categories || []).map((c) => [c.id, c])),
    [categories]
  );

  const filtered = React.useMemo(() => {
    return (expenses || []).filter((e) => {
      if (catFilter !== 'ALL' && e.categoryId !== catFilter) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      return true;
    });
  }, [expenses, catFilter, dateFrom, dateTo]);

  const totalAmount = React.useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered]
  );

  const chartData = React.useMemo(() => {
    const sums = new Map<string, { name: string; value: number; color: string }>();
    filtered.forEach((e) => {
      const cat = catMap.get(e.categoryId);
      const key = e.categoryId;
      const cur = sums.get(key) || {
        name: cat?.name || 'Boshqa',
        value: 0,
        color: cat?.color || '#64748B',
      };
      cur.value += e.amount;
      sums.set(key, cur);
    });
    return Array.from(sums.values());
  }, [filtered, catMap]);

  const columns = React.useMemo<ColumnDef<Expense>[]>(
    () => [
      {
        accessorKey: 'date',
        header: 'Sana',
        cell: ({ row }) => formatDate(row.original.date),
      },
      {
        accessorKey: 'categoryId',
        header: 'Kategoriya',
        cell: ({ row }) => {
          const cat = catMap.get(row.original.categoryId);
          return (
            <Badge variant="outline" style={{ borderColor: cat?.color }}>
              {cat?.name || 'Boshqa'}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'title',
        header: 'Nomi',
        cell: ({ row }) => (
          <div>
            <p className="font-semibold">{row.original.title}</p>
            {row.original.notes && <p className="text-xs text-muted-foreground">{row.original.notes}</p>}
          </div>
        ),
      },
      {
        accessorKey: 'method',
        header: 'Usul',
        cell: ({ row }) => PAYMENT_METHOD_LABELS[row.original.method],
      },
      {
        accessorKey: 'amount',
        header: 'Summa',
        cell: ({ row }) => (
          <span className="font-bold text-destructive">{formatMoney(row.original.amount)}</span>
        ),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            {row.original.receiptImageId && (
              <Button
                variant="ghost"
                size="icon"
                title="Chek rasmi"
                onClick={() => setPreviewReceiptId(row.original.receiptImageId || null)}
              >
                <ReceiptIcon className="h-4 w-4 text-sky-500" />
              </Button>
            )}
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
    [catMap]
  );

  const handleExport = () => {
    exportToExcel(
      filtered.map((e) => ({
        Sana: formatDate(e.date),
        Kategoriya: catMap.get(e.categoryId)?.name || 'Boshqa',
        Nomi: e.title,
        Summa: e.amount,
        Usul: PAYMENT_METHOD_LABELS[e.method],
        Izoh: e.notes || '',
      })),
      `xarajatlar-${todayDateStr()}`,
      'Xarajatlar'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Chiqim va xarajatlar</h1>
          <p className="text-sm text-muted-foreground">
            Xarajatlar jurnali, kategoriyalar, doimiy oylik shablonlar va kassa chiqimi
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCatOpen(true)}>
            <Tags className="h-4 w-4" />
            Kategoriyalar
          </Button>
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Xarajat qo'shish
          </Button>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="list">Xarajatlar ro'yxati</TabsTrigger>
          <TabsTrigger value="recurring">Doimiy xarajat shablonlari ({recurring?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Filtr bo'yicha jami xarajat</p>
                  <p className="text-3xl font-extrabold text-destructive mt-1">
                    {formatMoney(totalAmount)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{filtered.length} ta yozuv</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Kategoriyalar ulushi</CardTitle>
              </CardHeader>
              <CardContent className="h-40">
                {chartData.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    Ma'lumot yo'q
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={58}>
                        {chartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: number) => formatMoney(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <DataTable
            data={filtered}
            columns={columns}
            searchPlaceholder="Xarajat nomi..."
            toolbarExtra={
              <div className="flex flex-wrap gap-2">
                <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-40">
                  <option value="ALL">Barcha kategoriya</option>
                  {(categories || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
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

        <TabsContent value="recurring" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Repeat className="h-4 w-4" />
                Yangi doimiy xarajat shabloni (ijara, internet, kommunal...)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!recCatId || !recTitle || !recAmount) return;
                  await createRecurringExpense({
                    categoryId: recCatId,
                    title: recTitle,
                    amount: Number(recAmount),
                    method: recMethod,
                    dayOfMonth: Number(recDay || 1),
                  });
                  toast.success('Shablon saqlandi');
                  setRecTitle('');
                  setRecAmount('');
                }}
                className="grid gap-3 sm:grid-cols-5 items-end"
              >
                <div className="space-y-1">
                  <Label>Kategoriya</Label>
                  <Select value={recCatId} onChange={(e) => setRecCatId(e.target.value)} required>
                    <option value="">Tanlang...</option>
                    {(categories || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Nomi</Label>
                  <Input
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder="Bino ijarasi"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Summa</Label>
                  <Input
                    type="number"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Usul / Kun</Label>
                  <div className="flex gap-1">
                    <Select
                      value={recMethod}
                      onChange={(e) => setRecMethod(e.target.value as PaymentMethod)}
                    >
                      <option value="TRANSFER">O'tkazma</option>
                      <option value="CASH">Naqd</option>
                    </Select>
                    <Input
                      type="number"
                      min={1}
                      max={28}
                      value={recDay}
                      onChange={(e) => setRecDay(e.target.value)}
                      className="w-16"
                    />
                  </div>
                </div>
                <Button type="submit">Qo'shish</Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-3 md:grid-cols-2">
            {(recurring || []).map((r) => (
              <Card key={r.id}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {catMap.get(r.categoryId)?.name} • Har oyning {r.dayOfMonth}-sanasi •{' '}
                      {formatMoney(r.amount)}
                    </p>
                    {r.lastGeneratedMonth && (
                      <p className="text-[11px] text-emerald-600 mt-0.5">
                        Oxirgi yaratilgan oy: {r.lastGeneratedMonth}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await applyRecurringExpenseNow(r.id);
                        toast.success('Joriy oy xarajati yaratildi');
                      }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Yaratish
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await deleteRecurringExpense(r.id);
                        toast.success("Shablon o'chirildi");
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <ExpenseModal open={modalOpen} onOpenChange={setModalOpen} />

      {/* Categories Modal */}
      <Dialog open={catOpen} onOpenChange={setCatOpen} title="Xarajat kategoriyalari">
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              await createExpenseCategory({ name: catName, color: catColor });
              setCatName('');
              toast.success('Kategoriya qo‘shildi');
            }}
            className="flex gap-2"
          >
            <Input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Yangi kategoriya..."
            />
            <Input
              type="color"
              value={catColor}
              onChange={(e) => setCatColor(e.target.value)}
              className="w-14 p-1"
            />
            <Button type="submit">Qo'shish</Button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(categories || []).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border p-2.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="font-medium">{c.name}</span>
                </div>
                {!c.isSystem && (
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={async () => {
                      await deleteExpenseCategory(c.id);
                      toast.success("Kategoriya o'chirildi");
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(previewReceiptId)}
        onOpenChange={(o) => !o && setPreviewReceiptId(null)}
        title="Xarajat cheki rasmi"
      >
        {previewReceiptId && (
          <MediaImage mediaId={previewReceiptId} alt="Chek" className="w-full max-h-[65vh] rounded-xl" />
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Xarajatni o'chirish"
        description={`${deleteTarget?.title} (${formatMoney(deleteTarget?.amount)}) o'chiriladi va kassa qoldig'i qayta tiklanadi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteExpense(deleteTarget.id);
          toast.success("Xarajat o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
