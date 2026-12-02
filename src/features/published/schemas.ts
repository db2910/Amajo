import { z } from "zod";
import type {
  Attraction,
  Destination,
  Experience,
  Media,
  Testimonial,
  Tour,
} from "@/features/catalog/types";
import type {
  AboutContent,
  BusinessPolicy,
  ContactInformation,
  ContentSection,
  PlanningStep,
  Service,
  TeamMember,
} from "@/features/content/types";

// Published snapshots are built by the database publish function. These schemas are the
// read boundary: a snapshot that does not match the public types is rejected, not rendered.
const country = z.enum(["rwanda", "uganda", "kenya"]);
const experience = z.enum([
  "wildlife-safaris",
  "gorilla-trekking",
  "cultural-experiences",
  "adventure-hiking",
  "luxury-experiences",
  "family-group-travel",
]);
const text = z.string();
const list = z.array(z.string());
const source = z.enum(["development-fixture", "business-verified"]);

/** `resolve` maps `storage:` sources to the public bucket URL. */
export function publishedSchemas(resolve: (src: string) => string) {
  const imageSrc = z.string().min(1).transform(resolve);
  const media = z.object({
    src: imageSrc,
    alt: z.string().min(1),
    caption: z.string(),
    sourceHref: z.string().url().optional(),
    license: z.object({ name: text, href: z.string().url() }).optional(),
  }) satisfies z.ZodType<Media, unknown>;
  const faq = z.object({ question: text, answer: text });
  const titled = z.object({ title: text, text });
  const step = z.object({ title: text, description: text }) satisfies z.ZodType<PlanningStep, unknown>;
  const section = z.object({ key: text, title: text, paragraphs: list }) satisfies z.ZodType<ContentSection, unknown>;

  const destination = z.object({
    slug: country,
    name: text,
    eyebrow: text,
    introduction: text,
    image: imageSrc,
    imageAlt: text,
    headline: text,
    story: list,
    experiences: z.array(experience),
    practical: z.array(titled),
    seasons: z.array(titled),
    faqs: z.array(faq),
    sources: z.array(z.object({ title: text, href: z.string().url() })),
  }) satisfies z.ZodType<Destination, unknown>;

  const experienceEntry = z.object({
    slug: experience,
    name: text,
    description: text,
    image: media,
  }) satisfies z.ZodType<Experience, unknown>;

  const attraction = z.object({
    slug: text,
    country,
    name: text,
    location: text,
    introduction: text,
    description: text,
    special: list,
    activities: list,
    guidance: list,
    gallery: z.array(media),
    faqs: z.array(faq),
    source: z.object({ title: text, href: z.string().url() }),
  }) satisfies z.ZodType<Attraction, unknown>;

  const tour = z.object({
    id: text,
    slug: text,
    title: text,
    countries: z.array(country).min(1),
    durationDays: z.number().int().min(1).max(60),
    experience,
    overview: text,
    image: imageSrc,
    imageAlt: text,
    startingPrice: z
      .object({ amountMinor: z.number().int().nonnegative(), currency: z.literal("USD") })
      .optional(),
    coverMedia: media.optional(),
    contentSource: source,
    experiences: z.array(experience).min(1),
    attractionKeys: list,
    budgetTier: z.enum(["budget", "mid-range", "luxury"]),
    createdAt: text,
    story: text,
    highlights: list,
    gallery: z.array(media),
    itinerary: z.array(
      z.object({
        day: z.number().int().min(1),
        title: text,
        description: text,
        activities: list,
        attractionKey: text.optional(),
        image: media.optional(),
        accommodation: text,
        meals: list.optional(),
      }),
    ),
    inclusions: list,
    exclusions: list,
    accommodation: text,
    difficulty: text,
    recommendations: list,
    packing: list,
    notes: list,
    faqs: z.array(faq),
  }) satisfies z.ZodType<Tour, unknown>;

  const service = z.object({
    slug: text,
    name: text,
    category: z.enum(["itinerary-planning", "experiences", "travel-styles", "journey-details"]),
    summary: text,
    introduction: text,
    overview: text,
    countries: z.array(country),
    experiences: z.array(experience),
    image: media,
    gallery: z.array(media),
    benefits: z.array(step),
    process: z.array(step),
    faqs: z.array(faq),
    contentSource: source,
  }) satisfies z.ZodType<Service, unknown>;

  const team = z.object({
    id: text,
    name: text,
    role: text,
    biography: text,
    portrait: media,
    verified: z.literal(true),
  }) satisfies z.ZodType<TeamMember, unknown>;

  const about = z.object({
    introduction: text,
    story: section,
    mission: section,
    vision: section,
    philosophy: z.array(section),
  }) satisfies z.ZodType<Omit<AboutContent, "team">, unknown>;

  const policy = z.object({
    slug: z.enum(["privacy", "terms", "permit-policy"]),
    title: text,
    description: text,
    status: z.enum(["draft", "approved"]),
    sections: z.array(section),
    reviewTopics: list,
  }) satisfies z.ZodType<BusinessPolicy, unknown>;

  const contactInformation = z.object({
    email: z.string().email().optional(),
    phone: text.optional(),
    whatsapp: text.optional(),
    office: z.object({ address: text, mapHref: z.string().url().optional() }).optional(),
    verified: z.literal(true),
  }) satisfies z.ZodType<ContactInformation, unknown>;

  const testimonial = z.object({
    id: text,
    quote: text,
    attribution: text,
    verified: z.literal(true),
  }) satisfies z.ZodType<Testimonial, unknown>;

  const homepage = z.object({
    sections: z.array(
      z.object({
        type: z.enum(["featured_destinations", "featured_tours", "testimonials"]),
        heading: text.optional(),
        items: list,
      }),
    ),
  });

  return {
    destination,
    experience: experienceEntry,
    attraction,
    tour,
    service,
    team,
    about,
    policy,
    contactInformation,
    contactPage: z.object({ faqs: z.array(faq) }),
    servicesPage: z.object({ process: z.array(step) }),
    testimonial,
    homepage,
  };
}
export type PublishedSchemas = ReturnType<typeof publishedSchemas>;
