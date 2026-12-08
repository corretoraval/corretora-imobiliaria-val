import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => {
  const configuracaoSite = {
    findUnique: vi.fn(),
    upsert: vi.fn(),
  };
  const paginaSite = {
    findMany: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
  };
  return {
    prisma: {
      configuracaoSite,
      paginaSite,
      $transaction: vi.fn(),
    },
  };
});

const mockGetServerSession = vi.fn();
vi.mock("next-auth/next", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

let route: typeof import("./route");

type PrismaMock = {
  prisma: {
    configuracaoSite: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    paginaSite: {
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
};

let prismaMock: PrismaMock;

beforeAll(async () => {
  prismaMock = (await import("@/lib/prisma")) as unknown as PrismaMock;
  route = await import("./route");
});

beforeEach(() => {
  vi.clearAllMocks();
  mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
  prismaMock.prisma.$transaction.mockImplementation((operations) =>
    Promise.all(operations),
  );
});

describe("API /api/admin/conteudo PUT", () => {
  it("saves general settings without duplicate discriminator errors", async () => {
    const settings = {
      brandName: "Val Imóveis",
      tagline: "Confiança que abre portas.",
      phone: "(47) 99999-0000",
      whatsapp: "5547999990000",
      email: "contato@val.example",
      address: "Balneário Camboriú - SC",
      instagramUrl: "https://www.instagram.com/valdete_goncalvesdemelo/",
      creci: "CRECI/SC 56372-F",
      themePreset: "ametista-ouro",
      primaryColor: "#35104f",
      primaryHover: "#4a1768",
      accentColor: "#b58a3a",
      accentLightColor: "#d8bd82",
      backgroundColor: "#f8f5ef",
      titleFont: "cormorant",
      bodyFont: "manrope",
    };
    prismaMock.prisma.configuracaoSite.upsert.mockResolvedValue({
      id: "principal",
      ...settings,
    });

    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({ type: "settings", settings }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(prismaMock.prisma.configuracaoSite.upsert).toHaveBeenCalled();
  });

  it("saves structured Home content using the ContentManager payload", async () => {
    const content = {
      hero: {
        eyebrow: "Novo eyebrow",
        title: "Confiança que abre portas.",
        text: "Nova descrição",
      },
      services: [
        { key: "comprar", title: "Comprar", text: "Texto", href: "/imoveis" },
        { key: "alugar", title: "Alugar", text: "Texto", href: "/imoveis" },
        {
          key: "temporada",
          title: "Temporada",
          text: "Texto",
          href: "/imoveis",
        },
        {
          key: "administrar",
          title: "Administrar",
          text: "Texto",
          href: "/administracao",
        },
      ],
    };
    prismaMock.prisma.paginaSite.update.mockResolvedValue({
      slug: "home",
      content,
    });

    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({
          type: "page-content",
          pageContent: { slug: "home", content },
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(prismaMock.prisma.paginaSite.update).toHaveBeenCalledWith({
      where: { slug: "home" },
      data: { content },
    });
  });

  it("saves a page payload with the distinct page discriminator", async () => {
    const page = {
      slug: "contato",
      navigationLabel: "Contato",
      eyebrow: null,
      title: "Fale conosco",
      heading: "Entre em contato",
      intro: null,
      body: null,
      ctaLabel: null,
      ctaHref: null,
      seoTitle: null,
      seoDescription: null,
      isPublished: true,
      sortOrder: 4,
    };
    prismaMock.prisma.paginaSite.upsert.mockResolvedValue(page);

    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({ type: "page", page }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(response.status).toBe(200);
    expect(prismaMock.prisma.paginaSite.upsert).toHaveBeenCalled();
  });

  it("validates, persists and revalidates structured Contato content while preserving form keys", async () => {
    const content = {
      heroEyebrow: "Canais Diretos",
      heroTitle: "Fale com a Corretora Val",
      heroSubtitle: "Atendimento próximo em Balneário Camboriú.",
      introEyebrow: "Atendimento Humano",
      introTitle: "Estou à disposição.",
      introText: "Conte com nosso acompanhamento.",
      introSignature: "— Valdete Gonçalves de Melo · CRECI/SC 56372-F",
      whatsappLabel: "WhatsApp",
      whatsapp: "5547974007391",
      phoneLabel: "Telefone Comercial",
      phone: "(47) 97400-7391",
      emailLabel: "E-mail",
      email: "contato@corretoraval.com.br",
      instagramLabel: "Instagram",
      instagramHandle: "@corretoraval",
      instagramUrl: "https://www.instagram.com/valdete_goncalvesdemelo/",
      locationTitle: "Localização",
      address: "Balneário Camboriú — SC",
      hoursTitle: "Horário de Atendimento",
      businessHours: "Segunda a Sexta: 08:30 às 18:00",
      ctaTitle: "Prefere falar pelo WhatsApp?",
      ctaDescription: "Clique para conversar.",
      ctaPrimaryLabel: "Falar pelo WhatsApp",
      ctaPrimaryHref: "",
      ctaSecondaryLabel: "Ver imóveis",
      ctaSecondaryHref: "/imoveis",
      formTitle: "Envie uma Mensagem",
      formButtonText: "Enviar Mensagem",
    };

    prismaMock.prisma.paginaSite.update.mockResolvedValue({
      slug: "contato",
      content,
    });

    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({
          type: "page-content",
          pageContent: { slug: "contato", content },
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { revalidatePath } = await import("next/cache");
    expect(response.status).toBe(200);
    expect(prismaMock.prisma.paginaSite.update).toHaveBeenCalledWith({
      where: { slug: "contato" },
      data: { content },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/contato", "page");
  });

  it("rejects invalid Contato structured payload with HTTP 400", async () => {
    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({
          type: "page-content",
          pageContent: {
            slug: "contato",
            content: {
              heroTitle: "",
              introTitle: "Ok",
              email: "email-invalido",
              ctaTitle: "CTA",
              ctaPrimaryLabel: "Botão",
            },
          },
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(response.status).toBe(400);
    expect(prismaMock.prisma.paginaSite.update).not.toHaveBeenCalled();
  });

  it("validates, persists and revalidates structured Autoridade content", async () => {
    const content = {
      heroEyebrow: "Confiança & Experiência",
      heroTitle: "Experiência consolidada no mercado local",
      heroSubtitle: "Atuação desde 1990.",
      statsEyebrow: "Prova de Autoridade",
      statsTitle: "Números e credibilidade",
      statsSubtitle: "Segurança em cada etapa.",
      stats: [
        { value: "+35 Anos", label: "Experiência" },
        { value: "100%", label: "Vistorias" },
      ],
      trustBadge: "Credibilidade",
      trustTitle: "Decisões seguras",
      trustDescription: "Acompanhamento próximo.",
      differentials: [
        { title: "Avaliação Realista", description: "Preço justo." },
      ],
      testimonialsEyebrow: "Depoimentos",
      testimonialsTitle: "Clientes satisfeitos",
      testimonialsSubtitle: "Relatos autorizados.",
      ctaTitle: "Converse conosco",
      ctaDescription: "Atendimento personalizado.",
      ctaPrimaryLabel: "Falar pelo WhatsApp",
      ctaPrimaryHref: "https://wa.me/5547974007391",
      ctaSecondaryLabel: "Conhecer imóveis",
      ctaSecondaryHref: "/imoveis",
    };

    prismaMock.prisma.paginaSite.update.mockResolvedValue({
      slug: "autoridade",
      content,
    });

    const response = await route.PUT(
      new Request("http://localhost/api/admin/conteudo", {
        method: "PUT",
        body: JSON.stringify({
          type: "page-content",
          pageContent: { slug: "autoridade", content },
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { revalidatePath } = await import("next/cache");
    expect(response.status).toBe(200);
    expect(prismaMock.prisma.paginaSite.update).toHaveBeenCalledWith({
      where: { slug: "autoridade" },
      data: { content },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/autoridade", "page");
  });
});
