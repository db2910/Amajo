import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Variables may come from the shell/CI instead.
}

/** A reserved-domain address unique to this run, so cleanup removes only test records. */
export const testEmail = (label: string) =>
  `e2e-${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.test`;

/** A documentation-range address per test, so rate limits never couple separate runs. */
export const testClientAddress = () =>
  `198.51.100.${1 + Math.floor(Math.random() * 254)}`;

export async function deleteTestInquiries(emails: string[]) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !emails.length) return;
  const admin = createClient(url, key, { auth: { persistSession: false } });
  await admin.from("quote_requests").delete().in("email", emails);
  await admin.from("contact_messages").delete().in("email", emails);
}
