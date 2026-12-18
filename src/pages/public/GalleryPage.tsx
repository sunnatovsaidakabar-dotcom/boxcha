import * as React from 'react';
import { Helmet } from 'react-helmet-async';
import { ChevronLeft, ChevronRight, X, Images } from 'lucide-react';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PublishedImage } from '@/components/shared/PublishedImage';
import { EmptyState } from '@/components/shared/EmptyState';

export default function GalleryPage() {
  const { data } = usePublicSiteData();
  const { settings, gallery } = data;
  const [selectedCategory, setSelectedCategory] = React.useState('ALL');
  const [lightboxIdx, setLightboxIdx] = React.useState<number | null>(null);

  const categories = React.useMemo(() => {
    const set = new Set(gallery.map((g) => g.category));
    return ['ALL', ...Array.from(set)];
  }, [gallery]);

  const filtered = React.useMemo(
    () =>
      selectedCategory === 'ALL'
        ? gallery
        : gallery.filter((g) => g.category === selectedCategory),
    [gallery, selectedCategory]
  );

  React.useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight')
        setLightboxIdx((i) => (i !== null ? (i + 1) % filtered.length : null));
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) => (i !== null ? (i - 1 + filtered.length) % filtered.length : null));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filtered.length]);

  const activePhoto = lightboxIdx !== null ? filtered[lightboxIdx] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <Helmet>
        <title>{`Galereya | ${settings.name}`}</title>
        <meta name="description" content={`${settings.name} bog'chasidan foto lavhalar va mashg'ulotlar`} />
      </Helmet>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold">Foto Galereya</h1>
          <p className="text-muted-foreground">
            Mashg'ulotlar, bayramlar, ovqatlanish va hovli o'yinlaridan lahzalar
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={selectedCategory === cat ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat === 'ALL' ? 'Barchasi' : cat}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Hozircha galereya bo'sh"
          description="Admin paneldagi Galereya bo'limidan suratlar qo'shilganda bu yerda ko'rinadi."
          icon={<Images className="h-6 w-6" />}
        />
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              onClick={() => setLightboxIdx(idx)}
              className="break-inside-avoid group relative overflow-hidden rounded-3xl border bg-card cursor-pointer shadow-sm hover:shadow-xl transition-all"
            >
              <PublishedImage
                src={item.imagePath}
                alt={item.title}
                className="w-full h-auto max-h-96 object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">{item.title}</h3>
                  <Badge variant="secondary">{item.category}</Badge>
                </div>
                {item.description && (
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {activePhoto && lightboxIdx !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setLightboxIdx((lightboxIdx - 1 + filtered.length) % filtered.length)
                }
                className="absolute left-4 rounded-full bg-white/15 p-3 text-white hover:bg-white/25"
                aria-label="Oldingi"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxIdx((lightboxIdx + 1) % filtered.length)}
                className="absolute right-4 rounded-full bg-white/15 p-3 text-white hover:bg-white/25"
                aria-label="Keyingi"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div className="max-w-4xl w-full flex flex-col items-center gap-3">
            <PublishedImage
              src={activePhoto.imagePath}
              alt={activePhoto.title}
              className="max-h-[80vh] w-auto rounded-2xl object-contain"
            />
            <div className="text-center text-white">
              <p className="font-bold">{activePhoto.title}</p>
              <p className="text-xs text-white/70">
                {activePhoto.category} • {lightboxIdx + 1} / {filtered.length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
