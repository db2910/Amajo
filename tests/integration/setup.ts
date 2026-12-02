try {
  process.loadEnvFile(".env.local");
} catch {
  // Variables may be provided by the shell/CI.
}
for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"])
  if (!process.env[name])
    throw new Error(`Integration tests need ${name} for a Supabase development project`);
