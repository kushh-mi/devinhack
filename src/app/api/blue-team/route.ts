import type { AgentTraceStep, AttackScenario, ContractRules, ExecutionMode } from "@/types/deal";
import {
  ROUND_2_TRACE,
  V2_RULES,
  demoRecommendedRules,
  demoRedlineRationale,
  restampTrace,
} from "@/lib/demoResponses";
import {
  demoBlueTrace,
  demoRevision,
  type ClauseChange,
  type DraftClause,
  type RuleKey,
} from "@/lib/hardeningLoop";
import {
  callLlmJson,
  hasLlmKey,
  isRecord,
  parseChanges,
  parseClauses,
  parseDraftClauses,
  parseFullRules,
  parsePartialRules,
  parseRuleKeys,
  parseScenarios,
  parseTrace,
  sleep,
} from "../_lib/llm";

interface BlueTeamRequest {
  scenarios: AttackScenario[];
  activePatches: Partial<ContractRules>;
  mode: ExecutionMode;
  /** The round that was just attacked (1-based). */
  round: number;
  /** The clause text that was attacked; the Blue Team rewrites it. */
  clauses: DraftClause[];
  /** Protections the Red Team got around in this round. */
  circumvented: RuleKey[];
}

interface BlueTeamResponse {
  recommendedRules: ContractRules;
  redlineRationale: string[];
  /** Full text of every clause in the next draft. */
  revisedClauses: DraftClause[];
  changes: ClauseChange[];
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
  "revisedClauses": [
    { "id": string, "text": string }       // every clause provided, same ids, with the full rewritten operative wording
  ],
  "changes": [
    { "clauseId": string, "summary": string, "rationale": string }  // one per clause you changed: what changed, and why
  ],
  "trace": [
    { "agent": "Blue Team Counsel" | "Clause Compiler", "status": "done", "message": string }
  ]
}

Rules:
- Start from the active patches provided and keep any that already close a loophole.
- Each scenario's "patchId" names the rule that addresses it.
- The wording in "revisedClauses" must state the same figures as "recommendedRules"; use precise numbers and defined tests, never words like "reasonable" on their own.
- If "circumvented protections" are listed, the Buyer found a way around that wording: redraft it to close the specific defect described in the scenario.
- If a capped move was simply used in full and the stacked moves still defeat the earnout, tighten the caps.
- Reference values for a balanced draft: ${JSON.stringify(V2_RULES)}.
- Do NOT calculate adjusted EBITDA or earnout payouts; a deterministic engine computes those.
- "trace" is 3-8 short steps describing your drafting in order.
- All numbers are plain JSON numbers with no separators or currency symbols.`;

async function liveBlueTeam(body: BlueTeamRequest): Promise<BlueTeamResponse> {
  const raw = await callLlmJson(
    SYSTEM_PROMPT,
    `Round just attacked: ${body.round}\n\nActive patches:\n${JSON.stringify(body.activePatches)}\n\nCircumvented protections:\n${JSON.stringify(body.circumvented)}\n\nAttack scenarios:\n${JSON.stringify(body.scenarios)}\n\nCurrent clauses:\n${JSON.stringify(body.clauses)}`,
  );
  if (!isRecord(raw)) throw new Error("LLM response is not an object");
  const recommendedRules = parseFullRules(raw.recommendedRules);
  if (!recommendedRules) throw new Error("LLM returned invalid recommendedRules");
  const redlineRationale = Array.isArray(raw.redlineRationale)
    ? raw.redlineRationale.filter((r): r is string => typeof r === "string" && r.trim() !== "")
    : [];
  if (redlineRationale.length === 0) throw new Error("LLM returned no redlineRationale");
  const changes = parseChanges(raw.changes);
  const trace = parseTrace(raw.trace);
  return {
    recommendedRules,
    redlineRationale,
    revisedClauses: parseClauses(raw.revisedClauses, body.clauses),
    changes:
      changes.length > 0
        ? changes
        : redlineRationale.map((summary) => ({ clauseId: "", summary, rationale: "" })),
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
  const round = typeof body.round === "number" && body.round >= 1 ? Math.floor(body.round) : null;
  const clauses = parseDraftClauses(body.clauses);

  if (body.mode === "live" && hasLlmKey() && scenarios.length > 0) {
    try {
      const live = await liveBlueTeam({
        scenarios,
        activePatches,
        mode: "live",
        round: round ?? 1,
        clauses,
        circumvented: parseRuleKeys(body.circumvented),
      });
      return Response.json(live, { headers: { "x-agent-source": "live" } });
    } catch (error) {
      console.error("[blue-team] live call failed, using demo response:", error);
    }
  } else {
    await sleep(DEMO_DELAY_MS);
  }

  // Without a round the caller wants the one-shot fix; with one it gets the scripted draft for that step.
  const revision = demoRevision(round ?? 2);
  const demo: BlueTeamResponse =
    round === null
      ? {
          recommendedRules: demoRecommendedRules(scenarios, activePatches),
          redlineRationale: demoRedlineRationale(scenarios),
          revisedClauses: revision.clauses,
          changes: revision.changes,
          trace: restampTrace(ROUND_2_TRACE),
        }
      : {
          recommendedRules: revision.rules,
          redlineRationale: revision.changes.map((c) => `Clause ${c.clauseId}: ${c.summary} ${c.rationale}`),
          revisedClauses: revision.clauses,
          changes: revision.changes,
          trace: demoBlueTrace(round),
        };
  return Response.json(demo, { headers: { "x-agent-source": "demo" } });
}
