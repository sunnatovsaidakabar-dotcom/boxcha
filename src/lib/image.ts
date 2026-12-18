import { db } from '@/db/dexie';
import { createId, nowISO } from './format';

export interface CompressedImageResult {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
}

export async function compressImage(
  file: File | Blob,
  maxDimension = 800,
  quality = 0.82
): Promise<CompressedImageResult> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"));
      el.src = bitmapUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas konteksti topilmadi');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const targetMime = 'image/webp';
    let blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), targetMime, quality)
    );

    if (!blob) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', quality)
      );
    }
    if (!blob) {
      throw new Error("Rasmni siqib bo'lmadi");
    }

    return {
      blob,
      mimeType: blob.type || 'image/webp',
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function saveCompressedMedia(file: File, maxDimension = 800): Promise<string> {
  const compressed = await compressImage(file, maxDimension);
  const id = createId();
  await db.mediaBlobs.put({
    id,
    blob: compressed.blob,
    mimeType: compressed.mimeType,
    fileName: file.name || `image-${id}.webp`,
    width: compressed.width,
    height: compressed.height,
    createdAt: nowISO(),
  });
  return id;
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Blobni o'qishda xatolik"));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}
