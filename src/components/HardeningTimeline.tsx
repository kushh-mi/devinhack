"use client";

import { useState } from "react";
import { Check, Copy, FastForward, LoaderCircle, Repeat, ShieldAlert, ShieldCheck } from "lucide-react";
import type { ClauseChange, DraftClause } from "@/lib/hardeningLoop";

export interface TimelineRound {
  round: number;
  version: number;
  attackCount: number;
  worstCasePayout: number;
  baselinePayout: number;
  hardened: boolean;
  /** Blue Team changes that produced this round's draft; empty for the original draft. */
  changes: ClauseChange[];
}

interface HardeningTimelineProps {
  rounds: TimelineRound[];
  /** Largest worst-case loss still treated as immaterial. */
  threshold: number;
  maxRounds: number;
  isLoading: boolean;
  onNextRound: () => void;
  onAutoRun: () => void;
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export function HardeningTimeline({ rounds, threshold, maxRounds, isLoading, onNextRound, onAutoRun }: HardeningTimelineProps) {
  const last = rounds.at(-1);
  const hardened = last?.hardened ?? false;
  const exhausted = !hardened && rounds.length >= maxRounds;
  const canContinue = last !== undefined && !hardened && !exhausted;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Repeat className="h-4 w-4 text-zinc-500" aria-hidden />
          <h3 className="text-sm font-semibold text-zinc-900">Hardening Loop</h3>
        </div>
        <span className="text-[11px] text-zinc-500">
          Stops when the worst case loses no more than {gbp.format(threshold)}
        </span>
      </div>

      {rounds.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 p-4 text-sm text-zinc-500">
          Each round the Red Team attacks the current draft, the engine prices the attacks, and the Blue Team rewrites
          the clauses. The loop repeats until no material attack is left.
        </p>
      ) : (
        <ol className="space-y-3">
          {rounds.map((r) => (
            <li key={r.round} className="space-y-2">
              {r.changes.length > 0 && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                    Blue Team redline · Draft V{r.version - 1} → V{r.version}
                  </p>
                  <ul className="space-y-1.5">
                    {r.changes.map((c, i) => (
                      <li key={i} className="text-xs text-zinc-800">
                        {c.clauseId && <span className="mr-1.5 font-mono font-semibold text-zinc-500">§{c.clauseId}</span>}
                        {c.summary}
                        {c.rationale && <span className="block text-zinc-500">Why: {c.rationale}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 ${
                  r.hardened ? "border-emerald-300 bg-white" : "border-red-200 bg-red-50/50"
                }`}
              >
                {r.hardened ? (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <ShieldAlert className="h-4 w-4 shrink-0 text-red-600" aria-hidden />
                )}
                <span className="text-xs font-semibold text-zinc-900">
                  Round {r.round} · Red Team vs Draft V{r.version}
                </span>
                <span className="text-xs text-zinc-600">
                  {r.attackCount} {r.attackCount === 1 ? "attack" : "attacks"}
                </span>
                <span className="ml-auto text-xs text-zinc-600">
                  Worst case{" "}
                  <span className={`font-mono font-semibold tabular-nums ${r.hardened ? "text-emerald-700" : "text-red-600"}`}>
                    {gbp.format(r.worstCasePayout)}
                  </span>{" "}
                  of {gbp.format(r.baselinePayout)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {hardened && last && (
        <p className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white">
          Hardened after {rounds.length} {rounds.length === 1 ? "round" : "rounds"}: the Red Team found no remaining
          attack that costs more than {gbp.format(threshold)}. Draft V{last.version} is the final text.
        </p>
      )}
      {exhausted && last && (
        <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-sm font-medium text-amber-900">
          Stopped after {maxRounds} rounds with {gbp.format(last.baselinePayout - last.worstCasePayout)} still exposed.
          Draft V{last.version} needs counsel review.
        </p>
      )}

      {(rounds.length === 0 || canContinue) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {canContinue && last && (
            <button
              type="button"
              onClick={onNextRound}
              disabled={isLoading}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <ShieldCheck className="h-4 w-4" aria-hidden />}
              Blue Team Redline &amp; Re-Attack (Round {last.round + 1})
            </button>
          )}
          <button
            type="button"
            onClick={onAutoRun}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FastForward className="h-4 w-4" aria-hidden />
            Auto-Run Until Hardened
          </button>
        </div>
      )}
    </section>
  );
}

interface FinalClausesProps {
  version: number;
  clauses: DraftClause[];
  hardened: boolean;
}

export function FinalClauses({ version, clauses, hardened }: FinalClausesProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = clauses.map((c) => `${c.id} ${c.title}\n${c.text}`).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-zinc-900">
            {hardened ? "Final Clauses" : "Current Draft"} · V{version}
          </h3>
          <span
            className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
              hardened ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-amber-300 bg-amber-50 text-amber-700"
            }`}
          >
            {hardened ? "Hardened" : "Still exposed"}
          </span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy text"}
        </button>
      </div>
      <div className="space-y-3">
        {clauses.map((c) => (
          <div key={c.id}>
            <h4 className="text-xs font-semibold text-zinc-900">
              <span className="mr-1.5 font-mono text-zinc-500">§{c.id}</span>
              {c.title}
            </h4>
            <p className="mt-1 font-serif text-[13px] leading-relaxed text-zinc-700">{c.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
