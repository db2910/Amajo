import type { Metadata } from "next";
import { publicContent } from "@/features/content/repository";
import {
  HomeHero,
  FeaturedDestinations,
  FeaturedTours,
  ExperiencesAndStory,
  WhyAmajo,
  Testimonials,
  FinalCallToAction,
} from "@/components/public/homepage-sections";

export const metadata: Metadata = {
  title: "AMAJO — Discover the Essence of Africa",
  description:
    "Discover journeys through Rwanda, Uganda and Kenya. Wildlife, landscapes and cultural experiences, thoughtfully imagined around you.",
};

export default async function Home() {
  const content = await publicContent.homepage();
  return (
    <>
      <HomeHero />
      <FeaturedDestinations items={content.destinations} />
      <FeaturedTours items={content.featuredTours} />
      <ExperiencesAndStory />
      <WhyAmajo />
      <Testimonials items={content.testimonials} />
      <FinalCallToAction />
    </>
  );
}
