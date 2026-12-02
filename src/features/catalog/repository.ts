import "server-only";
import {
  catalogAttractions,
  catalogDestinations,
  catalogExperiences,
  catalogTours,
  attractionKey,
} from "@/data/catalog";
import { contentMode } from "@/features/published/mode";
import { readPublishedList, schemas } from "@/features/published/reader";
import {
  createCatalogRepository,
  type CatalogRepository,
  type CatalogSource,
} from "./catalog-core";
import type { Attraction } from "./types";

export type { CatalogRepository } from "./catalog-core";

const fixtureSource: CatalogSource = {
  destinations: async () => catalogDestinations,
  attractions: async () => catalogAttractions,
  experiences: async () => catalogExperiences,
  tours: async () => catalogTours,
};

const publishedSource: CatalogSource = {
  destinations: () => readPublishedList("destination", schemas.destination),
  attractions: () => readPublishedList("attraction", schemas.attraction),
  experiences: () => readPublishedList("experience", schemas.experience),
  tours: () => readPublishedList("tour", schemas.tour),
};

const repositories = {
  fixtures: createCatalogRepository(fixtureSource),
  supabase: createCatalogRepository(publishedSource),
};

// Components consume this boundary. The source is chosen per call, so configuration
// errors surface at request/build time rather than at import.
const current = () => repositories[contentMode()];
export const catalog: CatalogRepository = {
  destinations: () => current().destinations(),
  destination: (slug) => current().destination(slug),
  attractions: (country) => current().attractions(country),
  attraction: (country, slug) => current().attraction(country, slug),
  experiences: () => current().experiences(),
  search: (filters) => current().search(filters),
  tour: (slug) => current().tour(slug),
  tours: () => current().tours(),
  toursForCountry: (country) => current().toursForCountry(country),
  toursForAttraction: (key) => current().toursForAttraction(key),
  related: (tour) => current().related(tour),
};

export function attractionHref(a: Pick<Attraction, "country" | "slug">) {
  return `/destinations/${attractionKey(a).replace("/", "/attractions/")}`;
}
