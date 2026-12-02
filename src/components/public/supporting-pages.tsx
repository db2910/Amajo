import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Leaf,
  MapPin,
  MessageCircle,
  Mail,
  Phone,
} from "lucide-react";
import {
  Container,
  Section,
  SectionHeading,
} from "@/components/layout/primitives";
import { Button } from "@/components/ui/button";
import {
  Breadcrumbs,
  FAQList,
  FAQSection,
  QuoteCTA,
  TourCollection,
} from "./catalog-primitives";
import { MediaGallery } from "./media-gallery";
import { MediaCredit } from "./media-credit";
import { ContactForm } from "./contact-form";
import { catalog } from "@/features/catalog/repository";
import { publicContent } from "@/features/content/repository";
import type { BusinessPolicy, Service } from "@/features/content/types";
import { media } from "@/data/catalog";
import type { PlanningStep } from "@/features/content/types";

function ServicePlannerCTA({ href = "/request-a-quote" }: { href?: string }) {
  return (
    <Section className="py-12 md:py-16">
      <Container>
        <div className="rounded-xl bg-cocoa p-7 text-background md:p-12">
          <h2 className="section-title">Start planning your trip</h2>
          <p className="mt-4 max-w-xl text-background/85">
            Put your destinations, dates and preferences together in the journey
            planner and send them to the AMAJO team.
          </p>
          <Button asChild className="mt-6">
            <Link href={href}>
              Open the journey planner <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </Container>
    </Section>
  );
}
export function PlanningProcess({ process }: { process: PlanningStep[] }) {
  if (!process.length) return null;
  return (
    <Section className="bg-sand/40">
      <Container>
        <SectionHeading title="How planning works" />
        <ol className="mt-7 grid list-decimal gap-y-6 pl-7 marker:font-semibold marker:text-primary md:grid-cols-3 md:gap-x-12">
          {process.map((item) => (
            <li key={item.title} className="pl-2">
              <h3 className="text-2xl">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] overflow-hidden rounded-lg border bg-card sm:flex sm:flex-col">
      <div className="relative bg-sand sm:h-36">
        <Image
          src={service.image.src}
          alt={service.image.alt}
          fill
          sizes="(max-width: 639px) 80px, (max-width: 1023px) 50vw, 640px"
          className="object-cover"
        />
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="text-xl leading-snug md:text-2xl">
          <Link
            href={`/services/${service.slug}`}
            className="inline-flex min-h-11 items-center gap-2 text-primary underline-offset-4 hover:underline"
          >
            {service.name}
            <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">{service.summary}</p>
        {service.image.license && (
          <p className="mt-3 text-xs text-muted-foreground">
            <MediaCredit media={service.image} />
          </p>
        )}
      </div>
    </article>
  );
}
export async function ServicesPage() {
  const [services, planningProcess] = await Promise.all([
    publicContent.services(),
    publicContent.planningProcess(),
  ]);
  const itinerary = services.find(
    (service) => service.category === "itinerary-planning",
  );
  const experiences = services.filter(
    (service) => service.category === "experiences",
  );
  const travelStyles = services.filter(
    (service) => service.category === "travel-styles",
  );
  const arrangements = services.filter(
    (service) => service.category === "journey-details",
  );

  return (
    <>
      <Section className="bg-sand/30 pt-4 pb-10 md:pt-6 md:pb-14">
        <Container>
          <Breadcrumbs items={[{ name: "Services" }]} />
          <div className="grid items-center gap-7 pt-3 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
            <div>
              <h1 className="display-title">Custom travel in East Africa</h1>
              {itinerary && (
                <p className="mt-5 max-w-xl text-lg text-muted-foreground">
                  {itinerary.summary}
                </p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
                {itinerary && (
                  <Button asChild>
                    <Link href={`/services/${itinerary.slug}`}>
                      {itinerary.name}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </Button>
                )}
                <Link
                  href="#services"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4"
                >
                  Browse services
                </Link>
              </div>
            </div>
            <figure>
              <div className="relative aspect-[16/9] overflow-hidden rounded-t-[4rem] rounded-b-xl sm:rounded-t-[7rem]">
                <Image
                  src={media.mara.src}
                  alt={media.mara.alt}
                  fill
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  priority
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-xs text-muted-foreground">
                <MediaCredit media={media.mara} />
              </figcaption>
            </figure>
          </div>
        </Container>
      </Section>
      <Section id="services" className="scroll-mt-24 py-12 md:py-16">
        <Container>
          <SectionHeading title="What would you like to experience?" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {experiences.map((service) => (
              <ServiceCard key={service.slug} service={service} />
            ))}
          </div>
        </Container>
      </Section>
      <Section className="bg-sage/5 py-12 md:py-16">
        <Container>
          <SectionHeading title="How would you like to travel?" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {travelStyles.map((service) => (
              <ServiceCard key={service.slug} service={service} />
            ))}
          </div>
        </Container>
      </Section>
      <Section className="py-12 md:py-16">
        <Container>
          <SectionHeading title="The practical details">
            <p>
              All tours longer than one day include accommodation for scheduled
              overnight stays. Specific properties and room types are confirmed
              in your tailored quote.
            </p>
          </SectionHeading>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {arrangements.map((service) => (
              <ServiceCard key={service.slug} service={service} />
            ))}
          </div>
        </Container>
      </Section>
      <PlanningProcess process={planningProcess} />
      <ServicePlannerCTA />
    </>
  );
}
export async function ServicePage({ service }: { service: Service }) {
  const [destinations, tours] = await Promise.all([
    catalog.destinations(),
    publicContent.serviceTours(service),
  ]);
  const serviceDestinations = destinations.filter((destination) =>
    service.countries.includes(destination.slug),
  );
  const plannerHref = `/request-a-quote?service=${service.slug}`;
  return (
    <>
      <Section className="bg-sand/30 pt-0 pb-10 md:pt-2 md:pb-14">
        <Container>
          <Breadcrumbs
            items={[
              { name: "Services", href: "/services" },
              { name: service.name },
            ]}
          />
          <div className="grid min-w-0 items-center gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
            <figure className="min-w-0 lg:order-last">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-sand sm:aspect-[16/8] lg:aspect-[5/4]">
                <Image
                  src={service.image.src}
                  alt={service.image.alt}
                  fill
                  loading="eager"
                  fetchPriority="high"
                  sizes="(max-width: 1023px) 100vw, (max-width: 1359px) 55vw, (max-width: 1920px) 690px, 36vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-2 text-xs text-muted-foreground">
                <MediaCredit media={service.image} />
              </figcaption>
            </figure>
            <div className="min-w-0">
              <h1 className="display-title text-balance">{service.name}</h1>
              <p className="mt-5 max-w-lg text-lg text-muted-foreground">
                {service.summary}
              </p>
              <Button asChild className="mt-6">
                <Link href={plannerHref}>
                  Plan with this service
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </Container>
      </Section>
      <Section className="py-12 md:py-16">
        <Container>
          <SectionHeading title="What to expect" />
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
            <MediaGallery
              images={service.gallery}
              title={service.name}
              layout="single"
            />
            <div className="min-w-0">
              <p className="text-muted-foreground">{service.overview}</p>
              <ul className="mt-5 divide-y border-y">
                {service.benefits.map((benefit) => (
                  <li key={benefit.title} className="py-3">
                    <h3 className="font-sans text-sm font-semibold">
                      {benefit.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {benefit.description}
                    </p>
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 font-sans text-sm font-semibold">
                Where to go
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {serviceDestinations.map((destination) => (
                  <li key={destination.slug}>
                    <Link
                      href={`/destinations/${destination.slug}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-primary hover:bg-sand/50"
                    >
                      {destination.name}
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </Section>
      {tours.length > 0 && (
        <Section className="bg-sand/35">
          <Container>
            <SectionHeading title="Sample itineraries">
              <p>
                Explore possible routes and paces. Dates, arrangements and
                prices are confirmed individually.
              </p>
            </SectionHeading>
            <div className="mt-7">
              <TourCollection tours={tours} />
            </div>
          </Container>
        </Section>
      )}
      <PlanningProcess process={service.process} />
      <Section className="py-12 md:py-16">
        <Container>
          <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
            <SectionHeading title="Frequently asked questions" />
            <FAQList faqs={service.faqs} />
          </div>
        </Container>
      </Section>
      <ServicePlannerCTA href={plannerHref} />
    </>
  );
}
export async function AboutPage() {
  const [about, destinations] = await Promise.all([
    publicContent.about(),
    catalog.destinations(),
  ]);
  return (
    <>
      <Section className="pb-10 md:pb-14">
        <Container>
          <div className="mx-auto max-w-4xl text-center">
            <p className="eyebrow text-primary">The spirit of AMAJO</p>
            <h1 className="display-title mt-6">
              Rooted in curiosity.
              <br />
              <span className="italic text-primary">
                Connected by a journey.
              </span>
            </h1>
            <p className="mx-auto mt-7 max-w-2xl text-lg text-muted-foreground">
              {about.introduction}
            </p>
          </div>
          <figure className="mt-12">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl md:aspect-[21/9]">
              <Image
                src={media.rwanda.src}
                alt={media.rwanda.alt}
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-3 text-xs text-muted-foreground">
              <MediaCredit media={media.rwanda} />
            </figcaption>
          </figure>
        </Container>
      </Section>
      <Section>
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className="eyebrow text-primary">
                Our story · The idea behind AMAJO
              </p>
              <h2 className="section-title mt-5">{about.story.title}</h2>
              {about.story.paragraphs.map((p) => (
                <p className="mt-6 text-muted-foreground" key={p}>
                  {p}
                </p>
              ))}
              <p className="mt-7 font-display text-2xl italic text-primary">
                The essence is in how a place makes you feel.
              </p>
            </div>
            <figure>
              <div className="relative aspect-[4/5] max-h-[32.5rem] overflow-hidden rounded-xl">
                <Image
                  src={media.uganda.src}
                  alt={media.uganda.alt}
                  fill
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-xs text-muted-foreground">
                <MediaCredit media={media.uganda} />
              </figcaption>
            </figure>
          </div>
        </Container>
      </Section>
      <Section className="bg-sand/45">
        <Container>
          <div className="grid gap-10 md:grid-cols-2">
            {[about.mission, about.vision].map((section, i) => (
              <div
                className="rounded-xl border bg-background p-8 md:p-10"
                key={section.key}
              >
                {i === 0 ? (
                  <Compass className="size-8 text-primary" aria-hidden="true" />
                ) : (
                  <Leaf className="size-8 text-sage" aria-hidden="true" />
                )}
                <p className="eyebrow mt-6 text-primary">Our {section.key}</p>
                <h2 className="mt-4 text-3xl">{section.title}</h2>
                {section.paragraphs.map((p) => (
                  <p className="mt-5 text-muted-foreground" key={p}>
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Container>
      </Section>
      <Section>
        <Container>
          <SectionHeading
            eyebrow="Our travel philosophy"
            title="A different way to see the journey."
          />
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {about.philosophy.map((section) => (
              <div
                key={section.key}
                className="border-t border-primary/30 pt-7"
              >
                <h3 className="text-2xl">{section.title}</h3>
                {section.paragraphs.map((p) => (
                  <p key={p} className="mt-4 text-muted-foreground">
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Container>
      </Section>
      <Section className="bg-sage/5">
        <Container>
          <SectionHeading
            eyebrow="Three countries. Many ways to feel them."
            title="East Africa, in your own rhythm."
          />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {destinations.map((d) => (
              <article
                key={d.slug}
                className="overflow-hidden rounded-xl border bg-card"
              >
                <div className="relative aspect-[4/3]">
                  <Image
                    src={d.image}
                    alt={d.imageAlt}
                    fill
                    sizes="(max-width: 767px) 100vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <div className="p-6">
                  <h3 className="text-3xl">{d.name}</h3>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {d.introduction}
                  </p>
                  <Link
                    href={`/destinations/${d.slug}`}
                    className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
                  >
                    Explore {d.name}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </Section>
      {about.team.length > 0 && (
        <Section>
          <Container>
            <SectionHeading title="The people behind your journey." />
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {about.team.map((member) => (
                <article key={member.id}>
                  <div className="relative aspect-square">
                    <Image
                      src={member.portrait.src}
                      alt={member.portrait.alt}
                      fill
                      sizes="33vw"
                      className="rounded-lg object-cover"
                    />
                  </div>
                  <h3 className="mt-4 text-2xl">{member.name}</h3>
                  <p>{member.role}</p>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {member.biography}
                  </p>
                </article>
              ))}
            </div>
          </Container>
        </Section>
      )}
      <Section>
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
            <SectionHeading
              eyebrow="Why travel with AMAJO"
              title="Thoughtful choices, from the first idea."
            />
            <div className="space-y-6">
              {[
                [
                  "Room for your interests",
                  "Start with what matters to you, rather than fitting into a fixed departure.",
                ],
                [
                  "Places that belong together",
                  "Consider the route and travel time as carefully as the highlights.",
                ],
                [
                  "Clarity about the details",
                  "Multi-day tours include overnight accommodation; specific arrangements are confirmed in your tailored quote.",
                ],
              ].map(([title, p]) => (
                <div key={title} className="border-b pb-6">
                  <h3 className="text-2xl">{title}</h3>
                  <p className="mt-3 text-muted-foreground">{p}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </Section>
      <QuoteCTA title="What will your East African story be?" />
    </>
  );
}
export async function ContactPage() {
  const { information, faqs } = await publicContent.contact();
  const configured = Boolean(
    information.email ||
    information.phone ||
    information.whatsapp ||
    information.office,
  );
  return (
    <>
      <Section className="bg-sand/35">
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="eyebrow text-primary">
                A conversation worth starting
              </p>
              <h1 className="display-title mt-5">
                Every journey begins
                <br />
                <span className="italic text-primary">with a hello.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg text-muted-foreground">
                A question, an idea, a place you’ve always wanted to see. Make
                room for your next East African story.
              </p>
              <Button asChild className="mt-7" variant="outline">
                <Link href="/request-a-quote">
                  Explore the journey planner
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
            <figure>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                <Image
                  src={media.kivu.src}
                  alt={media.kivu.alt}
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 45vw"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-xs text-muted-foreground">
                <MediaCredit media={media.kivu} />
              </figcaption>
            </figure>
          </div>
        </Container>
      </Section>
      <Section>
        <Container>
          <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <SectionHeading
                eyebrow="Get in touch"
                title="A little closer to your next adventure."
              />
              <div className="mt-7 space-y-4">
                {information.email && (
                  <a
                    href={`mailto:${information.email}`}
                    className="flex min-h-11 items-center gap-3 text-primary underline"
                  >
                    <Mail aria-hidden="true" className="size-5" />
                    {information.email}
                  </a>
                )}
                {information.phone && (
                  <a
                    href={`tel:${information.phone}`}
                    className="flex min-h-11 items-center gap-3 text-primary underline"
                  >
                    <Phone aria-hidden="true" className="size-5" />
                    {information.phone}
                  </a>
                )}
                {information.whatsapp && (
                  <a
                    href={`https://wa.me/${information.whatsapp.replace(/\D/g, "")}`}
                    className="flex min-h-11 items-center gap-3 text-primary underline"
                  >
                    <MessageCircle aria-hidden="true" className="size-5" />
                    Chat on WhatsApp
                  </a>
                )}
                {information.office && (
                  <div className="flex gap-3">
                    <MapPin
                      aria-hidden="true"
                      className="mt-1 size-5 shrink-0"
                    />
                    <div>
                      <p>{information.office.address}</p>
                      {information.office.mapHref && (
                        <a
                          className="inline-flex min-h-11 items-center text-primary underline"
                          href={information.office.mapHref}
                        >
                          View office map
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {!configured && (
                  <div className="rounded-lg border bg-sand/40 p-6">
                    <MessageCircle
                      className="size-6 text-sage"
                      aria-hidden="true"
                    />
                    <h2 className="mt-4 text-2xl">
                      Our contact channels, coming soon.
                    </h2>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Verified email, telephone, WhatsApp and office details are
                      awaiting business approval. Sending through this form is
                      not yet available.
                    </p>
                  </div>
                )}
              </div>
              <p className="mt-7 text-sm text-muted-foreground">
                Planning a whole journey? The three-step planner brings
                destinations, dates and travel preferences together.
              </p>
              <Link
                href="/request-a-quote"
                className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary"
              >
                Plan a tailored journey
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="min-w-0 rounded-xl border bg-card p-5 shadow-soft sm:p-8">
              <h2 className="mb-6 text-3xl">What’s on your mind?</h2>
              <ContactForm />
            </div>
          </div>
        </Container>
      </Section>
      <FAQSection faqs={faqs} />
    </>
  );
}
export function PolicyPage({ policy }: { policy: BusinessPolicy }) {
  return (
    <Section>
      <Container>
        <div className="mx-auto max-w-3xl">
          <Breadcrumbs items={[{ name: policy.title }]} />
          <p className="eyebrow mt-7 text-primary">Policy preparation</p>
          <h1 className="display-title mt-5">{policy.title}</h1>
          <p className="mt-6 text-lg text-muted-foreground">
            {policy.description}
          </p>
          <div className="mt-8 rounded-lg border border-primary/30 bg-primary/5 p-6">
            <h2 className="font-sans text-base font-semibold">
              Draft · Awaiting business review
            </h2>
            <p className="mt-3 text-sm">
              This is a development disclosure and a policy outline, not final
              approved policy. No approved booking, refund or permit terms are
              published here. Inquiry sending remains disabled.
            </p>
          </div>
          <div className="mt-10 space-y-10">
            {policy.sections.map((s) => (
              <section key={s.key}>
                <h2 className="text-2xl">{s.title}</h2>
                {s.paragraphs.map((p) => (
                  <p className="mt-4 leading-8 text-muted-foreground" key={p}>
                    {p}
                  </p>
                ))}
              </section>
            ))}
            <section className="border-t pt-8">
              <h2 className="text-2xl">To be approved before publication</h2>
              <ul className="mt-5 list-disc space-y-3 pl-5 text-muted-foreground">
                {policy.reviewTopics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </section>
          </div>
          <nav
            aria-label="Policy pages"
            className="mt-10 flex flex-wrap gap-5 border-t pt-5"
          >
            {[
              { slug: "privacy", label: "Privacy" },
              { slug: "terms", label: "Travel terms" },
              { slug: "permit-policy", label: "Permit planning" },
            ].map((p) => (
              <Link
                key={p.slug}
                href={`/${p.slug}`}
                aria-current={policy.slug === p.slug ? "page" : undefined}
                className="inline-flex min-h-11 items-center text-sm text-primary underline"
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
      </Container>
    </Section>
  );
}
