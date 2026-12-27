// Server-side validation for review photo uploads (stored in Postgres as BYTEA).

export const MAX_REVIEW_IMAGES = 3;
export const MAX_IMAGE_BYTES = Math.floor(1.5 * 1024 * 1024); // 1.5 MB decoded
export const MAX_TOTAL_IMAGE_BYTES = Math.floor(2.5 * 1024 * 1024); // keeps request body under serverless limits

const DATA_URL_RE = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;

export type ParsedImage = { mime: "image/jpeg" | "image/png" | "image/webp"; data: Buffer };

function sniffMime(buf: Buffer): ParsedImage["mime"] | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function parseReviewImages(
  input: unknown
): { images: ParsedImage[] } | { error: string } {
  if (input === undefined || input === null) return { images: [] };
  if (!Array.isArray(input)) return { error: "Images must be a list." };
  if (input.length > MAX_REVIEW_IMAGES) {
    return { error: `You can upload up to ${MAX_REVIEW_IMAGES} photos per review.` };
  }

  const images: ParsedImage[] = [];
  let total = 0;

  for (const raw of input) {
    if (typeof raw !== "string") return { error: "Invalid image data." };
    const match = DATA_URL_RE.exec(raw.trim());
    if (!match) return { error: "Only JPG, PNG or WebP images are supported." };

    const data = Buffer.from(match[2].replace(/\s+/g, ""), "base64");
    if (data.length === 0) return { error: "One of the images is empty." };
    if (data.length > MAX_IMAGE_BYTES) {
      return { error: "Each photo must be 1.5 MB or smaller." };
    }
    total += data.length;
    if (total > MAX_TOTAL_IMAGE_BYTES) {
      return { error: "Those photos are too large together. Try fewer or smaller photos." };
    }

    const sniffed = sniffMime(data);
    if (!sniffed) return { error: "One of the files is not a valid JPG, PNG or WebP image." };

    images.push({ mime: sniffed, data });
  }

  return { images };
}
