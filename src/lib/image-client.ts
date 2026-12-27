// Browser-side image compression for review uploads. Keeps payloads small so
// they fit comfortably within serverless request-size limits.

export const MAX_REVIEW_IMAGES = 3;
const MAX_DIMENSION = 1280;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Drawable = ImageBitmap | HTMLImageElement;

async function loadDrawable(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // fall through to <img> loading
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read that image file."));
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export async function compressImageFile(file: File): Promise<{ dataUrl: string; bytes: number }> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error("Only JPG, PNG or WebP images are supported.");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("That image is larger than 12 MB. Pick a smaller one.");
  }

  const drawable = await loadDrawable(file);
  const width = "naturalWidth" in drawable ? drawable.naturalWidth : drawable.width;
  const height = "naturalHeight" in drawable ? drawable.naturalHeight : drawable.height;
  if (!width || !height) throw new Error("Could not read that image file.");

  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process that image.");

  // White backdrop so transparent PNGs don't turn black when encoded as JPEG.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(drawable as CanvasImageSource, 0, 0, w, h);
  if ("close" in drawable && typeof drawable.close === "function") drawable.close();

  let quality = 0.82;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  // ~1.6M base64 chars ≈ 1.2 MB decoded, safely under the server's 1.5 MB cap.
  while (dataUrl.length > 1_600_000 && quality > 0.4) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  if (dataUrl.length > 1_600_000) {
    throw new Error("That image is too detailed to compress. Try a different photo.");
  }

  const base64Length = dataUrl.length - "data:image/jpeg;base64,".length;
  const bytes = Math.round((base64Length * 3) / 4);
  return { dataUrl, bytes };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
