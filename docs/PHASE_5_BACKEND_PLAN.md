# Phase 5 — Supabase database and backend plan

Branch: `feat/phase-5-supabase-backend`, created on 2026-12-02 from `main` at `61ba18e` (Phase 4 PR #3 merge, confirmed merged by GitHub). Read with `IMPLEMENTATION_PLAN.md` §8–§11 and `PROJECT_STATUS.md`.

## 1. Starting point

- Public pages read through two asynchronous, server-only boundaries: `CatalogRepository` (`src/features/catalog/repository.ts`) and `PublicContentRepository` (`src/features/content/repository.ts`). The homepage reads `src/data/homepage.ts` directly. All three are backed by typed development fixtures in `src/data/`.
- Inquiry validation is shared in `src/features/inquiries/schemas.ts`. `submitQuote` and `submitContact` validate, then always return `unavailable`. `confirmedInquiry()` always returns `null`. Send buttons are disabled.
- Environment validation already accepts `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and server-only `SUPABASE_SERVICE_ROLE_KEY`. An isolated development project (`amajo-dev`) is configured in the git-ignored `.env.local`, and public sign-ups are disabled in its Auth settings.
- No Docker or local Postgres is available on this workstation. Migrations are applied to the hosted development project with the Supabase CLI (`supabase db push --remote`), and integration tests run against that project. Nothing is tested against production.

## 2. Architecture decisions

| Area | Decision |
| --- | --- |
| Schema changes | Versioned SQL in `supabase/migrations/`, created with the pinned CLI (`supabase` 3.2.0 dev dependency). Never edit the hosted schema by hand. Generated types in `src/lib/supabase/database.types.ts`. |
| Working content | Normalised relational tables. Relationships (tour↔country/experience/attraction, itinerary days → activities, media links, service↔country/experience, FAQs, homepage features) are rows with foreign keys, unique ordering and checks. Ordered plain-text lists with no identity of their own (highlights, inclusions, packing notes, story paragraphs) are constrained `text[]` columns. |
| Publication | `publish_content(entity_type, id)` validates references, builds an immutable snapshot from the normalised rows, appends it to `content_revisions` and replaces the entity's row in `published_entries`, all in one transaction with an audit event. Editing a working row never changes `published_entries`. Re-publishing creates a new revision. `unpublish_content` refuses while other published records depend on the entity. |
| Public reads | Anonymous clients may read only `published_entries`. Each snapshot's JSON shape is the public DTO already used by the UI (`Destination`, `Attraction`, `Tour`, `Service`, …) and is validated with Zod at the read boundary. Search reuses the existing tested `searchTours` logic over published tours. |
| Fixtures | `src/data/` becomes the input for a deterministic seed generator (`scripts/generate-seed.mjs` → `supabase/seed.sql`). Seeded rows carry `content_source = 'development-fixture'`. Fixture reads remain only when Supabase is not configured, and are refused in a production server unless `AMAJO_ALLOW_FIXTURE_CONTENT=true` is set explicitly. |
| Authorization | `staff_profiles` (user → role `administrator`/`editor`/`agent`, `active`). Role is looked up from the table on every request (never from client state or editable JWT metadata), so deactivation is immediate. RLS mirrors the capability matrix in plan §9. Role changes only through `set_staff_role`, administrator-only, which cannot remove the last active administrator. |
| Staff authentication | Supabase email/password, invitation-only (public sign-up disabled). Server helpers `getStaffContext()` / `requireStaff(roles)` verify the user with Supabase Auth, then the active profile. Administrator invitations use the server-only Admin API. First administrator via `scripts/provision-administrator.mjs` (no stored credentials). Login/recovery screens, Proxy session refresh and protected admin routes are Phase 6. |
| Intake | Server Action → honeypot → Zod → origin (Next CSRF check) → idempotency key → HMAC fingerprint → `intake_submit_quote`/`intake_submit_contact` RPC executed only by the server's secret key. The RPC re-validates, resolves published references, rate-limits, deduplicates, and inserts the inquiry, relation rows, initial status event and outbox job in one transaction. |
| Receipt | After a committed submission the action sets an HMAC-signed, httpOnly, `SameSite=Strict` cookie (reference + time, 1 hour, path `/request-a-quote`). `confirmedInquiry()` verifies it. URLs never carry inquiry data and there is no anonymous inquiry lookup. |
| Notifications | Intake queues `notification_outbox` jobs only. Nothing is sent and the UI never claims an email was sent; provider delivery is Phase 8. |
| Storage | `media-staging` (private) and `media-public` (public) buckets with size and MIME limits. All writes go through server code after an editor/administrator check: magic-byte and dimension validation with `sharp`, metadata stripped by re-encoding, generated paths, metadata (alt text, credit, licence) in `media_assets`. Removal is refused while content references the asset. Existing local photographs stay in `public/images` as `bundled` media rows with their credits. |
| Caching | Statically generated pages read published content at build/revalidation time; dynamic routes read per request with React `cache` deduplication. Publication calls `revalidatePath('/', 'layout')`. No cross-deployment data cache is used, so a rebuilt site cannot serve content from an earlier database state. |

## 3. Database relationships

- `destinations` 1→N `attractions`; tours N↔N destinations, experiences and attractions through ordered join tables; tours 1→N `itinerary_days` 1→N `itinerary_activities`; days optionally reference an attraction and a media asset.
- `media_assets` reused through ordered joins (`destination_media`, `attraction_media`, `tour_media`, `service_media`) with per-use alt/caption overrides; hero/cover references are FKs.
- `services` N↔N destinations and experiences; `content_blocks` hold ordered structured sections (practical notes, seasons, sources, benefits, process steps, page sections) with exactly one owner; `faqs` likewise.
- `pages` (about, contact, services overview, privacy, terms, permit-policy), `site_settings` (singleton), `homepage_sections` + `homepage_section_items`, `testimonials` and `team_members`. Testimonials and team members cannot be published unless marked business-verified.
- `quote_requests` → optional tour/service FKs (set null on delete) plus title/slug snapshots; `quote_destinations` / `quote_experiences`; `contact_messages`; `inquiry_status_events` and `inquiry_notes` with exactly one inquiry parent; `notification_outbox`; private `submission_keys` and `intake_rate_events`; append-only `audit_events` and `content_revisions`.
- Journal tables and in-app `notifications` remain reserved for their scheduled phases (journal is out of scope; notifications are Phase 8).

## 4. Row Level Security summary

| Data | anon | agent | editor | administrator |
| --- | --- | --- | --- | --- |
| `published_entries` | read | read | read | read |
| Working content, media, revisions | — | — | read/write (publish via function) | read/write |
| Quote requests / contact messages | — | assigned only | — | all |
| Notes / status events | — | on assigned inquiries | — | all |
| Staff profiles | — | own row | own row | all (changes via function) |
| Audit events, outbox | — | — | — | read |
| Submission keys, rate events | — (private schema) | — | — | — |

Intake RPCs are executable by `service_role` only; there is no anonymous insert policy on any inquiry table. Every security-definer function sets `search_path = ''` and checks permissions explicitly.

## 5. Milestones and verification

| # | Milestone | Verification |
| --- | --- | --- |
| M0 | Branch, pinned dependencies, CLI config, this plan | Install from lockfile; CLI version |
| M1 | Schema migrations: content, media, publication, staff/RLS, inquiries/intake, storage | Applied with `db push --remote`; CLI lint; generated types compile |
| M2 | Deterministic seed generated from fixtures; development content published through the publish function | Seed applies on a reset database; published counts match fixtures (3 destinations, 15 attractions, 6 experiences, 9 tours, 10 services) |
| M3 | Supabase clients and published-read repositories, homepage through the repository, fixture guard | Unit tests for payload mapping; all existing browser tests pass on database content |
| M4 | Quote/contact Server Actions, idempotency, rate limits, receipts, UI sending states | Unit tests for every result path; integration tests for persistence/duplicates/rate limits; browser tests for success, failure recovery and confirmation guard |
| M5 | Staff auth helpers, invitation/role management, administrator provisioning script | Integration tests for role isolation, forged role changes and deactivation |
| M6 | Media storage service and bucket policies | Integration tests for accepted/rejected uploads, private staging, publication and blocked removal |
| M7 | Full verification, documentation, commit/push, PR | Typecheck, lint, unit, build, browser, integration; results recorded in `PROJECT_STATUS.md` |

## 6. Test requirements

- **Unit (`npm test`)**: payload schemas and mapping, fixture guard, receipt signing/expiry/tampering, fingerprinting, submission flow with a fake store (accepted, replayed, conflict, rate-limited, invalid, store failure, honeypot), upload validation.
- **Integration (`npm run test:integration`, needs `.env.local`)**: against the development project with temporary staff users created and removed through the Admin API. Anonymous access to drafts, revisions, inquiries, profiles, outbox and audit is denied; anonymous intake RPC calls are denied; editors cannot read inquiries; agents see only assigned inquiries; self role changes are refused; deactivation removes access; publishing isolates drafts; publication refuses unpublished references; intake is transactional and idempotent; storage refuses unsafe files and anonymous staging access. Test inquiries use reserved `example.test` addresses and are deleted afterwards.
- **Browser (`npm run test:e2e`)**: existing journeys on database content plus real quote/contact submission, input preservation on failure and the confirmation guard.
- Results are recorded only for checks that actually ran.

## 7. Operating the database

```powershell
npx supabase login                                  # once per workstation (project owner)
npx supabase link --project-ref <project-ref>       # once per checkout
npx supabase db push --remote --dry-run             # review pending migrations
npx supabase db push --remote                       # apply them (add --include-seed on an empty dev database)
npm.cmd run db:seed:generate                        # regenerate supabase/seed.sql after fixture changes
npm.cmd run db:types                                # regenerate src/lib/supabase/database.types.ts
npm.cmd run test:integration                        # RLS/intake/publication tests (development project only)
node scripts/provision-administrator.mjs --email <address> --name "<name>"   # first administrator only
```

Never edit an applied migration: add a new one. Never run the integration suite against production.

## 8. Results — 2026-12-02

| # | Result |
| --- | --- |
| M0 | Branch from `61ba18e`; exact pins `@supabase/supabase-js` 2.119.0, `@supabase/ssr` 0.12.7, `sharp` 0.35.5, dev `supabase` CLI 3.2.0; `supabase/config.toml` (sign-ups disabled). |
| M1 | Eight migrations applied to the empty development project `amajo tours`: content/foundation, publication, inquiries/intake, security/storage, builder volatility, explicit API-role grants, staff-account erasure, append-only field fix. `supabase db lint --remote --level warning` reports one intentional unused parameter only. |
| M2 | `supabase/seed.sql` (deterministic, byte-identical regeneration) applied and published: 15 media, 6 experiences, 3 destinations, 15 attractions, 9 tours, 10 services, 6 pages, settings and homepage. |
| M3 | Catalog/content/homepage read published snapshots through the anonymous client; snapshots are Zod-validated. Unit test proves every fixture record passes the snapshot schemas unchanged. Production builds refuse fixture content unless explicitly allowed. |
| M4 | Quote/contact Server Actions persist through `intake_submit_*` (secret key only). Unit tests cover accepted, replayed, conflict, rate-limited, invalid, storage failure, honeypot and unavailable paths; receipts are signed, tamper/expiry-checked and refresh-safe. |
| M5 | Roles from `staff_profiles` on every request; `set_staff_access` administrator-only with last-administrator protection; deactivation removes access with the same session token. |
| M6 | Buckets `media-staging` (private) and `media-public`; no client write policy; image validation decodes bytes (rejects SVG/GIF/corrupt/oversized/tiny) and strips EXIF by re-encoding. |
| M7 | Typecheck, lint, 90 unit, 37 integration, build and 60 Edge browser tests passed; production audit clear. |

Defects found by the integration suite and fixed with new migrations:

1. The project does not automatically grant API roles access to new tables, so the server key was refused. Explicit grants were added (`20261202133000`); RLS remains the boundary and history/publication tables have no direct write privilege.
2. Deleting a staff account failed because append-only history rejected the `ON DELETE SET NULL` update. The trigger now permits exactly that actor-clearing update (`20261202140000`, corrected by `20261202141000`).

Not yet exercised end-to-end (implemented and type-checked): the publishing Server Action with `revalidatePath`, the invitation action, the provisioning script and the media stage/approve/remove service. They require a staff sign-in (Phase 6) and, for invitations, real email delivery. Rate limiting relies on the hosting proxy's `X-Forwarded-For`; adaptive anti-bot verification is not configured.

## 9. Remaining external configuration

- One-time CLI access for migrations: `npx supabase login` and `npx supabase link --project-ref <ref>` run by the project owner (database password never shared in chat).
- `INTAKE_SECRET` (random, server-only) in `.env.local` and each deployment.
- Before launch: approved policy/consent versions, adaptive anti-bot provider (e.g. Turnstile), email provider (Phase 8), production project and hosting (Phase 10).
