-- Snapshot builders raise validation errors through private.publish_error (VOLATILE), so they
-- must not be declared STABLE. They only run inside publish transactions; this makes the
-- declarations accurate (supabase db lint) without changing behaviour.
alter function private.assert_public_media(uuid) volatile;
alter function private.build_experience(uuid) volatile;
alter function private.build_destination(uuid) volatile;
alter function private.build_attraction(uuid) volatile;
alter function private.build_tour(uuid) volatile;
alter function private.build_service(uuid) volatile;
alter function private.build_page(uuid) volatile;
alter function private.build_site_settings(uuid) volatile;
alter function private.build_testimonial(uuid) volatile;
alter function private.build_team_member(uuid) volatile;
alter function private.build_homepage(uuid) volatile;
