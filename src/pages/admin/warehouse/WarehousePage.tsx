import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import {
  Plus,
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardCheck,
  AlertTriangle,
  FileSpreadsheet,
  Trash2,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { createProduct, recordStockMovement, softDeleteProduct } from '@/services/warehouse';
import { exportToExcel } from '@/lib/excel';
import { formatDate, formatMoney, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/tables/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { PaymentMethod, Product, StockMovementType } from '@/types';

export default function WarehousePage() {
  const [tab, setTab] = React.useState('products');
  const [productModalOpen, setProductModalOpen] = React.useState(false);
  const [pName, setPName] = React.useState('');
  const [pCat, setPCat] = React.useState('Oziq-ovqat');
  const [pUnit, setPUnit] = React.useState('kg');
  const [pMin, setPMin] = React.useState('5');
  const [pQty, setPQty] = React.useState('0');
  const [pPrice, setPPrice] = React.useState('0');

  const [movOpen, setMovOpen] = React.useState(false);
  const [movType, setMovType] = React.useState<StockMovementType>('IN');
  const [movProductId, setMovProductId] = React.useState('');
  const [movQty, setMovQty] = React.useState('');
  const [movPrice, setMovPrice] = React.useState('');
  const [movSupplier, setMovSupplier] = React.useState('');
  const [movDest, setMovDest] = React.useState('Oshxona');
  const [movReason, setMovReason] = React.useState('');
  const [movDate, setMovDate] = React.useState(todayDateStr());
  const [movLinkExpense, setMovLinkExpense] = React.useState(true);
  const [movExpenseMethod, setMovExpenseMethod] = React.useState<PaymentMethod>('CASH');

  const [deleteTarget, setDeleteTarget] = React.useState<Product | null>(null);

  const products = useLiveQuery(() => db.products.filter((p) => !p.deletedAt).toArray(), []);
  const movements = useLiveQuery(
    () => db.stockMovements.filter((m) => !m.deletedAt).reverse().sortBy('date'),
    []
  );

  const productMap = React.useMemo(
    () => new Map((products || []).map((p) => [p.id, p])),
    [products]
  );
  const lowStockList = React.useMemo(
    () => (products || []).filter((p) => p.currentQuantity <= p.minQuantity),
    [products]
  );

  const openMovement = (type: StockMovementType, prod?: Product) => {
    setMovType(type);
    setMovProductId(prod?.id || products?.[0]?.id || '');
    setMovQty(type === 'ADJUSTMENT' && prod ? String(prod.currentQuantity) : '');
    setMovPrice(prod?.lastPrice ? String(prod.lastPrice) : '');
    setMovSupplier('');
    setMovDest('Oshxona');
    setMovReason(type === 'ADJUSTMENT' ? 'Inventarizatsiya' : '');
    setMovDate(todayDateStr());
    setMovLinkExpense(type === 'IN');
    setMovOpen(true);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createProduct({
        name: pName,
        category: pCat,
        unit: pUnit,
        minQuantity: Number(pMin),
        currentQuantity: Number(pQty),
        lastPrice: Number(pPrice),
        description: '',
      });
      toast.success("Mahsulot qo'shildi");
      setProductModalOpen(false);
      setPName('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await recordStockMovement({
        productId: movProductId,
        type: movType,
        quantity: Number(movQty),
        unitPrice: movPrice ? Number(movPrice) : undefined,
        supplier: movSupplier,
        destination: movDest,
        reason: movReason,
        date: movDate,
        linkToExpense: movType === 'IN' ? movLinkExpense : false,
        expenseMethod: movExpenseMethod,
      });
      toast.success('Sklad harakati saqlandi');
      if (res.lowStockTriggered) {
        toast.warning('Diqqat! Mahsulot qoldig‘i minimal darajadan kamaydi.');
      }
      setMovOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const columns = React.useMemo<ColumnDef<Product>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Mahsulot',
        cell: ({ row }) => (
          <div>
            <p className="font-semibold">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.category}</p>
          </div>
        ),
      },
      {
        accessorKey: 'currentQuantity',
        header: 'Joriy qoldiq',
        cell: ({ row }) => {
          const p = row.original;
          const isLow = p.currentQuantity <= p.minQuantity;
          return (
            <Badge variant={isLow ? 'destructive' : 'success'}>
              {p.currentQuantity} {p.unit}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'minQuantity',
        header: 'Min. chegara',
        cell: ({ row }) => `${row.original.minQuantity} ${row.original.unit}`,
      },
      {
        accessorKey: 'lastPrice',
        header: "Oxirgi narx",
        cell: ({ row }) => formatMoney(row.original.lastPrice),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => openMovement('IN', p)}>
                <ArrowDownCircle className="h-3.5 w-3.5 text-emerald-600" />
                Kirim
              </Button>
              <Button size="sm" variant="outline" onClick={() => openMovement('OUT', p)}>
                <ArrowUpCircle className="h-3.5 w-3.5 text-amber-600" />
                Chiqim
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="Inventarizatsiya"
                onClick={() => openMovement('ADJUSTMENT', p)}
              >
                <ClipboardCheck className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                title="O'chirish"
                onClick={() => setDeleteTarget(p)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          );
        },
      },
    ],
    []
  );

  const handleExport = () => {
    exportToExcel(
      (products || []).map((p) => ({
        Mahsulot: p.name,
        Kategoriya: p.category,
        "O'lchov": p.unit,
        Qoldiq: p.currentQuantity,
        'Min. qoldiq': p.minQuantity,
        'Oxirgi narx': p.lastPrice,
        Holat: p.currentQuantity <= p.minQuantity ? 'Kam qolgan' : 'Yetarli',
      })),
      `sklad-${todayDateStr()}`,
      'Sklad'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Sklad (Ombor)</h1>
          <p className="text-sm text-muted-foreground">
            Mahsulotlar qoldig'i, kirim/chiqim, inventarizatsiya va kassa/xarajatga bog'lash
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button variant="outline" onClick={() => openMovement('IN')}>
            <ArrowDownCircle className="h-4 w-4 text-emerald-600" />
            Kirim
          </Button>
          <Button variant="outline" onClick={() => openMovement('OUT')}>
            <ArrowUpCircle className="h-4 w-4 text-amber-600" />
            Chiqim
          </Button>
          <Button onClick={() => setProductModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Mahsulot qo'shish
          </Button>
        </div>
      </div>

      {lowStockList.length > 0 && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Minimal qoldiqdan kamaygan mahsulotlar ({lowStockList.length} ta):
              </p>
              <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                {lowStockList.map((p) => `${p.name} (${p.currentQuantity} ${p.unit})`).join(', ')}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="products">Mahsulotlar ({products?.length || 0})</TabsTrigger>
          <TabsTrigger value="movements">Harakatlar tarixi ({movements?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="products">
          <DataTable
            data={products || []}
            columns={columns}
            searchPlaceholder="Mahsulot nomi yoki kategoriya..."
          />
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Sana</th>
                    <th className="px-4 py-3">Mahsulot</th>
                    <th className="px-4 py-3">Amal</th>
                    <th className="px-4 py-3">Miqdor</th>
                    <th className="px-4 py-3">Summa</th>
                    <th className="px-4 py-3">Manba / Sabab</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(movements || []).map((m) => {
                    const p = productMap.get(m.productId);
                    return (
                      <tr key={m.id}>
                        <td className="px-4 py-3">{formatDate(m.date)}</td>
                        <td className="px-4 py-3 font-semibold">{p?.name || '—'}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              m.type === 'IN' ? 'success' : m.type === 'OUT' ? 'warning' : 'default'
                            }
                          >
                            {m.type === 'IN' ? 'Kirim' : m.type === 'OUT' ? 'Chiqim' : 'Inventarizatsiya'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {m.quantity} {p?.unit || ''}
                        </td>
                        <td className="px-4 py-3">
                          {m.totalPrice ? formatMoney(m.totalPrice) : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {m.supplier || m.destination || m.reason || '—'}
                          {m.linkToExpense && ' • Xarajatga bog‘langan'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Product Modal */}
      <Dialog open={productModalOpen} onOpenChange={setProductModalOpen} title="Yangi mahsulot">
        <form onSubmit={handleCreateProduct} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>Mahsulot nomi *</Label>
              <Input value={pName} onChange={(e) => setPName(e.target.value)} required placeholder="Guruch" />
            </div>
            <div className="space-y-1">
              <Label>Kategoriya</Label>
              <Input value={pCat} onChange={(e) => setPCat(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>O'lchov birligi</Label>
              <Select value={pUnit} onChange={(e) => setPUnit(e.target.value)}>
                <option value="kg">kg</option>
                <option value="litr">litr</option>
                <option value="dona">dona</option>
                <option value="pachka">pachka</option>
                <option value="quti">quti</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Minimal qoldiq</Label>
              <Input type="number" step="0.1" value={pMin} onChange={(e) => setPMin(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Boshlang'ich qoldiq</Label>
              <Input type="number" step="0.1" value={pQty} onChange={(e) => setPQty(e.target.value)} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Narxi (1 birlik uchun, so'm)</Label>
              <Input type="number" value={pPrice} onChange={(e) => setPPrice(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setProductModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      {/* Stock Movement Modal */}
      <Dialog
        open={movOpen}
        onOpenChange={setMovOpen}
        title={
          movType === 'IN'
            ? 'Skladga kirim'
            : movType === 'OUT'
              ? 'Skladdan chiqim'
              : 'Inventarizatsiya (Haqiqiy qoldiqni kiritish)'
        }
      >
        <form onSubmit={handleMovementSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label>Mahsulot *</Label>
            <Select value={movProductId} onChange={(e) => setMovProductId(e.target.value)} required>
              <option value="">Tanlang...</option>
              {(products || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (mavjud: {p.currentQuantity} {p.unit})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>{movType === 'ADJUSTMENT' ? 'Haqiqiy qoldiq *' : 'Miqdor *'}</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={movQty}
                onChange={(e) => setMovQty(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Sana *</Label>
              <Input type="date" required value={movDate} onChange={(e) => setMovDate(e.target.value)} />
            </div>
          </div>

          {movType === 'IN' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Birlik narxi (so'm)</Label>
                  <Input type="number" value={movPrice} onChange={(e) => setMovPrice(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Yetkazib beruvchi</Label>
                  <Input
                    value={movSupplier}
                    onChange={(e) => setMovSupplier(e.target.value)}
                    placeholder="Bozor / MChJ"
                  />
                </div>
              </div>

              <div className="rounded-xl border p-3 space-y-3">
                <div className="flex items-center gap-2.5">
                  <Switch checked={movLinkExpense} onCheckedChange={setMovLinkExpense} />
                  <Label>Xarajat va Kassaga avtomatik chiqim qilib yozish</Label>
                </div>
                {movLinkExpense && (
                  <div className="grid gap-3 sm:grid-cols-2 text-sm">
                    <Select
                      value={movExpenseMethod}
                      onChange={(e) => setMovExpenseMethod(e.target.value as PaymentMethod)}
                    >
                      <option value="CASH">Naqd</option>
                      <option value="CARD">Karta</option>
                      <option value="TRANSFER">O'tkazma</option>
                    </Select>
                    <div className="flex items-center font-bold text-destructive">
                      Jami: {formatMoney(Number(movQty || 0) * Number(movPrice || 0))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {movType === 'OUT' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Qayerga</Label>
                <Input value={movDest} onChange={(e) => setMovDest(e.target.value)} placeholder="Oshxona / Guruh" />
              </div>
              <div className="space-y-1">
                <Label>Sabab</Label>
                <Input value={movReason} onChange={(e) => setMovReason(e.target.value)} placeholder="Kunlik ovqat" />
              </div>
            </div>
          )}

          {movType === 'ADJUSTMENT' && (
            <div className="space-y-1">
              <Label>Inventarizatsiya izohi</Label>
              <Input value={movReason} onChange={(e) => setMovReason(e.target.value)} />
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMovOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Mahsulotni o'chirish"
        description={`${deleteTarget?.name} ro'yxatdan o'chiriladi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteProduct(deleteTarget.id);
          toast.success("Mahsulot o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
