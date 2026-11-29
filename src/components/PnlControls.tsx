import { SlidersHorizontal } from "lucide-react";
import type { PnlInputs } from "@/types/deal";

interface PnlControlsProps {
  pnl: PnlInputs;
  onChange: (pnl: PnlInputs) => void;
}

interface FieldConfig {
  key: keyof PnlInputs;
  label: string;
  min: number;
  max: number;
  step: number;
}

const FIELDS: FieldConfig[] = [
  { key: "revenue", label: "Forecast Revenue", min: 1_000_000, max: 6_000_000, step: 10_000 },
  { key: "opex", label: "Standalone OpEx", min: 0, max: 3_000_000, step: 10_000 },
  { key: "targetEbitda", label: "Earnout EBITDA Target", min: 250_000, max: 3_000_000, step: 10_000 },
  { key: "maxEarnout", label: "Max Earnout Pool", min: 0, max: 2_000_000, step: 5_000 },
];

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export default function PnlControls({ pnl, onChange }: PnlControlsProps) {
  const update = (key: keyof PnlInputs, raw: number, min: number, max: number) => {
    if (Number.isNaN(raw)) return;
    onChange({ ...pnl, [key]: Math.min(max, Math.max(min, Math.round(raw))) });
  };

  const baselineEbitda = pnl.revenue - pnl.cogs - pnl.opex;
  const headroom = baselineEbitda - pnl.targetEbitda;

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-4">
      <h2 className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-600">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        Target P&amp;L Assumptions
      </h2>

      <div className="space-y-3">
        {FIELDS.map(({ key, label, min, max, step }) => {
          const id = `pnl-${key}`;
          return (
            <div key={key}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor={id} className="text-xs font-medium text-zinc-700">
                  {label}
                </label>
                <div className="flex items-center rounded border border-zinc-300 focus-within:border-[#0F172A] focus-within:ring-1 focus-within:ring-[#0F172A]">
                  <span className="pl-2 text-xs text-zinc-400">£</span>
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={min}
                    max={max}
                    step={step}
                    value={pnl[key]}
                    onChange={(e) => update(key, e.target.valueAsNumber, min, max)}
                    className="w-28 bg-transparent px-1.5 py-1 text-right font-mono text-xs tabular-nums text-zinc-900 focus:outline-none"
                  />
                </div>
              </div>
              <input
                type="range"
                aria-label={`${label} slider`}
                min={min}
                max={max}
                step={step}
                value={pnl[key]}
                onChange={(e) => update(key, e.target.valueAsNumber, min, max)}
                className="h-1 w-full cursor-pointer accent-[#0F172A]"
              />
            </div>
          );
        })}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3 text-xs">
        <div>
          <dt className="text-zinc-500">Baseline EBITDA</dt>
          <dd className="font-mono font-semibold tabular-nums text-zinc-900">{gbp.format(baselineEbitda)}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Headroom vs Target</dt>
          <dd className={`font-mono font-semibold tabular-nums ${headroom >= 0 ? "text-[#059669]" : "text-[#DC2626]"}`}>
            {headroom >= 0 ? "+" : ""}
            {gbp.format(headroom)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
