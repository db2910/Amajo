import { createHash, createHmac } from "node:crypto";
import { z } from "zod";
import {
  contactSchema,
  quoteSchema,
  type ContactInput,
  type QuoteInput,
} from "./schemas";
import type {
  SubmissionFailure,
  SubmissionResult,
} from "./contracts";

import { submissionMessages } from "./messages";

export { submissionMessages };

/** Version of the (draft) privacy notice the visitor consented to. */
export const CONSENT_VERSION = "privacy-draft-2026-12-02";

export type IntakeKind = "quote" | "contact";
export type IntakeStoreResult = {
  status: "accepted" | "replayed" | "conflict" | "rate_limited" | "invalid";
  reference?: string;
  acceptedAt?: string;
  field?: string;
};
export type IntakeStore = (
  kind: IntakeKind,
  args: {
    payload: Record<string, unknown>;
    idempotencyKey: string;
    requestHash: string;
    fingerprint: string;
    consentVersion: string;
  },
) => Promise<IntakeStoreResult>;
export type ContextLookup = {
  tour(slug: string): Promise<unknown>;
  service(slug: string): Promise<unknown>;
};
export type IntakeDeps = {
  /** Absent when durable storage is not configured; the result is then "unavailable". */
  store?: IntakeStore;
  secret?: string;
  clientAddress: string;
  lookup: ContextLookup;
  today?: string;
};

const failure = (
  status: SubmissionFailure["status"],
  formError: string,
  fieldErrors: Record<string, string[]> = {},
): SubmissionFailure => ({ success: false, status, fieldErrors, formError });

function invalid(error: z.ZodError): SubmissionFailure {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return failure("invalid", submissionMessages.invalid, fieldErrors);
}

type Validated<T> = { ok: true; data: T } | SubmissionFailure;

export async function validateQuoteSubmission(
  input: unknown,
  lookup: ContextLookup,
  today?: string,
): Promise<Validated<QuoteInput>> {
  const result = quoteSchema(today).safeParse(input);
  if (!result.success) return invalid(result.error);
  const errors: Record<string, string[]> = {};
  if (result.data.tour && !(await lookup.tour(result.data.tour)))
    errors.tour = ["Choose a recognized journey."];
  if (result.data.service && !(await lookup.service(result.data.service)))
    errors.service = ["Choose a recognized service."];
  if (Object.keys(errors).length)
    return failure("invalid", submissionMessages.context, errors);
  return { ok: true, data: result.data };
}

export async function validateContactSubmission(
  input: unknown,
): Promise<Validated<ContactInput>> {
  const result = contactSchema.safeParse(input);
  return result.success ? { ok: true, data: result.data } : invalid(result.error);
}

const metaSchema = z.object({
  idempotencyKey: z.uuid(),
  website: z.string().max(500).optional(),
});

/** Stable hash of the validated request, used to tell a retry from a different request. */
export function requestHash(data: unknown): string {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.keys(value as object)
              .sort()
              .map((k) => [k, canonical((value as Record<string, unknown>)[k])]),
          )
        : value;
  return createHash("sha256").update(JSON.stringify(canonical(data))).digest("hex");
}

/** Keyed hash of the client address: rate limits work without storing IP addresses. */
export function clientFingerprint(secret: string, kind: IntakeKind, address: string) {
  return createHmac("sha256", secret).update(`amajo-intake:${kind}:${address}`).digest("hex");
}

const fieldMessages: Record<string, string> = {
  tour: "Choose a recognized journey.",
  service: "Choose a recognized service.",
  countries: "Choose recognized destinations.",
  experiences: "Choose recognized experiences.",
  departureDate: "Choose a future travel date.",
};

/**
 * Validates and durably stores a quote or contact submission. Success is returned only
 * when the store confirms the transaction committed (or replays an earlier commit).
 */
export async function processSubmission(
  kind: IntakeKind,
  input: unknown,
  meta: unknown,
  deps: IntakeDeps,
): Promise<SubmissionResult> {
  const parsedMeta = metaSchema.safeParse(meta);
  if (!parsedMeta.success) return failure("invalid", submissionMessages.session);
  // Honeypot: people never see or fill this field. Nothing is stored.
  if (parsedMeta.data.website?.trim()) return failure("error", submissionMessages.error);

  const validated =
    kind === "quote"
      ? await validateQuoteSubmission(input, deps.lookup, deps.today)
      : await validateContactSubmission(input);
  if (!("ok" in validated)) return validated;
  if (!deps.store || !deps.secret)
    return failure("unavailable", submissionMessages.unavailable);

  let stored: IntakeStoreResult;
  try {
    stored = await deps.store(kind, {
      payload: validated.data as Record<string, unknown>,
      idempotencyKey: parsedMeta.data.idempotencyKey,
      requestHash: requestHash(validated.data),
      fingerprint: clientFingerprint(deps.secret, kind, deps.clientAddress),
      consentVersion: CONSENT_VERSION,
    });
  } catch {
    // Storage outage: nothing was confirmed, so the visitor keeps their input and retries.
    return failure("error", submissionMessages.error);
  }

  switch (stored.status) {
    case "accepted":
    case "replayed":
      if (!stored.reference || !stored.acceptedAt)
        return failure("error", submissionMessages.error);
      return {
        success: true,
        status: stored.status,
        reference: stored.reference,
        acceptedAt: stored.acceptedAt,
      };
    case "rate_limited":
      return failure("rate_limited", submissionMessages.rateLimited);
    case "conflict":
      return failure("conflict", submissionMessages.conflict);
    case "invalid":
      return stored.field && fieldMessages[stored.field]
        ? failure("invalid", submissionMessages.invalid, {
            [stored.field]: [fieldMessages[stored.field]],
          })
        : failure("invalid", submissionMessages.invalid);
  }
}
