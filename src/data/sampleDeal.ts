import type { ContractClause, ContractRules, PnlInputs } from "../types/deal";

export const DEFAULT_PNL: PnlInputs = {
  upfrontCash: 4_000_000,
  maxEarnout: 500_000,
  targetEbitda: 1_000_000,
  floorEbitda: 800_000,
  revenue: 3_200_000,
  cogs: 640_000,
  opex: 1_410_000,
};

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

function replacementClause(
  id: string,
  title: string,
  severity: ContractClause["severity"],
  v1Text: string,
  v2FullText: string,
): ContractClause {
  return { id, title, severity, v1Text, v2RemovedText: v1Text, v2AddedText: v2FullText, v2FullText };
}

// Project Sterling — Northbridge Cloud Ltd (the Target)
export const SAMPLE_CLAUSES: ContractClause[] = [
  replacementClause(
    "4.1", "Earnout Payment", "critical",
    "The Buyer shall pay the Seller £500,000 if the Target’s EBITDA for the earnout period is at least £1,000,000. No earnout is payable below that threshold.",
    "No earnout is payable at or below £800,000 of EBITDA. Between £800,000 and £1,000,000 the earnout increases linearly from £0 to £500,000. At or above £1,000,000, the Buyer shall pay £500,000.",
  ),
  replacementClause(
    "4.2", "Accounting Principles", "high",
    "In calculating EBITDA the Buyer may allocate group central management, IT and shared-service overhead to the Target.",
    "EBITDA shall be calculated using the GAAP accounting policies historically applied by the Target. Parent allocations, including central management, IT and shared-service overhead, shall not exceed £50,000 in aggregate for the earnout period.",
  ),
  replacementClause(
    "4.3", "Post-Completion Conduct", "high",
    "Following completion the Buyer has sole discretion over pricing, product bundling and ERP integration, including the costs charged to the Target.",
    "For earnout purposes, bundled sales shall be priced at arm’s length at no less than 90% of the Target’s standalone average selling price. The aggregate reduction in EBITDA from bundling shall not exceed £60,000. Buyer-directed ERP migration costs above £50,000 in aggregate shall be excluded from the EBITDA calculation.",
  ),
  replacementClause(
    "4.4", "Right of Set-Off", "high",
    "The Buyer may unilaterally withhold from the earnout any amount claimed under a pending or asserted warranty claim.",
    "The Buyer may set off only a finally determined warranty claim. Pending final determination, any disputed amount may be placed only in neutral third-party escrow and may not be retained by the Buyer.",
  ),
];
