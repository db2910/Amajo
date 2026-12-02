import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env/server";
import { supabaseSettings } from "./config";
import type { Database } from "./database.types";

export type AppSupabaseClient = SupabaseClient<Database>;

function requireSettings() {
  const settings = supabaseSettings();
  if (!settings) throw new Error("Supabase is not configured");
  return settings;
}

const stateless = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
let publicClient: AppSupabaseClient | undefined;

/**
 * Anonymous client for published reads. It never carries a session, so Row Level
 * Security limits it to `published_entries` and it is safe inside static rendering.
 */
export function createPublicClient(): AppSupabaseClient {
  const { url, publishableKey } = requireSettings();
  publicClient ??= createClient<Database>(url, publishableKey, { auth: stateless });
  return publicClient;
}

/**
 * Privileged client for narrowly scoped server tasks (durable intake, invitations,
 * storage writes after an authorization check). Bypasses RLS: never pass it a user's
 * request without checking permissions first, and never import it into client code.
 */
export function createAdminClient(): AppSupabaseClient {
  const { url } = requireSettings();
  const key = getServerEnv().SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("The Supabase secret key is not configured");
  return createClient<Database>(url, key, { auth: stateless });
}

/** Staff session client. Auth cookies are httpOnly and managed by @supabase/ssr. */
export async function createSessionClient(): Promise<AppSupabaseClient> {
  const { url, publishableKey } = requireSettings();
  const cookieStore = await cookies();
  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(toSet) {
        try {
          for (const { name, value, options } of toSet)
            cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; Server Actions and Route Handlers can.
        }
      },
    },
  });
}
