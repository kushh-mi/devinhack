import { describe, expect, it } from "vitest";
import { DEFAULT_PNL, V1_RULES, V2_RULES } from "../data/sampleDeal";
import type { AttackScenario } from "../types/deal";
import { applyRuleCap, calculatePayout, runSimulation } from "./payoutEngine";

function sellSide(
  id: AttackScenario["id"], clauseId: string, patchId: AttackScenario["patchId"],
  ebitdaImpact: number, directSetOff = 0,
): AttackScenario {
  return {
    id, clauseId, patchId, ebitdaImpact, directSetOff, perspective: "sell-side",
    title: id, buyerMoveSummary: "", patchLabel: "", redlineSummary: "",
  };
}

const hq = sellSide("hq_overhead", "4.2", "hqAllocationCap", -180_000);
const bundling = sellSide("bundling", "4.3", "bundlingLossCap", -224_000);
const erp = sellSide("erp_integration", "4.3", "integrationCostCap", -165_000);
const warranty = sellSide("warranty_setoff", "4.4", "allowUnilateralSetOff", 0, 150_000);

describe("Project Sterling", () => {
  const scenarios = [hq, bundling, erp, warranty];
  const v1 = runSimulation(DEFAULT_PNL, V1_RULES, scenarios);
  const v2 = runSimulation(DEFAULT_PNL, V2_RULES, scenarios, v1.worstCasePayout);

  it("starts both contracts at the same baseline EBITDA and earnout", () => {
    for (const summary of [v1, v2]) {
      expect(summary.baselineEbitda).toBe(1_150_000);
      expect(summary.baselinePayout).toBe(500_000);
    }
  });

  it.each([
    { scenario: hq, v1Ebitda: 970_000, v1Payout: 0, v2Ebitda: 1_100_000 },
    { scenario: bundling, v1Ebitda: 926_000, v1Payout: 0, v2Ebitda: 1_090_000 },
    { scenario: erp, v1Ebitda: 985_000, v1Payout: 0, v2Ebitda: 1_100_000 },
    { scenario: warranty, v1Ebitda: 1_150_000, v1Payout: 350_000, v2Ebitda: 1_150_000 },
  ])("$scenario.id in isolation", ({ scenario, v1Ebitda, v1Payout, v2Ebitda }) => {
    expect(v1.scenarios).toContainEqual({
      scenario, adjustedEbitda: v1Ebitda, payout: v1Payout, payoutDelta: v1Payout - 500_000,
    });
    expect(v2.scenarios).toContainEqual({
      scenario, adjustedEbitda: v2Ebitda, payout: 500_000, payoutDelta: 0,
    });
  });

  it("protects £475,000 under combined stress", () => {
    expect(v1).toMatchObject({
      combinedEbitda: 581_000, combinedPayout: 0, worstCasePayout: 0, valueProtectedVsV1: 0,
    });
    expect(v2).toMatchObject({
      combinedEbitda: 990_000, combinedPayout: 475_000, worstCasePayout: 475_000, valueProtectedVsV1: 475_000,
    });
  });
});

describe("earnout boundaries", () => {
  it.each([
    [799_999, 0, 0],
    [800_000, 0, 0],
    [900_000, 0, 250_000],
    [999_999, 0, 499_997.5],
    [1_000_000, 500_000, 500_000],
    [1_000_001, 500_000, 500_000],
  ])("at EBITDA %i, cliff pays %i and sliding scale pays %f", (ebitda, cliff, sliding) => {
    expect(calculatePayout(ebitda, DEFAULT_PNL, V1_RULES)).toBe(cliff);
    expect(calculatePayout(ebitda, DEFAULT_PNL, V2_RULES)).toBe(sliding);
  });

  it("applies only permitted set-offs and never withholds more than the earnout", () => {
    expect(calculatePayout(1_000_000, DEFAULT_PNL, V1_RULES, 550_000)).toBe(0);
    expect(calculatePayout(900_000, DEFAULT_PNL, V2_RULES, 150_000)).toBe(250_000);
  });

  it("uses caps as ceilings on losses, not fixed deductions", () => {
    for (const ebitdaImpact of [-20_000, 0, 10_000]) {
      expect(applyRuleCap({ ...hq, ebitdaImpact }, V2_RULES).effectiveEbitdaImpact).toBe(ebitdaImpact);
    }
    expect(applyRuleCap(hq, { ...V1_RULES, hqAllocationCap: 0 }).effectiveEbitdaImpact).toBe(0);
  });

  it("uses the supplied P&L even when there are no scenarios", () => {
    const pnl = { ...DEFAULT_PNL, cogs: 900_000, targetEbitda: 950_000, floorEbitda: 850_000, maxEarnout: 100_000 };
    expect(runSimulation(pnl, V2_RULES, [])).toEqual({
      baselineEbitda: 890_000, baselinePayout: 40_000, scenarios: [],
      combinedEbitda: 890_000, combinedPayout: 40_000, worstCasePayout: 40_000, valueProtectedVsV1: 0,
    });
  });
});
