import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient, createSessionClient } from "@/lib/supabase/clients";
import { PUBLIC_MEDIA_BUCKET, STAGING_MEDIA_BUCKET } from "@/lib/supabase/config";
import { requireStaff } from "@/features/auth/staff";
import {
  inspectImage,
  mediaMetadataSchema,
  normalizeImage,
  storagePath,
} from "./validation";

// Media workflow for editors and administrators (library screens arrive in Phase 7).
// Storage writes use the server's secret key, and only after requireStaff() succeeds;
// clients have no storage write policy. Metadata rows are written as the signed-in user,
// so Row Level Security applies to them as well.
type Result<T = undefined> = ({ success: true } & (T extends undefined ? object : { value: T })) | { success: false; error: string };

/** Validates, strips metadata and stores a new image in the private staging bucket. */
export async function stageImage(file: File, metadata: unknown): Promise<Result<{ id: string }>> {
  const staff = await requireStaff("administrator", "editor");
  const meta = mediaMetadataSchema.safeParse(metadata);
  if (!meta.success) return { success: false, error: meta.error.issues[0]?.message ?? "Check the image details." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const inspection = await inspectImage(bytes);
  if (!inspection.ok) return { success: false, error: inspection.reason };
  const image = await normalizeImage(bytes);
  const id = randomUUID();
  const path = storagePath(id);
  const storage = createAdminClient().storage.from(STAGING_MEDIA_BUCKET);
  const upload = await storage.upload(path, image.data, { contentType: image.mimeType, upsert: false });
  if (upload.error) return { success: false, error: "The image could not be stored." };
  const { error } = await (await createSessionClient()).from("media_assets").insert({
    id,
    kind: "storage",
    storage_bucket: STAGING_MEDIA_BUCKET,
    storage_path: path,
    mime_type: image.mimeType,
    width: image.width,
    height: image.height,
    byte_size: image.byteSize,
    alt_text: meta.data.altText,
    caption: meta.data.caption,
    source_url: meta.data.sourceUrl ?? null,
    license_name: meta.data.licenseName ?? null,
    license_url: meta.data.licenseUrl ?? null,
    uploaded_by: staff.userId,
  });
  if (error) {
    await storage.remove([path]);
    return { success: false, error: "The image details could not be saved." };
  }
  return { success: true, value: { id } };
}

/** Explicitly approves a staged image for public use by copying it to the public bucket. */
export async function approveImage(id: string): Promise<Result> {
  await requireStaff("administrator", "editor");
  const session = await createSessionClient();
  const { data: asset } = await session
    .from("media_assets")
    .select("kind, storage_bucket, storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!asset || asset.kind !== "storage" || !asset.storage_path)
    return { success: false, error: "Image not found." };
  if (asset.storage_bucket === PUBLIC_MEDIA_BUCKET) return { success: true };
  const storage = createAdminClient().storage.from(STAGING_MEDIA_BUCKET);
  const copied = await storage.copy(asset.storage_path, asset.storage_path, {
    destinationBucket: PUBLIC_MEDIA_BUCKET,
  });
  if (copied.error) return { success: false, error: "The image could not be approved." };
  const { error } = await session
    .from("media_assets")
    .update({ storage_bucket: PUBLIC_MEDIA_BUCKET })
    .eq("id", id);
  if (error) {
    await createAdminClient().storage.from(PUBLIC_MEDIA_BUCKET).remove([asset.storage_path]);
    return { success: false, error: "The image could not be approved." };
  }
  await storage.remove([asset.storage_path]);
  return { success: true };
}

/**
 * Removes an image only when nothing uses it: foreign keys block deletion while working
 * content references it, and live snapshots are checked explicitly so a published page
 * never loses its image.
 */
export async function removeImage(id: string): Promise<Result> {
  await requireStaff("administrator", "editor");
  const session = await createSessionClient();
  const { count } = await session
    .from("published_entries")
    .select("entity_id", { count: "exact", head: true })
    .contains("media_ids", [id]);
  if (count) return { success: false, error: "This image is used by published content." };
  const { data: asset } = await session
    .from("media_assets")
    .select("kind, storage_bucket, storage_path")
    .eq("id", id)
    .maybeSingle();
  if (!asset) return { success: false, error: "Image not found." };
  if (asset.kind !== "storage") return { success: false, error: "Bundled photographs are managed in the codebase." };
  const { error } = await session.from("media_assets").delete().eq("id", id);
  if (error) return { success: false, error: "This image is still used by draft content." };
  if (asset.storage_bucket && asset.storage_path)
    await createAdminClient().storage.from(asset.storage_bucket).remove([asset.storage_path]);
  return { success: true };
}
