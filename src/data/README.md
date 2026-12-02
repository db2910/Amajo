# Development data

Typed development fixtures. `homepage.ts` holds the homepage summaries; `catalog.ts` extends them with country/attraction guides, experiences, related tour concepts, media credits and ordered sample itineraries. `public-content.ts` adds ten services, brand-purpose sections, verified-only team/contact slots (empty) and draft policy outlines. Service copy and concepts await business publication review.

Since Phase 5 these files are the **source of the development seed**: `npm.cmd run db:seed:generate` turns them into `supabase/seed.sql`, which is published in the development database with `content_source = 'development-fixture'`. The site reads published Supabase content whenever Supabase is configured. These fixtures are read directly only when it is not (local development); production builds refuse them unless `AMAJO_ALLOW_FIXTURE_CONTENT=true`. No customer records belong here.
