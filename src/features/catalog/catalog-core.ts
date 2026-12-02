import { searchTours } from "./query";
import type { TourSearch } from "./search";
import type { Attraction, Destination, Experience, Tour } from "./types";

export interface CatalogRepository {
  destinations(): Promise<Destination[]>;
  destination(slug: string): Promise<Destination | undefined>;
  attractions(country: string): Promise<Attraction[]>;
  attraction(country: string, slug: string): Promise<Attraction | undefined>;
  experiences(): Promise<Experience[]>;
  search(filters: TourSearch): Promise<ReturnType<typeof searchTours>>;
  tour(slug: string): Promise<Tour | undefined>;
  tours(): Promise<Tour[]>;
  toursForCountry(country: string): Promise<Tour[]>;
  toursForAttraction(key: string): Promise<Tour[]>;
  related(tour: Tour): Promise<Tour[]>;
}

/** Ordered collections of published (or fixture) records. Order is the curated order. */
export type CatalogSource = {
  destinations(): Promise<Destination[]>;
  attractions(): Promise<Attraction[]>;
  experiences(): Promise<Experience[]>;
  tours(): Promise<Tour[]>;
};

export function createCatalogRepository(source: CatalogSource): CatalogRepository {
  return {
    destinations: () => source.destinations(),
    destination: async (slug) => (await source.destinations()).find((d) => d.slug === slug),
    attractions: async (country) => (await source.attractions()).filter((a) => a.country === country),
    attraction: async (country, slug) =>
      (await source.attractions()).find((a) => a.country === country && a.slug === slug),
    experiences: () => source.experiences(),
    search: async (filters) => searchTours(await source.tours(), filters),
    tour: async (slug) => (await source.tours()).find((t) => t.slug === slug),
    tours: () => source.tours(),
    toursForCountry: async (country) =>
      (await source.tours()).filter((t) => t.countries.some((c) => c === country)),
    toursForAttraction: async (key) =>
      (await source.tours()).filter((t) => t.attractionKeys.includes(key)),
    related: async (tour) =>
      (await source.tours())
        .filter(
          (t) =>
            t.slug !== tour.slug &&
            (t.countries.some((c) => tour.countries.includes(c)) ||
              t.experiences.some((e) => tour.experiences.includes(e))),
        )
        .sort((a, b) => {
          const score = (t: Tour) =>
            t.countries.filter((c) => tour.countries.includes(c)).length * 2 +
            t.experiences.filter((e) => tour.experiences.includes(e)).length;
          return score(b) - score(a) || a.slug.localeCompare(b.slug);
        })
        .slice(0, 3),
  };
}
