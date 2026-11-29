import type {
  AgentTraceStep,
  AttackScenario,
  ContractRules,
  PerspectiveMode,
} from "@/types/deal";

export const V1_RULES: ContractRules = {
  payoutStructure: "cliff",
  hqAllocationCap: null,
  bundlingLossCap: null,
  integrationCostCap: null,
  allowUnilateralSetOff: true,
};

export const V2_RULES: ContractRules = {
  payoutStructure: "sliding_scale",
  hqAllocationCap: 50_000,
  bundlingLossCap: 60_000,
  integrationCostCap: 50_000,
  allowUnilateralSetOff: false,
};

export const SELL_SIDE_SCENARIOS: AttackScenario[] = [
  {
    id: "hq_overhead",
    perspective: "sell-side",
    title: "HQ Overhead Allocation",
    clauseId: "4.2",
    buyerMoveSummary:
      "Clause 4.2 lets the Buyer charge the Business a \"reasonable share\" of group overhead with no cap or methodology. The Buyer allocates £180,000 of head-office management, legal and finance recharges to the target in the earnout year, pulling EBITDA below the £1,000,000 target.",
    ebitdaImpact: -180_000,
    directSetOff: 0,
    patchId: "hqAllocationCap",
    patchLabel: "Cap HQ allocations at £50,000",
    redlineSummary:
      "Group overhead, management charges and shared-service recharges are excluded from Earnout EBITDA to the extent they exceed £50,000 in aggregate, and must be for services actually received at arm's-length cost.",
  },
  {
    id: "bundling",
    perspective: "sell-side",
    title: "Cross-Sell Bundling Discounts",
    clauseId: "4.3",
    buyerMoveSummary:
      "Clause 4.3 gives the Buyer sole discretion over pricing and commercial strategy. The Buyer bundles the target's product at a deep discount with its own suite, booking the £224,000 margin loss in the target's P&L while the uplift is recognised elsewhere in the group.",
    ebitdaImpact: -224_000,
    directSetOff: 0,
    patchId: "bundlingLossCap",
    patchLabel: "Cap bundling losses at £60,000",
    redlineSummary:
      "Revenue from bundled or cross-sold products is attributed at standalone list price; any discount, rebate or margin loss from Buyer-initiated bundling above £60,000 is added back to Earnout EBITDA.",
  },
  {
    id: "erp_integration",
    perspective: "sell-side",
    title: "ERP Integration Cost Dump",
    clauseId: "4.3",
    buyerMoveSummary:
      "Clause 4.3 does not exclude post-completion integration costs. The Buyer migrates the target onto its group ERP during the earnout year and expenses £165,000 of licence, consultancy and data-migration fees through the target's opex.",
    ebitdaImpact: -165_000,
    directSetOff: 0,
    patchId: "integrationCostCap",
    patchLabel: "Cap integration costs at £50,000",
    redlineSummary:
      "Integration, restructuring and systems-migration costs incurred at the Buyer's direction are excluded from Earnout EBITDA to the extent they exceed £50,000 in aggregate.",
  },
  {
    id: "warranty_setoff",
    perspective: "sell-side",
    title: "Unilateral Warranty Set-Off",
    clauseId: "4.4",
    buyerMoveSummary:
      "Clause 4.4 allows the Buyer to set off \"any amount claimed\" under the warranties against the Earnout Payment. The Buyer notifies an unproven £150,000 warranty claim shortly before the payment date and withholds that sum without agreement or adjudication.",
    ebitdaImpact: 0,
    directSetOff: 150_000,
    patchId: "allowUnilateralSetOff",
    patchLabel: "Remove unilateral set-off",
    redlineSummary:
      "The Buyer may set off only amounts that are agreed in writing or finally determined; disputed claim amounts supported by counsel's opinion are paid into a joint escrow account pending resolution.",
  },
];

export const BUY_SIDE_SCENARIOS: AttackScenario[] = [
  {
    id: "rd_starvation",
    perspective: "buy-side",
    title: "R&D and Maintenance Starvation",
    clauseId: "4.3",
    buyerMoveSummary:
      "Under clause 4.3 the Sellers keep day-to-day control of the Business during the earnout year with no minimum investment covenant. Management defers £140,000 of R&D, hiring and maintenance spend to inflate Earnout EBITDA, leaving the Buyer with an under-invested asset after the payment is made.",
    ebitdaImpact: 140_000,
    directSetOff: 0,
    patchId: "integrationCostCap",
    patchLabel: "Pair the £50,000 cost cap with a spend floor",
    redlineSummary:
      "The £50,000 cap on Buyer-directed integration costs is retained, and in return R&D, headcount and maintenance spend must be at least 90% of the agreed budget; any shortfall is deducted from Earnout EBITDA.",
  },
  {
    id: "efforts_litigation",
    perspective: "buy-side",
    title: "Efforts-Covenant Litigation",
    clauseId: "4.4",
    buyerMoveSummary:
      "If the target misses, the Sellers allege the Buyer breached an undefined \"reasonable efforts\" obligation and claim the full earnout as damages. With set-off removed entirely, the Buyer must also pay any earnout due while its own £150,000 warranty claim is still unresolved.",
    ebitdaImpact: 0,
    directSetOff: 150_000,
    patchId: "allowUnilateralSetOff",
    patchLabel: "Replace set-off with escrow and expert determination",
    redlineSummary:
      "Unilateral set-off is removed, but bona fide claim amounts are held in joint escrow, the Buyer's conduct obligations are listed exhaustively in place of a general efforts covenant, and earnout disputes go to expedited expert determination.",
  },
  {
    id: "uncapped_windfall",
    perspective: "buy-side",
    title: "Uncapped Earnout Windfall",
    clauseId: "4.1",
    buyerMoveSummary:
      "Clause 4.1 pays the full £500,000 once Earnout EBITDA reaches the target, however it is reached. The Sellers pull forward £120,000 of revenue through year-end discounts and one-off contracts, so the Buyer pays the maximum for earnings that reverse the following year.",
    ebitdaImpact: 120_000,
    directSetOff: 0,
    patchId: "payoutStructure",
    patchLabel: "Sliding scale with a hard cap",
    redlineSummary:
      "The earnout accrues pro rata between the £800,000 floor and the £1,000,000 target and is capped at £500,000; non-recurring revenue and sales made outside ordinary-course terms are excluded from Earnout EBITDA.",
  },
];

const T0 = Date.parse("2026-01-15T09:00:00.000Z");

function step(
  offsetMs: number,
  agent: AgentTraceStep["agent"],
  status: AgentTraceStep["status"],
  message: string,
): AgentTraceStep {
  return { agent, status, message, timestamp: new Date(T0 + offsetMs).toISOString() };
}

export const ROUND_1_SELL_SIDE_TRACE: AgentTraceStep[] = [
  step(0, "Clause Compiler", "running", "Parsing Section 4 (Earnout) of the SPA into structured clauses."),
  step(600, "Clause Compiler", "done", "Compiled 4 clauses (4.1-4.4): cliff payout at £1,000,000 EBITDA, no cost caps, unilateral set-off permitted."),
  step(1_200, "Buyer Red Team", "running", "Acting as the acquirer's finance team: searching for discretion over costs, pricing and payment mechanics."),
  step(2_000, "Buyer Red Team", "done", "Clause 4.2: uncapped group overhead recharge. Proposed move: allocate £180,000 of HQ costs."),
  step(2_700, "Buyer Red Team", "done", "Clause 4.3: sole pricing discretion. Proposed move: bundle at a discount, £224,000 margin loss booked to the target."),
  step(3_400, "Buyer Red Team", "done", "Clause 4.3: integration costs not excluded. Proposed move: expense £165,000 of ERP migration through target opex."),
  step(4_100, "Buyer Red Team", "done", "Clause 4.4: set-off of \"any amount claimed\". Proposed move: withhold £150,000 against an unproven warranty claim."),
  step(4_700, "Payout Engine", "running", "Applying each attack to the baseline P&L under the V1 rules."),
  step(5_400, "Payout Engine", "done", "Simulation complete: 4 attacks priced against the V1 cliff. See the payout table for per-scenario and combined results."),
];

export const ROUND_1_BUY_SIDE_TRACE: AgentTraceStep[] = [
  step(0, "Clause Compiler", "running", "Parsing Section 4 (Earnout) of the SPA into structured clauses."),
  step(600, "Clause Compiler", "done", "Compiled 4 clauses (4.1-4.4) and flagged the seller-favourable positions in the hardened draft."),
  step(1_200, "Buyer Red Team", "running", "Switching perspective: acting as the Sellers' management team to find risks for the acquirer."),
  step(2_000, "Buyer Red Team", "done", "Clause 4.3: no minimum investment covenant. Seller move: defer £140,000 of R&D and maintenance to lift EBITDA."),
  step(2_700, "Buyer Red Team", "done", "Clause 4.4: no set-off and an undefined efforts standard. Seller move: litigate a miss while £150,000 of warranty claims go unprotected."),
  step(3_400, "Buyer Red Team", "done", "Clause 4.1: payout tied to a single-year figure. Seller move: pull forward £120,000 of revenue to hit the target."),
  step(4_000, "Payout Engine", "running", "Applying each seller move to the baseline P&L."),
  step(4_700, "Payout Engine", "done", "Simulation complete: 3 acquirer risks priced. See the payout table for per-scenario and combined results."),
];

/** Round 1: Red Team Attack (sell-side default). */
export const ROUND_1_TRACE: AgentTraceStep[] = ROUND_1_SELL_SIDE_TRACE;

/** Round 2: Blue Team Patch + Re-Test. */
export const ROUND_2_TRACE: AgentTraceStep[] = [
  step(0, "Blue Team Counsel", "running", "Reviewing the Red Team findings and drafting redlines clause by clause."),
  step(700, "Blue Team Counsel", "done", "Clause 4.1: replaced the cliff with a sliding scale between the £800,000 floor and the £1,000,000 target."),
  step(1_300, "Blue Team Counsel", "done", "Clause 4.2: capped HQ allocations at £50,000 on an arm's-length basis."),
  step(1_900, "Blue Team Counsel", "done", "Clause 4.3: capped bundling losses at £60,000 and integration costs at £50,000."),
  step(2_500, "Blue Team Counsel", "done", "Clause 4.4: removed unilateral set-off; disputed amounts go to joint escrow."),
  step(3_100, "Clause Compiler", "running", "Recompiling the V2 draft into contract rules."),
  step(3_700, "Clause Compiler", "done", "V2 rules compiled: sliding_scale, caps 50,000 / 60,000 / 50,000, unilateral set-off disabled."),
  step(4_300, "Buyer Red Team", "running", "Re-running the same attacks against the V2 rules."),
  step(5_000, "Buyer Red Team", "done", "Attacks re-run: each move is now limited to its cap and the warranty set-off is blocked."),
  step(5_600, "Payout Engine", "running", "Re-pricing every scenario under the V2 rules."),
  step(6_300, "Payout Engine", "done", "Re-test complete. See the payout table for the V1 versus V2 comparison."),
];

export const REDLINE_RATIONALE: Record<keyof ContractRules, string> = {
  payoutStructure:
    "Clause 4.1: a sliding scale between the £800,000 floor and the £1,000,000 target removes the all-or-nothing cliff, so a small EBITDA shortfall no longer wipes out the whole earnout.",
  hqAllocationCap:
    "Clause 4.2: capping group overhead at £50,000 stops discretionary head-office recharges from being used to depress Earnout EBITDA.",
  bundlingLossCap:
    "Clause 4.3: limiting bundling losses to £60,000 keeps the Buyer free to cross-sell while the target is credited at standalone prices.",
  integrationCostCap:
    "Clause 4.3: capping integration costs at £50,000 leaves the Buyer to bear the cost of its own systems migration.",
  allowUnilateralSetOff:
    "Clause 4.4: set-off is limited to agreed or finally determined claims, with disputed amounts held in escrow, so an unproven claim cannot be used to withhold payment.",
};

export function demoScenarios(perspective: PerspectiveMode): AttackScenario[] {
  return perspective === "buy-side" ? BUY_SIDE_SCENARIOS : SELL_SIDE_SCENARIOS;
}

export function demoRedTeamTrace(perspective: PerspectiveMode): AgentTraceStep[] {
  return perspective === "buy-side" ? ROUND_1_BUY_SIDE_TRACE : ROUND_1_SELL_SIDE_TRACE;
}

/** Re-bases a canned trace so it starts at `start`, keeping the gaps between steps. */
export function restampTrace(trace: AgentTraceStep[], start: Date = new Date()): AgentTraceStep[] {
  if (trace.length === 0) return [];
  const first = Date.parse(trace[0].timestamp);
  return trace.map((s) => ({
    ...s,
    timestamp: new Date(start.getTime() + (Date.parse(s.timestamp) - first)).toISOString(),
  }));
}

/** V1 rules plus the caller's active patches, hardened to V2 for the payout structure and every attacked rule. */
export function demoRecommendedRules(
  scenarios: AttackScenario[],
  activePatches: Partial<ContractRules> = {},
): ContractRules {
  if (scenarios.length === 0) return { ...V2_RULES };
  const patched = new Set<keyof ContractRules>(scenarios.map((s) => s.patchId));
  patched.add("payoutStructure");
  const rules: ContractRules = { ...V1_RULES, ...activePatches };
  return {
    payoutStructure: patched.has("payoutStructure") ? V2_RULES.payoutStructure : rules.payoutStructure,
    hqAllocationCap: patched.has("hqAllocationCap") ? V2_RULES.hqAllocationCap : rules.hqAllocationCap,
    bundlingLossCap: patched.has("bundlingLossCap") ? V2_RULES.bundlingLossCap : rules.bundlingLossCap,
    integrationCostCap: patched.has("integrationCostCap") ? V2_RULES.integrationCostCap : rules.integrationCostCap,
    allowUnilateralSetOff: patched.has("allowUnilateralSetOff")
      ? V2_RULES.allowUnilateralSetOff
      : rules.allowUnilateralSetOff,
  };
}

export function demoRedlineRationale(scenarios: AttackScenario[]): string[] {
  const order: (keyof ContractRules)[] = [
    "payoutStructure",
    "hqAllocationCap",
    "bundlingLossCap",
    "integrationCostCap",
    "allowUnilateralSetOff",
  ];
  if (scenarios.length === 0) return order.map((k) => REDLINE_RATIONALE[k]);
  const patched = new Set<keyof ContractRules>(scenarios.map((s) => s.patchId));
  patched.add("payoutStructure");
  return order.filter((k) => patched.has(k)).map((k) => REDLINE_RATIONALE[k]);
}
