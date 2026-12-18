import { db } from '@/db/dexie';
import { createId, formatDate, formatMoney, getMondayOfWeek, getMonthLabel, nowISO, todayDateStr, UZ_WEEKDAYS } from '@/lib/format';
import { getSiteSettings, getTelegramConfig } from './settings';
import { logAudit } from './audit';
import { useAuthStore } from '@/store/useAuthStore';
import { MEAL_TYPE_LABELS } from './menu';

export interface TelegramApiResult<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
}

export async function callTelegramApi<T = unknown>(
  botToken: string,
  method: string,
  body?: Record<string, unknown>
): Promise<TelegramApiResult<T>> {
  const token = botToken.trim();
  if (!token) {
    return { ok: false, description: 'Bot tokeni kiritilmagan' };
  }
  const url = `https://api.telegram.org/bot${token}/${method}`;
  try {
    let fetchOptions: RequestInit = { method: 'GET' };
    if (body) {
      // Use URLSearchParams (application/x-www-form-urlencoded) so Chrome does NOT send a CORS OPTIONS preflight,
      // because api.telegram.org rejects OPTIONS preflight with 501 Not Implemented.
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(body)) {
        if (v === undefined || v === null) continue;
        params.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
      fetchOptions = {
        method: 'POST',
        body: params,
      };
    }

    const res = await fetch(url, fetchOptions);
    const json = (await res.json()) as TelegramApiResult<T>;
    return json;
  } catch (err) {
    return {
      ok: false,
      description: err instanceof Error ? err.message : "Tarmoq xatoligi (Telegram API)",
    };
  }
}

export async function sendTelegramMessage(
  chatId: string,
  text: string,
  customToken?: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = await getTelegramConfig();
  const token = customToken ?? cfg.botToken;
  if (!token || !chatId) {
    return { ok: false, error: 'Token yoki Chat ID kiritilmagan' };
  }
  const res = await callTelegramApi(token, 'sendMessage', {
    chat_id: chatId.trim(),
    text,
    parse_mode: 'HTML',
  });
  return res.ok ? { ok: true } : { ok: false, error: res.description || 'Yuborilmadi' };
}

export async function testTelegramBot(botToken: string, adminChatId?: string): Promise<{
  ok: boolean;
  botUsername?: string;
  botName?: string;
  needsStart?: boolean;
  error?: string;
}> {
  const me = await callTelegramApi<{ username: string; first_name: string }>(botToken, 'getMe');
  if (!me.ok || !me.result) {
    return { ok: false, error: me.description || "Bot tokeni noto'g'ri" };
  }

  if (adminChatId && adminChatId.trim()) {
    const testMsg = await callTelegramApi(botToken, 'sendMessage', {
      chat_id: adminChatId.trim(),
      text: `✅ <b>Ulanish muvaffaqiyatli!</b>\nBot: @${me.result.username}\nSana: ${formatDate(new Date())}`,
      parse_mode: 'HTML',
    });
    if (!testMsg.ok) {
      const desc = testMsg.description || '';
      const needsStart =
        desc.toLowerCase().includes('chat not found') ||
        desc.toLowerCase().includes('initiate conversation') ||
        desc.toLowerCase().includes('blocked');
      return {
        ok: false,
        botUsername: me.result.username,
        botName: me.result.first_name,
        needsStart,
        error: needsStart
          ? `Bot topildi (@${me.result.username}), lekin avval Telegramda botga kirib /start bosing!`
          : `Bot topildi (@${me.result.username}), lekin chatga yuborilmadi: ${desc}`,
      };
    }
  }

  return {
    ok: true,
    botUsername: me.result.username,
    botName: me.result.first_name,
  };
}

export async function detectAdminChatIdFromBot(botToken: string): Promise<{
  ok: boolean;
  chatId?: string;
  username?: string;
  error?: string;
}> {
  const res = await callTelegramApi<
    Array<{
      update_id: number;
      message?: { chat: { id: number; username?: string; first_name?: string } };
    }>
  >(botToken, 'getUpdates', { limit: 10 });
  if (!res.ok || !res.result) {
    return { ok: false, error: res.description || 'Xatolik' };
  }
  const latest = [...res.result].reverse().find((u) => u.message?.chat?.id);
  if (!latest?.message?.chat?.id) {
    return {
      ok: false,
      error: "Botga hali hech kim /start yozmagan. Avval Telegramda botingizga /start yuboring!",
    };
  }
  return {
    ok: true,
    chatId: String(latest.message.chat.id),
    username: latest.message.chat.username,
  };
}

export async function notifyPaymentViaTelegram(params: {
  childId: string;
  receiptNumber: string;
  year: number;
  month: number;
  amount: number;
  method: string;
  paymentDate: string;
}): Promise<{ adminSent: boolean; parentSent: boolean; error?: string }> {
  const cfg = await getTelegramConfig();
  if (!cfg.botToken || !cfg.notifyPayment) {
    return { adminSent: false, parentSent: false };
  }

  const child = await db.children.get(params.childId);
  if (!child) return { adminSent: false, parentSent: false };
  const parent = await db.parents.get(child.parentId);
  const settings = await getSiteSettings();
  const childName = `${child.lastName} ${child.firstName}`;
  const parentChatId = child.telegramId || parent?.telegramChatId || '';

  const text = [
    `💳 <b>To'lov qabul qilindi — ${settings.name}</b>`,
    `Chek: <code>${params.receiptNumber}</code>`,
    `Bola: <b>${childName}</b>`,
    `Oy: ${getMonthLabel(params.year, params.month)}`,
    `Summa: <b>${formatMoney(params.amount)}</b>`,
    `Usul: ${params.method}`,
    `Sana: ${formatDate(params.paymentDate)}`,
  ].join('\n');

  let adminSent = false;
  let parentSent = false;
  let error: string | undefined;

  if (cfg.adminChatId) {
    const r = await sendTelegramMessage(cfg.adminChatId, text);
    adminSent = r.ok;
    if (!r.ok) error = r.error;
  }

  if (parentChatId) {
    const r = await sendTelegramMessage(parentChatId, text);
    parentSent = r.ok;
    if (!r.ok && !error) error = r.error;
  }

  return { adminSent, parentSent, error };
}

export async function sendDailyReportTelegram(): Promise<{ ok: boolean; error?: string }> {
  const cfg = await getTelegramConfig();
  if (!cfg.botToken || !cfg.adminChatId) {
    return { ok: false, error: 'Bot tokeni va Admin Chat ID kiritilmagan' };
  }

  const today = todayDateStr();
  const [children, attendance, cashTxs, products, settings] = await Promise.all([
    db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    db.attendance.filter((a) => !a.deletedAt && a.date === today).toArray(),
    db.cashTransactions.filter((t) => !t.deletedAt).toArray(),
    db.products.filter((p) => !p.deletedAt).toArray(),
    getSiteSettings(),
  ]);

  const present = attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
  const absent = attendance.filter((a) => a.status === 'ABSENT' || a.status === 'SICK' || a.status === 'EXCUSED').length;

  const todayIn = cashTxs
    .filter((t) => t.date === today && t.type === 'IN')
    .reduce((s, t) => s + t.amount, 0);
  const todayOut = cashTxs
    .filter((t) => t.date === today && t.type === 'OUT')
    .reduce((s, t) => s + t.amount, 0);

  const cashBal = cashTxs
    .filter((t) => t.channel === 'CASH')
    .reduce((s, t) => (t.type === 'IN' ? s + t.amount : s - t.amount), 0);
  const bankBal = cashTxs
    .filter((t) => t.channel === 'BANK')
    .reduce((s, t) => (t.type === 'IN' ? s + t.amount : s - t.amount), 0);

  const lowStock = products.filter((p) => p.currentQuantity <= p.minQuantity);

  const lines = [
    `📊 <b>Kunlik hisobot — ${settings.name}</b>`,
    `📅 Sana: ${formatDate(today)}`,
    ``,
    `👶 Jami faol bolalar: <b>${children.length}</b>`,
    `✅ Bugun kelganlar: <b>${present}</b> | Kelmaganlar: <b>${absent}</b>`,
    ``,
    `💰 Bugungi kirim: <b>${formatMoney(todayIn)}</b>`,
    `💸 Bugungi chiqim: <b>${formatMoney(todayOut)}</b>`,
    `🏦 Naqd kassa: <b>${formatMoney(cashBal)}</b>`,
    `💳 Bank/Karta: <b>${formatMoney(bankBal)}</b>`,
    `📌 Jami qoldiq: <b>${formatMoney(cashBal + bankBal)}</b>`,
  ];

  if (lowStock.length > 0) {
    lines.push('', `⚠️ Kam qolgan mahsulotlar (${lowStock.length} ta):`);
    lowStock.slice(0, 5).forEach((p) => {
      lines.push(`• ${p.name}: ${p.currentQuantity} ${p.unit} (min ${p.minQuantity})`);
    });
  }

  const res = await sendTelegramMessage(cfg.adminChatId, lines.join('\n'));
  if (res.ok) {
    await logAudit({
      action: 'TELEGRAM_REPORT',
      entity: 'Telegram',
      description: 'Kunlik hisobot Telegramga yuborildi',
    });
  }
  return res;
}

export async function sendTelegramBroadcast(params: {
  targetType: 'ALL' | 'GROUP' | 'DEBTORS';
  groupId?: string | null;
  title?: string;
  message: string;
}): Promise<{ sentCount: number; failedCount: number; skippedCount: number; errors: string[] }> {
  const cfg = await getTelegramConfig();
  if (!cfg.botToken) throw new Error('Telegram bot tokeni sozlanmagan');

  const [children, parents, charges] = await Promise.all([
    db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    db.parents.filter((p) => !p.deletedAt).toArray(),
    db.monthlyCharges.filter((m) => !m.deletedAt).toArray(),
  ]);

  const parentMap = new Map(parents.map((p) => [p.id, p]));
  const debtMap = new Map<string, number>();
  charges.forEach((ch) => {
    debtMap.set(ch.childId, (debtMap.get(ch.childId) || 0) + Math.max(0, ch.finalAmount - ch.paidAmount));
  });

  let targets = children;
  if (params.targetType === 'GROUP' && params.groupId) {
    targets = children.filter((c) => c.groupId === params.groupId);
  } else if (params.targetType === 'DEBTORS') {
    targets = children.filter((c) => (debtMap.get(c.id) || 0) > 0);
  }

  const seenChats = new Set<string>();
  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const errors: string[] = [];

  const fullText = params.title ? `📢 <b>${params.title}</b>\n\n${params.message}` : params.message;

  for (const child of targets) {
    const parent = parentMap.get(child.parentId);
    const chatId = (child.telegramId || parent?.telegramChatId || '').trim();
    if (!chatId) {
      skippedCount += 1;
      continue;
    }
    if (seenChats.has(chatId)) continue;
    seenChats.add(chatId);

    const res = await sendTelegramMessage(chatId, fullText, cfg.botToken);
    if (res.ok) {
      sentCount += 1;
    } else {
      failedCount += 1;
      errors.push(`${child.lastName} ${child.firstName}: ${res.error || 'Xatolik'}`);
    }
  }

  const session = useAuthStore.getState().user;
  const now = nowISO();
  await db.broadcasts.add({
    id: createId(),
    targetType: params.targetType,
    groupId: params.groupId ?? null,
    title: params.title || '',
    message: params.message,
    sentCount,
    failedCount,
    skippedCount,
    errors,
    sentById: session?.id || 'system',
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  await logAudit({
    action: 'TELEGRAM_BROADCAST',
    entity: 'BroadcastMessage',
    description: `E'lon yuborildi (${params.targetType}): ${sentCount} muvaffaqiyatli, ${skippedCount} IDsiz, ${failedCount} xato`,
  });

  return { sentCount, failedCount, skippedCount, errors };
}

export async function pollTelegramUpdatesAndLinkParents(): Promise<{
  processed: number;
  linked: number;
}> {
  const cfg = await getTelegramConfig();
  if (!cfg.botToken) throw new Error('Bot tokeni kiritilmagan');

  const offset = (cfg.lastUpdateOffset || 0) + 1;
  const res = await callTelegramApi<
    Array<{
      update_id: number;
      message?: {
        chat: { id: number; username?: string; first_name?: string };
        text?: string;
        contact?: { phone_number: string };
      };
    }>
  >(cfg.botToken, 'getUpdates', { offset, timeout: 1 });

  if (!res.ok || !res.result) {
    throw new Error(res.description || 'Updates olishda xatolik');
  }

  let maxUpdateId = cfg.lastUpdateOffset || 0;
  let linked = 0;

  const parents = await db.parents.filter((p) => !p.deletedAt).toArray();
  const children = await db.children.filter((c) => !c.deletedAt).toArray();

  for (const upd of res.result) {
    if (upd.update_id > maxUpdateId) maxUpdateId = upd.update_id;
    const msg = upd.message;
    if (!msg) continue;
    const chatId = String(msg.chat.id);
    const text = (msg.text || '').trim();

    if (text === '/start') {
      if (cfg.adminChatId && chatId === cfg.adminChatId.trim()) {
        await sendTelegramMessage(
          chatId,
          "👋 <b>Admin bot faol!</b>\nBuyruqlar: /stat, /kassa, /qarzdorlar, /davomat, /menyu",
          cfg.botToken
        );
      } else {
        await callTelegramApi(cfg.botToken, 'sendMessage', {
          chat_id: chatId,
          text: "Assalomu alaykum! Bog'cha tizimiga ulanish uchun telefon raqamingizni yuboring (masalan: +998901234567) yoki pastdagi tugmani bosing.",
          reply_markup: {
            keyboard: [
              [{ text: '📱 Telefon raqamni ulashish', request_contact: true }],
              [{ text: '🍽 Menyu' }, { text: '✅ Davomat' }, { text: '💳 Qarz' }],
            ],
            resize_keyboard: true,
          },
        });
      }
      continue;
    }

    // Admin commands
    if (cfg.adminChatId && chatId === cfg.adminChatId.trim() && text.startsWith('/')) {
      const cmd = text.split(' ')[0].toLowerCase();
      if (cmd === '/stat' || cmd === '/kassa' || cmd === '/davomat') {
        await sendDailyReportTelegram();
        continue;
      }
      if (cmd === '/qarzdorlar') {
        const charges = await db.monthlyCharges.filter((m) => !m.deletedAt).toArray();
        const debtByChild = new Map<string, number>();
        charges.forEach((ch) => {
          const rem = Math.max(0, ch.finalAmount - ch.paidAmount);
          if (rem > 0) debtByChild.set(ch.childId, (debtByChild.get(ch.childId) || 0) + rem);
        });
        const lines = Array.from(debtByChild.entries()).slice(0, 15).map(([cid, amt]) => {
          const ch = children.find((x) => x.id === cid);
          return `• ${ch ? `${ch.lastName} ${ch.firstName}` : 'Bola'}: <b>${formatMoney(amt)}</b>`;
        });
        await sendTelegramMessage(
          chatId,
          lines.length > 0
            ? `⚠️ <b>Qarzdorlar (${debtByChild.size} ta):</b>\n\n${lines.join('\n')}`
            : "✅ Qarzdorlar yo'q!",
          cfg.botToken
        );
        continue;
      }
      if (cmd === '/menyu') {
        const weekStart = getMondayOfWeek();
        const items = await db.menuItems
          .filter((m) => !m.deletedAt && m.weekStartDate === weekStart)
          .toArray();
        const lines = items.slice(0, 12).map((m) => {
          const wd = UZ_WEEKDAYS.find((w) => w.day === m.dayOfWeek)?.short || '';
          return `• <b>${wd}</b> (${MEAL_TYPE_LABELS[m.mealType]}): ${m.dishName}`;
        });
        await sendTelegramMessage(
          chatId,
          lines.length > 0 ? `🍽 <b>Haftalik menyu:</b>\n\n${lines.join('\n')}` : "Menyu hali kiritilmagan.",
          cfg.botToken
        );
        continue;
      }
      if (cmd === '/help') {
        await sendTelegramMessage(
          chatId,
          "📌 Admin buyruqlari:\n/stat — Kunlik hisobot\n/kassa — Kassa va hisobot\n/davomat — Bugungi davomat\n/qarzdorlar — Qarzdorlar ro'yxati\n/menyu — Haftalik menyu",
          cfg.botToken
        );
        continue;
      }
    }

    // Parent menu/attendance/debt quick replies
    if (text === '🍽 Menyu' || text === '/menyu') {
      const weekStart = getMondayOfWeek();
      const items = await db.menuItems
        .filter((m) => !m.deletedAt && m.weekStartDate === weekStart)
        .toArray();
      const lines = items.slice(0, 12).map((m) => {
        const wd = UZ_WEEKDAYS.find((w) => w.day === m.dayOfWeek)?.label || '';
        return `• <b>${wd}</b> (${MEAL_TYPE_LABELS[m.mealType]}): ${m.dishName}`;
      });
      await sendTelegramMessage(
        chatId,
        lines.length > 0 ? `🍽 <b>Haftalik menyu:</b>\n\n${lines.join('\n')}` : "Menyu hali kiritilmagan.",
        cfg.botToken
      );
      continue;
    }

    if (text === '✅ Davomat' || text === '💳 Qarz') {
      const linkedChildren = children.filter((c) => {
        const par = parents.find((p) => p.id === c.parentId);
        return c.telegramId === chatId || par?.telegramChatId === chatId;
      });
      if (linkedChildren.length === 0) {
        await sendTelegramMessage(chatId, "Avval telefon raqamingizni yuborib bog'laning.", cfg.botToken);
        continue;
      }
      if (text === '✅ Davomat') {
        const today = todayDateStr();
        const atts = await db.attendance.filter((a) => !a.deletedAt && a.date === today).toArray();
        const lines = linkedChildren.map((ch) => {
          const rec = atts.find((a) => a.childId === ch.id);
          return `• <b>${ch.lastName} ${ch.firstName}</b>: ${rec ? rec.status : 'Belgilanmagan'}`;
        });
        await sendTelegramMessage(chatId, `📅 <b>Bugungi davomat (${formatDate(today)}):</b>\n${lines.join('\n')}`, cfg.botToken);
      } else {
        const charges = await db.monthlyCharges.filter((m) => !m.deletedAt).toArray();
        const lines = linkedChildren.map((ch) => {
          const debt = charges
            .filter((m) => m.childId === ch.id)
            .reduce((s, m) => s + Math.max(0, m.finalAmount - m.paidAmount), 0);
          return `• <b>${ch.lastName} ${ch.firstName}</b>: ${formatMoney(debt)}`;
        });
        await sendTelegramMessage(chatId, `💳 <b>Joriy qarz holati:</b>\n${lines.join('\n')}`, cfg.botToken);
      }
      continue;
    }

    const rawPhone = msg.contact?.phone_number || text;
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length >= 9) {
      const tail9 = digits.slice(-9);
      const matchedParents = parents.filter((p) => {
        const phones = [p.fatherPhone, p.motherPhone, p.extraPhone].map((x) =>
          (x || '').replace(/\D/g, '')
        );
        return phones.some((ph) => ph.endsWith(tail9));
      });

      if (matchedParents.length > 0) {
        const now = nowISO();
        for (const p of matchedParents) {
          await db.parents.update(p.id, {
            telegramChatId: chatId,
            telegramUsername: msg.chat.username || '',
            updatedAt: now,
          });
          const pChildren = children.filter((c) => c.parentId === p.id);
          for (const ch of pChildren) {
            await db.children.update(ch.id, { telegramId: chatId, updatedAt: now });
          }
        }
        linked += matchedParents.length;
        await sendTelegramMessage(
          chatId,
          "✅ Telefon raqamingiz bazada topildi va Telegram hisobingiz bog'landi! Endi cheklar va xabarlar shu yerga keladi.",
          cfg.botToken
        );
      } else {
        await sendTelegramMessage(
          chatId,
          "❌ Bu raqam bazada topilmadi. Bog'cha ma'muriyatiga murojaat qiling.",
          cfg.botToken
        );
      }
    }
  }

  if (maxUpdateId > (cfg.lastUpdateOffset || 0)) {
    const { saveTelegramConfig } = await import('./settings');
    await saveTelegramConfig({ ...cfg, lastUpdateOffset: maxUpdateId });
  }

  return { processed: res.result.length, linked };
}
