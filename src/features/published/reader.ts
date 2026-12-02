import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/clients";
import { resolveMediaSrc } from "@/lib/supabase/config";
import { publishedSchemas } from "./schemas";

export type PublishedType =
  | "destination"
  | "experience"
  | "attraction"
  | "tour"
  | "service"
  | "page"
  | "site_settings"
  | "homepage"
  | "testimonial"
  | "team_member";

export const schemas = publishedSchemas((src) => resolveMediaSrc(src));

/**
 * Reads the live snapshots of one content type through the anonymous client, so
 * Row Level Security guarantees only published content can be returned. Deduplicated
 * per request with React `cache`.
 */
export const readPublished = cache(async (type: PublishedType) => {
  const { data, error } = await createPublicClient()
    .from("published_entries")
    .select("public_key, parent_key, payload")
    .eq("entity_type", type)
    .order("sort_order", { ascending: true })
    .order("public_key", { ascending: true });
  // Never include database error details or payloads in thrown messages.
  if (error) throw new Error(`Published ${type} content could not be loaded`);
  return data;
});

export async function readPublishedList<T>(
  type: PublishedType,
  parse: { parse(value: unknown): T },
): Promise<T[]> {
  return (await readPublished(type)).map((row) => parse.parse(row.payload));
}

export async function readPublishedOne<T>(
  type: PublishedType,
  key: string,
  parse: { parse(value: unknown): T },
): Promise<T | undefined> {
  const row = (await readPublished(type)).find((r) => r.public_key === key);
  return row ? parse.parse(row.payload) : undefined;
}
