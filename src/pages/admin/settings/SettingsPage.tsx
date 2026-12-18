import * as React from 'react';
import { toast } from 'sonner';
import { Save, Upload, Plus, Trash2 } from 'lucide-react';
import { DEFAULT_SITE_SETTINGS, getSiteSettings, saveSiteSettings } from '@/services/settings';
import { saveCompressedMedia } from '@/lib/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MediaImage } from '@/components/shared/MediaImage';
import type { SiteSettingsData } from '@/types';

export default function SettingsPage() {
  const [tab, setTab] = React.useState('general');
  const [form, setForm] = React.useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    getSiteSettings().then(setForm);
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteSettings(form);
      toast.success("Barcha sayt sozlamalari saqlandi!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setSaving(false);
    }
  };

  const handleHeroImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const id = await saveCompressedMedia(file, 1000);
    setForm((prev) => ({ ...prev, heroImageId: id }));
    toast.success('Hero rasm yuklandi');
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Sayt Sozlamalari</h1>
          <p className="text-sm text-muted-foreground">
            Ochiq landing sahifalardagi matnlar, kontaktlar, dasturlar, FAQ va fikrlar
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" />
          {saving ? 'Saqlanmoqda...' : 'Barchasini saqlash'}
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="general">Umumiy va Aloqa</TabsTrigger>
          <TabsTrigger value="hero">Bosh sahifa (Hero & Fikrlar)</TabsTrigger>
          <TabsTrigger value="about">Haqimizda, Tartib & FAQ</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bog'cha rekvizitlari va manzil</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Bog'cha nomi *</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Shior</Label>
                <Input value={form.slogan} onChange={(e) => setForm({ ...form, slogan: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Asosiy telefon</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Qo'shimcha telefon</Label>
                <Input
                  value={form.phoneSecondary}
                  onChange={(e) => setForm({ ...form, phoneSecondary: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Ish vaqti</Label>
                <Input
                  value={form.workingHours}
                  onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Manzil</Label>
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Telegram username (ariza formasi uchun, @ siz)</Label>
                <Input
                  value={form.telegramUsername}
                  onChange={(e) => setForm({ ...form, telegramUsername: e.target.value })}
                  placeholder="leaderkids_admin"
                />
              </div>
              <div className="space-y-1">
                <Label>Tajriba yillari</Label>
                <Input
                  type="number"
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label>Instagram havola</Label>
                <Input
                  value={form.instagramUrl}
                  onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Xarita Embed URL (Google/Yandex/OSM iframe)</Label>
                <Input
                  value={form.mapEmbedUrl}
                  onChange={(e) => setForm({ ...form, mapEmbedUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Kenglik (Lat)</Label>
                <Input value={form.mapLat} onChange={(e) => setForm({ ...form, mapLat: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Uzunlik (Lng)</Label>
                <Input value={form.mapLng} onChange={(e) => setForm({ ...form, mapLng: e.target.value })} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="hero" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Hero bo'limi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <MediaImage
                  mediaId={form.heroImageId}
                  fallbackUrl={form.heroImageUrl}
                  alt="Hero"
                  className="h-28 w-44 rounded-2xl border"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-muted">
                  <Upload className="h-4 w-4" />
                  Hero rasm yuklash
                  <input type="file" accept="image/*" className="hidden" onChange={handleHeroImage} />
                </label>
              </div>
              <div className="space-y-1">
                <Label>Hero sarlavha</Label>
                <Input
                  value={form.heroTitle}
                  onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Hero tavsif</Label>
                <Textarea
                  value={form.heroSubtitle}
                  onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Ota-onalar fikrlari</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm({
                    ...form,
                    testimonials: [
                      ...form.testimonials,
                      { parentName: '', childGroup: '', text: '', rating: 5 },
                    ],
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Fikr qo'shish
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {form.testimonials.map((t, idx) => (
                <div key={idx} className="rounded-xl border p-3 space-y-2">
                  <div className="flex gap-2">
                    <Input
                      value={t.parentName}
                      placeholder="Ota-ona ismi"
                      onChange={(e) => {
                        const next = [...form.testimonials];
                        next[idx] = { ...t, parentName: e.target.value };
                        setForm({ ...form, testimonials: next });
                      }}
                    />
                    <Input
                      value={t.childGroup}
                      placeholder="Guruh"
                      onChange={(e) => {
                        const next = [...form.testimonials];
                        next[idx] = { ...t, childGroup: e.target.value };
                        setForm({ ...form, testimonials: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setForm({
                          ...form,
                          testimonials: form.testimonials.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <Textarea
                    value={t.text}
                    rows={2}
                    placeholder="Fikr matni..."
                    onChange={(e) => {
                      const next = [...form.testimonials];
                      next[idx] = { ...t, text: e.target.value };
                      setForm({ ...form, testimonials: next });
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="about" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bog'cha haqida va Qabul qoidalari</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Tarix</Label>
                <Textarea
                  value={form.history}
                  onChange={(e) => setForm({ ...form, history: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="space-y-1">
                <Label>Missiya</Label>
                <Textarea
                  value={form.mission}
                  onChange={(e) => setForm({ ...form, mission: e.target.value })}
                  rows={3}
                />
              </div>
              <div className="space-y-1">
                <Label>Qabul qoidalari</Label>
                <Textarea
                  value={form.admissionRules}
                  onChange={(e) => setForm({ ...form, admissionRules: e.target.value })}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Ko'p so'raladigan savollar (FAQ)</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setForm({ ...form, faqs: [...form.faqs, { question: '', answer: '' }] })
                }
              >
                <Plus className="h-4 w-4" />
                Savol qo'shish
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {form.faqs.map((f, idx) => (
                <div key={idx} className="rounded-xl border p-3 space-y-2">
                  <div className="flex gap-2">
                    <Input
                      value={f.question}
                      placeholder="Savol"
                      onChange={(e) => {
                        const next = [...form.faqs];
                        next[idx] = { ...f, question: e.target.value };
                        setForm({ ...form, faqs: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setForm({ ...form, faqs: form.faqs.filter((_, i) => i !== idx) })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <Textarea
                    value={f.answer}
                    placeholder="Javob"
                    rows={2}
                    onChange={(e) => {
                      const next = [...form.faqs];
                      next[idx] = { ...f, answer: e.target.value };
                      setForm({ ...form, faqs: next });
                    }}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </form>
  );
}
