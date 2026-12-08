import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Share2,
} from "lucide-react";
import type { Metadata } from "next";
import { ContactForm } from "@/components/forms/contact-form";
import { CTASection } from "@/components/site/cta-section";
import { PageHero } from "@/components/site/page-hero";
import { prisma } from "@/lib/prisma";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";
import {
  getPageSeo,
  getSiteSettings,
  normalizeContatoPageContent,
} from "@/lib/site-content";

export const dynamic = "force-dynamic";

function formatWhatsappDisplay(digits: string) {
  const local =
    digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return digits;
}

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageSeo("contato");
  const title =
    seo.title ??
    "Contato | Atendimento Imobiliário em Balneário Camboriú | Corretora Val";
  const description =
    seo.description ??
    "Fale com a Corretora Val por WhatsApp ou formulário. Atendimento especializado para compra, venda, locação e administração em Balneário Camboriú.";

  return {
    title,
    description,
    alternates: {
      canonical: "/contato",
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: `${SITE_URL}/contato`,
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

export default async function ContatoPage() {
  const [settings, dbFields, contatoPage] = await Promise.all([
    getSiteSettings(),
    prisma.campoContato
      .findMany({ where: { isActive: true }, orderBy: { order: "asc" } })
      .catch(() => []),
    prisma.paginaSite
      .findUnique({ where: { slug: "contato" }, select: { content: true } })
      .catch(() => null),
  ]);

  const pageContent = (contatoPage?.content ?? {}) as Record<string, unknown>;
  const c = normalizeContatoPageContent(contatoPage?.content);
  const formTexts = {
    formTitle: (pageContent.formTitle as string) || "Envie uma Mensagem",
    formSubtitle:
      (pageContent.formSubtitle as string) ??
      "Preencha o formulário abaixo e eu entrarei em contato diretamente com a orientação certa para o que você precisa.",
    formButtonText: (pageContent.formButtonText as string) || "Enviar Mensagem",
    formSuccessMessage:
      (pageContent.formSuccessMessage as string) ||
      "Obrigada pelo contato! Retornarei sua mensagem o mais breve possível.",
  };

  const effectivePhone = c.phone || settings.phone || "(47) 97400-7391";
  const effectivePhoneDigits = effectivePhone.replace(/\D/g, "");
  const effectiveWhatsappRaw = c.whatsapp || settings.whatsapp || "";
  const effectiveWhatsappDigits = effectiveWhatsappRaw.replace(/\D/g, "");
  const whatsappUrl = effectiveWhatsappDigits
    ? `https://wa.me/${effectiveWhatsappDigits}`
    : "#";
  const whatsappDisplay = c.whatsapp
    ? formatWhatsappDisplay(effectiveWhatsappDigits || c.whatsapp)
    : effectivePhone;
  const effectiveEmail = c.email || settings.email;
  const effectiveInstagramUrl = c.instagramUrl || settings.instagramUrl;
  const effectiveAddress = c.address || settings.address;
  const ctaPrimaryHref =
    c.ctaPrimaryHref ||
    (effectiveWhatsappDigits
      ? `https://wa.me/${effectiveWhatsappDigits}`
      : "https://wa.me/5547974007391");

  return (
    <main className="min-h-screen">
      <PageHero
        eyebrow={c.heroEyebrow || undefined}
        title={c.heroTitle}
        subtitle={c.heroSubtitle || undefined}
      />

      <section className="py-16 md:py-24 bg-white">
        <div className="shell">
          <div className="grid gap-12 lg:grid-cols-12 items-start">
            {/* Contact Info Sidebar */}
            <div className="lg:col-span-5 space-y-8">
              <div>
                {c.introEyebrow && (
                  <span className="text-xs font-extrabold tracking-[0.14em] text-[var(--gold)] uppercase block mb-2">
                    {c.introEyebrow}
                  </span>
                )}
                <h2 className="display text-3xl md:text-4xl text-[var(--plum)] leading-tight">
                  {c.introTitle}
                </h2>
                {c.introText && (
                  <p className="mt-4 text-sm text-[var(--ink-soft)] leading-relaxed">
                    {c.introText}
                  </p>
                )}
                {c.introSignature && (
                  <p className="mt-2 text-xs font-bold text-[var(--plum)]">
                    {c.introSignature}
                  </p>
                )}
              </div>

              {/* Channels Grid */}
              <div className="space-y-4">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="interactive flex items-center gap-4 rounded-2xl border p-5 bg-[var(--surface)] hover:border-[var(--gold-light)] hover:bg-white transition-all group"
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-xs group-hover:scale-105 transition-transform">
                    <MessageCircle size={22} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[var(--ink-soft)] uppercase block">
                      {c.whatsappLabel}
                    </span>
                    <strong className="text-base text-[var(--plum)] font-bold">
                      {whatsappDisplay}
                    </strong>
                  </div>
                </a>

                <a
                  href={
                    effectivePhoneDigits ? `tel:${effectivePhoneDigits}` : "#"
                  }
                  className="interactive flex items-center gap-4 rounded-2xl border p-5 bg-[var(--surface)] hover:border-[var(--gold-light)] hover:bg-white transition-all group"
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-[var(--plum)] text-white shadow-xs group-hover:scale-105 transition-transform">
                    <Phone size={20} />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[var(--ink-soft)] uppercase block">
                      {c.phoneLabel}
                    </span>
                    <strong className="text-base text-[var(--plum)] font-bold">
                      {effectivePhone}
                    </strong>
                  </div>
                </a>

                {effectiveEmail ? (
                  <a
                    href={`mailto:${effectiveEmail}`}
                    className="interactive flex items-center gap-4 rounded-2xl border p-5 bg-[var(--surface)] hover:border-[var(--gold-light)] hover:bg-white transition-all group"
                  >
                    <div className="flex size-12 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs group-hover:scale-105 transition-transform">
                      <Mail size={20} />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[var(--ink-soft)] uppercase block">
                        {c.emailLabel}
                      </span>
                      <strong className="text-base text-[var(--plum)] font-bold">
                        {effectiveEmail}
                      </strong>
                    </div>
                  </a>
                ) : null}

                {effectiveInstagramUrl && (
                  <a
                    href={effectiveInstagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive flex items-center gap-4 rounded-2xl border p-5 bg-[var(--surface)] hover:border-[var(--gold-light)] hover:bg-white transition-all group"
                  >
                    <div className="flex size-12 items-center justify-center rounded-xl bg-pink-600 text-white shadow-xs group-hover:scale-105 transition-transform">
                      <Share2 size={20} />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[var(--ink-soft)] uppercase block">
                        {c.instagramLabel}
                      </span>
                      <strong className="text-base text-[var(--plum)] font-bold">
                        {c.instagramHandle}
                      </strong>
                    </div>
                  </a>
                )}
              </div>

              {/* Hours & Location Box */}
              {(effectiveAddress || c.businessHours) && (
                <div className="rounded-2xl border bg-[var(--surface-muted)] p-6 space-y-3">
                  {effectiveAddress && (
                    <>
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--plum)] uppercase">
                        <MapPin size={16} className="text-[var(--gold)]" />{" "}
                        {c.locationTitle}
                      </div>
                      <p className="text-xs text-[var(--ink-soft)]">
                        {effectiveAddress}
                      </p>
                    </>
                  )}

                  {c.businessHours && (
                    <>
                      <div
                        className={`flex items-center gap-2 text-xs font-bold text-[var(--plum)] uppercase ${
                          effectiveAddress ? "pt-2 border-t" : ""
                        }`}
                      >
                        <Clock size={16} className="text-[var(--gold)]" />{" "}
                        {c.hoursTitle}
                      </div>
                      <p className="text-xs text-[var(--ink-soft)]">
                        {c.businessHours}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Form Column */}
            <div className="lg:col-span-7">
              <ContactForm
                contactEmail={settings.contactEmail}
                whatsapp={effectiveWhatsappDigits || settings.whatsapp}
                phone={effectivePhone}
                initialFields={dbFields}
                initialTexts={formTexts}
              />
            </div>
          </div>
        </div>
      </section>

      <CTASection
        title={c.ctaTitle}
        description={c.ctaDescription}
        primaryButtonText={c.ctaPrimaryLabel}
        primaryButtonHref={ctaPrimaryHref}
        secondaryButtonText={c.ctaSecondaryLabel}
        secondaryButtonHref={c.ctaSecondaryHref || "/imoveis"}
      />
    </main>
  );
}
