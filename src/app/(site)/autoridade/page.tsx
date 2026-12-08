import type { Metadata } from "next";
import { AuthorityStats } from "@/components/institutional/authority-stats";
import { TestimonialsPlaceholder } from "@/components/institutional/testimonials-placeholder";
import { CTASection } from "@/components/site/cta-section";
import { PageHero } from "@/components/site/page-hero";
import { SectionTitle } from "@/components/site/section-title";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";
import {
  getAutoridadePageContent,
  getDepoimentos,
  getPageSeo,
} from "@/lib/site-content";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo("autoridade");
  const title =
    seo.title ?? "Autoridade e Experiência Imobiliária | Corretora Val";
  const description =
    seo.description ??
    "Confiança imobiliária em Balneário Camboriú e Camboriú. Mais de 35 anos de experiência, registro CRECI/SC 56372-F e sólida reputação na gestão patrimonial.";

  return {
    title,
    description,
    alternates: {
      canonical: "/autoridade",
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: `${SITE_URL}/autoridade`,
      siteName: "Corretora Val",
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

export default async function AutoridadePage() {
  const [depoimentos, c] = await Promise.all([
    getDepoimentos(),
    getAutoridadePageContent(),
  ]);

  return (
    <main className="min-h-screen">
      <PageHero
        eyebrow={c.heroEyebrow || undefined}
        title={c.heroTitle}
        subtitle={c.heroSubtitle || undefined}
      />

      {/* Stats & Trust Section */}
      <section className="py-16 md:py-24 bg-white">
        <div className="shell">
          <SectionTitle
            eyebrow={c.statsEyebrow || undefined}
            title={c.statsTitle}
            subtitle={c.statsSubtitle || undefined}
          />

          <AuthorityStats
            stats={c.stats}
            trustBadge={c.trustBadge}
            trustTitle={c.trustTitle}
            trustDescription={c.trustDescription}
            differentials={c.differentials}
          />
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-16 md:py-24 bg-[var(--surface-muted)] border-y">
        <TestimonialsPlaceholder
          testimonials={depoimentos}
          eyebrow={c.testimonialsEyebrow}
          title={c.testimonialsTitle}
          subtitle={c.testimonialsSubtitle}
        />
      </section>

      <CTASection
        title={c.ctaTitle}
        description={c.ctaDescription}
        primaryButtonText={c.ctaPrimaryLabel}
        primaryButtonHref={c.ctaPrimaryHref}
        secondaryButtonText={c.ctaSecondaryLabel}
        secondaryButtonHref={c.ctaSecondaryHref || "/imoveis"}
      />
    </main>
  );
}
