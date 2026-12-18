import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus, Trash2, Upload, Eye, EyeOff } from 'lucide-react';
import { db } from '@/db/dexie';
import { saveCompressedMedia } from '@/lib/image';
import { createId, nowISO } from '@/lib/format';
import { logAudit } from '@/services/audit';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { MediaImage } from '@/components/shared/MediaImage';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { GalleryImage } from '@/types';

const GALLERY_CATEGORIES = [
  "Mashg'ulotlar",
  'Bayramlar',
  'Ovqatlanish',
  'Hovli',
  'Xonalar',
  'Sport',
];

export default function AdminGalleryPage() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState("Mashg'ulotlar");
  const [description, setDescription] = React.useState('');
  const [imageId, setImageId] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [catFilter, setCatFilter] = React.useState('ALL');
  const [deleteTarget, setDeleteTarget] = React.useState<GalleryImage | null>(null);

  const images = useLiveQuery(
    () => db.galleryImages.filter((g) => !g.deletedAt).sortBy('sortOrder'),
    []
  );

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const id = await saveCompressedMedia(file, 800);
      setImageId(id);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
      toast.success('Rasm siqildi va tayyorlandi');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageId) {
      toast.error('Rasm yuklang');
      return;
    }
    const now = nowISO();
    const item: GalleryImage = {
      id: createId(),
      title: title.trim() || 'Bog‘cha surati',
      category,
      imageId,
      fallbackUrl: null,
      description: description.trim(),
      sortOrder: (images?.length || 0) + 1,
      isVisible: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await db.galleryImages.add(item);
    await logAudit({
      action: 'GALLERY_ADD',
      entity: 'GalleryImage',
      entityId: item.id,
      description: `Galereyaga rasm qo'shildi: ${item.title} (${item.category})`,
    });
    toast.success("Rasm galereyaga qo'shildi");
    setModalOpen(false);
    setTitle('');
    setDescription('');
    setImageId(null);
  };

  const toggleVisibility = async (img: GalleryImage) => {
    await db.galleryImages.update(img.id, { isVisible: !img.isVisible, updatedAt: nowISO() });
  };

  const filtered = (images || []).filter((i) =>
    catFilter === 'ALL' ? true : i.category === catFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Galereya Boshqaruvi</h1>
          <p className="text-sm text-muted-foreground">
            Ochiq sayt galereyasidagi suratlar (yuklashda avtomatik ~800px ga kichraytiriladi)
          </p>
        </div>
        <div className="flex gap-2">
          <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-44">
            <option value="ALL">Barcha kategoriyalar</option>
            {GALLERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Rasm qo'shish
          </Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Galereyada suratlar yo'q"
          description="Birinchi suratni yuklang — u ochiq saytdagi Galereya sahifasida ko'rinadi."
          action={<Button onClick={() => setModalOpen(true)}>Rasm yuklash</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((img) => (
            <Card key={img.id} className="overflow-hidden">
              <div className="relative">
                <MediaImage
                  mediaId={img.imageId}
                  fallbackUrl={img.fallbackUrl}
                  alt={img.title}
                  className="h-48 w-full"
                />
                <Badge className="absolute top-2 left-2" variant="secondary">
                  {img.category}
                </Badge>
              </div>
              <CardContent className="p-3.5 space-y-2">
                <p className="font-bold text-sm truncate">{img.title}</p>
                {img.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{img.description}</p>
                )}
                <div className="flex items-center justify-between pt-2 border-t">
                  <Button size="sm" variant="ghost" onClick={() => toggleVisibility(img)}>
                    {img.isVisible ? (
                      <>
                        <Eye className="h-3.5 w-3.5 text-emerald-600" /> Saytda
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5 text-muted-foreground" /> Yashirin
                      </>
                    )}
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(img)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen} title="Galereyaga rasm qo'shish">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Label>Rasm fayli *</Label>
            {imageId && <MediaImage mediaId={imageId} alt="Preview" className="h-40 w-full rounded-xl" />}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-sm font-semibold hover:bg-muted/40">
              <Upload className="h-4 w-4" />
              {uploading ? 'Siqilmoqda...' : 'Rasm tanlash (JPEG/PNG/WEBP)'}
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadFile} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Sarlavha *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Kategoriya</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {GALLERY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Izoh (ixtiyoriy)</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Rasmni o'chirish"
        description={`"${deleteTarget?.title}" galereyadan o'chiriladi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await db.galleryImages.update(deleteTarget.id, { deletedAt: nowISO(), updatedAt: nowISO() });
          toast.success("Rasm o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
