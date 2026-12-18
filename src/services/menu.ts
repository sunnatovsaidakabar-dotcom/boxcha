import { db } from '@/db/dexie';
import { addDaysStr, createId, nowISO } from '@/lib/format';
import type { Dish, MealType, MenuItem, MenuProductLink } from '@/types';
import { logAudit } from './audit';

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: 'Nonushta',
  LUNCH: 'Tushlik',
  SNACK: 'Poldnik',
  DINNER: 'Kechki ovqat',
};

export const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'];

export async function upsertDish(input: {
  id?: string;
  name: string;
  mealType: MealType;
  ingredients?: string;
  allergens?: string;
  calories?: number;
}): Promise<Dish> {
  const now = nowISO();
  const dish: Dish = {
    id: input.id || createId(),
    name: input.name.trim(),
    mealType: input.mealType,
    ingredients: input.ingredients?.trim() || '',
    allergens: input.allergens?.trim() || '',
    calories: input.calories || 0,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.dishes.put(dish);
  return dish;
}

export async function deleteDish(id: string): Promise<void> {
  await db.dishes.update(id, { deletedAt: nowISO(), updatedAt: nowISO() });
}

export async function saveMenuItem(input: {
  weekStartDate: string;
  dayOfWeek: number;
  mealType: MealType;
  dishId?: string | null;
  dishName: string;
  ingredients?: string;
  allergens?: string;
  productLinks?: MenuProductLink[];
}): Promise<MenuItem> {
  if (!input.dishName.trim()) throw new Error('Taom nomi kiritilsin');

  const existing = await db.menuItems
    .where('[weekStartDate+dayOfWeek+mealType]')
    .equals([input.weekStartDate, input.dayOfWeek, input.mealType])
    .first();

  const now = nowISO();
  const record: MenuItem = {
    id: existing?.id || createId(),
    weekStartDate: input.weekStartDate,
    dayOfWeek: input.dayOfWeek,
    mealType: input.mealType,
    dishId: input.dishId ?? null,
    dishName: input.dishName.trim(),
    ingredients: input.ingredients?.trim() || '',
    allergens: input.allergens?.trim() || '',
    productLinks: input.productLinks || [],
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.menuItems.put(record);
  await logAudit({
    action: 'MENU_SAVE',
    entity: 'MenuItem',
    entityId: record.id,
    description: `Menyu saqlandi (${input.weekStartDate}, ${input.dayOfWeek}-kun, ${MEAL_TYPE_LABELS[input.mealType]}): ${record.dishName}`,
  });

  return record;
}

export async function copyMenuFromPreviousWeek(targetWeekStart: string): Promise<number> {
  const prevWeekStart = addDaysStr(targetWeekStart, -7);
  const prevItems = await db.menuItems
    .filter((m) => !m.deletedAt && m.weekStartDate === prevWeekStart)
    .toArray();

  if (prevItems.length === 0) {
    throw new Error("O'tgan hafta uchun saqlangan menyu topilmadi");
  }

  let copied = 0;
  for (const item of prevItems) {
    await saveMenuItem({
      weekStartDate: targetWeekStart,
      dayOfWeek: item.dayOfWeek,
      mealType: item.mealType,
      dishId: item.dishId,
      dishName: item.dishName,
      ingredients: item.ingredients,
      allergens: item.allergens,
      productLinks: item.productLinks,
    });
    copied += 1;
  }

  return copied;
}
