import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  UtensilsCrossed,
  PackageMinus,
} from 'lucide-react';
import { db } from '@/db/dexie';
import {
  copyMenuFromPreviousWeek,
  deleteDish,
  MEAL_TYPES,
  MEAL_TYPE_LABELS,
  saveMenuItem,
  upsertDish,
} from '@/services/menu';
import { recordStockMovement } from '@/services/warehouse';
import { addDaysStr, formatDate, getMondayOfWeek, todayDateStr, UZ_WEEKDAYS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Dish, MealType, MenuItem, MenuProductLink } from '@/types';

export default function MenuPage() {
  const [tab, setTab] = React.useState('weekly');
  const [weekStart, setWeekStart] = React.useState(getMondayOfWeek());

  // Edit cell modal
  const [editingCell, setEditingCell] = React.useState<{
    dayOfWeek: number;
    mealType: MealType;
    existing?: MenuItem;
  } | null>(null);
  const [selectedDishId, setSelectedDishId] = React.useState('');
  const [dishName, setDishName] = React.useState('');
  const [ingredients, setIngredients] = React.useState('');
  const [allergens, setAllergens] = React.useState('');
  const [productLinks, setProductLinks] = React.useState<MenuProductLink[]>([]);
  const [linkProdId, setLinkProdId] = React.useState('');
  const [linkQtyPerChild, setLinkQtyPerChild] = React.useState('0.05');

  // Dish database modal
  const [dishModalOpen, setDishModalOpen] = React.useState(false);
  const [editingDish, setEditingDish] = React.useState<Dish | null>(null);
  const [dName, setDName] = React.useState('');
  const [dMealType, setDMealType] = React.useState<MealType>('BREAKFAST');
  const [dIngredients, setDIngredients] = React.useState('');
  const [dAllergens, setDAllergens] = React.useState('');
  const [dCalories, setDCalories] = React.useState('250');

  const menuItems = useLiveQuery(
    () => db.menuItems.filter((m) => !m.deletedAt && m.weekStartDate === weekStart).toArray(),
    [weekStart]
  );
  const dishes = useLiveQuery(() => db.dishes.filter((d) => !d.deletedAt).toArray(), []);
  const products = useLiveQuery(() => db.products.filter((p) => !p.deletedAt).toArray(), []);
  const activeChildrenCount = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').count(),
    []
  );

  const openCellEditor = (dayOfWeek: number, mealType: MealType) => {
    const existing = menuItems?.find((m) => m.dayOfWeek === dayOfWeek && m.mealType === mealType);
    setEditingCell({ dayOfWeek, mealType, existing });
    setSelectedDishId(existing?.dishId || '');
    setDishName(existing?.dishName || '');
    setIngredients(existing?.ingredients || '');
    setAllergens(existing?.allergens || '');
    setProductLinks(existing?.productLinks || []);
    setLinkProdId(products?.[0]?.id || '');
  };

  const handleDishSelect = (id: string) => {
    setSelectedDishId(id);
    const dish = dishes?.find((d) => d.id === id);
    if (dish) {
      setDishName(dish.name);
      setIngredients(dish.ingredients || '');
      setAllergens(dish.allergens || '');
    }
  };

  const handleAddProductLink = () => {
    const prod = products?.find((p) => p.id === linkProdId);
    if (!prod) return;
    const qty = Number(linkQtyPerChild || 0);
    if (qty <= 0) return;
    setProductLinks((prev) => [
      ...prev.filter((l) => l.productId !== prod.id),
      { productId: prod.id, productName: prod.name, quantityPerChild: qty, unit: prod.unit },
    ]);
  };

  const handleSaveCell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    try {
      await saveMenuItem({
        weekStartDate: weekStart,
        dayOfWeek: editingCell.dayOfWeek,
        mealType: editingCell.mealType,
        dishId: selectedDishId || null,
        dishName,
        ingredients,
        allergens,
        productLinks,
      });
      toast.success('Menyu saqlandi');
      setEditingCell(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleDeductStock = async () => {
    if (!editingCell?.existing?.productLinks?.length) return;
    const count = Math.max(1, activeChildrenCount || 1);
    try {
      for (const link of editingCell.existing.productLinks) {
        const totalQty = Number((link.quantityPerChild * count).toFixed(2));
        await recordStockMovement({
          productId: link.productId,
          type: 'OUT',
          quantity: totalQty,
          destination: 'Oshxona',
          reason: `Menyu: ${editingCell.existing.dishName} (${count} bola uchun)`,
          date: todayDateStr(),
          linkToExpense: false,
        });
      }
      toast.success(`Skladdan ${count} bola uchun mahsulot chiqim qilindi`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sklad chiqimida xatolik');
    }
  };

  const handleCopyPrevWeek = async () => {
    try {
      const count = await copyMenuFromPreviousWeek(weekStart);
      toast.success(`O'tgan haftadan ${count} ta taom nusxalandi`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await upsertDish({
        id: editingDish?.id,
        name: dName,
        mealType: dMealType,
        ingredients: dIngredients,
        allergens: dAllergens,
        calories: Number(dCalories || 0),
      });
      toast.success('Taom bazaga saqlandi');
      setDishModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Haftalik Menyu</h1>
          <p className="text-sm text-muted-foreground">
            Bolalar ovqatlanish jadvali, allergenlar, taomlar bazasi va sklad bilan bog'lash
          </p>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="weekly">Haftalik jadval</TabsTrigger>
          <TabsTrigger value="dishes">Taomlar bazasi ({dishes?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="weekly" className="space-y-4">
          <Card>
            <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setWeekStart(addDaysStr(weekStart, -7))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="px-3 text-sm font-bold">
                  {formatDate(weekStart)} — {formatDate(addDaysStr(weekStart, 5))}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setWeekStart(addDaysStr(weekStart, 7))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setWeekStart(getMondayOfWeek())}>
                  Joriy hafta
                </Button>
              </div>
              <Button variant="outline" onClick={handleCopyPrevWeek}>
                <Copy className="h-4 w-4" />
                O'tgan haftadan nusxa olish
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="border-b bg-muted/50">
                  <tr>
                    <th className="px-4 py-3 text-left w-36">Ovqat vaqti</th>
                    {UZ_WEEKDAYS.map((wd) => (
                      <th key={wd.day} className="px-3 py-3 text-left min-w-[165px]">
                        {wd.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {MEAL_TYPES.map((mealType) => (
                    <tr key={mealType}>
                      <td className="px-4 py-3 font-bold bg-muted/20 align-top">
                        {MEAL_TYPE_LABELS[mealType]}
                      </td>
                      {UZ_WEEKDAYS.map((wd) => {
                        const item = menuItems?.find(
                          (m) => m.dayOfWeek === wd.day && m.mealType === mealType
                        );
                        return (
                          <td
                            key={wd.day}
                            onClick={() => openCellEditor(wd.day, mealType)}
                            className="p-2.5 align-top cursor-pointer hover:bg-primary/5 transition-colors border-l"
                          >
                            {item ? (
                              <div className="space-y-1">
                                <p className="font-semibold text-foreground">{item.dishName}</p>
                                {item.ingredients && (
                                  <p className="text-xs text-muted-foreground line-clamp-2">
                                    {item.ingredients}
                                  </p>
                                )}
                                {item.allergens && (
                                  <Badge variant="warning" className="text-[10px]">
                                    Allergen: {item.allergens}
                                  </Badge>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground/70">+ Taom qo'shish</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dishes" className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() => {
                setEditingDish(null);
                setDName('');
                setDMealType('BREAKFAST');
                setDIngredients('');
                setDAllergens('');
                setDCalories('250');
                setDishModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Yangi taom qo'shish
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(dishes || []).map((d) => (
              <Card key={d.id}>
                <CardHeader className="pb-2 flex flex-row items-start justify-between">
                  <div>
                    <Badge variant="outline" className="mb-1.5">
                      {MEAL_TYPE_LABELS[d.mealType]}
                    </Badge>
                    <CardTitle className="text-base">{d.name}</CardTitle>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={async () => {
                      await deleteDish(d.id);
                      toast.success("Taom o'chirildi");
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-1">
                  <p>Tarkibi: {d.ingredients || '—'}</p>
                  {d.allergens && <p className="text-amber-600">Allergen: {d.allergens}</p>}
                  {d.calories ? <p>Kaloriya: {d.calories} kkal</p> : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Edit Cell Modal */}
      <Dialog
        open={Boolean(editingCell)}
        onOpenChange={(o) => !o && setEditingCell(null)}
        title={
          editingCell
            ? `${UZ_WEEKDAYS.find((w) => w.day === editingCell.dayOfWeek)?.label} — ${
                MEAL_TYPE_LABELS[editingCell.mealType]
              }`
            : ''
        }
      >
        <form onSubmit={handleSaveCell} className="space-y-4">
          <div className="space-y-1">
            <Label>Taomlar bazasidan tanlash (ixtiyoriy)</Label>
            <Select value={selectedDishId} onChange={(e) => handleDishSelect(e.target.value)}>
              <option value="">Qo'lda kiritish...</option>
              {(dishes || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({MEAL_TYPE_LABELS[d.mealType]})
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Taom nomi *</Label>
            <Input
              required
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="Masalan: Sutli guruch bo'tqasi"
            />
          </div>
          <div className="space-y-1">
            <Label>Tarkibi</Label>
            <Textarea
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              rows={2}
              placeholder="Guruch, sut, sariyog', shakar..."
            />
          </div>
          <div className="space-y-1">
            <Label>Allergenlar</Label>
            <Input
              value={allergens}
              onChange={(e) => setAllergens(e.target.value)}
              placeholder="Laktoza, yong'oq..."
            />
          </div>

          <div className="rounded-xl border p-3 space-y-2">
            <Label className="text-xs font-bold uppercase text-muted-foreground">
              Sklad mahsulotlari bilan bog'lash (ixtiyoriy)
            </Label>
            <div className="flex gap-2">
              <Select value={linkProdId} onChange={(e) => setLinkProdId(e.target.value)} className="h-9">
                <option value="">Mahsulot...</option>
                {(products || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                step="0.01"
                value={linkQtyPerChild}
                onChange={(e) => setLinkQtyPerChild(e.target.value)}
                placeholder="1 bolaga"
                className="w-24 h-9"
              />
              <Button type="button" size="sm" variant="outline" onClick={handleAddProductLink}>
                +
              </Button>
            </div>
            {productLinks.length > 0 && (
              <div className="space-y-1 pt-1">
                {productLinks.map((pl) => (
                  <div key={pl.productId} className="flex items-center justify-between text-xs bg-muted/50 px-2.5 py-1 rounded-lg">
                    <span>
                      {pl.productName}: {pl.quantityPerChild} {pl.unit} / bola
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setProductLinks((prev) => prev.filter((x) => x.productId !== pl.productId))
                      }
                      className="text-destructive"
                    >
                      Olib tashlash
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            {editingCell?.existing?.productLinks?.length ? (
              <Button type="button" variant="secondary" size="sm" onClick={handleDeductStock}>
                <PackageMinus className="h-4 w-4" />
                Skladdan chiqim ({activeChildrenCount || 0} bola)
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditingCell(null)}>
                Bekor qilish
              </Button>
              <Button type="submit">Saqlash</Button>
            </div>
          </div>
        </form>
      </Dialog>

      {/* Add Dish Modal */}
      <Dialog open={dishModalOpen} onOpenChange={setDishModalOpen} title="Taomlar bazasiga qo'shish">
        <form onSubmit={handleSaveDish} className="space-y-3.5">
          <div className="space-y-1">
            <Label>Taom nomi *</Label>
            <Input required value={dName} onChange={(e) => setDName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Ovqat vaqti</Label>
              <Select value={dMealType} onChange={(e) => setDMealType(e.target.value as MealType)}>
                {MEAL_TYPES.map((mt) => (
                  <option key={mt} value={mt}>
                    {MEAL_TYPE_LABELS[mt]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Kaloriya (kkal)</Label>
              <Input type="number" value={dCalories} onChange={(e) => setDCalories(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Tarkibi</Label>
            <Textarea value={dIngredients} onChange={(e) => setDIngredients(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Allergenlar</Label>
            <Input value={dAllergens} onChange={(e) => setDAllergens(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDishModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">
              <UtensilsCrossed className="h-4 w-4" />
              Saqlash
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
