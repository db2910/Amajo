import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  inspectImage,
  mediaMetadataSchema,
  normalizeImage,
  storagePath,
  MAX_UPLOAD_BYTES,
} from "@/features/media/validation";
import { contentMode } from "@/features/published/mode";

const image = (format: "png" | "jpeg" | "webp" | "gif", width = 400, height = 300) =>
  sharp({ create: { width, height, channels: 3, background: { r: 164, g: 55, b: 0 } } })
    .toFormat(format)
    .toBuffer();

describe("image upload validation", () => {
  it("accepts decodable JPEG, PNG and WebP images", async () => {
    for (const format of ["jpeg", "png", "webp"] as const)
      expect(await inspectImage(await image(format))).toMatchObject({ ok: true, width: 400, height: 300 });
  });

  it("rejects SVG, GIF, disguised and corrupt files, tiny and oversized images", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><script>alert(1)</script></svg>');
    expect(await inspectImage(svg)).toMatchObject({ ok: false });
    expect(await inspectImage(await image("gif"))).toMatchObject({ ok: false });
    expect(await inspectImage(Buffer.from("<?php echo 'not an image'; ?>"))).toMatchObject({ ok: false });
    const png = await image("png");
    expect(await inspectImage(png.subarray(0, 40))).toMatchObject({ ok: false });
    expect(await inspectImage(await image("png", 120, 120))).toMatchObject({ ok: false });
    expect(await inspectImage(new Uint8Array(MAX_UPLOAD_BYTES + 1))).toMatchObject({ ok: false });
    expect(await inspectImage(new Uint8Array())).toMatchObject({ ok: false });
  });

  it("re-encodes to WebP and removes EXIF metadata such as location", async () => {
    const withExif = await sharp(await image("jpeg"))
      .withExif({ IFD0: { Artist: "Private Person", Copyright: "Secret" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const normalized = await normalizeImage(withExif);
    const meta = await sharp(normalized.data).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(normalized).toMatchObject({ mimeType: "image/webp", width: 400, height: 300 });
  });

  it("requires alt text, plain text and paired licence details; paths ignore filenames", () => {
    expect(mediaMetadataSchema.safeParse({ altText: "Elephants at a waterhole" }).success).toBe(true);
    expect(mediaMetadataSchema.safeParse({ altText: "" }).success).toBe(false);
    expect(mediaMetadataSchema.safeParse({ altText: "<img onerror=x>" }).success).toBe(false);
    expect(mediaMetadataSchema.safeParse({ altText: "A", licenseName: "CC BY 2.0" }).success).toBe(false);
    expect(mediaMetadataSchema.safeParse({ altText: "A", sourceUrl: "http://insecure.test" }).success).toBe(false);
    expect(storagePath("0f1e2d3c-1111-4222-8333-944455566677", new Date("2026-12-02T00:00:00Z"))).toBe(
      "2026-12/0f1e2d3c-1111-4222-8333-944455566677.webp",
    );
  });
});

describe("content source guard", () => {
  it("uses Supabase when configured and refuses fixtures in production unless allowed", () => {
    expect(contentMode("production", false, true)).toBe("supabase");
    expect(contentMode("development", false, false)).toBe("fixtures");
    expect(contentMode("production", true, false)).toBe("fixtures");
    expect(() => contentMode("production", false, false)).toThrow(/not configured/);
  });
});
