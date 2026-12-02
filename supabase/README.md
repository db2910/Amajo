# Supabase

Database, authentication and storage for AMAJO (Phase 5). The schema is defined only by the versioned SQL files in `migrations/`; never change the hosted schema by hand, and never edit a migration that has already been applied — add a new one.

- `migrations/` — tables, constraints, indexes, Row Level Security, grants, storage buckets and the publication/intake functions. See [the Phase 5 plan](../docs/PHASE_5_BACKEND_PLAN.md).
- `seed.sql` — **development content only**, generated from `src/data` by `npm.cmd run db:seed:generate`. Every row is `content_source = 'development-fixture'`; it is published through the same validated function the CMS uses. Never apply it to production.
- `config.toml` — CLI settings (public sign-up disabled to match the hosted project).

Common commands (project root):

```powershell
npx supabase db push --remote --dry-run     # review pending migrations for the linked project
npx supabase db push --remote               # apply them (add --include-seed on an empty development database)
npm.cmd run db:types                        # regenerate src/lib/supabase/database.types.ts
npm.cmd run test:integration                # RLS/intake/publication tests — development project only
```

Settings (in `.env.local`, never committed): `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (browser-safe; RLS applies), `SUPABASE_SERVICE_ROLE_KEY` (secret key — server-only, bypasses RLS) and `INTAKE_SECRET`. Never prefix a privileged credential with `NEXT_PUBLIC_`.

Staff accounts are invitation-only. Provision the first administrator with `node scripts/provision-administrator.mjs --email <address> --name "<name>"`; later staff are invited by an administrator in the application.
