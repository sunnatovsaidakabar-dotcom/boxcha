import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { db } from '@/db/dexie';
import { paymentSchema } from '@/db/validation';
import { recordPayment } from '@/services/payments';
import {
  currentYearMonth,
  formatMoney,
  getEffectiveMonthlyFee,
  todayDateStr,
  UZ_MONTHS,
} from '@/lib/format';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Payment } from '@/types';

type PaymentFormValues = z.infer<typeof paymentSchema>;

interface PaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preselectedChildId?: string;
  onSuccess?: (payment: Payment) => void;
}

export function PaymentModal({
  open,
  onOpenChange,
  preselectedChildId,
  onSuccess,
}: PaymentModalProps) {
  const ym = currentYearMonth();
  const children = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const charges = useLiveQuery(() => db.monthlyCharges.filter((m) => !m.deletedAt).toArray(), []);

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      childId: preselectedChildId || '',
      year: ym.year,
      month: ym.month,
      amount: 0,
      method: 'CASH',
      paymentDate: todayDateStr(),
      notes: '',
    },
  });

  const selectedChildId = form.watch('childId');

  const childDebt = React.useMemo(() => {
    if (!selectedChildId || !charges) return 0;
    return charges
      .filter((c) => c.childId === selectedChildId)
      .reduce((s, c) => s + Math.max(0, c.finalAmount - c.paidAmount), 0);
  }, [selectedChildId, charges]);

  React.useEffect(() => {
    if (!open) return;
    const targetId = preselectedChildId || children?.[0]?.id || '';
    const ch = children?.find((c) => c.id === targetId);
    const fee = ch
      ? getEffectiveMonthlyFee(ch.monthlyFee, ch.discountType, ch.discountValue).finalAmount
      : 0;
    const debt = (charges || [])
      .filter((m) => m.childId === targetId)
      .reduce((s, m) => s + Math.max(0, m.finalAmount - m.paidAmount), 0);

    form.reset({
      childId: targetId,
      year: ym.year,
      month: ym.month,
      amount: debt > 0 ? debt : fee,
      method: 'CASH',
      paymentDate: todayDateStr(),
      notes: '',
    });
  }, [open, preselectedChildId, children, charges, form, ym.year, ym.month]);

  const handleChildChange = (childId: string) => {
    form.setValue('childId', childId);
    const ch = children?.find((c) => c.id === childId);
    if (!ch) return;
    const debt = (charges || [])
      .filter((m) => m.childId === childId)
      .reduce((s, m) => s + Math.max(0, m.finalAmount - m.paidAmount), 0);
    const fee = getEffectiveMonthlyFee(ch.monthlyFee, ch.discountType, ch.discountValue).finalAmount;
    form.setValue('amount', debt > 0 ? debt : fee);
  };

  const groupMap = new Map((groups || []).map((g) => [g.id, g.name]));

  const onSubmit = async (values: PaymentFormValues) => {
    try {
      const payment = await recordPayment(values);
      toast.success(`To'lov qabul qilindi (${payment.receiptNumber})`);
      onOpenChange(false);
      onSuccess?.(payment);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "To'lovda xatolik");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="To'lov qabul qilish">
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1">
          <Label>Bola *</Label>
          <Select
            value={selectedChildId}
            onChange={(e) => handleChildChange(e.target.value)}
          >
            <option value="">Bolani tanlang...</option>
            {(children || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.lastName} {c.firstName} ({c.groupId ? groupMap.get(c.groupId) : 'Guruhsiz'})
              </option>
            ))}
          </Select>
          {form.formState.errors.childId && (
            <p className="text-xs text-destructive">{form.formState.errors.childId.message}</p>
          )}
        </div>

        {selectedChildId && (
          <div className="rounded-xl bg-muted/60 p-3 flex items-center justify-between text-sm">
            <span>Joriy umumiy qarz:</span>
            <span className={childDebt > 0 ? 'font-bold text-destructive' : 'font-bold text-emerald-600'}>
              {formatMoney(childDebt)}
            </span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Oy</Label>
            <Select
              value={String(form.watch('month'))}
              onChange={(e) => form.setValue('month', Number(e.target.value))}
            >
              {UZ_MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Yil</Label>
            <Input type="number" {...form.register('year')} />
          </div>
          <div className="space-y-1">
            <Label>Summa (so'm) *</Label>
            <Input type="number" {...form.register('amount')} />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">{form.formState.errors.amount.message}</p>
            )}
          </div>
          <div className="space-y-1">
            <Label>To'lov usuli *</Label>
            <Select {...form.register('method')}>
              <option value="CASH">Naqd</option>
              <option value="CARD">Plastik karta</option>
              <option value="TRANSFER">Bank o'tkazma</option>
              <option value="CLICK">Click</option>
              <option value="PAYME">Payme</option>
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>To'lov sanasi *</Label>
            <Input type="date" {...form.register('paymentDate')} />
          </div>
        </div>

        <div className="space-y-1">
          <Label>Izoh (ixtiyoriy)</Label>
          <Textarea {...form.register('notes')} rows={2} placeholder="Qisman yoki oldindan to'lov izohi..." />
        </div>

        <p className="text-xs text-muted-foreground">
          Qisman yoki oldindan (ortiqcha) to'lov avtomatik hisoblanadi va kassaga kirim bo'lib tushadi.
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button type="submit">To'lovni saqlash</Button>
        </div>
      </form>
    </Dialog>
  );
}
