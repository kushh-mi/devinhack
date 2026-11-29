import type {
  AgentTraceStep,
  AttackScenario,
  ContractRules,
  ExecutionMode,
  PerspectiveMode,
  PnlInputs,
} from "@/types/deal";
import { demoRedTeamTrace, demoScenarios, restampTrace } from "@/lib/demoResponses";
import { demoAttacks, demoRedTrace, type RuleKey } from "@/lib/hardeningLoop";
import {
  callLlmJson,
  hasLlmKey,
  isRecord,
  parseFullRules,
  parseRuleKeys,
  parseScenarios,
  parseTrace,
  sleep,
} from "../_lib/llm";

interface RedTeamRequest {
  contractText: string;
  pnl: PnlInputs;
  perspective: PerspectiveMode;
  mode: ExecutionMode;
  /** 1 = first attack on the original draft; 2+ = re-attack on a Blue Team redraft. */
  round: number;
  /** Numeric protections the current draft is meant to contain (rounds 2+). */
  rules: ContractRules | null;
}

interface RedTeamResponse {
  scenarios: AttackScenario[];
  /** Protections whose drafting the Red Team found a way around; the engine prices them as absent. */
  circumvented: RuleKey[];
  trace: AgentTraceStep[];
}

const DEMO_DELAY_MS = 300;

function buildPrompt(perspective: PerspectiveMode, round: number, rules: ContractRules | null): string {
  const role =
    perspective === "sell-side"
      ? "You are an adversarial corporate acquirer (the Buyer) and its finance team. Your goal is to legally minimise the earnout paid to the Sellers by exploiting loopholes in the earnout clauses."
      : "You are an adversarial Seller and the target's management team. Your goal is to exploit loopholes in the earnout clauses to extract value from, or create risk for, the acquirer (the Buyer).";
  const ids =
    perspective === "sell-side"
      ? `"hq_overhead" | "bundling" | "erp_integration" | "warranty_setoff"`
      : `"rd_starvation" | "efforts_litigation" | "uncapped_windfall"`;
  const retest =
    round <= 1
      ? ""
      : `

This is round ${round}. The contract text below is a redraft by the other side's counsel, written to close the loopholes you found earlier. It is meant to contain these protections: ${JSON.stringify(rules)} (a number is a cap on the EBITDA reduction from that move, null means uncapped).
- Report only moves that are still open under the redrafted wording. If a cap holds, the largest move left is to use the cap in full.
- If the wording of a protection is defective (undefined terms, carve-outs, costs that can be relabelled to fall outside it), add that protection's key to "circumventedPatches" and explain the defect in "buyerMoveSummary".
- If nothing material is left, return an empty "scenarios" array. Do not invent weaknesses that the wording does not contain.`;
  return `${role}${retest}

Read the contract text and identify the loopholes that are actually present in it. Return ONLY a single JSON object, with no markdown and no commentary, in exactly this shape:

{
  "scenarios": [
    {
      "id": ${ids},
      "perspective": "${perspective}",
      "title": string,
      "clauseId": string,            // clause number as written in the contract, e.g. "4.2"
      "buyerMoveSummary": string,    // 1-3 sentences: the move and the clause wording that permits it
      "ebitdaImpact": number,        // effect of the move on EBITDA in currency units; negative reduces EBITDA
      "directSetOff": number,        // amount withheld directly from the payout, 0 if none
      "patchId": "payoutStructure" | "hqAllocationCap" | "bundlingLossCap" | "integrationCostCap" | "allowUnilateralSetOff",
      "patchLabel": string,          // short label for the fix
      "redlineSummary": string       // 1-2 sentences describing a balanced redline that closes the loophole
    }
  ],
  "circumventedPatches": [],         // keys from the patchId list whose protective wording you can get around; [] in round 1
  "trace": [
    { "agent": "Clause Compiler" | "Buyer Red Team", "status": "done", "message": string }
  ]
}

Rules:
- Use each scenario id at most once and only the ids listed above.
- Size ebitdaImpact and directSetOff realistically against the P&L provided.
- Do NOT calculate adjusted EBITDA, earnout payouts or payout deltas. A deterministic engine computes those; never state a payout figure.
- "trace" is 4-8 short steps describing your analysis in order.
- All numbers are plain JSON numbers with no separators or currency symbols.`;
}

async function liveRedTeam(body: RedTeamRequest): Promise<RedTeamResponse> {
  const raw = await callLlmJson(
    buildPrompt(body.perspective, body.round, body.rules),
    `P&L inputs:\n${JSON.stringify(body.pnl)}\n\nContract text:\n${body.contractText}`,
  );
  if (!isRecord(raw)) throw new Error("LLM response is not an object");
  const scenarios = parseScenarios(raw.scenarios, body.perspective);
  if (!Array.isArray(raw.scenarios)) throw new Error("LLM returned no scenarios array");
  if (scenarios.length === 0 && body.round <= 1) throw new Error("LLM returned no valid scenarios");
  const trace = parseTrace(raw.trace);
  if (trace.length === 0) throw new Error("LLM returned no trace");
  return { scenarios, circumvented: body.round > 1 ? parseRuleKeys(raw.circumventedPatches) : [], trace };
}

export async function POST(request: Request) {
  let body: Partial<RedTeamRequest>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) throw new Error("Body must be a JSON object");
    body = parsed;
  } catch {
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const perspective: PerspectiveMode = body.perspective === "buy-side" ? "buy-side" : "sell-side";
  const contractText = typeof body.contractText === "string" ? body.contractText : "";
  const round = typeof body.round === "number" && body.round >= 1 ? Math.floor(body.round) : 1;
  const rules = parseFullRules(body.rules);

  if (body.mode === "live" && hasLlmKey() && contractText.trim() !== "" && isRecord(body.pnl)) {
    try {
      const live = await liveRedTeam({ contractText, pnl: body.pnl as PnlInputs, perspective, mode: "live", round, rules });
      return Response.json(live, { headers: { "x-agent-source": "live" } });
    } catch (error) {
      console.error("[red-team] live call failed, using demo response:", error);
    }
  } else {
    await sleep(DEMO_DELAY_MS);
  }

  const scripted = perspective === "sell-side" && round > 1;
  const demo: RedTeamResponse = {
    scenarios: scripted ? demoAttacks(round) : demoScenarios(perspective),
    circumvented: [],
    trace: scripted ? demoRedTrace(round) : restampTrace(demoRedTeamTrace(perspective)),
  };
  return Response.json(demo, { headers: { "x-agent-source": "demo" } });
}
