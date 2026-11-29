import type { AttackScenario, ContractRules, PnlInputs, SimulationSummary } from "../types/deal";

function permittedSetOff(amount: number, rules: ContractRules): number {
  return rules.allowUnilateralSetOff ? Math.max(0, amount) : 0;
}

export function calculatePayout(
  ebitda: number,
  pnl: PnlInputs,
  rules: ContractRules,
  directSetOff = 0,
): number {
  let gross = 0;
  if (ebitda >= pnl.targetEbitda) {
    gross = pnl.maxEarnout;
  } else if (rules.payoutStructure === "sliding_scale" && ebitda > pnl.floorEbitda) {
    gross = pnl.maxEarnout * (ebitda - pnl.floorEbitda) / (pnl.targetEbitda - pnl.floorEbitda);
  }
  return Math.max(0, gross - permittedSetOff(directSetOff, rules));
}

export function applyRuleCap(
  scenario: AttackScenario,
  rules: ContractRules,
): { effectiveEbitdaImpact: number; effectiveSetOff: number } {
  const { hqAllocationCap, bundlingLossCap, integrationCostCap } = rules;
  const caps: Partial<Record<AttackScenario["id"], number | null>> = {
    hq_overhead: hqAllocationCap,
    bundling: bundlingLossCap,
    erp_integration: integrationCostCap,
  };
  const cap = caps[scenario.id];
  return {
    effectiveEbitdaImpact: cap == null ? scenario.ebitdaImpact : Math.max(scenario.ebitdaImpact, 0 - cap),
    effectiveSetOff: permittedSetOff(scenario.directSetOff, rules),
  };
}

export function runSimulation(
  pnl: PnlInputs,
  rules: ContractRules,
  scenarios: AttackScenario[],
  v1BaselineWorstCase?: number,
): SimulationSummary {
  const baselineEbitda = pnl.revenue - pnl.cogs - pnl.opex;
  const baselinePayout = calculatePayout(baselineEbitda, pnl, rules);
  let combinedEbitda = baselineEbitda;
  let combinedSetOff = 0;
  const results = scenarios.map((scenario) => {
    const { effectiveEbitdaImpact, effectiveSetOff } = applyRuleCap(scenario, rules);
    combinedEbitda += effectiveEbitdaImpact;
    combinedSetOff += effectiveSetOff;
    const adjustedEbitda = baselineEbitda + effectiveEbitdaImpact;
    const payout = calculatePayout(adjustedEbitda, pnl, rules, effectiveSetOff);
    return { scenario, adjustedEbitda, payout, payoutDelta: payout - baselinePayout };
  });
  const combinedPayout = calculatePayout(combinedEbitda, pnl, rules, combinedSetOff);
  const worstCasePayout = Math.min(baselinePayout, combinedPayout, ...results.map(({ payout }) => payout));
  return {
    baselineEbitda,
    baselinePayout,
    scenarios: results,
    combinedEbitda,
    combinedPayout,
    worstCasePayout,
    valueProtectedVsV1: v1BaselineWorstCase === undefined ? 0 : Math.max(0, worstCasePayout - v1BaselineWorstCase),
  };
}
