import * as React from 'react';
import { db } from '@/db/dexie';
import { cn } from '@/lib/utils';

interface MediaImageProps {
  mediaId?: string | null;
  fallbackUrl?: string | null;
  alt: string;
  className?: string;
  fallbackInitials?: string;
  loading?: 'lazy' | 'eager';
}

export function MediaImage({
  mediaId,
  fallbackUrl,
  alt,
  className,
  fallbackInitials,
  loading = 'lazy',
}: MediaImageProps) {
  const [objectUrl, setObjectUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    let currentUrl: string | null = null;

    async function load() {
      if (!mediaId) {
        setObjectUrl(null);
        return;
      }
      const record = await db.mediaBlobs.get(mediaId);
      if (!active) return;
      if (record?.blob) {
        currentUrl = URL.createObjectURL(record.blob);
        setObjectUrl(currentUrl);
      } else {
        setObjectUrl(null);
      }
    }

    load();
    return () => {
      active = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [mediaId]);

  const src = objectUrl || fallbackUrl || '';

  if (!src) {
    return (
      <div
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-sky-100 to-amber-100 text-sky-700 dark:from-sky-900/40 dark:to-amber-900/30 dark:text-sky-200 font-bold select-none',
          className
        )}
      >
        {fallbackInitials || alt.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return <img src={src} alt={alt} loading={loading} className={cn('object-cover', className)} />;
}
