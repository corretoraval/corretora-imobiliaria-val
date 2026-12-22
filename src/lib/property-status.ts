export type PropertyStatus =
  | "DISPONIVEL"
  | "ALUGADO"
  | "VENDIDO"
  | "INDISPONIVEL";

export type PropertyPurpose = "VENDA" | "LOCACAO_ANUAL" | "TEMPORADA";

export const PROPERTY_STATUS_VALUES: PropertyStatus[] = [
  "DISPONIVEL",
  "ALUGADO",
  "VENDIDO",
  "INDISPONIVEL",
];

export const PROPERTY_STATUS_OPTIONS: Record<
  PropertyPurpose,
  Array<{ value: PropertyStatus; label: string }>
> = {
  VENDA: [
    { value: "DISPONIVEL", label: "Disponível" },
    { value: "VENDIDO", label: "Vendido" },
  ],
  LOCACAO_ANUAL: [
    { value: "DISPONIVEL", label: "Disponível" },
    { value: "ALUGADO", label: "Alugado" },
  ],
  TEMPORADA: [
    { value: "DISPONIVEL", label: "Disponível" },
    { value: "INDISPONIVEL", label: "Indisponível no momento" },
  ],
};

const STATUS_LABELS: Record<string, string> = {
  DISPONIVEL: "Disponível",
  ALUGADO: "Alugado",
  VENDIDO: "Vendido",
  INDISPONIVEL: "Indisponível no momento",
  RESERVADO: "Reservado",
  EM_NEGOCIACAO: "Em negociação",
  ARQUIVADO: "Arquivado",
};

export function getPropertyStatusLabel(status?: string | null) {
  return STATUS_LABELS[status ?? "DISPONIVEL"] ?? status ?? "Disponível";
}

export function getPropertyStatusClass(status?: string | null) {
  if (status === "ALUGADO" || status === "VENDIDO") {
    return "bg-rose-100 text-rose-800 border-rose-200";
  }
  if (status === "INDISPONIVEL") {
    return "bg-amber-100 text-amber-900 border-amber-200";
  }
  if (status === "DISPONIVEL" || !status) {
    return "bg-emerald-100 text-emerald-800 border-emerald-200";
  }
  return "bg-gray-100 text-gray-700 border-gray-200";
}

export function getSchemaAvailability(status?: string | null) {
  if (status === "VENDIDO") {
    return "https://schema.org/SoldOut";
  }
  if (status === "DISPONIVEL" || !status) {
    return "https://schema.org/InStock";
  }
  return "https://schema.org/OutOfStock";
}
