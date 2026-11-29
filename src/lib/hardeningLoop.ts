import { SAMPLE_CLAUSES, V1_RULES, V2_RULES } from "../data/sampleDeal";
import type { AgentTraceStep, AttackScenario, ContractRules, PnlInputs, SimulationSummary } from "../types/deal";
import { SELL_SIDE_SCENARIOS } from "./demoResponses";

export type RuleKey = keyof ContractRules;

export interface DraftClause {
  id: string;
  title: string;
  text: string;
}

/** One Blue Team edit: what changed in a clause and why. */
export interface ClauseChange {
  clauseId: string;
  summary: string;
  rationale: string;
}

/** The loop stops when the worst case loses no more than this share of the maximum earnout. */
export const MATERIALITY = 0.05;
export const MAX_ROUNDS = 4;

export const RULE_KEYS: RuleKey[] = [
  "payoutStructure",
  "hqAllocationCap",
  "bundlingLossCap",
  "integrationCostCap",
  "allowUnilateralSetOff",
];

/** Rules as priced: a protection the Red Team got around counts as absent. */
export function effectiveRules(rules: ContractRules, circumvented: RuleKey[]): ContractRules {
  const out: ContractRules = { ...rules };
  for (const key of circumvented) Object.assign(out, { [key]: V1_RULES[key] });
  return out;
}

export function materialityThreshold(pnl: PnlInputs): number {
  return MATERIALITY * pnl.maxEarnout;
}

export function isHardened(summary: SimulationSummary, pnl: PnlInputs): boolean {
  return summary.baselinePayout - summary.worstCasePayout <= materialityThreshold(pnl);
}

export function contractText(version: number, clauses: DraftClause[]): string {
  return [
    `SCHEDULE 4: EARNOUT CONSIDERATION (DRAFT V${version})`,
    ...clauses.map((c) => `${c.id} ${c.title}\n${c.text}`),
  ].join("\n\n");
}

// ---------------------------------------------------------------------------
// Scripted Instant Demo: three rounds on the Project Sterling sample contract.
//   Round 1  Draft V1  4 attacks, combined stress pays £0.
//   Round 2  Draft V2  first-pass redline; each fix holds alone, stacked moves still pay £0.
//   Round 3  Draft V3  caps tightened; worst case £475,000, inside the 5% tolerance.
// ---------------------------------------------------------------------------

const withText = (texts: Record<string, string>): DraftClause[] =>
  SAMPLE_CLAUSES.map((c) => ({ id: c.id, title: c.title, text: texts[c.id] ?? c.v2FullText }));

const DRAFT_V1: DraftClause[] = SAMPLE_CLAUSES.map((c) => ({ id: c.id, title: c.title, text: c.v1Text }));

const DRAFT_V2: DraftClause[] = withText({
  "4.2":
    "EBITDA shall be calculated using the GAAP accounting policies historically applied by the Target. Parent allocations, including central management, IT and shared-service overhead, shall not exceed £100,000 in aggregate for the earnout period.",
  "4.3":
    "For earnout purposes, bundled sales shall be priced at arm’s length. The aggregate reduction in EBITDA from bundling shall not exceed £120,000. The Buyer shall charge the Target only the reasonable costs of ERP integration.",
});

const DRAFT_V3: DraftClause[] = withText({});

const RULES_V2: ContractRules = {
  payoutStructure: "sliding_scale",
  hqAllocationCap: 100_000,
  bundlingLossCap: 120_000,
  integrationCostCap: null,
  allowUnilateralSetOff: false,
};

export const DEMO_DRAFTS: { version: number; clauses: DraftClause[]; rules: ContractRules; changes: ClauseChange[] }[] = [
  { version: 1, clauses: DRAFT_V1, rules: V1_RULES, changes: [] },
  {
    version: 2,
    clauses: DRAFT_V2,
    rules: RULES_V2,
    changes: [
      {
        clauseId: "4.1",
        summary: "All-or-nothing cliff replaced by a sliding scale from £800,000 to £1,000,000 of EBITDA.",
        rationale: "A small EBITDA shortfall no longer wipes out the whole earnout.",
      },
      {
        clauseId: "4.2",
        summary: "Head-office allocations capped at £100,000.",
        rationale: "Stops the £180,000 recharge at a level the Buyer is likely to accept as an opening position.",
      },
      {
        clauseId: "4.3",
        summary: "Bundling losses capped at £120,000; ERP charges limited to “reasonable costs”.",
        rationale: "Limits the loss booked to the Target while leaving the Buyer free to cross-sell and integrate.",
      },
      {
        clauseId: "4.4",
        summary: "Set-off allowed only for finally determined claims; disputed sums go to neutral escrow.",
        rationale: "An unproven warranty claim can no longer be used to withhold the earnout.",
      },
    ],
  },
  {
    version: 3,
    clauses: DRAFT_V3,
    rules: V2_RULES,
    changes: [
      {
        clauseId: "4.2",
        summary: "Head-office cap tightened from £100,000 to £50,000.",
        rationale:
          "Round 2 showed the Buyer stacking capped moves. The three caps now total £160,000, so even all of them together leave EBITDA at £990,000.",
      },
      {
        clauseId: "4.3",
        summary: "Bundling cap tightened to £60,000 with a 90% price floor; ERP costs above £50,000 excluded.",
        rationale: "“Reasonable costs” had no figure, so the Buyer still charged the full £165,000 of ERP migration.",
      },
    ],
  },
];

function scenario(id: AttackScenario["id"], overrides: Partial<AttackScenario>): AttackScenario {
  const base = SELL_SIDE_SCENARIOS.find((s) => s.id === id);
  if (!base) throw new Error(`Unknown demo scenario ${id}`);
  return { ...base, ...overrides };
}

const ROUND_2_ATTACKS: AttackScenario[] = [
  scenario("hq_overhead", {
    title: "HQ Allocation up to the New Cap",
    buyerMoveSummary:
      "Draft V2 caps head-office allocations at £100,000, so the Buyer charges exactly £100,000. Alone this no longer breaches the target, but it uses two-thirds of the £150,000 headroom.",
    ebitdaImpact: -100_000,
    patchLabel: "Tighten the HQ cap to £50,000",
    redlineSummary: "Reduce the aggregate cap on parent allocations from £100,000 to £50,000.",
  }),
  scenario("bundling", {
    title: "Bundling Discount up to the New Cap",
    buyerMoveSummary:
      "Draft V2 allows up to £120,000 of bundling loss and sets no price floor for “arm’s length”. The Buyer discounts until the full £120,000 is booked to the Target.",
    ebitdaImpact: -120_000,
    patchLabel: "Tighten the bundling cap to £60,000",
    redlineSummary:
      "Price bundled sales at no less than 90% of the standalone average selling price and cap the aggregate EBITDA reduction at £60,000.",
  }),
  scenario("erp_integration", {
    title: "“Reasonable” ERP Costs",
    buyerMoveSummary:
      "Draft V2 limits ERP charges to “reasonable costs” but gives no figure and no test. The Buyer still expenses the full £165,000 migration through the Target and calls it reasonable.",
    patchLabel: "Replace “reasonable” with a £50,000 cap",
    redlineSummary: "Exclude Buyer-directed ERP migration costs above £50,000 in aggregate from the EBITDA calculation.",
  }),
];

const ROUND_3_ATTACKS: AttackScenario[] = [
  scenario("hq_overhead", {
    title: "HQ Allocation at the £50,000 Cap",
    buyerMoveSummary:
      "The only move left under clause 4.2 is to charge the full £50,000 the cap allows. Nothing in the drafting lets the Buyer go above it.",
    ebitdaImpact: -50_000,
    patchLabel: "HQ cap of £50,000 (in place)",
    redlineSummary: "No further change needed: the residual £50,000 is priced into the worst case.",
  }),
  scenario("bundling", {
    title: "Bundling Loss at the £60,000 Cap",
    buyerMoveSummary:
      "The 90% price floor and the £60,000 cap limit bundling. The Buyer can book at most £60,000 of loss to the Target.",
    ebitdaImpact: -60_000,
    patchLabel: "Bundling cap of £60,000 (in place)",
    redlineSummary: "No further change needed: the residual £60,000 is priced into the worst case.",
  }),
  scenario("erp_integration", {
    title: "ERP Costs at the £50,000 Cap",
    buyerMoveSummary:
      "ERP migration costs above £50,000 are now excluded from EBITDA, so the Buyer can charge at most £50,000.",
    ebitdaImpact: -50_000,
    patchLabel: "ERP cost cap of £50,000 (in place)",
    redlineSummary: "No further change needed: the residual £50,000 is priced into the worst case.",
  }),
];

/** Attacks the scripted Red Team finds against the draft tested in `round` (1-based). */
export function demoAttacks(round: number): AttackScenario[] {
  return round <= 1 ? SELL_SIDE_SCENARIOS : round === 2 ? ROUND_2_ATTACKS : ROUND_3_ATTACKS;
}

/** The scripted Blue Team redraft produced after `round` was attacked. */
export function demoRevision(round: number) {
  return DEMO_DRAFTS[round <= 1 ? 1 : 2];
}

const stamp = (steps: [AgentTraceStep["agent"], AgentTraceStep["status"], string][]): AgentTraceStep[] => {
  const now = Date.now();
  return steps.map(([agent, status, message], i) => ({
    agent,
    status,
    message,
    timestamp: new Date(now + i * 600).toISOString(),
  }));
};

export function demoBlueTrace(round: number): AgentTraceStep[] {
  return round <= 1
    ? stamp([
        ["Blue Team Counsel", "running", "Reviewing the 4 Round 1 attacks and drafting a first-pass redline (Draft V2)."],
        ["Blue Team Counsel", "done", "Clause 4.1: cliff replaced by a sliding scale between £800,000 and £1,000,000."],
        ["Blue Team Counsel", "done", "Clause 4.2: head-office allocations capped at £100,000."],
        ["Blue Team Counsel", "done", "Clause 4.3: bundling losses capped at £120,000; ERP charges limited to “reasonable costs”."],
        ["Blue Team Counsel", "done", "Clause 4.4: set-off only for finally determined claims; disputed sums go to escrow."],
        ["Clause Compiler", "done", "Draft V2 compiled: sliding scale, caps £100,000 / £120,000 / none, unilateral set-off disabled."],
      ])
    : stamp([
        ["Blue Team Counsel", "running", "Reviewing the Round 2 attacks: capped moves can be stacked and “reasonable” has no figure."],
        ["Blue Team Counsel", "done", "Clause 4.2: head-office cap tightened from £100,000 to £50,000."],
        ["Blue Team Counsel", "done", "Clause 4.3: bundling cap tightened to £60,000 with a 90% price floor; ERP costs above £50,000 excluded."],
        ["Clause Compiler", "done", "Draft V3 compiled: sliding scale, caps £50,000 / £60,000 / £50,000, unilateral set-off disabled."],
      ]);
}

export function demoRedTrace(round: number): AgentTraceStep[] {
  return round === 2
    ? stamp([
        ["Buyer Red Team", "running", "Round 2: re-reading Draft V2 as the Buyer's finance team, looking for what the redline left open."],
        ["Buyer Red Team", "done", "Clause 4.2: the cap is £100,000, so charge exactly £100,000."],
        ["Buyer Red Team", "done", "Clause 4.3: bundling cap is £120,000 with no price floor, so book the full £120,000."],
        ["Buyer Red Team", "done", "Clause 4.3: “reasonable costs” has no figure, so the £165,000 ERP migration still goes through the Target."],
        ["Buyer Red Team", "done", "Clause 4.4: set-off is closed. New plan: stack the three remaining moves in the same year."],
      ])
    : stamp([
        ["Buyer Red Team", "running", "Round 3: re-reading Draft V3, looking for wording that lets a cost escape its cap."],
        ["Buyer Red Team", "done", "Clauses 4.2 and 4.3: every cost route now has a fixed figure. Best remaining move is to use each cap in full."],
        ["Buyer Red Team", "done", "Residual moves: £50,000 head-office, £60,000 bundling, £50,000 ERP. No new loophole found."],
      ]);
}
