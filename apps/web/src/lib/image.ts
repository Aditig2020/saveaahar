export const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Longest side after downscaling. Big enough to see the food, small enough for mobile data. */
export const MAX_PHOTO_SIDE = 1600;

export class PhotoError extends Error {
  constructor(public reason: "type" | "size" | "read") {
    super(reason);
  }
}

export function checkPhoto(file: Blob): void {
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(file.type)) throw new PhotoError("type");
}

/**
 * Validate a photo and shrink it in the browser before upload: anything larger than
 * MAX_PHOTO_SIDE or over 1.5 MB is redrawn on a canvas as WebP (JPEG as fallback).
 * The result must fit the 5 MB upload limit.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  checkPhoto(file);
  let out: Blob = file;
  const needsWork = file.size > 1.5 * 1024 * 1024;
  if (typeof createImageBitmap === "function" && typeof document !== "undefined") {
    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      if (file.size > MAX_PHOTO_BYTES) throw new PhotoError("read");
    }
    if (bitmap) {
      const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
      if (scale < 1 || needsWork) {
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
        const finalBlob =
          blob && blob.type === "image/webp" ? blob : await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
        if (finalBlob && finalBlob.size < file.size) out = finalBlob;
      }
      bitmap.close();
    }
  }
  if (out.size > MAX_PHOTO_BYTES) throw new PhotoError("size");
  return out;
}
