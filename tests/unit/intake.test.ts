import { describe, expect, it, vi } from "vitest";
import { quoteDefaults, type QuoteInput } from "@/features/inquiries/schemas";
import {
  clientFingerprint,
  CONSENT_VERSION,
  processSubmission,
  requestHash,
  submissionMessages,
  type IntakeDeps,
  type IntakeStore,
} from "@/features/inquiries/submission";
import {
  createReceiptToken,
  readReceiptToken,
  RECEIPT_MAX_AGE_SECONDS,
} from "@/features/inquiries/receipt";
import { catalogTours } from "@/data/catalog";
import { services } from "@/data/public-content";

const today = "2026-11-05";
const secret = "test-secret-that-is-at-least-32-characters";
const key = "6f1c3d1e-2a4b-4c5d-8e9f-0a1b2c3d4e5f";
const quote: QuoteInput = {
  ...quoteDefaults,
  countries: ["kenya"],
  tour: catalogTours[2].slug,
  fullName: "Example Traveler",
  email: "traveler@example.test",
  residence: "Rwanda",
  privacyConsent: true,
};
const contact = {
  fullName: "Example Traveler",
  email: "traveler@example.test",
  phone: "",
  subject: "Journey planning",
  message: "I would like to explore Rwanda.",
  privacyConsent: true,
};
const lookup = {
  tour: async (slug: string) => catalogTours.find((t) => t.slug === slug),
  service: async (slug: string) => services.find((s) => s.slug === slug),
};
const accepted = { status: "accepted" as const, reference: "AMJ-Q-ABCDEFGH23", acceptedAt: "2026-11-05T10:00:00Z" };
const deps = (store?: IntakeStore, extra: Partial<IntakeDeps> = {}): IntakeDeps => ({
  store,
  secret,
  clientAddress: "203.0.113.7",
  lookup,
  today,
  ...extra,
});

describe("durable intake flow", () => {
  it("reports success only with the committed reference, passing a minimal store request", async () => {
    const store = vi.fn<IntakeStore>(async () => accepted);
    const result = await processSubmission("quote", quote, { idempotencyKey: key }, deps(store));
    expect(result).toEqual({ success: true, status: "accepted", reference: accepted.reference, acceptedAt: accepted.acceptedAt });
    const [kind, args] = store.mock.calls[0];
    expect(kind).toBe("quote");
    expect(args).toMatchObject({ idempotencyKey: key, consentVersion: CONSENT_VERSION });
    expect(args.requestHash).toMatch(/^[a-f0-9]{64}$/);
    expect(args.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    // The raw client address is never sent to storage.
    expect(JSON.stringify(args)).not.toContain("203.0.113.7");
  });

  it("returns the original receipt when a retry is replayed", async () => {
    const store = vi.fn<IntakeStore>(async () => ({ ...accepted, status: "replayed" }));
    expect(await processSubmission("quote", quote, { idempotencyKey: key }, deps(store))).toMatchObject({
      success: true,
      status: "replayed",
      reference: accepted.reference,
    });
  });

  it.each([
    ["rate_limited", "rate_limited", submissionMessages.rateLimited],
    ["conflict", "conflict", submissionMessages.conflict],
    ["invalid", "invalid", submissionMessages.invalid],
  ] as const)("maps a %s store result without claiming success", async (status, expected, message) => {
    const result = await processSubmission("quote", quote, { idempotencyKey: key }, deps(async () => ({ status })));
    expect(result).toMatchObject({ success: false, status: expected, formError: message });
  });

  it("maps server-side reference rejections to the relevant field", async () => {
    const result = await processSubmission(
      "quote",
      quote,
      { idempotencyKey: key },
      deps(async () => ({ status: "invalid", field: "tour" })),
    );
    expect(result).toMatchObject({ success: false, fieldErrors: { tour: [expect.any(String)] } });
  });

  it("keeps the visitor's input retryable when storage fails", async () => {
    const result = await processSubmission(
      "contact",
      contact,
      { idempotencyKey: key },
      deps(async () => {
        throw new Error("connection reset with secret details");
      }),
    );
    expect(result).toEqual({ success: false, status: "error", fieldErrors: {}, formError: submissionMessages.error });
  });

  it("treats an accepted result without a reference as a failure", async () => {
    const result = await processSubmission("contact", contact, { idempotencyKey: key }, deps(async () => ({ status: "accepted" })));
    expect(result.success).toBe(false);
  });

  it("is unavailable, not successful, when storage is not configured", async () => {
    expect(await processSubmission("contact", contact, { idempotencyKey: key }, deps(undefined))).toMatchObject({
      success: false,
      status: "unavailable",
    });
    expect(
      await processSubmission("contact", contact, { idempotencyKey: key }, deps(async () => accepted, { secret: undefined })),
    ).toMatchObject({ status: "unavailable" });
  });

  it("stores nothing for honeypot submissions, invalid payloads, invalid context or a missing key", async () => {
    const store = vi.fn<IntakeStore>(async () => accepted);
    expect(await processSubmission("contact", contact, { idempotencyKey: key, website: "https://spam.test" }, deps(store))).toMatchObject({ success: false });
    expect(await processSubmission("contact", { ...contact, email: "bad" }, { idempotencyKey: key }, deps(store))).toMatchObject({ status: "invalid" });
    expect(await processSubmission("quote", { ...quote, tour: "invented" }, { idempotencyKey: key }, deps(store))).toMatchObject({
      status: "invalid",
      fieldErrors: { tour: [expect.any(String)] },
    });
    expect(await processSubmission("contact", contact, { idempotencyKey: "not-a-uuid" }, deps(store))).toMatchObject({ status: "invalid" });
    expect(await processSubmission("contact", contact, undefined, deps(store))).toMatchObject({ status: "invalid" });
    expect(store).not.toHaveBeenCalled();
  });
});

describe("request hashing and fingerprints", () => {
  it("hashes the same request identically regardless of key order", () => {
    expect(requestHash({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(requestHash({ b: [1, { d: 3, c: 2 }], a: 1 }));
    expect(requestHash({ a: 1 })).not.toBe(requestHash({ a: 2 }));
  });
  it("keys fingerprints by secret, form and address", () => {
    const base = clientFingerprint(secret, "quote", "203.0.113.7");
    expect(base).toBe(clientFingerprint(secret, "quote", "203.0.113.7"));
    expect(base).not.toBe(clientFingerprint(`${secret}x`, "quote", "203.0.113.7"));
    expect(base).not.toBe(clientFingerprint(secret, "contact", "203.0.113.7"));
    expect(base).not.toBe(clientFingerprint(secret, "quote", "203.0.113.8"));
  });
});

describe("signed quote receipts", () => {
  const receipt = { reference: "AMJ-Q-ABCDEFGH23", acceptedAt: "2026-11-05T10:00:00Z" };
  const now = Date.parse("2026-11-05T10:00:00Z");
  it("round-trips a valid receipt", () => {
    expect(readReceiptToken(secret, createReceiptToken(secret, receipt, now), now + 1000)).toEqual(receipt);
  });
  it("rejects tampering, another secret, expiry and malformed tokens", () => {
    const token = createReceiptToken(secret, receipt, now);
    const [body, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ r: "AMJ-Q-ZZZZZZZZZZ", a: receipt.acceptedAt, e: now / 1000 + 999 })).toString("base64url");
    expect(readReceiptToken(secret, `${forged}.${signature}`, now)).toBeNull();
    expect(readReceiptToken(`${secret}x`, token, now)).toBeNull();
    expect(readReceiptToken(secret, token, now + (RECEIPT_MAX_AGE_SECONDS + 1) * 1000)).toBeNull();
    for (const bad of [undefined, "", body, `${token}.x`, "a.b", "x".repeat(600)])
      expect(readReceiptToken(secret, bad, now)).toBeNull();
  });
});
