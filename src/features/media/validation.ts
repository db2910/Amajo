import sharp, { type Metadata } from "sharp";
import { z } from "zod";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MIN_EDGE = 200;
const MAX_EDGE = 8000;
const MAX_PIXELS = 40_000_000;

// Decoded formats we accept; anything else (SVG, GIF, HEIC, TIFF, PDF…) is rejected.
const accepted: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heif: "image/avif", // sharp reports AVIF as heif with compression "av1"
};

export type ImageInspection =
  | { ok: true; mimeType: string; width: number; height: number }
  | { ok: false; reason: string };

/**
 * Validates an upload by decoding its bytes. The declared MIME type and filename are
 * ignored, so a renamed SVG or script cannot pass as an image.
 */
export async function inspectImage(bytes: Uint8Array): Promise<ImageInspection> {
  if (bytes.byteLength === 0) return { ok: false, reason: "The file is empty." };
  if (bytes.byteLength > MAX_UPLOAD_BYTES)
    return { ok: false, reason: "Images must be 10 MB or smaller." };
  let metadata: Metadata;
  try {
    metadata = await sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" }).metadata();
  } catch {
    return { ok: false, reason: "The file is not a supported image." };
  }
  const format = metadata.format ?? "";
  if (!(format in accepted) || (format === "heif" && metadata.compression !== "av1"))
    return { ok: false, reason: "Use a JPEG, PNG, WebP or AVIF image." };
  const { width = 0, height = 0 } = metadata;
  if (Math.min(width, height) < MIN_EDGE || Math.max(width, height) > MAX_EDGE)
    return { ok: false, reason: `Images must be ${MIN_EDGE}–${MAX_EDGE} pixels on each side.` };
  if ((metadata.pages ?? 1) > 1) return { ok: false, reason: "Animated images are not supported." };
  return { ok: true, mimeType: accepted[format], width, height };
}

/**
 * Re-encodes to WebP: applies the EXIF orientation, then drops all metadata (camera,
 * GPS location, author) because sharp does not copy metadata unless asked to.
 */
export async function normalizeImage(bytes: Uint8Array) {
  const { data, info } = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, mimeType: "image/webp" as const, byteSize: data.byteLength };
}

const plain = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v), "Use plain text.");

export const mediaMetadataSchema = z
  .object({
    altText: plain(300).min(1, "Describe the image for people who cannot see it."),
    caption: plain(300).default(""),
    sourceUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
    licenseName: plain(120).min(1).optional(),
    licenseUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
  })
  .refine((v) => Boolean(v.licenseName) === Boolean(v.licenseUrl), {
    message: "Provide both the licence name and link, or neither.",
    path: ["licenseUrl"],
  });
export type MediaMetadata = z.infer<typeof mediaMetadataSchema>;

/** Unpredictable, collision-free storage path; user filenames are never used. */
export function storagePath(id: string, now = new Date()) {
  return `${now.toISOString().slice(0, 7)}/${id}.webp`;
}
