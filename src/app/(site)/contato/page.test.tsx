import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    configuracaoSite: { findUnique: vi.fn() },
    paginaSite: { findUnique: vi.fn() },
    campoContato: { findMany: vi.fn() },
  },
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/components/forms/contact-form", () => ({
  ContactForm: ({
    initialTexts,
    phone,
  }: {
    initialTexts: { formTitle: string };
    phone?: string | null;
  }) => (
    <div data-testid="contact-form">
      <span>{initialTexts.formTitle}</span>
      <span>{phone}</span>
    </div>
  ),
}));

let prismaMock: {
  prisma: {
    configuracaoSite: { findUnique: ReturnType<typeof vi.fn> };
    paginaSite: { findUnique: ReturnType<typeof vi.fn> };
    campoContato: { findMany: ReturnType<typeof vi.fn> };
  };
};

describe("ContatoPage pública", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = (await import("@/lib/prisma")) as unknown as typeof prismaMock;
    prismaMock.prisma.campoContato.findMany.mockResolvedValue([]);
    prismaMock.prisma.configuracaoSite.findUnique.mockResolvedValue({
      id: "principal",
      brandName: "Corretora Val",
      phone: "(47) 97400-7391",
      whatsapp: "5547974007391",
      email: "contato@corretoraval.com.br",
      contactEmail: "contato@corretoraval.com.br",
      address: "Balneário Camboriú — SC",
      instagramUrl: "https://www.instagram.com/valdete_goncalvesdemelo/",
      creci: "CRECI/SC 56372-F",
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renderiza dados persistidos no CMS e preserva textos do formulário e SEO independente", async () => {
    prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
      seoTitle: "SEO Customizado Contato",
      seoDescription: "Descrição SEO Customizada",
      content: {
        heroEyebrow: "Fale Conosco",
        heroTitle: "Atendimento Exclusivo em BC",
        heroSubtitle: "Orientação segura para seu imóvel.",
        introTitle: "Estamos prontos para atender você.",
        phone: "(47) 98888-7777",
        businessHours: "Segunda a Sexta: 09:00 às 17:30",
        ctaTitle: "Chame no WhatsApp Agora",
        formTitle: "Formulário do Banco",
      },
    });

    const mod = await import("./page");
    const metadata = await mod.generateMetadata();
    expect(metadata.title).toBe("SEO Customizado Contato");
    expect(metadata.description).toBe("Descrição SEO Customizada");

    const ui = await mod.default();
    render(ui);

    expect(
      screen.getByRole("heading", { name: "Atendimento Exclusivo em BC" }),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", {
        name: "Estamos prontos para atender você.",
      }),
    ).not.toBeNull();
    expect(screen.getAllByText("(47) 98888-7777").length).toBeGreaterThan(0);
    expect(screen.getByText("Segunda a Sexta: 09:00 às 17:30")).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Chame no WhatsApp Agora" }),
    ).not.toBeNull();
    expect(screen.getByText("Formulário do Banco")).not.toBeNull();
  });

  it("trata campos opcionais ausentes ou vazios sem provocar erros", async () => {
    prismaMock.prisma.configuracaoSite.findUnique.mockResolvedValue({
      id: "principal",
      brandName: "Corretora Val",
      phone: null,
      whatsapp: null,
      email: null,
      contactEmail: null,
      address: null,
      instagramUrl: null,
      creci: "CRECI/SC 56372-F",
    });
    prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
      content: {
        heroEyebrow: "",
        heroSubtitle: "",
        introEyebrow: "",
        introText: "",
        introSignature: "",
        businessHours: "",
        ctaSecondaryLabel: "",
      },
    });

    const mod = await import("./page");
    const ui = await mod.default();
    render(ui);

    expect(
      screen.getByRole("heading", { name: "Vamos conversar?" }),
    ).not.toBeNull();
    expect(screen.queryByText("Conhecer Nossos Imóveis")).toBeNull();
  });
});
