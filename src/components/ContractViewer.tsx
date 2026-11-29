"use client";

import { CircleCheck, ClipboardPaste, FileText, LoaderCircle, Play, TriangleExclamationPoint } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ContractClause, ContractRules } from "@/types/deal";

interface ContractViewerProps {
  clauses: ContractClause[];
  activeRules: ContractRules;
  round: 0 | 1 | 2;
  selectedClauseId: string | null;
  onSelectClause: (clauseId: string) => void;
  customClauseText: string;
  onCustomClauseChange: (text: string) => void;
  onRunRound1: () => void;
  isLoading: boolean;
  /** Version of the draft on screen, e.g. "V3". Defaults to V1 / V2 by round. */
  draftLabel?: string;
}

type Tab = "schedule" | "custom";
type ClauseStatus = "unpatched" | "partial" | "patched";

const gbpShort = (n: number) => `£${(n / 1000).toLocaleString("en-GB")}k`;
const capValue = (cap: number | null) => (cap === null ? "Uncapped" : gbpShort(cap));

function clauseStatus(clauseId: string, rules: ContractRules): ClauseStatus {
  switch (clauseId) {
    case "4.1":
      return rules.payoutStructure === "sliding_scale" ? "patched" : "unpatched";
    case "4.2":
      return rules.hqAllocationCap !== null ? "patched" : "unpatched";
    case "4.3": {
      const caps = [rules.bundlingLossCap, rules.integrationCostCap].filter((c) => c !== null).length;
      return caps === 2 ? "patched" : caps === 1 ? "partial" : "unpatched";
    }
    case "4.4":
      return rules.allowUnilateralSetOff ? "unpatched" : "patched";
    default:
      return "unpatched";
  }
}

const REMOVED = "line-through text-red-600 bg-red-50";
const INSERTED = "font-medium text-emerald-700 bg-emerald-50";

function RedlineDiff({ clause }: { clause: ContractClause }) {
  const { v1Text, v2RemovedText: removed, v2AddedText: added } = clause;
  const idx = removed ? v1Text.indexOf(removed) : -1;
  if (idx >= 0) {
    return (
      <p>
        {v1Text.slice(0, idx)}
        <del className={REMOVED}>{removed}</del> {added && <ins className={`no-underline ${INSERTED}`}>{added}</ins>}
        {v1Text.slice(idx + removed.length)}
      </p>
    );
  }
  return (
    <p>
      {removed && <del className={REMOVED}>{removed}</del>} {added && <ins className={`no-underline ${INSERTED}`}>{added}</ins>}
    </p>
  );
}

function RuleChip({ label, value, hardened }: { label: string; value: string; hardened: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] ${
        hardened ? "border-emerald-200 bg-emerald-50 text-[#059669]" : "border-zinc-200 bg-white text-zinc-600"
      }`}
    >
      <span className="font-medium text-zinc-500">{label}:</span>
      <span className="font-mono font-semibold tabular-nums">{value}</span>
    </span>
  );
}

function StatusBadge({ tone, icon, children }: { tone: "red" | "amber" | "emerald"; icon: ReactNode; children: ReactNode }) {
  const styles = {
    red: "border-red-300 bg-red-50 text-[#DC2626]",
    amber: "border-amber-300 bg-amber-50 text-[#D97706]",
    emerald: "border-emerald-300 bg-emerald-50 text-[#059669]",
  }[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${styles}`}
    >
      {icon}
      {children}
    </span>
  );
}

function ClauseCard({
  clause,
  round,
  status,
  selected,
  onSelect,
}: {
  clause: ContractClause;
  round: 0 | 1 | 2;
  status: ClauseStatus;
  selected: boolean;
  onSelect: () => void;
}) {
  const showRedline = round === 2 && clause.v2AddedText !== clause.v1Text;
  const vulnerable = round >= 1 && status !== "patched";
  const surface = vulnerable
    ? status === "partial"
      ? "border-amber-300 bg-amber-50/40"
      : "border-red-300 bg-red-50/60"
    : showRedline
      ? "border-emerald-200 bg-white"
      : "border-zinc-200 bg-white";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-md border p-3 text-left transition-shadow hover:shadow-sm ${surface} ${
        selected ? "ring-2 ring-[#0F172A] ring-offset-1" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-zinc-900">
          <span className="mr-1.5 font-mono tabular-nums text-zinc-500">§{clause.id}</span>
          {clause.title}
        </h3>
        {vulnerable && status === "partial" && (
          <StatusBadge tone="amber" icon={<TriangleExclamationPoint className="h-3 w-3" aria-hidden />}>
            Partially Hardened
          </StatusBadge>
        )}
        {vulnerable && status === "unpatched" && (
          <StatusBadge tone="red" icon={<TriangleExclamationPoint className="h-3 w-3" aria-hidden />}>
            Vulnerable · {clause.severity}
          </StatusBadge>
        )}
        {round >= 1 && status === "patched" && (
          <StatusBadge tone="emerald" icon={<CircleCheck className="h-3 w-3" aria-hidden />}>
            Hardened
          </StatusBadge>
        )}
      </div>
      <div
        className={`mt-2 font-serif text-[13px] leading-relaxed text-zinc-700 ${selected || showRedline ? "" : "line-clamp-3"}`}
      >
        {showRedline ? <RedlineDiff clause={clause} /> : <p>{clause.v1Text}</p>}
      </div>
    </button>
  );
}

export default function ContractViewer({
  clauses,
  activeRules,
  round,
  selectedClauseId,
  onSelectClause,
  customClauseText,
  onCustomClauseChange,
  onRunRound1,
  isLoading,
  draftLabel,
}: ContractViewerProps) {
  const [tab, setTab] = useState<Tab>("schedule");
  const ctaDisabled = isLoading || (tab === "custom" && customClauseText.trim().length === 0);

  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    { id: "schedule", label: "Structured Schedule", icon: <FileText className="h-3.5 w-3.5" aria-hidden /> },
    { id: "custom", label: "Paste Custom Text", icon: <ClipboardPaste className="h-3.5 w-3.5" aria-hidden /> },
  ];

  return (
    <section className="flex h-full flex-col rounded-md border border-zinc-200 bg-zinc-50">
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-zinc-200 px-4 pt-3">
        <div role="tablist" aria-label="Contract source" className="flex gap-4">
          {tabs.map(({ id, label, icon }) => {
            const active = id === tab;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`-mb-px inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                  active ? "border-[#0F172A] text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {icon}
                {label}
              </button>
            );
          })}
        </div>
        <span className="pb-2 text-[10px] font-medium uppercase tracking-widest text-zinc-400">
          Schedule 4: Earnout Consideration {round === 2 ? `(Redlined ${draftLabel ?? "V2"})` : "(Draft V1)"}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "schedule" ? (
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
                value={activeRules.allowUnilateralSetOff ? "Unilateral" : "Determined claims / escrow"}
                hardened={!activeRules.allowUnilateralSetOff}
              />
            </div>
            {clauses.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">No clauses loaded.</p>
            ) : (
              clauses.map((clause) => (
                <ClauseCard
                  key={clause.id}
                  clause={clause}
                  round={round}
                  status={clauseStatus(clause.id, activeRules)}
                  selected={clause.id === selectedClauseId}
                  onSelect={() => onSelectClause(clause.id)}
                />
              ))
            )}
          </div>
        ) : (
          <div className="flex h-full flex-col gap-2">
            <label htmlFor="custom-earnout-text" className="text-xs font-medium text-zinc-600">
              Paste any earnout clause or schedule for the red team to attack
            </label>
            <textarea
              id="custom-earnout-text"
              value={customClauseText}
              onChange={(e) => onCustomClauseChange(e.target.value)}
              spellCheck={false}
              placeholder="SCHEDULE 4: EARNOUT CONSIDERATION…"
              className="min-h-72 flex-1 resize-none rounded-md border border-zinc-300 bg-white p-3 font-mono text-[12px] leading-relaxed text-zinc-800 placeholder:text-zinc-400 focus:border-[#0F172A] focus:outline-none focus:ring-1 focus:ring-[#0F172A]"
            />
            <p className="font-mono text-[11px] tabular-nums text-zinc-500">
              {customClauseText.trim().length.toLocaleString("en-GB")} characters
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-zinc-200 bg-white p-4">
        <button
          type="button"
          onClick={onRunRound1}
          disabled={ctaDisabled}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#DC2626] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Play className="h-4 w-4" aria-hidden />
          )}
          {isLoading ? "Red Team Attacking…" : "Run Adversarial Red Team (Round 1)"}
        </button>
      </div>
    </section>
  );
}
