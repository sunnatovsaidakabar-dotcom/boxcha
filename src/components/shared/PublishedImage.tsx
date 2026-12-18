import { MediaImage } from './MediaImage';
import { cn } from '@/lib/utils';

interface PublishedImageProps {
  src?: string | null;
  mediaId?: string | null;
  alt: string;
  className?: string;
  fallbackInitials?: string;
}

export function PublishedImage({
  src,
  mediaId,
  alt,
  className,
  fallbackInitials,
}: PublishedImageProps) {
  if (mediaId) {
    return (
      <MediaImage
        mediaId={mediaId}
        alt={alt}
        className={className}
        fallbackInitials={fallbackInitials}
      />
    );
  }

  if (src && src.startsWith('idb:')) {
    return (
      <MediaImage
        mediaId={src.slice(4)}
        alt={alt}
        className={className}
        fallbackInitials={fallbackInitials}
      />
    );
  }

  if (src) {
    return <img src={src} alt={alt} loading="lazy" className={cn('object-cover', className)} />;
  }

  return (
    <div
      className={cn(
        'flex items-center justify-center bg-gradient-to-br from-sky-100 via-amber-50 to-emerald-100 text-sky-700 dark:from-sky-900/40 dark:to-emerald-900/40 dark:text-sky-200 font-extrabold select-none',
        className
      )}
    >
      {fallbackInitials || alt.slice(0, 2).toUpperCase()}
    </div>
  );
}
