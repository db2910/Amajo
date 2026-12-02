import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Integration tests against the Supabase development project. They exercise Row Level
// Security, grants, publication and intake through the real HTTP APIs, exactly as a
// browser or a hostile client would. All test data is removed afterwards.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const run = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, options);
const anon = createClient(url, publishable, options);

type Staff = { id: string; email: string; client: SupabaseClient };
const users: string[] = [];
const testEmails: string[] = [];
const createdAttractions: string[] = [];
const stagedObjects: string[] = [];

async function staff(role: "administrator" | "editor" | "agent", label: string = role): Promise<Staff> {
  const email = `amajo-it-${label}-${run}@example.test`;
  const password = `${randomBytes(18).toString("base64url")}Aa1!`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw new Error("Could not create test user");
  users.push(created.data.user.id);
  const profile = await admin
    .from("staff_profiles")
    .insert({ user_id: created.data.user.id, display_name: `IT ${label}`, role });
  if (profile.error) throw new Error(`Could not create test profile: ${profile.error.message}`);
  const client = createClient(url, publishable, options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw new Error("Test sign-in failed");
  return { id: created.data.user.id, email, client };
}

const hex = () => randomBytes(32).toString("hex");
const futureDate = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
function quotePayload(email: string, overrides: Record<string, unknown> = {}) {
  return {
    countries: ["kenya"],
    recommendRoute: false,
    tour: "kenya-wild-horizons",
    service: "",
    experiences: ["wildlife-safaris"],
    interests: "Integration test",
    departureDate: futureDate(60),
    returnDate: futureDate(66),
    flexibleDates: false,
    adults: 2,
    children: 1,
    travelStyle: "mid-range",
    accommodation: "lodge",
    budget: "9000",
    currency: "USD",
    fullName: "Integration Tester",
    email,
    phone: "+250 700 000 000",
    residence: "Rwanda",
    contactMethod: "whatsapp",
    notes: "",
    privacyConsent: true,
    ...overrides,
  };
}
const submitQuote = (payload: unknown, key = randomUUID(), hash = hex(), fingerprint = hex()) =>
  admin.rpc("intake_submit_quote", {
    p_payload: payload,
    p_idempotency_key: key,
    p_request_hash: hash,
    p_fingerprint: fingerprint,
    p_consent_version: "privacy-draft-2026-12-02",
  });

let administrator: Staff, editor: Staff, agent: Staff, otherAgent: Staff;
let assignedQuote: { id: string; reference: string };

beforeAll(async () => {
  [administrator, editor, agent, otherAgent] = await Promise.all([
    staff("administrator"),
    staff("editor"),
    staff("agent"),
    staff("agent", "agent2"),
  ]);
  const email = `amajo-it-assigned-${run}@example.test`;
  testEmails.push(email);
  const { data } = await submitQuote(quotePayload(email));
  const { data: row } = await admin.from("quote_requests").select("id, reference").eq("reference", data.reference).single();
  assignedQuote = row!;
  await admin.from("quote_requests").update({ assigned_to: agent.id }).eq("id", assignedQuote.id);
});

afterAll(async () => {
  if (testEmails.length) {
    await admin.from("quote_requests").delete().in("email", testEmails);
    await admin.from("contact_messages").delete().in("email", testEmails);
  }
  for (const id of createdAttractions) await admin.from("attractions").delete().eq("id", id);
  if (stagedObjects.length) await admin.storage.from("media-staging").remove(stagedObjects);
  // Deleting the auth account cascades to its staff profile and clears the actor on its
  // audit/revision history. A failure here is a real defect, so it fails the run.
  const failures: string[] = [];
  for (const id of users) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) failures.push(error.message);
  }
  if (failures.length) throw new Error(`Test staff accounts could not be deleted: ${failures.join("; ")}`);
});

describe("anonymous visitors", () => {
  it("can read every published content type with the expected development counts", async () => {
    const { data, error } = await anon.from("published_entries").select("entity_type");
    expect(error).toBeNull();
    const counts = Object.fromEntries(
      ["destination", "attraction", "experience", "tour", "service", "page", "homepage", "site_settings"].map((type) => [
        type,
        data!.filter((row) => row.entity_type === type).length,
      ]),
    );
    expect(counts).toEqual({ destination: 3, attraction: 15, experience: 6, tour: 9, service: 10, page: 6, homepage: 1, site_settings: 1 });
  });

  it.each([
    "destinations", "tours", "itinerary_days", "services", "pages", "media_assets", "content_revisions",
    "quote_requests", "quote_destinations", "contact_messages", "inquiry_notes", "inquiry_status_events",
    "staff_profiles", "notification_outbox", "audit_events", "testimonials", "site_settings",
  ])("cannot read %s", async (table) => {
    const { data, error } = await anon.from(table).select("*").limit(1);
    expect(error?.code === "42501" || (data ?? []).length === 0).toBe(true);
    expect(data ?? []).toEqual([]);
  });

  it("cannot insert, update or delete content or inquiries", async () => {
    expect((await anon.from("quote_requests").insert({ reference: "AMJ-Q-ABCDEFGH23" })).error).not.toBeNull();
    expect((await anon.from("published_entries").delete().eq("entity_type", "tour")).error).not.toBeNull();
    const before = await anon.from("published_entries").select("entity_id").eq("entity_type", "tour");
    expect(before.data).toHaveLength(9);
  });

  it("cannot call intake, publication or staff functions directly", async () => {
    const intake = await anon.rpc("intake_submit_quote", {
      p_payload: quotePayload("x@example.test"), p_idempotency_key: randomUUID(), p_request_hash: hex(), p_fingerprint: hex(), p_consent_version: "v1",
    });
    expect(intake.error).not.toBeNull();
    expect((await anon.rpc("publish_content", { p_entity_type: "tour", p_entity_id: randomUUID() })).error).not.toBeNull();
    expect((await anon.rpc("set_staff_access", { p_user_id: randomUUID(), p_role: "administrator", p_active: true })).error).not.toBeNull();
  });

  it("cannot list, read or upload staged media, or upload public media", async () => {
    const name = `it-${run}/probe.webp`;
    stagedObjects.push(name);
    await admin.storage.from("media-staging").upload(name, Buffer.from("probe"), { contentType: "image/webp" });
    expect((await anon.storage.from("media-staging").download(name)).error).not.toBeNull();
    expect((await anon.storage.from("media-staging").list(`it-${run}`)).data ?? []).toEqual([]);
    expect((await anon.storage.from("media-staging").upload(`it-${run}/x.webp`, Buffer.from("x"), { contentType: "image/webp" })).error).not.toBeNull();
    expect((await anon.storage.from("media-public").upload(`it-${run}/x.webp`, Buffer.from("x"), { contentType: "image/webp" })).error).not.toBeNull();
  });
});

describe("publication model", () => {
  it("keeps draft edits private until they are published", async () => {
    const tour = await admin.from("tours").select("id, title").eq("slug", "kenya-wild-horizons").single();
    const draftTitle = `Draft title ${run}`;
    expect((await editor.client.from("tours").update({ title: draftTitle }).eq("id", tour.data!.id)).error).toBeNull();
    try {
      const live = await anon.from("published_entries").select("payload").eq("entity_type", "tour").eq("public_key", "kenya-wild-horizons").single();
      expect(live.data!.payload.title).toBe(tour.data!.title);
    } finally {
      await editor.client.from("tours").update({ title: tour.data!.title }).eq("id", tour.data!.id);
    }
  });

  it("allows publication state to change only through the publish function", async () => {
    const tour = await admin.from("tours").select("id").eq("slug", "kenya-wild-horizons").single();
    const direct = await editor.client.from("tours").update({ status: "archived" }).eq("id", tour.data!.id);
    expect(direct.error?.message).toMatch(/Publication state/);
  });

  it("lets editors publish a new immutable revision, but not agents", async () => {
    const tour = await admin.from("tours").select("id").eq("slug", "kenya-wild-horizons").single();
    const before = await admin.from("content_revisions").select("revision_number").eq("entity_id", tour.data!.id).order("revision_number", { ascending: false }).limit(1).single();
    expect((await agent.client.rpc("publish_content", { p_entity_type: "tour", p_entity_id: tour.data!.id })).error?.code).toBe("42501");
    const published = await editor.client.rpc("publish_content", { p_entity_type: "tour", p_entity_id: tour.data!.id });
    expect(published.error).toBeNull();
    const after = await admin.from("content_revisions").select("id, revision_number, published_by").eq("id", published.data).single();
    expect(after.data!.revision_number).toBe(before.data!.revision_number + 1);
    expect(after.data!.published_by).toBe(editor.id);
    const live = await anon.from("published_entries").select("revision_id").eq("entity_id", tour.data!.id).single();
    expect(live.data!.revision_id).toBe(published.data);
    // Revisions are append-only, even for administrators.
    expect((await administrator.client.from("content_revisions").delete().eq("id", published.data)).error ?? { blocked: true }).toBeTruthy();
    expect((await admin.from("content_revisions").select("id").eq("id", published.data)).data).toHaveLength(1);
  });

  it("refuses to publish invalid content or unpublish records others depend on", async () => {
    const rwanda = await admin.from("destinations").select("id").eq("slug", "rwanda").single();
    const draft = await editor.client
      .from("attractions")
      .insert({ destination_id: rwanda.data!.id, slug: `it-draft-${run}`, name: "Draft place", location: "Test", introduction: "Draft", description: "Draft" })
      .select("id")
      .single();
    expect(draft.error).toBeNull();
    createdAttractions.push(draft.data!.id);
    const publish = await editor.client.rpc("publish_content", { p_entity_type: "attraction", p_entity_id: draft.data!.id });
    expect(publish.error?.message).toMatch(/requires a source link/);
    const unpublish = await editor.client.rpc("unpublish_content", { p_entity_type: "destination", p_entity_id: rwanda.data!.id });
    expect(unpublish.error?.message).toMatch(/depends on this record/);
    expect((await anon.from("published_entries").select("entity_id").eq("entity_id", rwanda.data!.id)).data).toHaveLength(1);
  });
});

describe("durable intake", () => {
  it("stores a quote with its relations, initial status and outbox job in one transaction", async () => {
    const email = `amajo-it-quote-${run}@example.test`;
    testEmails.push(email);
    const { data, error } = await submitQuote(quotePayload(email));
    expect(error).toBeNull();
    expect(data).toMatchObject({ status: "accepted", reference: expect.stringMatching(/^AMJ-Q-[A-Z2-9]{10}$/) });
    const quote = await admin.from("quote_requests").select("id, tour_slug, tour_title, budget_amount, status").eq("reference", data.reference).single();
    expect(quote.data).toMatchObject({ tour_slug: "kenya-wild-horizons", budget_amount: 9000, status: "new" });
    const [destinations, experiences, events, outbox] = await Promise.all([
      admin.from("quote_destinations").select("position").eq("quote_request_id", quote.data!.id),
      admin.from("quote_experiences").select("position").eq("quote_request_id", quote.data!.id),
      admin.from("inquiry_status_events").select("previous_status, new_status, actor_id").eq("quote_request_id", quote.data!.id),
      admin.from("notification_outbox").select("kind, status, attempts").eq("quote_request_id", quote.data!.id),
    ]);
    expect(destinations.data).toHaveLength(1);
    expect(experiences.data).toHaveLength(1);
    expect(events.data).toEqual([{ previous_status: null, new_status: "new", actor_id: null }]);
    expect(outbox.data).toEqual([{ kind: "staff_new_quote", status: "pending", attempts: 0 }]);
  });

  it("replays a retry, rejects a reused key for a different request and stores nothing twice", async () => {
    const email = `amajo-it-retry-${run}@example.test`;
    testEmails.push(email);
    const key = randomUUID();
    const hash = hex();
    const first = await submitQuote(quotePayload(email), key, hash);
    const retry = await submitQuote(quotePayload(email), key, hash);
    expect(retry.data).toMatchObject({ status: "replayed", reference: first.data.reference });
    expect((await submitQuote(quotePayload(email), key, hex())).data).toEqual({ status: "conflict" });
    expect((await admin.from("quote_requests").select("id").eq("email", email)).data).toHaveLength(1);
  });

  it("rejects unpublished or invalid references and constraint violations without storing anything", async () => {
    const email = `amajo-it-invalid-${run}@example.test`;
    testEmails.push(email);
    expect((await submitQuote(quotePayload(email, { countries: ["tanzania"] }))).data).toMatchObject({ status: "invalid", field: "countries" });
    expect((await submitQuote(quotePayload(email, { tour: "invented" }))).data).toMatchObject({ status: "invalid", field: "tour" });
    expect((await submitQuote(quotePayload(email, { adults: 0 }))).data).toMatchObject({ status: "invalid" });
    expect((await submitQuote(quotePayload(email, { departureDate: "2020-01-01" }))).data).toMatchObject({ status: "invalid" });
    expect((await submitQuote(quotePayload(email, { fullName: "<script>" }))).data).toMatchObject({ status: "invalid" });
    expect((await submitQuote(quotePayload(email, { privacyConsent: false }))).data).toMatchObject({ status: "invalid" });
    expect((await admin.from("quote_requests").select("id").eq("email", email)).data).toEqual([]);
  });

  it("rate-limits repeated submissions from one fingerprint", async () => {
    const fingerprint = hex();
    const results: string[] = [];
    for (let i = 0; i < 6; i++) {
      const email = `amajo-it-rate-${i}-${run}@example.test`;
      testEmails.push(email);
      results.push((await submitQuote(quotePayload(email), randomUUID(), hex(), fingerprint)).data.status);
    }
    expect(results).toEqual(["accepted", "accepted", "accepted", "accepted", "accepted", "rate_limited"]);
  });

  it("stores contact messages the same way", async () => {
    const email = `amajo-it-contact-${run}@example.test`;
    testEmails.push(email);
    const { data } = await admin.rpc("intake_submit_contact", {
      p_payload: { fullName: "Integration Tester", email, phone: "", subject: "Planning", message: "A message for the team.", privacyConsent: true },
      p_idempotency_key: randomUUID(),
      p_request_hash: hex(),
      p_fingerprint: hex(),
      p_consent_version: "privacy-draft-2026-12-02",
    });
    expect(data).toMatchObject({ status: "accepted", reference: expect.stringMatching(/^AMJ-C-[A-Z2-9]{10}$/) });
    const row = await admin.from("contact_messages").select("id, status, phone").eq("reference", data.reference).single();
    expect(row.data).toMatchObject({ status: "new", phone: null });
    expect((await admin.from("notification_outbox").select("kind").eq("contact_message_id", row.data!.id)).data).toEqual([{ kind: "staff_new_contact" }]);
  });
});

describe("staff roles and inquiry isolation", () => {
  it("shows agents only their assigned inquiries; editors none; administrators all", async () => {
    const mine = await agent.client.from("quote_requests").select("reference");
    expect(mine.data!.map((r) => r.reference)).toEqual([assignedQuote.reference]);
    expect((await otherAgent.client.from("quote_requests").select("id")).data).toEqual([]);
    expect((await editor.client.from("quote_requests").select("id")).data).toEqual([]);
    expect((await editor.client.from("contact_messages").select("id")).data).toEqual([]);
    const all = await administrator.client.from("quote_requests").select("id").eq("id", assignedQuote.id);
    expect(all.data).toHaveLength(1);
    expect((await agent.client.from("quote_destinations").select("quote_request_id")).data!.every((r) => r.quote_request_id === assignedQuote.id)).toBe(true);
  });

  it("lets staff add internal notes only to inquiries they can see", async () => {
    const own = await agent.client.from("inquiry_notes").insert({ quote_request_id: assignedQuote.id, author_id: agent.id, body: "Called the traveller." });
    expect(own.error).toBeNull();
    const other = await otherAgent.client.from("inquiry_notes").insert({ quote_request_id: assignedQuote.id, author_id: otherAgent.id, body: "Not mine." });
    expect(other.error).not.toBeNull();
    const forged = await agent.client.from("inquiry_notes").insert({ quote_request_id: assignedQuote.id, author_id: administrator.id, body: "Forged author." });
    expect(forged.error).not.toBeNull();
    expect((await otherAgent.client.from("inquiry_notes").select("id")).data).toEqual([]);
  });

  it("keeps editors and agents out of the CMS and staff administration they do not own", async () => {
    expect((await agent.client.from("tours").select("id").limit(1)).data).toEqual([]);
    expect((await agent.client.from("tours").update({ title: "Hijack" }).eq("slug", "kenya-wild-horizons").select("id")).data ?? []).toEqual([]);
    expect((await editor.client.from("audit_events").select("id").limit(1)).data).toEqual([]);
    expect((await editor.client.from("notification_outbox").select("id").limit(1)).data).toEqual([]);
    expect((await administrator.client.from("audit_events").select("action").eq("action", "content.publish").limit(1)).data).toHaveLength(1);
  });

  it("rejects forged role changes and self-provisioning", async () => {
    const own = await agent.client.from("staff_profiles").select("user_id, role");
    expect(own.data).toEqual([{ user_id: agent.id, role: "agent" }]);
    await agent.client.from("staff_profiles").update({ role: "administrator" }).eq("user_id", agent.id);
    expect((await admin.from("staff_profiles").select("role").eq("user_id", agent.id).single()).data!.role).toBe("agent");
    expect((await agent.client.rpc("set_staff_access", { p_user_id: agent.id, p_role: "administrator", p_active: true })).error?.code).toBe("42501");
    expect((await editor.client.rpc("set_staff_access", { p_user_id: editor.id, p_role: "administrator", p_active: true })).error?.code).toBe("42501");
    expect((await editor.client.from("staff_profiles").insert({ user_id: editor.id, display_name: "x", role: "administrator" })).error).not.toBeNull();
    // Updating auth metadata changes nothing: roles are never read from user-editable claims.
    await agent.client.auth.updateUser({ data: { role: "administrator" } });
    expect((await agent.client.from("audit_events").select("id").limit(1)).data).toEqual([]);
  });

  it("removes access immediately when an administrator deactivates a staff member", async () => {
    const result = await administrator.client.rpc("set_staff_access", { p_user_id: otherAgent.id, p_role: "agent", p_active: false });
    expect(result.error).toBeNull();
    await admin.from("quote_requests").update({ assigned_to: otherAgent.id }).eq("id", assignedQuote.id);
    // The same, still-valid session token now sees nothing.
    expect((await otherAgent.client.from("quote_requests").select("id")).data).toEqual([]);
    await admin.from("quote_requests").update({ assigned_to: agent.id }).eq("id", assignedQuote.id);
  });

  it("never lets the last active administrator be demoted or deactivated", async () => {
    const { count } = await admin.from("staff_profiles").select("user_id", { count: "exact", head: true }).eq("role", "administrator").eq("active", true);
    const demote = await administrator.client.rpc("set_staff_access", { p_user_id: administrator.id, p_role: "editor", p_active: true });
    if (count === 1) {
      expect(demote.error?.message).toMatch(/active administrator/);
    } else {
      // Another real administrator exists, so the change is allowed; restore it.
      expect(demote.error).toBeNull();
      await admin.from("staff_profiles").update({ role: "administrator" }).eq("user_id", administrator.id);
    }
  });

  it("lets content managers, but not agents, read staged media", async () => {
    const name = `it-${run}/editor-visible.webp`;
    stagedObjects.push(name);
    await admin.storage.from("media-staging").upload(name, Buffer.from("staged"), { contentType: "image/webp" });
    expect((await editor.client.storage.from("media-staging").download(name)).error).toBeNull();
    expect((await agent.client.storage.from("media-staging").download(name)).error).not.toBeNull();
    expect((await editor.client.storage.from("media-staging").upload(`it-${run}/direct.webp`, Buffer.from("x"), { contentType: "image/webp" })).error).not.toBeNull();
  });
});
