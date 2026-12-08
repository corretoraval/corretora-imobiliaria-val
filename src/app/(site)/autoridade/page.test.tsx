import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    paginaSite: { findUnique: vi.fn() },
    depoimento: { findMany: vi.fn() },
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

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const { unoptimized: _u, ...rest } = props;
    // biome-ignore lint/performance/noImgElement: mock element for unit test
    return <img {...rest} alt={String(rest.alt ?? "")} />;
  },
}));

let prismaMock: {
  prisma: {
    paginaSite: { findUnique: ReturnType<typeof vi.fn> };
    depoimento: { findMany: ReturnType<typeof vi.fn> };
  };
};

describe("AutoridadePage pública", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = (await import("@/lib/prisma")) as unknown as typeof prismaMock;
    prismaMock.prisma.depoimento.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it("renderiza conteúdo estruturado persistido no CMS e mantém SEO independente", async () => {
    prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
      seoTitle: "SEO Customizado Autoridade",
      seoDescription: "Descrição SEO Autoridade",
      content: {
        heroTitle: "Credibilidade Construída Desde 1990",
        statsTitle: "Indicadores Comprovados",
        stats: [
          { value: "+36 Anos", label: "História no setor" },
          { value: "100%", label: "Transparência" },
        ],
        trustTitle: "Assessoria Pessoal e Segura",
        differentials: [
          {
            title: "Vistoria Completa",
            description: "Laudos detalhados em cada locação.",
          },
        ],
        ctaTitle: "Fale com Nossa Especialista",
      },
    });

    const mod = await import("./page");
    const metadata = await mod.generateMetadata();
    expect(metadata.title).toBe("SEO Customizado Autoridade");
    expect(metadata.description).toBe("Descrição SEO Autoridade");

    const ui = await mod.default();
    render(ui);

    expect(
      screen.getByRole("heading", {
        name: "Credibilidade Construída Desde 1990",
      }),
    ).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Indicadores Comprovados" }),
    ).not.toBeNull();
    expect(screen.getByText("+36 Anos")).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Assessoria Pessoal e Segura" }),
    ).not.toBeNull();
    expect(screen.getByText("Vistoria Completa")).not.toBeNull();
    expect(
      screen.getByRole("heading", { name: "Fale com Nossa Especialista" }),
    ).not.toBeNull();
  });

  it("renderiza fallback completo sem erros quando content é null e opcionais estão ausentes", async () => {
    prismaMock.prisma.paginaSite.findUnique.mockResolvedValue({
      content: {
        heroEyebrow: "",
        heroSubtitle: "",
        trustBadge: "",
        ctaSecondaryLabel: "",
      },
    });

    const mod = await import("./page");
    const ui = await mod.default();
    render(ui);

    expect(
      screen.getByRole("heading", {
        name: "Experiência que transforma negócios imobiliários em decisões seguras.",
      }),
    ).not.toBeNull();
    expect(screen.getByText("+35 Anos")).not.toBeNull();
    expect(screen.queryByText("Conhecer Nossos Imóveis")).toBeNull();
  });
});
