import { ShieldExclamationPoint, ShieldCheck, Target, TriangleExclamationPoint } from "lucide-react";
import type { ReactNode } from "react";
import type { SimulationSummary } from "@/types/deal";

interface KpiStripProps {
  round: 0 | 1 | 2;
  v1Summary: SimulationSummary | null;
  currentSummary: SimulationSummary | null;
  totalClauses?: number;
  criticalClauses?: number;
}

type Tone = "neutral" | "danger" | "success";

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

const toneStyles: Record<Tone, { value: string; accent: string; icon: string }> = {
  neutral: { value: "text-slate-900", accent: "bg-slate-300", icon: "text-slate-400" },
  danger: { value: "text-rose-700", accent: "bg-rose-600", icon: "text-rose-600" },
  success: { value: "text-emerald-700", accent: "bg-emerald-600", icon: "text-emerald-600" },
};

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
    <div className="relative overflow-hidden rounded-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <span className={`absolute inset-y-0 left-0 w-1 ${s.accent}`} aria-hidden />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</p>
        <span className={s.icon}>{icon}</span>
      </div>
      <p className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${s.value}`}>{value}</p>
      <p className="mt-0.5 text-xs text-slate-500">{caption}</p>
    </div>
  );
}

export default function KpiStrip({
  round,
  v1Summary,
  currentSummary,
  totalClauses = 4,
  criticalClauses = 4,
}: KpiStripProps) {
  const summary = currentSummary ?? v1Summary;
  const baseline = summary?.baselinePayout ?? 500_000;
  const tested = round > 0 && summary !== null;
  const hardened = round === 2;

  const worstCase = tested ? summary.worstCasePayout : null;
  const worstTone: Tone = !tested ? "neutral" : hardened ? "success" : "danger";

  const protectedValue = hardened && currentSummary ? currentSummary.valueProtectedVsV1 : 0;
  const protectedTone: Tone = protectedValue > 0 ? "success" : "neutral";

  const flagged = hardened ? `0 Critical / ${totalClauses} Hardened` : round === 1 ? `${criticalClauses} Critical` : "—";
  const flaggedTone: Tone = hardened ? "success" : round === 1 ? "danger" : "neutral";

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
        caption={!tested ? "Run the red team to stress-test" : hardened ? "Under redlined contract (V2)" : "Under original contract (V1)"}
        tone={worstTone}
        icon={hardened ? <ShieldCheck className="h-4 w-4" aria-hidden /> : <ShieldExclamationPoint className="h-4 w-4" aria-hidden />}
      />
      <KpiCard
        label="Value Protected by Redlines"
        value={protectedValue > 0 ? `+${gbp.format(protectedValue)}` : gbp.format(0)}
        caption={hardened ? "Worst-case uplift vs V1" : "Apply redlines in Round 2"}
        tone={protectedTone}
        icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
      />
      <KpiCard
        label="Vulnerable Clauses Flagged"
        value={flagged}
        caption={hardened ? "All exploits closed" : round === 1 ? "Exploitable by buyer" : "Awaiting analysis"}
        tone={flaggedTone}
        icon={<TriangleExclamationPoint className="h-4 w-4" aria-hidden />}
      />
    </section>
  );
}
