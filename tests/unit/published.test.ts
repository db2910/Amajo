import { describe, expect, it } from "vitest";
import { publishedSchemas } from "@/features/published/schemas";
import { createCatalogRepository } from "@/features/catalog/catalog-core";
import {
  catalogAttractions,
  catalogDestinations,
  catalogExperiences,
  catalogTours,
} from "@/data/catalog";
import { aboutContent, policies, services } from "@/data/public-content";
import { resolveMediaSrc } from "@/lib/supabase/config";

const base = "https://abcdefghijklmnopqrst.supabase.co";
const schemas = publishedSchemas((src) => resolveMediaSrc(src, base));
const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value));

describe("published snapshot contracts", () => {
  it("accept every development record unchanged, proving snapshots match the public types", () => {
    for (const d of catalogDestinations) expect(schemas.destination.parse(roundTrip(d))).toEqual(d);
    for (const a of catalogAttractions) expect(schemas.attraction.parse(roundTrip(a))).toEqual(a);
    for (const e of catalogExperiences) expect(schemas.experience.parse(roundTrip(e))).toEqual(e);
    for (const t of catalogTours) expect(schemas.tour.parse(roundTrip(t))).toEqual(roundTrip(t));
    for (const s of services) expect(schemas.service.parse(roundTrip(s))).toEqual(s);
    for (const p of policies) expect(schemas.policy.parse(roundTrip(p))).toEqual(p);
    const { team, ...about } = aboutContent;
    expect(team).toEqual([]);
    expect(schemas.about.parse(roundTrip(about))).toEqual(about);
  });

  it("rejects snapshots that do not match the public types", () => {
    const tour = roundTrip(catalogTours[0]);
    expect(schemas.tour.safeParse({ ...tour, countries: ["tanzania"] }).success).toBe(false);
    expect(schemas.tour.safeParse({ ...tour, durationDays: 0 }).success).toBe(false);
    expect(schemas.tour.safeParse({ ...tour, contentSource: "invented" }).success).toBe(false);
    expect(schemas.contactInformation.safeParse({ email: "x", verified: true }).success).toBe(false);
    expect(schemas.testimonial.safeParse({ id: "1", quote: "q", attribution: "a", verified: false }).success).toBe(false);
  });

  it("maps uploaded images to the public bucket and rejects unsafe storage paths", () => {
    const media = { src: "storage:2026-12/0f1e2d3c-1111-4222-8333-944455566677.webp", alt: "A", caption: "" };
    expect(schemas.experience.shape.image.parse(media).src).toBe(
      `${base}/storage/v1/object/public/media-public/2026-12/0f1e2d3c-1111-4222-8333-944455566677.webp`,
    );
    expect(schemas.experience.shape.image.parse({ ...media, src: "/images/kigali.jpg" }).src).toBe("/images/kigali.jpg");
    expect(() => schemas.experience.shape.image.parse({ ...media, src: "storage:../secrets.webp" })).toThrow();
    expect(() => resolveMediaSrc("storage:2026-12/a.webp", undefined)).toThrow();
  });
});

describe("catalog repository over any source", () => {
  it("keeps curated order, country ownership, search and related tours", async () => {
    const repo = createCatalogRepository({
      destinations: async () => catalogDestinations,
      attractions: async () => catalogAttractions,
      experiences: async () => catalogExperiences,
      tours: async () => catalogTours,
    });
    expect((await repo.attractions("uganda")).map((a) => a.country)).toEqual(Array(5).fill("uganda"));
    expect(await repo.attraction("rwanda", "bwindi")).toBeUndefined();
    expect((await repo.tour(catalogTours[0].slug))?.title).toBe(catalogTours[0].title);
    expect(await repo.tour("missing")).toBeUndefined();
    const related = await repo.related(catalogTours[0]);
    expect(related.length).toBeLessThanOrEqual(3);
    expect(related.some((t) => t.slug === catalogTours[0].slug)).toBe(false);
  });
});
