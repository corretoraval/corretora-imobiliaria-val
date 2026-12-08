import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContentManager } from "./content-manager";

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const { unoptimized: _u, ...rest } = props;
    // biome-ignore lint/performance/noImgElement: mock element for unit test
    return <img {...rest} alt={String(rest.alt ?? "")} />;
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

vi.mock("@/lib/upload-file", () => ({
  uploadFile: vi.fn(),
}));

describe("ContentManager — edição estruturada de Contato e Autoridade", () => {
  let dbPages: Array<{
    slug: string;
    navigationLabel: string;
    eyebrow: string | null;
    title: string;
    heading: string;
    intro: string | null;
    body: string | null;
    ctaLabel: string | null;
    ctaHref: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
    isPublished: boolean;
    sortOrder: number;
    content: Record<string, unknown> | null;
  }>;

  beforeEach(() => {
    dbPages = [
      {
        slug: "home",
        navigationLabel: "Início",
        eyebrow: "BC",
        title: "Home",
        heading: "Heading Home",
        intro: null,
        body: null,
        ctaLabel: null,
        ctaHref: null,
        seoTitle: null,
        seoDescription: null,
        isPublished: true,
        sortOrder: 0,
        content: null,
      },
      {
        slug: "autoridade",
        navigationLabel: "Autoridade",
        eyebrow: "Confiança",
        title: "Autoridade",
        heading: "Heading Autoridade",
        intro: null,
        body: null,
        ctaLabel: null,
        ctaHref: null,
        seoTitle: "SEO Autoridade",
        seoDescription: "Descrição SEO Autoridade",
        isPublished: true,
        sortOrder: 3,
        content: null,
      },
      {
        slug: "contato",
        navigationLabel: "Contato",
        eyebrow: "Canais",
        title: "Contato",
        heading: "Heading Contato",
        intro: null,
        body: null,
        ctaLabel: null,
        ctaHref: null,
        seoTitle: "SEO Contato",
        seoDescription: "Descrição SEO Contato",
        isPublished: true,
        sortOrder: 7,
        content: {
          formTitle: "Formulário Preservado",
          formButtonText: "Enviar agora",
        },
      },
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (
          url === "/api/admin/conteudo" &&
          (!init?.method || init.method === "GET")
        ) {
          return new Response(JSON.stringify({ pages: dbPages }), {
            status: 200,
          });
        }
        if (url.startsWith("/api/admin/conteudo/page-content?slug=")) {
          const slug = new URL(`http://localhost${url}`).searchParams.get(
            "slug",
          );
          const found = dbPages.find((p) => p.slug === slug);
          return new Response(
            JSON.stringify({ slug, content: found?.content ?? null }),
            { status: 200 },
          );
        }
        if (url === "/api/admin/conteudo" && init?.method === "PUT") {
          const body = JSON.parse(String(init.body)) as {
            type: string;
            pageContent: { slug: string; content: Record<string, unknown> };
          };
          if (body.type === "page-content") {
            dbPages = dbPages.map((p) =>
              p.slug === body.pageContent.slug
                ? { ...p, content: body.pageContent.content }
                : p,
            );
            return new Response(
              JSON.stringify({
                page: dbPages.find((p) => p.slug === body.pageContent.slug),
              }),
              { status: 200 },
            );
          }
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("abre Contato no CMS, edita conteúdo estruturado, salva preservando textos do formulário e mantém após recarregar", async () => {
    const firstRender = render(<ContentManager />);

    const contatoBtn = await screen.findByRole("button", { name: "Contato" });
    fireEvent.click(contatoBtn);

    const toggleBtn = await screen.findByRole("button", {
      name: /Conteúdo Estruturado/i,
    });
    fireEvent.click(toggleBtn);

    const h1Input = await screen.findByLabelText(/Título \(H1\)/i);
    expect((h1Input as HTMLInputElement).value).toBe("Vamos conversar?");

    fireEvent.change(h1Input, {
      target: { value: "Atendimento Direto em Balneário Camboriú" },
    });

    const hoursInput = screen.getByLabelText(/Horários de atendimento/i);
    fireEvent.change(hoursInput, {
      target: { value: "Segunda a Sexta: 09:00 às 18:30" },
    });

    const saveButton = screen.getByRole("button", {
      name: /Salvar Conteúdo de Contato/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText(/Conteúdo estruturado salvo com sucesso\./i),
      ).not.toBeNull();
    });

    // Verifica persistência no banco simulado e preservação dos textos do formulário
    const savedContato = dbPages.find((p) => p.slug === "contato");
    expect(savedContato?.content?.heroTitle).toBe(
      "Atendimento Direto em Balneário Camboriú",
    );
    expect(savedContato?.content?.businessHours).toBe(
      "Segunda a Sexta: 09:00 às 18:30",
    );
    expect(savedContato?.content?.formTitle).toBe("Formulário Preservado");
    expect(savedContato?.content?.formButtonText).toBe("Enviar agora");
    expect(savedContato?.seoTitle).toBe("SEO Contato");

    // Simula atualização do navegador desmontando e remontando o componente
    firstRender.unmount();
    render(<ContentManager />);

    fireEvent.click(await screen.findByRole("button", { name: "Contato" }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Conteúdo Estruturado/i }),
    );

    const reloadedH1 = await screen.findByLabelText(/Título \(H1\)/i);
    expect((reloadedH1 as HTMLInputElement).value).toBe(
      "Atendimento Direto em Balneário Camboriú",
    );
    expect(
      (screen.getByLabelText(/Horários de atendimento/i) as HTMLInputElement)
        .value,
    ).toBe("Segunda a Sexta: 09:00 às 18:30");
  });

  it("abre Autoridade no CMS, edita conteúdo estruturado, salva e mantém após recarregar", async () => {
    const firstRender = render(<ContentManager />);

    const autoridadeBtn = await screen.findByRole("button", {
      name: "Autoridade",
    });
    fireEvent.click(autoridadeBtn);

    const toggleBtn = await screen.findByRole("button", {
      name: /Conteúdo Estruturado/i,
    });
    fireEvent.click(toggleBtn);

    const h1Input = await screen.findByLabelText(/Título \(H1\)/i);
    expect((h1Input as HTMLInputElement).value).toBe(
      "Experiência que transforma negócios imobiliários em decisões seguras.",
    );

    fireEvent.change(h1Input, {
      target: { value: "Tradição e Segurança no Litoral Catarinense" },
    });

    const statInputs = screen.getAllByLabelText(/Número \/ Valor/i);
    fireEvent.change(statInputs[0], {
      target: { value: "+36 Anos" },
    });

    const saveButton = screen.getByRole("button", {
      name: /Salvar Conteúdo de Autoridade/i,
    });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(
        screen.getByText(/Conteúdo estruturado salvo com sucesso\./i),
      ).not.toBeNull();
    });

    const savedAutoridade = dbPages.find((p) => p.slug === "autoridade");
    expect(savedAutoridade?.content?.heroTitle).toBe(
      "Tradição e Segurança no Litoral Catarinense",
    );
    expect(
      (
        savedAutoridade?.content?.stats as Array<{ value: string }> | undefined
      )?.[0]?.value,
    ).toBe("+36 Anos");
    expect(savedAutoridade?.seoTitle).toBe("SEO Autoridade");

    // Simula atualização do navegador
    firstRender.unmount();
    render(<ContentManager />);

    fireEvent.click(await screen.findByRole("button", { name: "Autoridade" }));
    fireEvent.click(
      await screen.findByRole("button", { name: /Conteúdo Estruturado/i }),
    );

    const reloadedH1 = await screen.findByLabelText(/Título \(H1\)/i);
    expect((reloadedH1 as HTMLInputElement).value).toBe(
      "Tradição e Segurança no Litoral Catarinense",
    );
    const reloadedStats = screen.getAllByLabelText(/Número \/ Valor/i);
    expect((reloadedStats[0] as HTMLInputElement).value).toBe("+36 Anos");
  });
});
