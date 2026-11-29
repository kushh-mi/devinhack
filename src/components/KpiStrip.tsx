import { ShieldCheck, ShieldExclamationPoint, Target, TriangleExclamationPoint } from "lucide-react";
import type { ReactNode } from "react";
import type { SimulationSummary } from "@/types/deal";

interface KpiStripProps {
  round: 0 | 1 | 2;
  v1Summary: SimulationSummary | null;
  currentSummary: SimulationSummary | null;
  hardenedCount: number;
  /** Version of the current draft, e.g. "V3". */
  draftLabel?: string;
}

type Tone = "neutral" | "danger" | "warning" | "success";

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

const toneStyles: Record<Tone, { value: string; accent: string; icon: string }> = {
  neutral: { value: "text-zinc-900", accent: "bg-zinc-300", icon: "text-zinc-400" },
  danger: { value: "text-[#DC2626]", accent: "bg-[#DC2626]", icon: "text-[#DC2626]" },
  warning: { value: "text-[#D97706]", accent: "bg-[#D97706]", icon: "text-[#D97706]" },
  success: { value: "text-[#059669]", accent: "bg-[#059669]", icon: "text-[#059669]" },
};

const TOTAL_CLAUSES = 4;

function KpiCard({
  label,
  value,
  caption,
  tone,
  icon,
}: {
  label: string;
  value: string;
  caption: string;
  tone: Tone;
  icon: ReactNode;
}) {
  const s = toneStyles[tone];
  return (
    <div className="relative overflow-hidden rounded-md border border-zinc-200 bg-white px-4 py-3 shadow-sm">
      <span className={`absolute inset-y-0 left-0 w-1 ${s.accent}`} aria-hidden />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{label}</p>
        <span className={s.icon}>{icon}</span>
      </div>
      <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums tracking-tight ${s.value}`}>{value}</p>
      <p className="mt-0.5 text-xs text-zinc-500">{caption}</p>
    </div>
  );
}

export default function KpiStrip({ round, v1Summary, currentSummary, hardenedCount, draftLabel = "V2" }: KpiStripProps) {
  const summary = currentSummary ?? v1Summary;
  const baseline = summary?.baselinePayout ?? 500_000;
  const tested = round > 0 && summary !== null;
  const hardenedRound = round === 2;

  const worstCase = tested ? summary.worstCasePayout : null;
  const worstTone: Tone =
    worstCase === null ? "neutral" : worstCase <= 0 ? "danger" : hardenedRound ? "success" : "warning";

  const protectedValue = hardenedRound && currentSummary ? currentSummary.valueProtectedVsV1 : 0;

  const hardened = Math.min(TOTAL_CLAUSES, Math.max(0, hardenedCount));
  const critical = TOTAL_CLAUSES - hardened;
  const flagged =
    round === 0 ? "—" : hardened === 0 ? `${critical} Critical` : `${critical} Critical / ${hardened} Hardened`;
  const flaggedTone: Tone = round === 0 ? "neutral" : critical === 0 ? "success" : hardened > 0 ? "warning" : "danger";

  return (
    <section aria-label="Deal KPIs" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label="Baseline Forecast Payout"
        value={gbp.format(baseline)}
        caption="Earnout at forecast EBITDA, no buyer interference"
        tone="neutral"
        icon={<Target className="h-4 w-4" aria-hidden />}
      />
      <KpiCard
        label="Worst-Case Payout Exposure"
        value={worstCase === null ? "—" : gbp.format(worstCase)}
        caption={!tested ? "Run the red team to stress-test" : hardenedRound ? `Under redlined contract (${draftLabel})` : "Under original contract (V1)"}
        tone={worstTone}
        icon={
          worstTone === "success" ? (
            <ShieldCheck className="h-4 w-4" aria-hidden />
          ) : (
            <ShieldExclamationPoint className="h-4 w-4" aria-hidden />
          )
        }
      />
      <KpiCard
        label="Value Protected by Redlines"
        value={protectedValue > 0 ? `+${gbp.format(protectedValue)}` : gbp.format(0)}
        caption={hardenedRound ? "Worst-case uplift vs V1" : "Run the Blue Team redline to protect value"}
        tone={protectedValue > 0 ? "success" : "neutral"}
        icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
      />
      <KpiCard
        label="Vulnerable Clauses Flagged"
        value={flagged}
        caption={round === 0 ? "Awaiting analysis" : critical === 0 ? "All exploits closed" : "Exploitable by counterparty"}
        tone={flaggedTone}
        icon={<TriangleExclamationPoint className="h-4 w-4" aria-hidden />}
      />
    </section>
  );
}
