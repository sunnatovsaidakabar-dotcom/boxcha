import * as React from 'react';
import { toast } from 'sonner';
import {
  Download,
  Upload,
  Globe,
  FileJson,
  Sparkles,
  Trash2,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  clearAllOperationalData,
  exportFullBackupJson,
  importFullBackupJson,
  loadDemoKindergartenData,
} from '@/services/backup';
import { downloadPublishSingleJson, downloadPublishZip } from '@/services/publish';
import { requestPersistentStorage } from '@/db/dexie';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

export default function BackupPage() {
  const [persisted, setPersisted] = React.useState<boolean | null>(null);
  const [storageUsage, setStorageUsage] = React.useState<string>('');
  const [busy, setBusy] = React.useState(false);
  const [clearDialogOpen, setClearDialogOpen] = React.useState(false);
  const [demoDialogOpen, setDemoDialogOpen] = React.useState(false);

  React.useEffect(() => {
    if (navigator.storage?.persisted) {
      navigator.storage.persisted().then(setPersisted);
    }
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => {
        const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
        const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        setStorageUsage(`${usedMb} MB / ~${quotaMb} MB`);
      });
    }
  }, []);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await importFullBackupJson(file);
      toast.success(`Zaxira tiklandi: ${res.records} ta yozuv va ${res.media} ta rasm!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Zaxira fayli yaroqsiz');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Zaxira nusxa va Saytga chiqarish (Publish)</h1>
        <p className="text-sm text-muted-foreground">
          IndexedDB zaxira eksport/import, ochiq sayt uchun ma'lumotlarni eksport qilish va demo ma'lumotlar
        </p>
      </div>

      {/* Storage Status */}
      <Card>
        <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <HardDrive className="h-5 w-5 text-primary" />
            <div className="text-sm">
              <p className="font-bold">Brauzer IndexedDB holati</p>
              <p className="text-xs text-muted-foreground">
                Band qilingan hajm: {storageUsage || 'Hisoblanmoqda...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {persisted ? (
              <Badge variant="success">
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Doimiy saqlash (Persist) yoqilgan
              </Badge>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const ok = await requestPersistentStorage();
                  setPersisted(ok);
                  toast[ok ? 'success' : 'info'](
                    ok ? 'Doimiy saqlash ruxsati berildi' : 'Brauzer standart saqlash rejimida'
                  );
                }}
              >
                Doimiy saqlashni so'rash
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Full Backup Export / Import */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-emerald-600" />
              To'liq Zaxira Nusxa (Eksport / Import)
            </CardTitle>
            <CardDescription>
              Barcha bolalar, to'lovlar, kassa, davomat, sozlamalar va rasmlarni bitta .json faylga saqlash
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await exportFullBackupJson();
                    toast.success('Zaxira nusxa yuklab olindi');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Download className="h-4 w-4" />
                Zaxira nusxani yuklab olish (.json)
              </Button>

              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-4 text-sm font-semibold shadow-sm hover:bg-muted">
                <Upload className="h-4 w-4" />
                Fayldan tiklash (.json)
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImport}
                  disabled={busy}
                />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              Eslatma: Fayldan tiklash joriy brauzerdagi ma'lumotlarni tanlangan zaxira fayli bilan almashtiradi.
            </p>
          </CardContent>
        </Card>

        {/* Publish */}
        <Card className="border-sky-200 dark:border-sky-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-sky-600" />
              Saytga chiqarish (Publish)
            </CardTitle>
            <CardDescription>
              Ochiq landing sahifalar (sozlamalar, xodimlar, galereya, menyu) boshqa foydalanuvchilarda
              ham ko'rinishi uchun fayl eksport qiling
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="default"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await downloadPublishZip();
                    toast.success('Publish ZIP yuklab olindi! Arxivni public/ papkasiga oching.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Globe className="h-4 w-4" />
                ZIP yuklab olish (site-data.json + images/)
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await downloadPublishSingleJson();
                    toast.success('site-data.json yuklab olindi! Uni public/site-data.json ga joylang.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <FileJson className="h-4 w-4" />
                Bitta site-data.json yuklash
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Deploy qilishdan oldin yuklab olingan <code>site-data.json</code> (va <code>images/</code>{' '}
              papkani) loyihaning <code>public/</code> papkasiga joylashtiring. Shunda saytga kirgan har bir
              tashrifchi kontentni ko'ra oladi.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Demo Data & Clear Data */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Demo ma'lumot yuklash
            </CardTitle>
            <CardDescription>
              Tizimni tez sinash uchun 20 ta bola, 6 ta guruh, 20 ta xodim, to'lovlar, xarajatlar,
              sklad, menyu, mashg'ulotlar va galereya ma'lumotlarini yaratish
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="secondary" onClick={() => setDemoDialogOpen(true)}>
              <Sparkles className="h-4 w-4" />
              Demo ma'lumot yuklash
            </Button>
            <p className="text-xs text-muted-foreground">
              Shuningdek demo rollar uchun <code>buxgalter</code> va <code>tarbiyachi</code> (parol:{' '}
              <code>123456</code>) hisoblari yaratiladi.
            </p>
          </CardContent>
        </Card>

        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Ma'lumotlarni tozalash
            </CardTitle>
            <CardDescription>
              Barcha bolalar, to'lovlar, kassa va boshqa yozuvlarni tozalab, tizimni noldan boshlash
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setClearDialogOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Barcha ma'lumotlarni tozalash
            </Button>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={demoDialogOpen}
        onOpenChange={setDemoDialogOpen}
        variant="default"
        confirmText="Ha, demo yuklash"
        title="Demo ma'lumotlarni yuklash"
        description="Bazaga 20 ta bola, 6 ta guruh, 20 ta xodim, to'lovlar, xarajatlar, davomat, menyu, sklad, darslar va galereya qo'shiladi."
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            const res = await loadDemoKindergartenData();
            toast.success(
              `Demo ma'lumotlar yuklandi: ${res.childrenCount} bola, ${res.groupsCount} guruh, ${res.employeesCount} xodim`
            );
            setDemoDialogOpen(false);
          } finally {
            setBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={clearDialogOpen}
        onOpenChange={setClearDialogOpen}
        title="Barcha ma'lumotlarni o'chirish"
        description="Diqqat! Joriy brauzerdagi barcha ma'lumotlar o'chiriladi (faqat sizning joriy login hisobingiz saqlanadi). Oldin zaxira nusxa olganingizga ishonch hosil qiling!"
        confirmText="Ha, barchasini tozalash"
        loading={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            await clearAllOperationalData();
            toast.success('Barcha operatsion ma’lumotlar tozalandi');
            setClearDialogOpen(false);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
