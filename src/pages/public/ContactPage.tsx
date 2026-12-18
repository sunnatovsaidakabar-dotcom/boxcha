import * as React from 'react';
import { Helmet } from 'react-helmet-async';
import { MapPin, Phone, Clock, Send, Instagram, Copy, Check } from 'lucide-react';
import { toast } from 'sonner';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { formatPhoneHref } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export default function ContactPage() {
  const { data } = usePublicSiteData();
  const { settings } = data;
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('+998 ');
  const [msg, setMsg] = React.useState('');
  const [copied, setCopied] = React.useState(false);

  const tgUsername = settings.telegramUsername.replace(/^@/, '');
  const composed = `Assalomu alaykum! Ismim ${name || '...'}, telefon: ${phone}. Xabar: ${msg || '...'}`;
  const tgUrl = `https://t.me/${tgUsername}?text=${encodeURIComponent(composed)}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(composed);
    setCopied(true);
    toast.success('Xabar matni nusxalandi');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <Helmet>
        <title>{`Bog'lanish va manzil | ${settings.name}`}</title>
        <meta name="description" content={`${settings.name} manzili: ${settings.address}. Telefon: ${settings.phone}`} />
      </Helmet>

      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold">Bog'lanish va manzil</h1>
        <p className="text-muted-foreground">
          Savollaringiz bo'lsa qo'ng'iroq qiling yoki Telegram orqali murojaat qiling
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <Card className="rounded-3xl">
            <CardContent className="p-6 space-y-5">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Manzil</p>
                  <p className="font-bold">{settings.address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Telefonlar</p>
                  <p className="font-bold">{settings.phone}</p>
                  {settings.phoneSecondary && (
                    <p className="text-sm text-muted-foreground">{settings.phoneSecondary}</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Ish vaqti</p>
                  <p className="font-bold">{settings.workingHours}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <a href={formatPhoneHref(settings.phone)}>
                  <Button>
                    <Phone className="h-4 w-4" />
                    Qo'ng'iroq qilish
                  </Button>
                </a>
                {tgUsername && (
                  <a href={`https://t.me/${tgUsername}`} target="_blank" rel="noreferrer">
                    <Button variant="secondary">
                      <Send className="h-4 w-4" />
                      Telegramda yozish
                    </Button>
                  </a>
                )}
                {settings.instagramUrl && (
                  <a href={settings.instagramUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline">
                      <Instagram className="h-4 w-4 text-pink-500" />
                      Instagram
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-lg">Tezkor xabar tayyorlash</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Ismingiz</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ismingiz" />
                </div>
                <div className="space-y-1">
                  <Label>Telefon</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Xabar matni</Label>
                <Textarea
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  rows={3}
                  placeholder="Savolingizni yozing..."
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={tgUrl} target="_blank" rel="noreferrer">
                  <Button>
                    <Send className="h-4 w-4" />
                    Telegramga yuborish
                  </Button>
                </a>
                <Button type="button" variant="outline" onClick={handleCopy}>
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  Nusxa olish
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-3xl overflow-hidden min-h-[400px]">
          <iframe
            title="Bog'cha xaritasi"
            src={settings.mapEmbedUrl}
            className="h-full w-full min-h-[420px] border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </Card>
      </div>
    </div>
  );
}
