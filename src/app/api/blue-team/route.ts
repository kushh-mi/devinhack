import type { AgentTraceStep, AttackScenario, ContractRules, ExecutionMode } from "@/types/deal";
import {
  ROUND_2_TRACE,
  V2_RULES,
  demoRecommendedRules,
  demoRedlineRationale,
  restampTrace,
} from "@/lib/demoResponses";
import {
  callLlmJson,
  hasLlmKey,
  isRecord,
  parseFullRules,
  parsePartialRules,
  parseScenarios,
  parseTrace,
  sleep,
} from "../_lib/llm";

interface BlueTeamRequest {
  scenarios: AttackScenario[];
  activePatches: Partial<ContractRules>;
  mode: ExecutionMode;
}

interface BlueTeamResponse {
  recommendedRules: ContractRules;
  redlineRationale: string[];
  trace: AgentTraceStep[];
}

const DEMO_DELAY_MS = 300;

const SYSTEM_PROMPT = `You are Blue Team Counsel: an M&A lawyer redlining the earnout clauses of a share purchase agreement so that the attack scenarios provided no longer work, while keeping the redlines balanced enough for the other side to accept.

Return ONLY a single JSON object, with no markdown and no commentary, in exactly this shape:

{
  "recommendedRules": {
    "payoutStructure": "cliff" | "sliding_scale",
    "hqAllocationCap": number | null,      // null = uncapped
    "bundlingLossCap": number | null,      // null = uncapped
    "integrationCostCap": number | null,   // null = uncapped
    "allowUnilateralSetOff": boolean
  },
  "redlineRationale": string[],            // one sentence per changed rule, citing the clause number
  "trace": [
    { "agent": "Blue Team Counsel" | "Clause Compiler", "status": "done", "message": string }
  ]
}

Rules:
- Start from the active patches provided and keep any that already close a loophole.
- Each scenario's "patchId" names the rule that addresses it.
- Reference values for a balanced draft: ${JSON.stringify(V2_RULES)}.
- Do NOT calculate adjusted EBITDA or earnout payouts; a deterministic engine computes those.
- "trace" is 3-8 short steps describing your drafting in order.
- All numbers are plain JSON numbers with no separators or currency symbols.`;

async function liveBlueTeam(body: BlueTeamRequest): Promise<BlueTeamResponse> {
  const raw = await callLlmJson(
    SYSTEM_PROMPT,
    `Active patches:\n${JSON.stringify(body.activePatches)}\n\nAttack scenarios:\n${JSON.stringify(body.scenarios)}`,
  );
  if (!isRecord(raw)) throw new Error("LLM response is not an object");
  const recommendedRules = parseFullRules(raw.recommendedRules);
  if (!recommendedRules) throw new Error("LLM returned invalid recommendedRules");
  const redlineRationale = Array.isArray(raw.redlineRationale)
    ? raw.redlineRationale.filter((r): r is string => typeof r === "string" && r.trim() !== "")
    : [];
  if (redlineRationale.length === 0) throw new Error("LLM returned no redlineRationale");
  const trace = parseTrace(raw.trace);
  return {
    recommendedRules,
    redlineRationale,
    trace: trace.length > 0 ? trace : restampTrace(ROUND_2_TRACE),
  };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!isRecord(parsed)) throw new Error("Body must be a JSON object");
    body = parsed;
  } catch {
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const scenarios = parseScenarios(body.scenarios);
  const activePatches = parsePartialRules(body.activePatches);

  if (body.mode === "live" && hasLlmKey() && scenarios.length > 0) {
    try {
      const live = await liveBlueTeam({ scenarios, activePatches, mode: "live" });
      return Response.json(live, { headers: { "x-agent-source": "live" } });
    } catch (error) {
      console.error("[blue-team] live call failed, using demo response:", error);
    }
  } else {
    await sleep(DEMO_DELAY_MS);
  }

  const demo: BlueTeamResponse = {
    recommendedRules: demoRecommendedRules(scenarios, activePatches),
    redlineRationale: demoRedlineRationale(scenarios),
    trace: restampTrace(ROUND_2_TRACE),
  };
  return Response.json(demo, { headers: { "x-agent-source": "demo" } });
}
