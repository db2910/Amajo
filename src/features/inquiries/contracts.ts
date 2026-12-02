import type { CountrySlug, ExperienceSlug } from "@/features/catalog/types";
import type { QuoteInput } from "./schemas";

export type QuoteTourOption = {
  slug: string;
  title: string;
  countries: CountrySlug[];
  experiences: ExperienceSlug[];
  durationDays: number;
  travelStyle: "budget" | "mid-range" | "luxury";
  image: string;
  imageAlt: string;
};
export type QuoteServiceOption = {
  slug: string;
  name: string;
  countries: CountrySlug[];
  experiences: ExperienceSlug[];
};
export type QuoteContext = {
  initial: Partial<QuoteInput>;
  selectedPlace?: string;
  error?: string;
};
export type SubmissionFailure = {
  success: false;
  status: "invalid" | "unavailable" | "rate_limited" | "conflict" | "error";
  fieldErrors: Record<string, string[]>;
  formError: string;
};
/** Returned only AFTER the durable intake transaction has committed. */
export type SubmissionSuccess = {
  success: true;
  status: "accepted" | "replayed";
  reference: string;
  acceptedAt: string;
};
export type SubmissionResult = SubmissionSuccess | SubmissionFailure;
/** Per-form-session values sent alongside the validated input. */
export type SubmissionMeta = { idempotencyKey: string; website?: string };
// Resolved from a signed, httpOnly server cookie set after a committed submission;
// never from a URL or client assertion.
export type ConfirmedInquiry = { reference: string; acceptedAt: string };

export function tourPrefill(tour: QuoteTourOption): Partial<QuoteInput> {
  return {
    tour: tour.slug,
    countries: [...tour.countries],
    experiences: [...tour.experiences],
    travelStyle: tour.travelStyle,
    recommendRoute: false,
  };
}
