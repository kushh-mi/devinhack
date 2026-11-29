"use client";

import { useRef, useState } from "react";
import AgentTraceFeed from "@/components/AgentTraceFeed";
import AttackCards from "@/components/AttackCards";
import ContractViewer from "@/components/ContractViewer";
import ExportExhibitModal from "@/components/ExportExhibitModal";
import { FinalClauses, HardeningTimeline, type TimelineRound } from "@/components/HardeningTimeline";
import HeaderBar from "@/components/HeaderBar";
import KpiStrip from "@/components/KpiStrip";
import PayoutChart from "@/components/PayoutChart";
import PnlControls from "@/components/PnlControls";
import { DEFAULT_PNL, SAMPLE_CLAUSES, V1_RULES, V2_RULES } from "@/data/sampleDeal";
import {
  DEMO_DRAFTS,
  MAX_ROUNDS,
  contractText,
  demoAttacks,
  demoBlueTrace,
  demoRedTrace,
  demoRevision,
  effectiveRules,
  isHardened,
  materialityThreshold,
  type ClauseChange,
  type DraftClause,
  type RuleKey,
} from "@/lib/hardeningLoop";
import { ROUND_1_SELL_SIDE_TRACE, restampTrace } from "@/lib/demoResponses";
import { runSimulation } from "@/lib/payoutEngine";
import type {
  AgentTraceStep,
  AttackScenario,
  ContractClause,
  ContractRules,
  ExecutionMode,
  PnlInputs,
} from "@/types/deal";

/** One pass of the loop: the draft that was attacked and what the Red Team found in it. */
interface RoundRecord {
  round: number;
  version: number;
  clauses: DraftClause[];
  rules: ContractRules;
  /** Blue Team changes that produced this draft; empty for the original. */
  changes: ClauseChange[];
  scenarios: AttackScenario[];
  circumvented: RuleKey[];
}

interface RedTeamPayload {
  scenarios: AttackScenario[];
  circumvented?: RuleKey[];
  trace: AgentTraceStep[];
}

interface BlueTeamPayload {
  recommendedRules: ContractRules;
  revisedClauses: DraftClause[];
  changes: ClauseChange[];
  trace: AgentTraceStep[];
}

const TRACE_STEP_MS = 220;
const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postJson<T>(url: string, body: unknown): Promise<{ data: T; live: boolean }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return { data: (await res.json()) as T, live: res.headers.get("x-agent-source") === "live" };
}

function clockTime(step: AgentTraceStep): AgentTraceStep {
  const date = new Date(step.timestamp);
  return Number.isNaN(date.getTime()) ? step : { ...step, timestamp: date.toLocaleTimeString("en-GB") };
}

function note(agent: AgentTraceStep["agent"], message: string): AgentTraceStep {
  return { agent, status: "done", message, timestamp: new Date().toISOString() };
}

const fallbackNotice = (agent: AgentTraceStep["agent"]) =>
  note(agent, "Live AI was unavailable, so this step uses the Instant Demo script.");

function hardenedClauseCount(rules: ContractRules): number {
  return [
    rules.payoutStructure === "sliding_scale",
    rules.hqAllocationCap !== null,
    rules.bundlingLossCap !== null && rules.integrationCostCap !== null,
    !rules.allowUnilateralSetOff,
  ].filter(Boolean).length;
}

function togglePatch(rules: ContractRules, patchId: RuleKey): ContractRules {
  switch (patchId) {
    case "payoutStructure":
      return { ...rules, payoutStructure: rules.payoutStructure === "cliff" ? "sliding_scale" : "cliff" };
    case "allowUnilateralSetOff":
      return { ...rules, allowUnilateralSetOff: !rules.allowUnilateralSetOff };
    case "hqAllocationCap":
    case "bundlingLossCap":
    case "integrationCostCap":
      return { ...rules, [patchId]: rules[patchId] === null ? V2_RULES[patchId] : null };
  }
}

export default function Home() {
  const [mode, setMode] = useState<ExecutionMode>("demo");
  const [pnl, setPnl] = useState<PnlInputs>(DEFAULT_PNL);
  const [rounds, setRounds] = useState<RoundRecord[]>([]);
  const [activeRules, setActiveRules] = useState<ContractRules>(V1_RULES);
  const [trace, setTrace] = useState<AgentTraceStep[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedClauseId, setSelectedClauseId] = useState<string | null>(null);
  const [customClauseText, setCustomClauseText] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const runId = useRef(0);

  const first = rounds[0];
  const last = rounds.at(-1);
  const uiRound: 0 | 1 | 2 = rounds.length === 0 ? 0 : rounds.length === 1 ? 1 : 2;

  /** Prices one round's attacks. The latest round uses the on-screen rules so patch toggles re-price it. */
  const priceRound = (r: RoundRecord, rules: ContractRules, v1WorstCase?: number) =>
    runSimulation(pnl, effectiveRules(rules, r.circumvented), r.scenarios, v1WorstCase);

  const v1Summary = first ? priceRound(first, first.rules) : null;
  const currentSummary = last && v1Summary ? priceRound(last, activeRules, v1Summary.worstCasePayout) : null;
  /** The original Round 1 attacks re-priced under the current draft, for the before/after chart and exhibit. */
  const originalAttacksNow =
    first && last && v1Summary && rounds.length > 1
      ? runSimulation(pnl, effectiveRules(activeRules, last.circumvented), first.scenarios, v1Summary.worstCasePayout)
      : null;
  const hardened = currentSummary !== null && isHardened(currentSummary, pnl);
  const draftLabel = `V${last?.version ?? 1}`;

  const timeline: TimelineRound[] = rounds.map((r) => {
    const summary = priceRound(r, r === last ? activeRules : r.rules);
    return {
      round: r.round,
      version: r.version,
      attackCount: r.scenarios.length,
      worstCasePayout: summary.worstCasePayout,
      baselinePayout: summary.baselinePayout,
      hardened: isHardened(summary, pnl),
      changes: r.changes,
    };
  });

  const viewerClauses: ContractClause[] =
    first && last
      ? last.clauses.map((c) => {
          const original = first.clauses.find((o) => o.id === c.id)?.text ?? c.text;
          return {
            id: c.id,
            title: c.title,
            severity: SAMPLE_CLAUSES.find((s) => s.id === c.id)?.severity ?? "high",
            v1Text: original,
            v2RemovedText: original,
            v2AddedText: c.text,
            v2FullText: c.text,
          };
        })
      : SAMPLE_CLAUSES;

  /** Reveals trace steps one at a time; returns false if a newer run or a reset superseded this one. */
  const playTrace = async (id: number, steps: AgentTraceStep[]): Promise<boolean> => {
    for (const step of steps) {
      if (runId.current !== id) return false;
      setTrace((prev) => [...prev, clockTime(step)]);
      await sleep(TRACE_STEP_MS);
    }
    return runId.current === id;
  };

  const resetRun = () => {
    runId.current += 1;
    setRounds([]);
    setActiveRules(V1_RULES);
    setTrace([]);
    setIsLoading(false);
    setSelectedClauseId(null);
  };

  /** Red Team attack on one draft, priced by the engine and appended to the round history. */
  const attackDraft = async (
    id: number,
    draft: Pick<RoundRecord, "round" | "version" | "clauses" | "rules" | "changes">,
  ): Promise<RoundRecord | null> => {
    let payload: RedTeamPayload;
    let live = false;
    try {
      const res = await postJson<RedTeamPayload>("/api/red-team", {
        contractText: contractText(draft.version, draft.clauses),
        pnl,
        perspective: "sell-side",
        mode,
        round: draft.round,
        rules: draft.rules,
      });
      payload = res.data;
      live = res.live;
    } catch {
      payload = {
        scenarios: demoAttacks(draft.round),
        trace: draft.round === 1 ? restampTrace(ROUND_1_SELL_SIDE_TRACE) : demoRedTrace(draft.round),
      };
    }

    // The scripted attacks are written for the sample contract, so a demo answer is paired with the sample draft.
    const record: RoundRecord = {
      ...draft,
      ...(draft.round === 1 && !live ? { clauses: DEMO_DRAFTS[0].clauses } : {}),
      scenarios: payload.scenarios,
      circumvented: live ? (payload.circumvented ?? []) : [],
    };
    const summary = runSimulation(pnl, effectiveRules(record.rules, record.circumvented), record.scenarios);
    const done = isHardened(summary, pnl);
    const verdict = done
      ? `within the ${gbp.format(materialityThreshold(pnl))} tolerance. Draft V${record.version} is final.`
      : `Draft V${record.version} is still exposed.`;
    const steps = [
      ...(mode === "live" && !live ? [fallbackNotice("Buyer Red Team")] : []),
      ...payload.trace,
      note(
        "Payout Engine",
        `Round ${record.round} priced: worst-case payout ${gbp.format(summary.worstCasePayout)} against a ${gbp.format(summary.baselinePayout)} baseline, ${verdict}`,
      ),
    ];
    if (!(await playTrace(id, steps))) return null;
    setRounds((prev) => [...prev, record]);
    setActiveRules(record.rules);
    return record;
  };

  /** Blue Team redrafts the clauses attacked in `prev`, then the Red Team attacks the new draft. */
  const reviseAndReattack = async (id: number, prev: RoundRecord, rules: ContractRules): Promise<RoundRecord | null> => {
    let payload: BlueTeamPayload;
    let live = false;
    try {
      const res = await postJson<BlueTeamPayload>("/api/blue-team", {
        scenarios: prev.scenarios,
        activePatches: rules,
        mode,
        round: prev.round,
        clauses: prev.clauses,
        circumvented: prev.circumvented,
      });
      payload = res.data;
      live = res.live;
    } catch {
      const revision = demoRevision(prev.round);
      payload = {
        recommendedRules: revision.rules,
        revisedClauses: revision.clauses,
        changes: revision.changes,
        trace: demoBlueTrace(prev.round),
      };
    }

    const steps = [...(mode === "live" && !live ? [fallbackNotice("Blue Team Counsel")] : []), ...payload.trace];
    if (!(await playTrace(id, steps))) return null;
    return attackDraft(id, {
      round: prev.round + 1,
      version: prev.version + 1,
      clauses: payload.revisedClauses,
      rules: payload.recommendedRules,
      changes: payload.changes,
    });
  };

  const runRound1 = async (): Promise<{ id: number; record: RoundRecord | null }> => {
    resetRun();
    const id = runId.current;
    setIsLoading(true);
    const pasted = customClauseText.trim();
    const clauses: DraftClause[] =
      mode === "live" && pasted
        ? [{ id: "1", title: "Pasted earnout text", text: pasted }]
        : DEMO_DRAFTS[0].clauses;
    const record = await attackDraft(id, { round: 1, version: 1, clauses, rules: V1_RULES, changes: [] });
    return { id, record };
  };

  const handleRunRound1 = async () => {
    const { record } = await runRound1();
    if (record) setIsLoading(false);
  };

  const handleNextRound = async () => {
    if (!last) return;
    const id = runId.current;
    setIsLoading(true);
    if (await reviseAndReattack(id, last, activeRules)) setIsLoading(false);
  };

  const handleAutoRun = async () => {
    let id = runId.current;
    let record: RoundRecord | null | undefined = last;
    let rules = activeRules;
    setIsLoading(true);
    if (!record) {
      ({ id, record } = await runRound1());
      rules = V1_RULES;
    }
    while (record && record.round < MAX_ROUNDS && !isHardened(priceRound(record, rules), pnl)) {
      record = await reviseAndReattack(id, record, rules);
      if (record) rules = record.rules;
    }
    if (record) setIsLoading(false);
  };

  const handleReset = () => {
    resetRun();
    setMode("demo");
    setPnl(DEFAULT_PNL);
    setCustomClauseText("");
    setExportOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900">
      <HeaderBar
        mode={mode}
        onModeChange={setMode}
        onReset={handleReset}
        onExport={() => setExportOpen(true)}
        exportDisabled={rounds.length === 0}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4">
        <KpiStrip
          round={uiRound}
          v1Summary={v1Summary}
          currentSummary={currentSummary}
          hardenedCount={hardenedClauseCount(activeRules)}
          draftLabel={draftLabel}
        />

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <ContractViewer
              clauses={viewerClauses}
              activeRules={activeRules}
              round={uiRound}
              selectedClauseId={selectedClauseId}
              onSelectClause={(id) => setSelectedClauseId((current) => (current === id ? null : id))}
              customClauseText={customClauseText}
              onCustomClauseChange={setCustomClauseText}
              onRunRound1={handleRunRound1}
              isLoading={isLoading}
              draftLabel={draftLabel}
            />
            {last && rounds.length > 1 && <FinalClauses version={last.version} clauses={last.clauses} hardened={hardened} />}
            <PnlControls pnl={pnl} onChange={setPnl} />
          </div>

          <div className="flex flex-col gap-4">
            <AgentTraceFeed steps={trace} isLoading={isLoading} />
            <HardeningTimeline
              rounds={timeline}
              threshold={materialityThreshold(pnl)}
              maxRounds={MAX_ROUNDS}
              isLoading={isLoading}
              onNextRound={handleNextRound}
              onAutoRun={handleAutoRun}
            />
            <PayoutChart
              v1Summary={v1Summary}
              v2Summary={originalAttacksNow}
              round={uiRound}
              currentLabel={`Round ${rounds.length} · Redlined (${draftLabel})`}
            />
            <AttackCards
              scenarios={currentSummary?.scenarios ?? []}
              v1Scenarios={v1Summary?.scenarios ?? null}
              activeRules={activeRules}
              round={uiRound}
              onTogglePatch={(patchId) => setActiveRules((rules) => togglePatch(rules, patchId))}
              onSelectClause={setSelectedClauseId}
              isLoading={isLoading}
            />
          </div>
        </div>
      </main>

      <ExportExhibitModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        pnl={pnl}
        clauses={viewerClauses}
        v1Summary={v1Summary}
        v2Summary={originalAttacksNow}
      />
    </div>
  );
}
