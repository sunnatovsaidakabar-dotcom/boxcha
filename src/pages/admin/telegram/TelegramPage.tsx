import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import {
  Send,
  CheckCircle2,
  RefreshCw,
  FileBarChart2,
  Eye,
  EyeOff,
  Megaphone,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';
import { db } from '@/db/dexie';
import {
  DEFAULT_TELEGRAM_CONFIG,
  getSiteSettings,
  getTelegramConfig,
  saveSiteSettings,
  saveTelegramConfig,
} from '@/services/settings';
import {
  detectAdminChatIdFromBot,
  pollTelegramUpdatesAndLinkParents,
  sendDailyReportTelegram,
  sendTelegramBroadcast,
  sendTelegramMessage,
  testTelegramBot,
} from '@/services/telegram';
import { formatDateTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { TelegramConfig } from '@/types';

export default function TelegramPage() {
  const [tab, setTab] = React.useState('settings');
  const [cfg, setCfg] = React.useState<TelegramConfig>(DEFAULT_TELEGRAM_CONFIG);
  const [showToken, setShowToken] = React.useState(false);
  const [testing, setTesting] = React.useState(false);
  const [botInfo, setBotInfo] = React.useState<string | null>(null);
  const [botUsernameOnly, setBotUsernameOnly] = React.useState<string | null>(null);
  const [needsStartHelp, setNeedsStartHelp] = React.useState(false);
  const [sendingReport, setSendingReport] = React.useState(false);
  const [polling, setPolling] = React.useState(false);
  const [autoPoll, setAutoPoll] = React.useState(false);
  const [quickChatId, setQuickChatId] = React.useState('');
  const [quickText, setQuickText] = React.useState('');

  // Broadcast state
  const [targetType, setTargetType] = React.useState<'ALL' | 'GROUP' | 'DEBTORS'>('ALL');
  const [groupId, setGroupId] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [sendingBroadcast, setSendingBroadcast] = React.useState(false);

  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const children = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );
  const parents = useLiveQuery(() => db.parents.filter((p) => !p.deletedAt).toArray(), []);
  const broadcasts = useLiveQuery(
    () => db.broadcasts.filter((b) => !b.deletedAt).reverse().sortBy('createdAt'),
    []
  );

  React.useEffect(() => {
    getTelegramConfig().then((loaded) => {
      setCfg(loaded);
      setQuickChatId(loaded.adminChatId || '');
    });
  }, []);

  React.useEffect(() => {
    if (!autoPoll || !cfg.botToken) return;
    const timer = setInterval(() => {
      pollTelegramUpdatesAndLinkParents()
        .then((r) => {
          if (r.linked > 0) toast.success(`${r.linked} ta ota-ona Telegramga bog'landi!`);
        })
        .catch(() => {});
    }, 8000);
    return () => clearInterval(timer);
  }, [autoPoll, cfg.botToken]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveTelegramConfig(cfg);
    toast.success("Telegram sozlamalari faqat shu qurilmadagi IndexedDB'ga saqlandi");
  };

  const handleTest = async () => {
    if (!cfg.botToken.trim()) {
      toast.error('Avval Bot Tokenni kiriting');
      return;
    }
    setTesting(true);
    setNeedsStartHelp(false);
    try {
      await saveTelegramConfig(cfg);
      const res = await testTelegramBot(cfg.botToken, cfg.adminChatId);
      if (res.botUsername) {
        setBotUsernameOnly(res.botUsername);
        const site = await getSiteSettings();
        if (
          !site.telegramUsername ||
          site.telegramUsername === 'leaderkids_admin' ||
          site.telegramUsername === 'bolajon_admin' ||
          site.telegramUsername === 'quyoshchanuri_admin'
        ) {
          await saveSiteSettings({ ...site, telegramUsername: res.botUsername });
        }
      }
      if (res.ok) {
        setBotInfo(`@${res.botUsername} (${res.botName})`);
        setQuickChatId(cfg.adminChatId);
        toast.success(`Bot ulandi va saqlandi: @${res.botUsername}`);
      } else {
        setBotInfo(null);
        setNeedsStartHelp(Boolean(res.needsStart));
        toast.error(res.error || 'Ulanish muvaffaqiyatsiz');
      }
    } finally {
      setTesting(false);
    }
  };

  const handleDetectChatId = async () => {
    if (!cfg.botToken.trim()) {
      toast.error('Avval Bot Tokenni kiriting');
      return;
    }
    const res = await detectAdminChatIdFromBot(cfg.botToken);
    if (res.ok && res.chatId) {
      const nextCfg = { ...cfg, adminChatId: res.chatId };
      setCfg(nextCfg);
      setQuickChatId(res.chatId);
      await saveTelegramConfig(nextCfg);
      toast.success(`Chat ID topildi va saqlandi: ${res.chatId}`);
      setNeedsStartHelp(false);
    } else {
      toast.error(res.error || 'Chat ID topilmadi');
    }
  };

  const handleSendDailyReport = async () => {
    setSendingReport(true);
    try {
      const res = await sendDailyReportTelegram();
      if (res.ok) toast.success('Kunlik hisobot Telegramga yuborildi');
      else toast.error(res.error || 'Hisobot yuborilmadi');
    } finally {
      setSendingReport(false);
    }
  };

  const handlePollOnce = async () => {
    setPolling(true);
    try {
      const res = await pollTelegramUpdatesAndLinkParents();
      toast.info(`${res.processed} ta yangi xabar tekshirildi, ${res.linked} ta ota-ona bog'landi`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setPolling(false);
    }
  };

  const parentMap = React.useMemo(() => new Map((parents || []).map((p) => [p.id, p])), [parents]);

  const targetSummary = React.useMemo(() => {
    const list = (children || []).filter((c) =>
      targetType === 'GROUP' && groupId ? c.groupId === groupId : true
    );
    const withId: string[] = [];
    const withoutId: string[] = [];
    list.forEach((c) => {
      const p = parentMap.get(c.parentId);
      const chatId = c.telegramId || p?.telegramChatId;
      if (chatId) withId.push(`${c.lastName} ${c.firstName}`);
      else withoutId.push(`${c.lastName} ${c.firstName}`);
    });
    return { withId, withoutId };
  }, [children, parentMap, targetType, groupId]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSendingBroadcast(true);
    try {
      const res = await sendTelegramBroadcast({
        targetType,
        groupId: targetType === 'GROUP' ? groupId : null,
        title,
        message,
      });
      toast.success(
        `Yuborildi: ${res.sentCount} ta | ID yo'q: ${res.skippedCount} ta | Xato: ${res.failedCount} ta`
      );
      setTitle('');
      setMessage('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Telegram Bot Boshqaruvi</h1>
          <p className="text-sm text-muted-foreground">
            Bildirishnomalar, kunlik hisobot, ota-onalarga ommaviy e'lon va telefon orqali ulash
          </p>
        </div>
        <Button variant="secondary" disabled={sendingReport} onClick={handleSendDailyReport}>
          <FileBarChart2 className="h-4 w-4" />
          {sendingReport ? 'Yuborilmoqda...' : 'Kunlik hisobotni yuborish'}
        </Button>
      </div>

      <Card className="border-sky-200 bg-sky-50/60 dark:bg-sky-950/20">
        <CardContent className="p-4 flex gap-3 text-xs sm:text-sm text-sky-900 dark:text-sky-200">
          <ShieldAlert className="h-5 w-5 shrink-0 text-sky-600 mt-0.5" />
          <div>
            <p className="font-bold">Xavfsizlik eslatmasi (Frontend-only):</p>
            <p className="opacity-90 mt-0.5">
              Bot tokeni kodga, .env ga yoki build fayliga kiritilmaydi. Token va Chat ID faqat ushbu
              qurilmaning IndexedDB xotirasida saqlanadi va faqat admin paneldan Telegram Bot API ga
              yuboriladi. Ommaviy landing sahifadan Telegram API chaqirilmaydi.
            </p>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="settings">Sozlamalar va ulanish</TabsTrigger>
          <TabsTrigger value="broadcast">E'lon yuborish</TabsTrigger>
          <TabsTrigger value="history">Yuborilganlar tarixi ({broadcasts?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="space-y-4">
          <form onSubmit={handleSaveConfig} className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Bot ma'lumotlari</CardTitle>
                <CardDescription>@BotFather orqali olingan token va Admin Chat ID</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Bot Token</Label>
                  <div className="flex gap-2">
                    <Input
                      type={showToken ? 'text' : 'password'}
                      value={cfg.botToken}
                      onChange={(e) => setCfg({ ...cfg, botToken: e.target.value })}
                      placeholder="123456789:AA..."
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setShowToken(!showToken)}
                    >
                      {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Admin Chat ID</Label>
                    <button
                      type="button"
                      onClick={handleDetectChatId}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Botdan avtomatik aniqlash
                    </button>
                  </div>
                  <Input
                    value={cfg.adminChatId}
                    onChange={(e) => setCfg({ ...cfg, adminChatId: e.target.value })}
                    placeholder="Masalan: 123456789"
                  />
                </div>

                {botInfo && (
                  <div className="flex items-center gap-2 text-xs text-emerald-600 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    Faol bot: {botInfo}
                  </div>
                )}

                {needsStartHelp && botUsernameOnly && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs space-y-2">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Telegram qoidasiga ko'ra bot sizga birinchi bo'lib yoza olmaydi. Avval botga kirib{' '}
                      <code>/start</code> bosing:
                    </p>
                    <a
                      href={`https://t.me/${botUsernameOnly}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-white font-semibold hover:bg-sky-600"
                    >
                      <Send className="h-3.5 w-3.5" />@{botUsernameOnly} ga o'tish (/start)
                    </a>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={handleTest} disabled={testing}>
                    {testing ? 'Tekshirilmoqda...' : 'Saqlash va ulanishni tekshirish'}
                  </Button>
                  <Button type="submit">Saqlash</Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Bildirishnomalar va Ota-onalarni ulash</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Yangi to'lov cheki (adminga va ota-onaga)</Label>
                    <Switch
                      checked={cfg.notifyPayment}
                      onCheckedChange={(v) => setCfg({ ...cfg, notifyPayment: v })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Sklad kamayishi haqida ogohlantirish</Label>
                    <Switch
                      checked={cfg.notifyLowStock}
                      onCheckedChange={(v) => setCfg({ ...cfg, notifyLowStock: v })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Bola kelmaganda ota-onaga xabar</Label>
                    <Switch
                      checked={cfg.notifyAbsenceParent}
                      onCheckedChange={(v) => setCfg({ ...cfg, notifyAbsenceParent: v })}
                    />
                  </div>
                </div>

                <div className="border-t pt-4 space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Ota-ona botga <code>/start</code> bosib telefon raqamini yuborganda, ushbu tugma
                    orqali bazadagi telefon bilan avtomatik bog'lanadi:
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={handlePollOnce} disabled={polling}>
                      <RefreshCw className={`h-4 w-4 ${polling ? 'animate-spin' : ''}`} />
                      Bot xabarlarini tekshirish (/start, /stat)
                    </Button>
                    <div className="flex items-center gap-2">
                      <Switch checked={autoPoll} onCheckedChange={setAutoPoll} />
                      <span className="text-xs font-medium">Avto-tinglash (8s)</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Avto-tinglash yoqilganda bot Admin Chat ID dan kelgan <code>/stat</code>,{' '}
                    <code>/kassa</code>, <code>/qarzdorlar</code>, <code>/davomat</code>,{' '}
                    <code>/menyu</code> buyruqlariga va ota-onalarning <code>/start</code> xabarlariga
                    avtomatik javob beradi.
                  </p>
                </div>

                <div className="border-t pt-4 space-y-2.5">
                  <Label className="text-xs font-bold uppercase text-muted-foreground">
                    Tezkor sinov xabari yuborish
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      value={quickChatId}
                      onChange={(e) => setQuickChatId(e.target.value)}
                      placeholder="Chat ID (masalan: admin ID)"
                      className="w-40"
                    />
                    <Input
                      value={quickText}
                      onChange={(e) => setQuickText(e.target.value)}
                      placeholder="Xabar matni..."
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={async () => {
                        if (!cfg.botToken || !quickChatId || !quickText.trim()) {
                          toast.error('Token, Chat ID va xabar matnini kiriting');
                          return;
                        }
                        const r = await sendTelegramMessage(quickChatId, quickText, cfg.botToken);
                        if (r.ok) {
                          toast.success('Xabar yuborildi!');
                          setQuickText('');
                        } else {
                          toast.error(r.error || 'Yuborilmadi');
                        }
                      }}
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        <TabsContent value="broadcast">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Megaphone className="h-5 w-5 text-primary" />
                  Ota-onalarga e'lon yuborish
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleBroadcast} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Kimlarga yuboriladi</Label>
                      <Select
                        value={targetType}
                        onChange={(e) => setTargetType(e.target.value as 'ALL' | 'GROUP' | 'DEBTORS')}
                      >
                        <option value="ALL">Barcha ota-onalar</option>
                        <option value="GROUP">Tanlangan guruh</option>
                        <option value="DEBTORS">Qarzdorlar</option>
                      </Select>
                    </div>
                    {targetType === 'GROUP' && (
                      <div className="space-y-1">
                        <Label>Guruh</Label>
                        <Select value={groupId} onChange={(e) => setGroupId(e.target.value)} required>
                          <option value="">Guruhni tanlang...</option>
                          {(groups || []).map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <Label>Sarlavha (ixtiyoriy)</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Masalan: Ertaga bayram tadbiri!"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label>Xabar matni *</Label>
                    <Textarea
                      required
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Hurmatli ota-onalar..."
                    />
                  </div>

                  <Button type="submit" disabled={sendingBroadcast}>
                    <Send className="h-4 w-4" />
                    {sendingBroadcast ? 'Yuborilmoqda...' : "E'lonni yuborish"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Qabul qiluvchilar holati</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span>Telegram ID mavjud:</span>
                  <Badge variant="success">{targetSummary.withId.length} ta</Badge>
                </div>
                <div className="flex justify-between">
                  <span>Telegram ID yo'q:</span>
                  <Badge variant="warning">{targetSummary.withoutId.length} ta</Badge>
                </div>
                {targetSummary.withoutId.length > 0 && (
                  <div className="rounded-xl bg-muted/60 p-3 text-xs space-y-1 max-h-56 overflow-y-auto">
                    <p className="font-semibold flex items-center gap-1 text-amber-600">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Telegram ID'si kiritilmaganlar:
                    </p>
                    <p className="text-muted-foreground">{targetSummary.withoutId.join(', ')}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Sana</th>
                    <th className="px-4 py-3">Maqsad</th>
                    <th className="px-4 py-3">Xabar</th>
                    <th className="px-4 py-3">Natija</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(broadcasts || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-muted-foreground">
                        Yuborilgan e'lonlar hali yo'q
                      </td>
                    </tr>
                  ) : (
                    (broadcasts || []).map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 whitespace-nowrap text-xs">
                          {formatDateTime(b.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline">{b.targetType}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          {b.title && <p className="font-bold">{b.title}</p>}
                          <p className="text-xs text-muted-foreground line-clamp-2">{b.message}</p>
                        </td>
                        <td className="px-4 py-3 text-xs space-y-1">
                          <Badge variant="success">Yuborildi: {b.sentCount}</Badge>{' '}
                          {b.skippedCount > 0 && <Badge variant="warning">IDsiz: {b.skippedCount}</Badge>}{' '}
                          {b.failedCount > 0 && <Badge variant="destructive">Xato: {b.failedCount}</Badge>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
