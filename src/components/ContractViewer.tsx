import { CircleCheck, ClipboardPaste, FileText, Lock, Play, ShieldCheck, TriangleExclamationPoint } from "lucide-react";
import type { JSX } from "react";
import type { ContractClause, ContractRules } from "@/types/deal";

export type ContractViewerTab = "schedule" | "custom";

interface ContractViewerProps {
  clauses: ContractClause[];
  activeRules: ContractRules;
  round: 0 | 1 | 2;
  selectedClauseId: string | null;
  onSelectClause: (clauseId: string | null) => void;
  activeTab: ContractViewerTab;
  onTabChange: (tab: ContractViewerTab) => void;
  customText: string;
  onCustomTextChange: (text: string) => void;
  onRunRedTeam: () => void;
  isRunning?: boolean;
}

const gbpShort = (n: number) => `£${(n / 1000).toLocaleString("en-GB")}k`;

const severityStyles: Record<ContractClause["severity"], string> = {
  critical: "border-rose-300 bg-rose-50 text-rose-700",
  high: "border-orange-300 bg-orange-50 text-orange-700",
  medium: "border-amber-300 bg-amber-50 text-amber-700",
};

function RuleChip({ label, value, hardened }: { label: string; value: string; hardened: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] ${
        hardened ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      <span className="font-medium text-slate-500">{label}:</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function capValue(cap: number | null) {
  return cap === null ? "Uncapped" : gbpShort(cap);
}

function ClauseCard({
  clause,
  round,
  selected,
  onSelect,
}: {
  clause: ContractClause;
  round: 0 | 1 | 2;
  selected: boolean;
  onSelect: () => void;
}) {
  const vulnerable = round === 1;
  const hardened = round === 2;
  const border = selected
    ? "border-slate-900 ring-1 ring-slate-900"
    : vulnerable
      ? "border-rose-200 hover:border-rose-400"
      : hardened
        ? "border-emerald-200 hover:border-emerald-400"
        : "border-slate-200 hover:border-slate-400";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-md border bg-white p-3 text-left transition-colors ${border}`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          <span className="mr-1.5 font-mono text-slate-500">§{clause.id}</span>
          {clause.title}
        </h3>
        {vulnerable && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${severityStyles[clause.severity]}`}
          >
            <TriangleExclamationPoint className="h-3 w-3" aria-hidden />
            Vulnerable · {clause.severity}
          </span>
        )}
        {hardened && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
            <CircleCheck className="h-3 w-3" aria-hidden />
            Hardened
          </span>
        )}
      </div>

      {hardened ? (
        <div className="mt-2 space-y-1.5 font-serif text-[13px] leading-relaxed text-slate-700">
          {clause.v2RemovedText && (
            <p className="text-rose-700 line-through decoration-rose-400">{clause.v2RemovedText}</p>
          )}
          {clause.v2AddedText && (
            <p className="rounded-sm bg-emerald-50 px-1 text-emerald-800 underline decoration-emerald-400 underline-offset-2">
              {clause.v2AddedText}
            </p>
          )}
          {selected && <p className="border-t border-slate-100 pt-1.5">{clause.v2FullText}</p>}
        </div>
      ) : (
        <p className={`mt-2 font-serif text-[13px] leading-relaxed text-slate-700 ${selected ? "" : "line-clamp-3"}`}>
          {clause.v1Text}
        </p>
      )}
    </button>
  );
}

export default function ContractViewer({
  clauses,
  activeRules,
  round,
  selectedClauseId,
  onSelectClause,
  activeTab,
  onTabChange,
  customText,
  onCustomTextChange,
  onRunRedTeam,
  isRunning = false,
}: ContractViewerProps) {
  const ctaLabel = isRunning
    ? "Red Team Running…"
    : round === 0
      ? "Run Adversarial Red Team (Round 1)"
      : round === 1
        ? "Apply Redlines & Re-Run (Round 2)"
        : "Re-Run Adversarial Red Team";
  const ctaDisabled = isRunning || (activeTab === "custom" && customText.trim().length === 0);

  const tabs: { id: ContractViewerTab; label: string; icon: JSX.Element }[] = [
    { id: "schedule", label: "Structured Schedule", icon: <FileText className="h-3.5 w-3.5" aria-hidden /> },
    { id: "custom", label: "Paste Custom Text", icon: <ClipboardPaste className="h-3.5 w-3.5" aria-hidden /> },
  ];

  return (
    <section className="flex h-full flex-col rounded-md border border-slate-200 bg-slate-50/60">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 pt-3">
        <div role="tablist" aria-label="Contract source" className="flex gap-4">
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab.id)}
                className={`-mb-px inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                  active ? "border-slate-900 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="pb-2 text-[10px] font-medium uppercase tracking-widest text-slate-400">
          Schedule 4 · Earnout {round === 2 ? "(V2 Redlined)" : "(V1)"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "schedule" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <RuleChip
                label="Payout"
                value={activeRules.payoutStructure === "cliff" ? "All-or-nothing cliff" : "Sliding scale"}
                hardened={activeRules.payoutStructure === "sliding_scale"}
              />
              <RuleChip label="HQ allocation" value={capValue(activeRules.hqAllocationCap)} hardened={activeRules.hqAllocationCap !== null} />
              <RuleChip label="Bundling loss" value={capValue(activeRules.bundlingLossCap)} hardened={activeRules.bundlingLossCap !== null} />
              <RuleChip
                label="Integration cost"
                value={capValue(activeRules.integrationCostCap)}
                hardened={activeRules.integrationCostCap !== null}
              />
              <RuleChip
                label="Set-off"
                value={activeRules.allowUnilateralSetOff ? "Unilateral" : "Agreed / adjudicated only"}
                hardened={!activeRules.allowUnilateralSetOff}
              />
            </div>
            {clauses.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No clauses loaded.</p>
            ) : (
              clauses.map((clause) => (
                <ClauseCard
                  key={clause.id}
                  clause={clause}
                  round={round}
                  selected={clause.id === selectedClauseId}
                  onSelect={() => onSelectClause(clause.id === selectedClauseId ? null : clause.id)}
                />
              ))
            )}
          </div>
        ) : (
          <div className="flex h-full flex-col gap-2">
            <label htmlFor="custom-earnout-text" className="text-xs font-medium text-slate-600">
              Paste any earnout clause or schedule for the red team to attack
            </label>
            <textarea
              id="custom-earnout-text"
              value={customText}
              onChange={(e) => onCustomTextChange(e.target.value)}
              spellCheck={false}
              placeholder="4.1 The Earnout Payment shall be payable if, and only if, EBITDA for the Earnout Period equals or exceeds the Target EBITDA…"
              className="min-h-64 flex-1 resize-none rounded-md border border-slate-300 bg-white p-3 font-serif text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <p className="flex items-center gap-1 text-[11px] text-slate-500">
              <Lock className="h-3 w-3" aria-hidden />
              {customText.trim().length.toLocaleString("en-GB")} characters
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 bg-white p-4">
        <button
          type="button"
          onClick={onRunRedTeam}
          disabled={ctaDisabled}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            round === 1 ? "bg-emerald-700 hover:bg-emerald-800" : "bg-rose-700 hover:bg-rose-800"
          }`}
        >
          {round === 1 ? <ShieldCheck className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          {ctaLabel}
        </button>
      </div>
    </section>
  );
}
