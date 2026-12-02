// One-time provisioning of the FIRST administrator (no stored or hardcoded credentials).
// Usage (project root, with .env.local configured):
//   node scripts/provision-administrator.mjs --email you@example.com --name "Your Name"
// Supabase emails an invitation link; the person sets their own password from that link.
// Refuses to run once an active administrator exists: later staff are invited in the app.
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Environment may already be provided by the shell.
}

const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
if (!email || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || !name || name.length > 120 || /[<>]/.test(name)) {
  console.error('Usage: node scripts/provision-administrator.mjs --email you@example.com --name "Your Name"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured.");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { count, error: countError } = await admin
  .from("staff_profiles")
  .select("user_id", { count: "exact", head: true })
  .eq("role", "administrator")
  .eq("active", true);
if (countError) {
  console.error("Could not check existing administrators. Have the migrations been applied?");
  process.exit(1);
}
if (count > 0) {
  console.error("An active administrator already exists. Invite further staff from the administration area.");
  process.exit(1);
}

const site = process.env.NEXT_PUBLIC_SITE_URL;
const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
  redirectTo: site ? `${site.replace(/\/$/, "")}/admin` : undefined,
});
if (error || !data.user) {
  console.error(`Invitation failed: ${error?.message ?? "unknown error"}`);
  process.exit(1);
}
const { error: profileError } = await admin
  .from("staff_profiles")
  .insert({ user_id: data.user.id, display_name: name, role: "administrator" });
if (profileError) {
  await admin.auth.admin.deleteUser(data.user.id);
  console.error("The administrator profile could not be created; the invitation was withdrawn.");
  process.exit(1);
}
console.log(`Invitation sent to ${email}. The administrator profile is active.`);
