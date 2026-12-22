export const revalidate = 30; // revalidate every 30s

import { KeyRound, Layers, ShoppingBag, Sun } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PropertyCard, type PropertyPurpose } from "@/components/property-card";
import { prisma } from "@/lib/prisma";
import {
  PROPERTY_STATUS_VALUES,
  type PropertyStatus,
} from "@/lib/property-status";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const title =
    "Imóveis em Balneário Camboriú e Camboriú | Venda, Locação e Temporada";
  const description =
    "Encontre casas, apartamentos e coberturas para comprar, alugar anual ou temporada em Balneário Camboriú, Camboriú e região com a Corretora Val.";

  return {
    title,
    description,
    alternates: {
      canonical: "/imoveis",
    },
    openGraph: {
      type: "website",
      locale: "pt_BR",
      url: `${SITE_URL}/imoveis`,
      siteName: "Corretora Val",
      title: `${title} | Corretora Val`,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Corretora Val`,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

const PAGE_SIZE = 12;

interface ImoveisPageProps {
  searchParams: Promise<{
    finalidade?: string;
    pagina?: string;
    status?: string;
  }>;
}

async function loadProperties(
  finalidadeFilter?: string,
  statusFilter?: string,
  page = 1,
) {
  try {
    const validPurpose = ["VENDA", "LOCACAO_ANUAL", "TEMPORADA"].includes(
      finalidadeFilter?.toUpperCase() || "",
    )
      ? (finalidadeFilter?.toUpperCase() as PropertyPurpose)
      : undefined;
    const normalizedStatus = statusFilter?.toUpperCase();
    const validStatus = PROPERTY_STATUS_VALUES.includes(
      normalizedStatus as PropertyStatus,
    )
      ? (normalizedStatus as PropertyStatus)
      : undefined;

    const where = {
      archivedAt: null,
      ...(validPurpose ? { purpose: validPurpose } : {}),
      ...(validStatus ? { status: validStatus } : {}),
    };

    const [totalCount, rows] = await Promise.all([
      prisma.imovel.count({ where }),
      prisma.imovel.findMany({
        where,
        orderBy: [
          { status: "asc" },
          { isFeatured: "desc" },
          { createdAt: "desc" },
        ],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: {
          photos: {
            orderBy: [{ isCover: "desc" }, { position: "asc" }],
          },
        },
      }),
    ]);

    return {
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / PAGE_SIZE)),
      currentPage: page,
      items: rows.map((r) => ({
        id: r.id,
        code: r.code,
        slug: r.slug,
        title: r.title,
        location: r.neighborhood ? `${r.neighborhood}, ${r.city}` : r.city,
        city: r.city,
        neighborhood: r.neighborhood,
        purpose: r.purpose as PropertyPurpose,
        status: r.status,
        price: r.salePrice ?? r.monthlyRent ?? r.dailyRate ?? null,
        salePrice: r.salePrice,
        monthlyRent: r.monthlyRent,
        dailyRate: r.dailyRate,
        propertyType: r.propertyType,
        bedrooms: r.bedrooms,
        suites: r.suites,
        bathrooms: r.bathrooms,
        parkingSpaces: r.parkingSpaces,
        privateArea: r.privateArea,
        isFeatured: r.isFeatured,
        features: r.features,
        photos: r.photos,
      })),
    };
  } catch (error) {
    console.error("Erro ao carregar imóveis:", error);
    return {
      totalCount: 0,
      totalPages: 1,
      currentPage: 1,
      items: [],
    };
  }
}

export default async function ImoveisPage({ searchParams }: ImoveisPageProps) {
  const { finalidade, pagina, status } = await searchParams;
  const currentPage = Math.max(1, Number.parseInt(pagina || "1", 10) || 1);
  const currentFilter = finalidade?.toUpperCase() || "TODOS";
  const currentStatus = PROPERTY_STATUS_VALUES.includes(
    status?.toUpperCase() as PropertyStatus,
  )
    ? (status?.toUpperCase() as PropertyStatus)
    : "";
  const {
    items: properties,
    totalCount,
    totalPages,
  } = await loadProperties(finalidade, currentStatus, currentPage);

  function buildPageHref(pageNumber: number) {
    const params = new URLSearchParams();
    if (finalidade) params.set("finalidade", finalidade.toLowerCase());
    if (currentStatus) params.set("status", currentStatus.toLowerCase());
    if (pageNumber > 1) params.set("pagina", String(pageNumber));
    const qs = params.toString();
    return `/imoveis${qs ? `?${qs}` : ""}`;
  }

  const filterTabs = [
    { id: "TODOS", label: "Todos os Imóveis", href: "/imoveis", icon: Layers },
    {
      id: "VENDA",
      label: "Comprar (Venda)",
      href: "/imoveis?finalidade=venda",
      icon: ShoppingBag,
    },
    {
      id: "LOCACAO_ANUAL",
      label: "Alugar (Locação)",
      href: "/imoveis?finalidade=locacao_anual",
      icon: KeyRound,
    },
    {
      id: "TEMPORADA",
      label: "Temporada",
      href: "/imoveis?finalidade=temporada",
      icon: Sun,
    },
  ];

  return (
    <main className="shell py-12 sm:py-16">
      {/* Cabeçalho */}
      <div className="max-w-3xl">
        <span className="eyebrow text-[var(--gold)]">Catálogo Exclusivo</span>
        <h1 className="display mt-2 text-4xl text-[var(--plum)] sm:text-5xl">
          Imóveis Selecionados
        </h1>
        <p className="mt-3 text-base text-[var(--ink-soft)] leading-relaxed">
          Encontre os melhores apartamentos, casas e coberturas em Balneário
          Camboriú, Camboriú e região com a garantia e o cuidado da Corretora
          Val.
        </p>
      </div>

      {/* Abas de Filtro por Finalidade */}
      <div className="mt-8 flex flex-wrap gap-2 sm:gap-3 border-b border-[var(--border,#e8e3d9)] pb-4">
        {filterTabs.map((tab) => {
          const isActive = currentFilter === tab.id;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`interactive inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-all ${
                isActive
                  ? "bg-[var(--plum)] text-white shadow-md"
                  : "bg-[var(--surface-muted,#faf8f5)] text-[var(--ink)] hover:bg-[var(--border,#eae5dc)] border border-transparent"
              }`}
            >
              <Icon
                size={14}
                className={
                  isActive ? "text-[var(--gold)]" : "text-[var(--ink-soft)]"
                }
              />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      <form method="get" action="/imoveis" className="mt-5 flex max-w-lg gap-2">
        {finalidade ? (
          <input
            type="hidden"
            name="finalidade"
            value={finalidade.toLowerCase()}
          />
        ) : null}
        <label className="min-w-0 flex-1">
          <span className="sr-only">Filtrar por disponibilidade</span>
          <select
            name="status"
            value={currentStatus}
            className="w-full rounded-xl border border-[var(--border,#d4cec4)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink)] focus:border-[var(--plum)] focus:outline-hidden"
          >
            <option value="">Todos os status</option>
            <option value="DISPONIVEL">Disponível</option>
            <option value="ALUGADO">Alugado</option>
            <option value="VENDIDO">Vendido</option>
            <option value="INDISPONIVEL">Indisponível no momento</option>
          </select>
        </label>
        <button
          type="submit"
          className="interactive rounded-xl bg-[var(--plum)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--plum-bright)]"
        >
          Filtrar
        </button>
      </form>

      {/* Listagem em Grade */}
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {properties.length === 0 ? (
          <div className="col-span-full rounded-3xl border border-dashed border-[var(--border,#d4cec4)] bg-[var(--surface-muted,#faf8f5)] p-12 text-center">
            <p className="text-base font-bold text-[var(--plum)]">
              Nenhum imóvel encontrado nesta categoria no momento.
            </p>
            <p className="mt-2 text-xs text-[var(--ink-soft)]">
              Entre em contato conosco para encomendar seu imóvel ideal ou volte
              a visualizar todos os imóveis.
            </p>
            <Link
              href="/imoveis"
              className="interactive mt-5 inline-flex rounded-full bg-[var(--plum)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--plum-bright)] transition-colors"
            >
              Ver todos os imóveis
            </Link>
          </div>
        ) : (
          properties.map((p) => <PropertyCard key={p.id} property={p} />)
        )}
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <nav
          aria-label="Paginação do catálogo de imóveis"
          className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-[var(--border,#e8e3d9)] pt-8 sm:flex-row"
        >
          <p className="text-xs text-[var(--ink-soft)]">
            Mostrando {(currentPage - 1) * PAGE_SIZE + 1} a{" "}
            {Math.min(currentPage * PAGE_SIZE, totalCount)} de {totalCount}{" "}
            imóveis
          </p>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildPageHref(currentPage - 1)}
                className="interactive inline-flex items-center gap-1 rounded-full border border-[var(--border,#d4cec4)] bg-white px-4 py-2 text-xs font-bold text-[var(--plum)] hover:border-[var(--plum)] hover:bg-[var(--surface-muted,#faf8f5)] transition-all"
              >
                ← Anterior
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border,#e8e3d9)] px-4 py-2 text-xs font-bold text-gray-300 cursor-not-allowed">
                ← Anterior
              </span>
            )}

            <span className="px-3 text-xs font-bold text-[var(--plum)]">
              Página {currentPage} de {totalPages}
            </span>

            {currentPage < totalPages ? (
              <Link
                href={buildPageHref(currentPage + 1)}
                className="interactive inline-flex items-center gap-1 rounded-full border border-[var(--border,#d4cec4)] bg-white px-4 py-2 text-xs font-bold text-[var(--plum)] hover:border-[var(--plum)] hover:bg-[var(--surface-muted,#faf8f5)] transition-all"
              >
                Próxima →
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border,#e8e3d9)] px-4 py-2 text-xs font-bold text-gray-300 cursor-not-allowed">
                Próxima →
              </span>
            )}
          </div>
        </nav>
      )}
    </main>
  );
}
