"use client";

import { useRef, useState } from "react";
import AgentTraceFeed from "@/components/AgentTraceFeed";
import AttackCards from "@/components/AttackCards";
import ContractViewer from "@/components/ContractViewer";
import ExportExhibitModal from "@/components/ExportExhibitModal";
import HeaderBar from "@/components/HeaderBar";
import KpiStrip from "@/components/KpiStrip";
import PayoutChart from "@/components/PayoutChart";
import PnlControls from "@/components/PnlControls";
import { DEFAULT_PNL, SAMPLE_CLAUSES, V1_RULES, V2_RULES } from "@/data/sampleDeal";
import {
  ROUND_2_TRACE,
  demoRecommendedRules,
  demoRedTeamTrace,
  demoScenarios,
  restampTrace,
} from "@/lib/demoResponses";
import { runSimulation } from "@/lib/payoutEngine";
import type {
  AgentTraceStep,
  AttackScenario,
  ContractRules,
  ExecutionMode,
  PerspectiveMode,
  PnlInputs,
} from "@/types/deal";

type Round = 0 | 1 | 2;

interface RedTeamPayload {
  scenarios: AttackScenario[];
  trace: AgentTraceStep[];
}

interface BlueTeamPayload {
  recommendedRules: ContractRules;
  trace: AgentTraceStep[];
}

const TRACE_STEP_MS = 220;

const SAMPLE_CONTRACT_TEXT = [
  "SCHEDULE 4: EARNOUT CONSIDERATION (DRAFT V1)",
  ...SAMPLE_CLAUSES.map((c) => `${c.id} ${c.title}\n${c.v1Text}`),
].join("\n\n");

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postJson<T>(url: string, body: unknown): Promise<{ data: T; source: string | null }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return { data: (await res.json()) as T, source: res.headers.get("x-agent-source") };
}

function clockTime(step: AgentTraceStep): AgentTraceStep {
  const date = new Date(step.timestamp);
  return Number.isNaN(date.getTime()) ? step : { ...step, timestamp: date.toLocaleTimeString("en-GB") };
}

function fallbackNotice(agent: AgentTraceStep["agent"]): AgentTraceStep {
  return {
    agent,
    status: "done",
    message: "Live AI was unavailable, so this round uses the Instant Demo data.",
    timestamp: new Date().toISOString(),
  };
}

function hardenedClauseCount(rules: ContractRules): number {
  return [
    rules.payoutStructure === "sliding_scale",
    rules.hqAllocationCap !== null,
    rules.bundlingLossCap !== null && rules.integrationCostCap !== null,
    !rules.allowUnilateralSetOff,
  ].filter(Boolean).length;
}

function togglePatch(rules: ContractRules, patchId: keyof ContractRules): ContractRules {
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
  const [perspective, setPerspective] = useState<PerspectiveMode>("sell-side");
  const [mode, setMode] = useState<ExecutionMode>("demo");
  const [pnl, setPnl] = useState<PnlInputs>(DEFAULT_PNL);
  const [round, setRound] = useState<Round>(0);
  const [scenarios, setScenarios] = useState<AttackScenario[]>([]);
  const [activeRules, setActiveRules] = useState<ContractRules>(V1_RULES);
  const [trace, setTrace] = useState<AgentTraceStep[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedClauseId, setSelectedClauseId] = useState<string | null>(null);
  const [customClauseText, setCustomClauseText] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const runId = useRef(0);

  const v1Summary = round > 0 ? runSimulation(pnl, V1_RULES, scenarios) : null;
  const currentSummary = v1Summary ? runSimulation(pnl, activeRules, scenarios, v1Summary.worstCasePayout) : null;
  const v2Summary = round === 2 ? currentSummary : null;

  /** Reveals trace steps one at a time; returns false if a newer run or a reset superseded this one. */
  const playTrace = async (id: number, steps: AgentTraceStep[]): Promise<boolean> => {
    for (const step of steps) {
      if (runId.current !== id) return false;
      setTrace((prev) => [...prev, clockTime(step)]);
      await sleep(TRACE_STEP_MS);
    }
    return runId.current === id;
  };

  const resetRun = (nextRound: Round = 0) => {
    runId.current += 1;
    setRound(nextRound);
    setScenarios([]);
    setActiveRules(V1_RULES);
    setTrace([]);
    setIsLoading(false);
    setSelectedClauseId(null);
  };

  const handleRunRound1 = async () => {
    resetRun();
    const id = runId.current;
    setIsLoading(true);

    let payload: RedTeamPayload;
    let fellBack = false;
    try {
      const { data, source } = await postJson<RedTeamPayload>("/api/red-team", {
        contractText: customClauseText.trim() || SAMPLE_CONTRACT_TEXT,
        pnl,
        perspective,
        mode,
      });
      payload = data;
      fellBack = mode === "live" && source !== "live";
    } catch {
      payload = { scenarios: demoScenarios(perspective), trace: restampTrace(demoRedTeamTrace(perspective)) };
      fellBack = mode === "live";
    }

    const steps = fellBack ? [fallbackNotice("Buyer Red Team"), ...payload.trace] : payload.trace;
    if (!(await playTrace(id, steps))) return;
    setScenarios(payload.scenarios);
    setRound(1);
    setIsLoading(false);
  };

  const handleDeployAllPatches = async () => {
    const id = runId.current;
    setIsLoading(true);

    let payload: BlueTeamPayload;
    let fellBack = false;
    try {
      const { data, source } = await postJson<BlueTeamPayload>("/api/blue-team", {
        scenarios,
        activePatches: activeRules,
        mode,
      });
      payload = data;
      fellBack = mode === "live" && source !== "live";
    } catch {
      payload = {
        recommendedRules: demoRecommendedRules(scenarios, activeRules),
        trace: restampTrace(ROUND_2_TRACE),
      };
      fellBack = mode === "live";
    }

    const steps = fellBack ? [fallbackNotice("Blue Team Counsel"), ...payload.trace] : payload.trace;
    if (!(await playTrace(id, steps))) return;
    setActiveRules(payload.recommendedRules);
    setRound(2);
    setIsLoading(false);
  };

  const handleTogglePatch = (patchId: keyof ContractRules) => {
    setActiveRules((rules) => togglePatch(rules, patchId));
    setRound(2);
  };

  const handlePerspectiveChange = (next: PerspectiveMode) => {
    if (next === perspective) return;
    setPerspective(next);
    resetRun();
  };

  const handleReset = () => {
    resetRun();
    setPerspective("sell-side");
    setMode("demo");
    setPnl(DEFAULT_PNL);
    setCustomClauseText("");
    setExportOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900">
      <HeaderBar
        perspective={perspective}
        onPerspectiveChange={handlePerspectiveChange}
        mode={mode}
        onModeChange={setMode}
        onReset={handleReset}
        onExport={() => setExportOpen(true)}
        exportDisabled={round === 0}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4">
        <KpiStrip
          round={round}
          v1Summary={v1Summary}
          currentSummary={currentSummary}
          hardenedCount={hardenedClauseCount(activeRules)}
        />

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <ContractViewer
              clauses={SAMPLE_CLAUSES}
              activeRules={activeRules}
              round={round}
              selectedClauseId={selectedClauseId}
              onSelectClause={(id) => setSelectedClauseId((current) => (current === id ? null : id))}
              customClauseText={customClauseText}
              onCustomClauseChange={setCustomClauseText}
              onRunRound1={handleRunRound1}
              isLoading={isLoading}
            />
            <PnlControls pnl={pnl} onChange={setPnl} />
          </div>

          <div className="flex flex-col gap-4">
            <AgentTraceFeed steps={trace} isLoading={isLoading} />
            <PayoutChart v1Summary={v1Summary} v2Summary={v2Summary} round={round} />
            <AttackCards
              scenarios={currentSummary?.scenarios ?? []}
              v1Scenarios={v1Summary?.scenarios ?? null}
              activeRules={activeRules}
              round={round}
              onTogglePatch={handleTogglePatch}
              onDeployAllPatches={handleDeployAllPatches}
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
        clauses={SAMPLE_CLAUSES}
        v1Summary={v1Summary}
        v2Summary={v2Summary}
      />
    </div>
  );
}
