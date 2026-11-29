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
  { key: "cogs", label: "Cost of Goods Sold", min: 0, max: 3_000_000, step: 10_000 },
  { key: "opex", label: "Standalone OpEx", min: 0, max: 3_000_000, step: 10_000 },
  { key: "targetEbitda", label: "Earnout EBITDA Target", min: 250_000, max: 3_000_000, step: 10_000 },
  { key: "floorEbitda", label: "Sliding-Scale Floor EBITDA", min: 0, max: 3_000_000, step: 10_000 },
  { key: "maxEarnout", label: "Maximum Earnout", min: 0, max: 2_000_000, step: 5_000 },
  { key: "upfrontCash", label: "Upfront Cash Consideration", min: 0, max: 10_000_000, step: 50_000 },
];

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export default function PnlControls({ pnl, onChange }: PnlControlsProps) {
  const update = (key: keyof PnlInputs, raw: number, min: number, max: number) => {
    if (Number.isNaN(raw)) return;
    onChange({ ...pnl, [key]: Math.min(max, Math.max(min, Math.round(raw))) });
  };

  const forecastEbitda = pnl.revenue - pnl.cogs - pnl.opex;
  const headroom = forecastEbitda - pnl.targetEbitda;

  return (
    <section className="rounded-md border border-slate-200 bg-white p-4">
      <h2 className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
        Target P&amp;L Assumptions
      </h2>

      <div className="space-y-3">
        {FIELDS.map(({ key, label, min, max, step }) => {
          const id = `pnl-${key}`;
          return (
            <div key={key}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor={id} className="text-xs font-medium text-slate-700">
                  {label}
                </label>
                <div className="flex items-center rounded border border-slate-300 focus-within:border-slate-900 focus-within:ring-1 focus-within:ring-slate-900">
                  <span className="pl-2 text-xs text-slate-400">£</span>
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={min}
                    max={max}
                    step={step}
                    value={pnl[key]}
                    onChange={(e) => update(key, e.target.valueAsNumber, min, max)}
                    className="w-28 bg-transparent px-1.5 py-1 text-right text-xs tabular-nums text-slate-900 focus:outline-none"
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
                className="h-1 w-full cursor-pointer accent-slate-900"
              />
            </div>
          );
        })}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
        <div>
          <dt className="text-slate-500">Forecast EBITDA</dt>
          <dd className="font-semibold tabular-nums text-slate-900">{gbp.format(forecastEbitda)}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Headroom vs Target</dt>
          <dd className={`font-semibold tabular-nums ${headroom >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
            {headroom >= 0 ? "+" : ""}
            {gbp.format(headroom)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
