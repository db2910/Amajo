import "server-only";
import {
  services,
  aboutContent,
  contactInformation,
  contactFAQs,
  policies,
  planningProcess,
} from "@/data/public-content";
import {
  destinations as fixtureHomeDestinations,
  featuredTours as fixtureFeaturedTours,
  verifiedTestimonials,
} from "@/data/homepage";
import type {
  AboutContent,
  BusinessPolicy,
  ContactInformation,
  PlanningStep,
  Service,
} from "./types";
import type {
  DestinationSummary,
  FAQ,
  Testimonial,
  Tour,
  TourSummary,
} from "@/features/catalog/types";
import { catalog } from "@/features/catalog/repository";
import { contentMode } from "@/features/published/mode";
import {
  readPublishedList,
  readPublishedOne,
  schemas,
} from "@/features/published/reader";

export type HomepageContent = {
  destinations: DestinationSummary[];
  featuredTours: TourSummary[];
  testimonials: Testimonial[];
};

export interface PublicContentRepository {
  services(): Promise<Service[]>;
  service(slug: string): Promise<Service | undefined>;
  about(): Promise<AboutContent>;
  contact(): Promise<{ information: ContactInformation; faqs: FAQ[] }>;
  policy(slug: string): Promise<BusinessPolicy | undefined>;
  planningProcess(): Promise<PlanningStep[]>;
  homepage(): Promise<HomepageContent>;
  serviceTours(service: Service): Promise<Tour[]>;
}

type ContentSource = Omit<PublicContentRepository, "service" | "serviceTours">;

const fixtureSource: ContentSource = {
  services: async () => services,
  about: async () => aboutContent,
  contact: async () => ({ information: contactInformation, faqs: contactFAQs }),
  policy: async (slug) => policies.find((p) => p.slug === slug),
  planningProcess: async () => planningProcess,
  homepage: async () => ({
    destinations: [...fixtureHomeDestinations],
    featuredTours: [...fixtureFeaturedTours],
    testimonials: [...verifiedTestimonials],
  }),
};

function missing(what: string): never {
  throw new Error(`Published ${what} content is missing`);
}

const publishedSource: ContentSource = {
  services: () => readPublishedList("service", schemas.service),
  about: async () => {
    const [about, team] = await Promise.all([
      readPublishedOne("page", "about", schemas.about),
      readPublishedList("team_member", schemas.team),
    ]);
    return { ...(about ?? missing("About")), team };
  },
  contact: async () => {
    const [page, settings] = await Promise.all([
      readPublishedOne("page", "contact", schemas.contactPage),
      readPublishedOne("site_settings", "site", schemas.contactInformation),
    ]);
    // Without a published, verified settings record, no contact channel is shown.
    return { information: settings ?? { verified: true }, faqs: page?.faqs ?? [] };
  },
  policy: async (slug) =>
    ["privacy", "terms", "permit-policy"].includes(slug)
      ? readPublishedOne("page", slug, schemas.policy)
      : undefined,
  planningProcess: async () =>
    (await readPublishedOne("page", "services", schemas.servicesPage))?.process ?? [],
  homepage: async () => {
    const [home, destinations, tours, testimonials] = await Promise.all([
      readPublishedOne("homepage", "home", schemas.homepage),
      catalog.destinations(),
      catalog.tours(),
      readPublishedList("testimonial", schemas.testimonial),
    ]);
    const items = (type: string) =>
      home?.sections.find((s) => s.type === type)?.items ?? [];
    const pick = <T extends { slug: string }>(records: T[], keys: string[]) =>
      keys.flatMap((key) => records.filter((r) => r.slug === key));
    return {
      destinations: pick(destinations, items("featured_destinations")),
      featuredTours: pick(tours, items("featured_tours")),
      testimonials: items("testimonials").flatMap((id) =>
        testimonials.filter((t) => t.id === id),
      ),
    };
  },
};

const current = () =>
  contentMode() === "supabase" ? publishedSource : fixtureSource;

export const publicContent: PublicContentRepository = {
  services: () => current().services(),
  service: async (slug) =>
    (await current().services()).find((s) => s.slug === slug),
  about: () => current().about(),
  contact: () => current().contact(),
  policy: (slug) => current().policy(slug),
  planningProcess: () => current().planningProcess(),
  homepage: () => current().homepage(),
  serviceTours: async (service) => {
    if (!service.experiences.length) return [];
    const candidates = (
      await Promise.all(
        service.countries.map((c) => catalog.toursForCountry(c)),
      )
    ).flat();
    return [...new Map(candidates.map((t) => [t.slug, t])).values()]
      .filter((t) => t.experiences.some((e) => service.experiences.includes(e)))
      .slice(0, 3);
  },
};
