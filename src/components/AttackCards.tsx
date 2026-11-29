"use client";

import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
  Swords,
  TrendingDown,
} from "lucide-react";
import type { ContractRules, ScenarioResult } from "@/types/deal";

interface AttackCardsProps {
  scenarios: ScenarioResult[];
  v1Scenarios: ScenarioResult[] | null;
  activeRules: ContractRules;
  round: 0 | 1 | 2;
  onTogglePatch: (patchId: keyof ContractRules) => void;
  /** Omit to hide the deploy button (the hardening timeline owns the next step). */
  onDeployAllPatches?: () => void;
  onSelectClause: (clauseId: string) => void;
  isLoading: boolean;
}

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);

const formatSigned = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatCurrency(Math.abs(n))}`;

function isPatchActive(rules: ContractRules, patchId: keyof ContractRules): boolean {
  switch (patchId) {
    case "payoutStructure":
      return rules.payoutStructure === "sliding_scale";
    case "allowUnilateralSetOff":
      return rules.allowUnilateralSetOff === false;
    case "hqAllocationCap":
    case "bundlingLossCap":
    case "integrationCostCap":
      return rules[patchId] !== null;
  }
}

export default function AttackCards({
  scenarios,
  v1Scenarios,
  activeRules,
  round,
  onTogglePatch,
  onDeployAllPatches,
  onSelectClause,
  isLoading,
}: AttackCardsProps) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Swords className="h-4 w-4 text-red-600" />
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Buyer Attack Scenarios</h3>
        <span className="ml-auto text-xs text-zinc-500">{scenarios.length} vectors</span>
      </div>

      {scenarios.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-400 dark:border-zinc-800">
          No attacks simulated yet.
        </div>
      )}

      {scenarios.map((result) => {
        const { scenario } = result;
        const isOpen = expanded.has(scenario.id);
        const patched = isPatchActive(activeRules, scenario.patchId);
        const before = v1Scenarios?.find((s) => s.scenario.id === scenario.id)?.payout ?? result.payout;
        const after = result.payout;
        const recovered = after - before;
        const showComparison = round === 2 && v1Scenarios !== null;

        return (
          <div
            key={scenario.id}
            className={`overflow-hidden rounded-xl border bg-white shadow-sm transition-colors dark:bg-zinc-950 ${
              patched && round === 2
                ? "border-emerald-200 dark:border-emerald-900"
                : "border-red-200 dark:border-red-900/60"
            }`}
          >
            <div className="flex w-full items-center gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900">
              <button
                type="button"
                onClick={() => onSelectClause(scenario.clauseId)}
                title={`View clause ${scenario.clauseId}`}
                className="shrink-0 rounded-md bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                §{scenario.clauseId}
              </button>
              <button
                type="button"
                onClick={() => toggle(scenario.id)}
                aria-expanded={isOpen}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {scenario.title}
              </span>
              <span
                className={`shrink-0 font-mono tabular-nums text-xs font-semibold ${
                  result.payoutDelta < 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {formatSigned(result.payoutDelta)}
              </span>
              {round === 2 &&
                (patched ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" />
                ))}
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
              />
              </button>
            </div>

            {isOpen && (
              <div className="space-y-3 border-t border-zinc-100 px-4 py-3 text-sm dark:border-zinc-800">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Buyer&apos;s Move
                  </p>
                  <p className="text-zinc-700 dark:text-zinc-300">{scenario.buyerMoveSummary}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-900">
                    <p className="flex items-center gap-1 text-[11px] text-zinc-500">
                      <TrendingDown className="h-3 w-3" /> EBITDA Impact
                    </p>
                    <p
                      className={`font-mono tabular-nums text-sm font-semibold ${
                        scenario.ebitdaImpact < 0 ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {formatSigned(scenario.ebitdaImpact)}
                    </p>
                    {scenario.directSetOff > 0 && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        Set-off: {formatCurrency(scenario.directSetOff)}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-900">
                    <p className="text-[11px] text-zinc-500">Adjusted EBITDA</p>
                    <p className="font-mono tabular-nums text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatCurrency(result.adjustedEbitda)}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-lg bg-zinc-50 p-2.5 sm:col-span-1 dark:bg-zinc-900">
                    <p className="text-[11px] text-zinc-500">Payout {showComparison ? "Before → After" : ""}</p>
                    {showComparison ? (
                      <p className="flex items-center gap-1 font-mono tabular-nums text-sm font-semibold">
                        <span className="text-red-600">{formatCurrency(before)}</span>
                        <ArrowRight className="h-3 w-3 text-zinc-400" />
                        <span className="text-emerald-600">{formatCurrency(after)}</span>
                      </p>
                    ) : (
                      <p className="font-mono tabular-nums text-sm font-semibold text-red-600">{formatCurrency(after)}</p>
                    )}
                    {showComparison && recovered !== 0 && (
                      <p className="mt-0.5 text-[11px] text-emerald-600">{formatSigned(recovered)} protected</p>
                    )}
                  </div>
                </div>

                <div
                  className={`rounded-lg border p-2.5 ${
                    patched
                      ? "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40"
                      : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
                  }`}
                >
                  <label className="mb-0.5 flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-600 has-disabled:cursor-not-allowed dark:text-zinc-400">
                    <input
                      type="checkbox"
                      checked={patched}
                      disabled={isLoading || round === 0}
                      onChange={() => onTogglePatch(scenario.patchId)}
                      className="h-3.5 w-3.5 accent-emerald-600"
                    />
                    {patched ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 text-zinc-500" />
                    )}
                    Blue Team Patch · {patched ? "Active" : "Off"}
                  </label>
                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{scenario.patchLabel}</p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{scenario.redlineSummary}</p>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {round === 1 && onDeployAllPatches && (
        <button
          type="button"
          onClick={onDeployAllPatches}
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-600 px-6 py-4 text-base font-bold text-white shadow-lg shadow-blue-600/20 transition hover:from-blue-500 hover:to-emerald-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <LoaderCircle className="h-5 w-5 animate-spin" />
          ) : (
            <ShieldCheck className="h-5 w-5" />
          )}
          Deploy Blue Team Patches &amp; Re-Run Round 2
        </button>
      )}
    </div>
  );
}
