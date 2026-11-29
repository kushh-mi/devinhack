import type {
  AgentTraceStep,
  AttackScenario,
  ExecutionMode,
  PerspectiveMode,
  PnlInputs,
} from "@/types/deal";
import { demoRedTeamTrace, demoScenarios, restampTrace } from "@/lib/demoResponses";
import { callLlmJson, hasLlmKey, isRecord, parseScenarios, parseTrace, sleep } from "../_lib/llm";

interface RedTeamRequest {
  contractText: string;
  pnl: PnlInputs;
  perspective: PerspectiveMode;
  mode: ExecutionMode;
}

interface RedTeamResponse {
  scenarios: AttackScenario[];
  trace: AgentTraceStep[];
}

const DEMO_DELAY_MS = 300;

function buildPrompt(perspective: PerspectiveMode): string {
  const role =
    perspective === "sell-side"
      ? "You are an adversarial corporate acquirer (the Buyer) and its finance team. Your goal is to legally minimise the earnout paid to the Sellers by exploiting loopholes in the earnout clauses."
      : "You are an adversarial Seller and the target's management team. Your goal is to exploit loopholes in the earnout clauses to extract value from, or create risk for, the acquirer (the Buyer).";
  const ids =
    perspective === "sell-side"
      ? `"hq_overhead" | "bundling" | "erp_integration" | "warranty_setoff"`
      : `"rd_starvation" | "efforts_litigation" | "uncapped_windfall"`;
  return `${role}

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
    buildPrompt(body.perspective),
    `P&L inputs:\n${JSON.stringify(body.pnl)}\n\nContract text:\n${body.contractText}`,
  );
  if (!isRecord(raw)) throw new Error("LLM response is not an object");
  const scenarios = parseScenarios(raw.scenarios, body.perspective);
  if (scenarios.length === 0) throw new Error("LLM returned no valid scenarios");
  const trace = parseTrace(raw.trace);
  return { scenarios, trace: trace.length > 0 ? trace : restampTrace(demoRedTeamTrace(body.perspective)) };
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

  if (body.mode === "live" && hasLlmKey() && contractText.trim() !== "" && isRecord(body.pnl)) {
    try {
      const live = await liveRedTeam({ contractText, pnl: body.pnl as PnlInputs, perspective, mode: "live" });
      return Response.json(live, { headers: { "x-agent-source": "live" } });
    } catch (error) {
      console.error("[red-team] live call failed, using demo response:", error);
    }
  } else {
    await sleep(DEMO_DELAY_MS);
  }

  const demo: RedTeamResponse = {
    scenarios: demoScenarios(perspective),
    trace: restampTrace(demoRedTeamTrace(perspective)),
  };
  return Response.json(demo, { headers: { "x-agent-source": "demo" } });
}
