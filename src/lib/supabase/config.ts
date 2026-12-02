import { getPublicEnv } from "@/lib/env/public";

export const PUBLIC_MEDIA_BUCKET = "media-public";
export const STAGING_MEDIA_BUCKET = "media-staging";

/** Supabase connection settings, or null when the project is not configured. */
export function supabaseSettings() {
  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    return null;
  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, ""),
    publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

/**
 * Published snapshots store uploaded images as `storage:<path>` so they never embed an
 * environment-specific host. Bundled photographs keep their `/images/...` paths.
 */
export function resolveMediaSrc(src: string, baseUrl = supabaseSettings()?.url) {
  if (!src.startsWith("storage:")) return src;
  if (!baseUrl) throw new Error("Storage media requires Supabase configuration");
  const path = src.slice("storage:".length);
  if (!/^[a-z0-9-]+\/[a-z0-9-]+\.(jpg|png|webp|avif)$/.test(path))
    throw new Error("Invalid storage media path");
  return `${baseUrl}/storage/v1/object/public/${PUBLIC_MEDIA_BUCKET}/${path}`;
}
