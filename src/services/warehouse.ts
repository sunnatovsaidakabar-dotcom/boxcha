import { db } from '@/db/dexie';
import { productSchema, stockMovementSchema } from '@/db/validation';
import { createId, nowISO } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import type { PaymentMethod, Product, StockMovement, StockMovementType } from '@/types';
import { logAudit } from './audit';
import { ensureSystemDefaults, getTelegramConfig } from './settings';
import { sendTelegramMessage } from './telegram';

export async function createProduct(
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>
): Promise<Product> {
  const parsed = productSchema.parse(input);
  const now = nowISO();
  const product: Product = {
    id: createId(),
    ...parsed,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.products.add(product);
  await logAudit({
    action: 'CREATE',
    entity: 'Product',
    entityId: product.id,
    description: `Skladga mahsulot qo'shildi: ${product.name} (${product.unit})`,
  });
  return product;
}

export async function updateProduct(
  id: string,
  input: Partial<Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>
): Promise<void> {
  const existing = await db.products.get(id);
  if (!existing || existing.deletedAt) throw new Error('Mahsulot topilmadi');
  const merged = productSchema.parse({ ...existing, ...input });
  await db.products.update(id, { ...merged, updatedAt: nowISO() });
}

export async function softDeleteProduct(id: string): Promise<void> {
  const existing = await db.products.get(id);
  if (!existing || existing.deletedAt) return;
  const now = nowISO();
  await db.products.update(id, { deletedAt: now, updatedAt: now });
  await logAudit({
    action: 'DELETE',
    entity: 'Product',
    entityId: id,
    description: `Mahsulot o'chirildi: ${existing.name}`,
  });
}

export async function recordStockMovement(input: {
  productId: string;
  type: StockMovementType;
  quantity: number;
  unitPrice?: number;
  supplier?: string;
  destination?: string;
  reason?: string;
  date: string;
  linkToExpense: boolean;
  expenseMethod?: PaymentMethod;
}): Promise<{ movement: StockMovement; lowStockTriggered: boolean }> {
  await ensureSystemDefaults();
  const parsed = stockMovementSchema.parse(input);
  const product = await db.products.get(parsed.productId);
  if (!product || product.deletedAt) throw new Error('Mahsulot topilmadi');

  const session = useAuthStore.getState().user;
  const createdById = session?.id || 'system';
  const now = nowISO();

  let newQuantity = product.currentQuantity;
  if (parsed.type === 'IN') {
    newQuantity = Number((product.currentQuantity + parsed.quantity).toFixed(3));
  } else if (parsed.type === 'OUT') {
    if (parsed.quantity > product.currentQuantity) {
      throw new Error(
        `Skladda yetarli qoldiq yo'q! Mavjud: ${product.currentQuantity} ${product.unit}`
      );
    }
    newQuantity = Number((product.currentQuantity - parsed.quantity).toFixed(3));
  } else if (parsed.type === 'ADJUSTMENT') {
    // In ADJUSTMENT mode, `quantity` is the new physical counted stock
    newQuantity = Number(parsed.quantity.toFixed(3));
  }

  const totalPrice =
    parsed.type === 'IN' && parsed.unitPrice
      ? Math.round(parsed.unitPrice * parsed.quantity)
      : 0;

  const movement = await db.transaction(
    'rw',
    [db.products, db.stockMovements, db.expenses, db.expenseCategories, db.cashTransactions, db.auditLog],
    async () => {
      let expenseId: string | null = null;
      const movementId = createId();

      if (parsed.type === 'IN' && parsed.linkToExpense && totalPrice > 0) {
        const foodCat =
          (await db.expenseCategories.filter((c) => !c.deletedAt && c.name === 'Oziq-ovqat').first()) ||
          (await db.expenseCategories.filter((c) => !c.deletedAt).first());

        if (foodCat) {
          const method = parsed.expenseMethod || 'CASH';
          const cashTxId = createId();
          expenseId = createId();
          const desc = `Sklad xarid: ${product.name} (${parsed.quantity} ${product.unit})`;

          await db.cashTransactions.add({
            id: cashTxId,
            type: 'OUT',
            source: 'STOCK',
            amount: totalPrice,
            method,
            channel: method === 'CASH' ? 'CASH' : 'BANK',
            date: parsed.date,
            description: desc,
            referenceId: movementId,
            createdById,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          });

          await db.expenses.add({
            id: expenseId,
            categoryId: foodCat.id,
            title: desc,
            amount: totalPrice,
            date: parsed.date,
            method,
            notes: parsed.supplier ? `Yetkazib beruvchi: ${parsed.supplier}` : '',
            receiptImageId: null,
            cashTransactionId: cashTxId,
            createdById,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
          });
        }
      }

      const mov: StockMovement = {
        id: movementId,
        productId: product.id,
        type: parsed.type,
        quantity: parsed.quantity,
        unitPrice: parsed.unitPrice,
        totalPrice,
        supplier: parsed.supplier || '',
        destination: parsed.destination || '',
        reason: parsed.reason || '',
        date: parsed.date,
        linkToExpense: parsed.linkToExpense,
        expenseId,
        createdById,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await db.stockMovements.add(mov);

      await db.products.update(product.id, {
        currentQuantity: newQuantity,
        lastPrice: parsed.unitPrice && parsed.unitPrice > 0 ? parsed.unitPrice : product.lastPrice,
        updatedAt: now,
      });

      await logAudit({
        action: `STOCK_${parsed.type}`,
        entity: 'Product',
        entityId: product.id,
        description: `Sklad ${parsed.type}: ${product.name} (${parsed.quantity} ${product.unit}) -> qoldiq: ${newQuantity}`,
      });

      return mov;
    }
  );

  const lowStockTriggered = newQuantity <= product.minQuantity;
  if (lowStockTriggered) {
    const cfg = await getTelegramConfig();
    if (cfg.botToken && cfg.adminChatId && cfg.notifyLowStock) {
      sendTelegramMessage(
        cfg.adminChatId,
        `⚠️ <b>Sklad ogohlantirishi!</b>\nMahsulot: <b>${product.name}</b>\nJoriy qoldiq: <b>${newQuantity} ${product.unit}</b> (minimal: ${product.minQuantity} ${product.unit})`
      ).catch(() => {});
    }
  }

  return { movement, lowStockTriggered };
}
