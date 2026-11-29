import { Briefcase, Building, Download, RotateCcw, Sparkles, Swords, Zap } from "lucide-react";
import type { ReactNode } from "react";
import type { ExecutionMode, PerspectiveMode } from "@/types/deal";

interface HeaderBarProps {
  /** The perspective switch is shown only when both perspective props are passed. */
  perspective?: PerspectiveMode;
  onPerspectiveChange?: (perspective: PerspectiveMode) => void;
  mode: ExecutionMode;
  onModeChange: (mode: ExecutionMode) => void;
  onReset: () => void;
  onExport: () => void;
  exportDisabled?: boolean;
}

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md border border-slate-700 bg-slate-900 p-0.5">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              active ? "bg-slate-100 text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-100"
            }`}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export default function HeaderBar({
  perspective,
  onPerspectiveChange,
  mode,
  onModeChange,
  onReset,
  onExport,
  exportDisabled = false,
}: HeaderBarProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#0F172A] px-6 py-3 text-slate-100">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#DC2626] ring-1 ring-red-400/40">
          <Swords className="h-5 w-5 text-white" aria-hidden />
        </div>
        <div className="flex flex-col gap-0.5">
          <h1 className="text-base font-semibold tracking-tight">Earnout Red Team</h1>
          <span className="w-fit rounded-sm border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-widest text-slate-400">
            Sell-Side Earnout Stress Test
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {perspective && onPerspectiveChange && (
          <Segmented<PerspectiveMode>
            label="Perspective"
            value={perspective}
            onChange={onPerspectiveChange}
            options={[
              { value: "sell-side", label: "Sell-Side Advisor", icon: <Briefcase className="h-3.5 w-3.5" aria-hidden /> },
              { value: "buy-side", label: "Buy-Side Acquirer", icon: <Building className="h-3.5 w-3.5" aria-hidden /> },
            ]}
          />
        )}
        <Segmented<ExecutionMode>
          label="Execution mode"
          value={mode}
          onChange={onModeChange}
          options={[
            { value: "demo", label: "Instant Demo", icon: <Zap className="h-3.5 w-3.5" aria-hidden /> },
            { value: "live", label: "Live AI", icon: <Sparkles className="h-3.5 w-3.5" aria-hidden /> },
          ]}
        />
        <div className="mx-1 h-6 w-px bg-slate-800" aria-hidden />
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          Reset Deal
        </button>
        <button
          type="button"
          onClick={onExport}
          disabled={exportDisabled}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          Export Exhibit
        </button>
      </div>
    </header>
  );
}
