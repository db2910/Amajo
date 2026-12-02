import { supabaseSettings } from "@/lib/supabase/config";
import { getServerEnv } from "@/lib/env/server";

export type ContentMode = "supabase" | "fixtures";

/**
 * Supabase published content whenever the project is configured. Development fixtures
 * are a local fallback only: a production server refuses them unless explicitly allowed,
 * so a misconfigured deployment cannot silently publish sample content.
 */
export function contentMode(
  nodeEnv = process.env.NODE_ENV,
  allowFixtures = getServerEnv().AMAJO_ALLOW_FIXTURE_CONTENT === "true",
  configured = Boolean(supabaseSettings()),
): ContentMode {
  if (configured) return "supabase";
  if (nodeEnv === "production" && !allowFixtures)
    throw new Error(
      "Supabase is not configured. Production builds do not serve development fixtures unless AMAJO_ALLOW_FIXTURE_CONTENT=true.",
    );
  return "fixtures";
}
