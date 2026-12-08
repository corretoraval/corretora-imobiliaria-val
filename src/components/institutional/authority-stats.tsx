import { CheckCircle2, Shield } from "lucide-react";
import type {
  AuthorityDifferentialItem,
  AuthorityStatItem,
} from "@/lib/site-content";

interface AuthorityStatsProps {
  stats?: AuthorityStatItem[];
  trustBadge?: string;
  trustTitle?: string;
  trustDescription?: string;
  differentials?: AuthorityDifferentialItem[];
}

const defaultStats: AuthorityStatItem[] = [
  { value: "+35 Anos", label: "Mais de 35 anos de experiência" },
  { value: "100%", label: "Vistorias Detalhadas" },
  { value: "BC & Camboriú", label: "Atuação Especializada" },
  { value: "CRECI/SC", label: "56372-F" },
];

const defaultDifferentials: AuthorityDifferentialItem[] = [
  {
    title: "Avaliação de Mercado Realista",
    description:
      "Preço alinhado à realidade local de Balneário Camboriú e Camboriú.",
  },
  {
    title: "Análise Rigorosa de Crédito",
    description:
      "Garantia locatícia pré-aprovada para proteger seu aluguel mensal.",
  },
  {
    title: "Suporte Jurídico e Documental",
    description:
      "Contratos elaborados dentro das normas vigentes e Lei do Inquilinato.",
  },
];

export function AuthorityStats({
  stats = defaultStats,
  trustBadge = "Credibilidade Comprovada",
  trustTitle = "Decisões imobiliárias seguras amparadas por quem conhece cada rua.",
  trustDescription = "Diferente de grandes plataformas impessoais, na Corretora Val cada imóvel é acompanhado de perto por corretores credenciados, garantindo avaliação justa, fotos profissionais e filtragem rigorosa de interessados.",
  differentials = defaultDifferentials,
}: AuthorityStatsProps) {
  return (
    <div className="space-y-12">
      {/* Stats Cards */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={`${stat.value}-${stat.label}`}
            className="rounded-2xl border bg-white p-6 text-center shadow-xs"
          >
            <span
              className={`display block ${
                index === 0 ? "text-3xl md:text-4xl" : "text-4xl"
              } font-bold text-[var(--plum)]`}
            >
              {stat.value}
            </span>
            <span
              className={`mt-2 block text-xs uppercase tracking-wider ${
                index === 3
                  ? "font-extrabold text-[var(--gold)]"
                  : "font-bold text-[var(--ink-soft)]"
              }`}
            >
              {stat.label}
            </span>
          </div>
        ))}
      </div>

      {/* Trust Factors Card */}
      <div className="rounded-3xl border border-[var(--gold-light)] bg-gradient-to-r from-[var(--surface)] to-[var(--surface-muted)] p-8 md:p-12">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            {trustBadge && (
              <div className="inline-flex items-center gap-2 rounded-full border bg-white px-4 py-1.5 text-xs font-bold text-[var(--gold)] mb-4">
                <Shield size={16} /> {trustBadge}
              </div>
            )}
            <h3 className="display text-3xl text-[var(--plum)] leading-tight">
              {trustTitle}
            </h3>
            {trustDescription && (
              <p className="mt-4 text-sm text-[var(--ink-soft)] leading-relaxed">
                {trustDescription}
              </p>
            )}
          </div>

          <div className="space-y-4 bg-white p-6 md:p-8 rounded-2xl border shadow-xs">
            {differentials.map((item) => (
              <div
                key={`${item.title}-${item.description}`}
                className="flex items-start gap-3"
              >
                <CheckCircle2
                  size={20}
                  className="text-[var(--gold)] shrink-0 mt-0.5"
                />
                <div>
                  <h4 className="font-bold text-sm text-[var(--plum)]">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[var(--ink-soft)]">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
