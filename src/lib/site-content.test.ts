import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => {
  return {
    prisma: {
      configuracaoSite: { findUnique: vi.fn() },
      paginaSite: { findMany: vi.fn(), findUnique: vi.fn() },
      depoimento: { findMany: vi.fn() },
      marcoHistorico: { findMany: vi.fn() },
      membroEquipe: { findMany: vi.fn() },
    },
  };
});

let siteContent: typeof import("./site-content");

type SiteContentPrismaMock = {
  prisma: {
    configuracaoSite: { findUnique: ReturnType<typeof vi.fn> };
    paginaSite: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
    depoimento: { findMany: ReturnType<typeof vi.fn> };
    marcoHistorico: { findMany: ReturnType<typeof vi.fn> };
    membroEquipe: { findMany: ReturnType<typeof vi.fn> };
  };
};

let prismaMock: SiteContentPrismaMock;

beforeAll(async () => {
  prismaMock = (await import(
    "@/lib/prisma"
  )) as unknown as SiteContentPrismaMock;
  siteContent = await import("./site-content");
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("site-content helpers and fallback behavior", () => {
  describe("getPageSeo", () => {
    it("returns the persisted SEO values and treats blank values as missing", async () => {
      prismaMock.prisma.paginaSite.findUnique
        .mockResolvedValueOnce({
          seoTitle: " Título sincronizado ",
          seoDescription: " Descrição sincronizada ",
        })
        .mockResolvedValueOnce({
          seoTitle: "   ",
          seoDescription: "",
        });

      await expect(siteContent.getPageSeo("home")).resolves.toEqual({
        title: "Título sincronizado",
        description: "Descrição sincronizada",
      });
      await expect(siteContent.getPageSeo("contato")).resolves.toEqual({
        title: null,
        description: null,
      });
    });
  });

  describe("getSiteSettings", () => {
    it("returns default fallback settings when database returns null", async () => {
      prismaMock.prisma.configuracaoSite.findUnique.mockResolvedValue(null);
      const settings = await siteContent.getSiteSettings();
      expect(settings).toBeDefined();
      expect(settings.themePreset).toBe("ametista-ouro");
      expect(settings.primaryColor).toBe("#35104f");
      expect(settings.brandName).toBe("Corretora Val");
    });

    describe("getHomeContent", () => {
      it("normalizes the persisted legacy hero without replacing saved values", async () => {
        prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
          content: {
            hero: {
              title: "Título salvo",
              text: "Descrição salva",
            },
          },
        });

        const content = await siteContent.getHomeContent();

        expect(content.hero.title).toBe("Título salvo");
        expect(content.hero.description).toBe("Descrição salva");
        expect(content.hero.attentionTitle).toBe("Cada chave, um novo começo.");
        expect(content.services).toHaveLength(4);
      });

      it("uses the fallback only for missing Home fields", async () => {
        prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
          content: {
            hero: { title: "Confiança editorial" },
            services: [
              {
                key: "comprar",
                title: "Comprar agora",
                text: "Texto editorial",
                href: "/imoveis",
              },
            ],
          },
        });

        const content = await siteContent.getHomeContent();

        expect(content.hero.title).toBe("Confiança editorial");
        expect(content.hero.description).toContain("trajetória");
        expect(content.services[0].title).toBe("Comprar agora");
        expect(content.services[1].title).toBe("Alugar");
      });
    });

    it("returns default fallback settings when database throws", async () => {
      prismaMock.prisma.configuracaoSite.findUnique.mockRejectedValue(
        new Error("DB offline"),
      );
      const settings = await siteContent.getSiteSettings();
      expect(settings).toBeDefined();
      expect(settings.themePreset).toBe("ametista-ouro");
      expect(settings.titleFont).toBe("cormorant");
    });

    it("returns custom settings when database query succeeds", async () => {
      prismaMock.prisma.configuracaoSite.findUnique.mockResolvedValue({
        id: "principal",
        brandName: "Val Imóveis",
        themePreset: "esmeralda",
        primaryColor: "#1a3a2a",
      });
      const settings = await siteContent.getSiteSettings();
      expect(settings.brandName).toBe("Val Imóveis");
      expect(settings.themePreset).toBe("esmeralda");
    });
  });

  describe("getDepoimentos", () => {
    it("returns empty array as fallback when database throws", async () => {
      prismaMock.prisma.depoimento.findMany.mockRejectedValue(
        new Error("DB error"),
      );
      const items = await siteContent.getDepoimentos();
      expect(items).toEqual([]);
    });

    it("returns published items ordered by sortOrder", async () => {
      prismaMock.prisma.depoimento.findMany.mockResolvedValue([
        { id: "1", clientName: "Ana", isPublished: true, sortOrder: 0 },
      ]);
      const items = await siteContent.getDepoimentos();
      expect(items).toHaveLength(1);
      expect(items[0].clientName).toBe("Ana");
    });
  });

  describe("getMarcosHistoricos", () => {
    it("returns empty array as fallback when database throws", async () => {
      prismaMock.prisma.marcoHistorico.findMany.mockRejectedValue(
        new Error("DB error"),
      );
      const items = await siteContent.getMarcosHistoricos();
      expect(items).toEqual([]);
    });

    it("returns items when query succeeds", async () => {
      prismaMock.prisma.marcoHistorico.findMany.mockResolvedValue([
        { id: "m1", year: 1989, title: "Início", sortOrder: 0 },
      ]);
      const items = await siteContent.getMarcosHistoricos();
      expect(items).toHaveLength(1);
      expect(items[0].year).toBe(1989);
    });
  });

  describe("getMembrosEquipe", () => {
    it("returns empty array as fallback when database throws", async () => {
      prismaMock.prisma.membroEquipe.findMany.mockRejectedValue(
        new Error("DB error"),
      );
      const items = await siteContent.getMembrosEquipe();
      expect(items).toEqual([]);
    });

    it("returns items when query succeeds", async () => {
      prismaMock.prisma.membroEquipe.findMany.mockResolvedValue([
        { id: "e1", name: "Valdete", role: "Fundadora", sortOrder: 0 },
      ]);
      const items = await siteContent.getMembrosEquipe();
      expect(items).toHaveLength(1);
      expect(items[0].name).toBe("Valdete");
    });
  });

  describe("getContatoPageContent", () => {
    it("preserves legacy records that only contain form texts and applies defaults", async () => {
      prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
        content: {
          formTitle: "Fale Conosco",
          formButtonText: "Enviar agora",
        },
      });

      const content = await siteContent.getContatoPageContent();

      expect(content.heroTitle).toBe("Vamos conversar?");
      expect(content.introTitle).toBe("Estou à disposição para te ouvir.");
      expect(content.businessHours).toContain("Segunda a Sexta");
      expect(content.phone).toBe("");
      expect(content.whatsapp).toBe("");
    });

    it("returns persisted fields and allows blank optional overrides without breaking", async () => {
      prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
        content: {
          heroTitle: "Fale diretamente com a Corretora Val",
          heroSubtitle: "",
          phone: "(47) 99999-1234",
          businessHours: "Segunda a Sábado: 09:00 às 18:00",
          ctaSecondaryLabel: "",
        },
      });

      const content = await siteContent.getContatoPageContent();

      expect(content.heroTitle).toBe("Fale diretamente com a Corretora Val");
      expect(content.heroSubtitle).toBe("");
      expect(content.phone).toBe("(47) 99999-1234");
      expect(content.businessHours).toBe("Segunda a Sábado: 09:00 às 18:00");
      expect(content.ctaSecondaryLabel).toBe("");
      expect(content.ctaTitle).toBe(
        "Prefere um atendimento imediato via WhatsApp?",
      );
    });
  });

  describe("getAutoridadePageContent", () => {
    it("returns defaults when database content is null", async () => {
      prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
        content: null,
      });

      const content = await siteContent.getAutoridadePageContent();

      expect(content.heroTitle).toBe(
        "Experiência que transforma negócios imobiliários em decisões seguras.",
      );
      expect(content.stats).toHaveLength(4);
      expect(content.differentials).toHaveLength(3);
    });

    it("merges partial stats and differentials without losing missing slots", async () => {
      prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
        content: {
          heroTitle: "Autoridade no Litoral Catarinense",
          trustBadge: "",
          stats: [{ value: "+36 Anos", label: "Atuação contínua" }],
          differentials: [
            {
              title: "Laudos Completos",
              description: "Registro detalhado de entrada e saída.",
            },
          ],
        },
      });

      const content = await siteContent.getAutoridadePageContent();

      expect(content.heroTitle).toBe("Autoridade no Litoral Catarinense");
      expect(content.trustBadge).toBe("");
      expect(content.stats[0]).toEqual({
        value: "+36 Anos",
        label: "Atuação contínua",
      });
      expect(content.stats[1]).toEqual(
        siteContent.fallbackAutoridadeContent.stats[1],
      );
      expect(content.differentials[0]).toEqual({
        title: "Laudos Completos",
        description: "Registro detalhado de entrada e saída.",
      });
      expect(content.differentials[1]).toEqual(
        siteContent.fallbackAutoridadeContent.differentials[1],
      );
    });
  });
});
