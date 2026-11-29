import type { ClauseChange, DraftClause, RuleKey } from "@/lib/hardeningLoop";
import type { AgentTraceStep, AttackScenario, ContractRules, PerspectiveMode } from "@/types/deal";

const LLM_TIMEOUT_MS = 30_000;

export function hasLlmKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Calls OpenAI (preferred) or Anthropic and returns the parsed JSON object. Throws on any failure. */
export async function callLlmJson(system: string, user: string): Promise<unknown> {
  const signal = AbortSignal.timeout(LLM_TIMEOUT_MS);
  let text: unknown;

  if (process.env.OPENAI_API_KEY) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI request failed with status ${res.status}`);
    const data = await res.json();
    text = data?.choices?.[0]?.message?.content;
  } else if (process.env.ANTHROPIC_API_KEY) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5",
        max_tokens: 4096,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic request failed with status ${res.status}`);
    const data = await res.json();
    text = data?.content?.[0]?.text;
  } else {
    throw new Error("No LLM API key configured");
  }

  if (typeof text !== "string") throw new Error("LLM returned no text");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("LLM returned no JSON object");
  return JSON.parse(text.slice(start, end + 1));
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const SCENARIO_IDS: AttackScenario["id"][] = [
  "hq_overhead",
  "bundling",
  "erp_integration",
  "warranty_setoff",
  "rd_starvation",
  "efforts_litigation",
  "uncapped_windfall",
];

export const RULE_KEYS: (keyof ContractRules)[] = [
  "payoutStructure",
  "hqAllocationCap",
  "bundlingLossCap",
  "integrationCostCap",
  "allowUnilateralSetOff",
];

const AGENTS: AgentTraceStep["agent"][] = [
  "Clause Compiler",
  "Buyer Red Team",
  "Payout Engine",
  "Blue Team Counsel",
];

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Keeps only well-formed scenarios; `perspective` overrides whatever the source claimed. */
export function parseScenarios(raw: unknown, perspective?: PerspectiveMode): AttackScenario[] {
  if (!Array.isArray(raw)) return [];
  const out: AttackScenario[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = SCENARIO_IDS.find((x) => x === item.id);
    const patchId = RULE_KEYS.find((x) => x === item.patchId);
    const itemPerspective: PerspectiveMode | null =
      perspective ?? (item.perspective === "buy-side" || item.perspective === "sell-side" ? item.perspective : null);
    const title = str(item.title);
    const clauseId = str(item.clauseId);
    const buyerMoveSummary = str(item.buyerMoveSummary);
    const patchLabel = str(item.patchLabel);
    const redlineSummary = str(item.redlineSummary);
    const ebitdaImpact = num(item.ebitdaImpact);
    const directSetOff = num(item.directSetOff);
    if (
      !id || !patchId || !itemPerspective || !title || !clauseId || !buyerMoveSummary ||
      !patchLabel || !redlineSummary || ebitdaImpact === null || directSetOff === null ||
      out.some((s) => s.id === id)
    ) {
      continue;
    }
    out.push({
      id,
      perspective: itemPerspective,
      title,
      clauseId,
      buyerMoveSummary,
      ebitdaImpact,
      directSetOff: Math.abs(directSetOff),
      patchId,
      patchLabel,
      redlineSummary,
    });
  }
  return out;
}

/** Keeps well-formed trace steps and stamps them 600ms apart from now. */
export function parseTrace(raw: unknown): AgentTraceStep[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const out: AgentTraceStep[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const agent = AGENTS.find((x) => x === item.agent);
    const message = str(item.message);
    if (!agent || !message) continue;
    out.push({
      agent,
      status: item.status === "running" ? "running" : "done",
      message,
      timestamp: new Date(now + out.length * 600).toISOString(),
    });
  }
  return out;
}

export function parsePartialRules(raw: unknown): Partial<ContractRules> {
  if (!isRecord(raw)) return {};
  const out: Partial<ContractRules> = {};
  if (raw.payoutStructure === "cliff" || raw.payoutStructure === "sliding_scale") {
    out.payoutStructure = raw.payoutStructure;
  }
  const cap = (v: unknown): number | null | undefined =>
    v === null ? null : typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;
  const hq = cap(raw.hqAllocationCap);
  if (hq !== undefined) out.hqAllocationCap = hq;
  const bundling = cap(raw.bundlingLossCap);
  if (bundling !== undefined) out.bundlingLossCap = bundling;
  const integration = cap(raw.integrationCostCap);
  if (integration !== undefined) out.integrationCostCap = integration;
  if (typeof raw.allowUnilateralSetOff === "boolean") out.allowUnilateralSetOff = raw.allowUnilateralSetOff;
  return out;
}

export function parseFullRules(raw: unknown): ContractRules | null {
  const p = parsePartialRules(raw);
  if (
    p.payoutStructure === undefined || p.hqAllocationCap === undefined || p.bundlingLossCap === undefined ||
    p.integrationCostCap === undefined || p.allowUnilateralSetOff === undefined
  ) {
    return null;
  }
  return {
    payoutStructure: p.payoutStructure,
    hqAllocationCap: p.hqAllocationCap,
    bundlingLossCap: p.bundlingLossCap,
    integrationCostCap: p.integrationCostCap,
    allowUnilateralSetOff: p.allowUnilateralSetOff,
  };
}

/** Returns `current` with each clause's text replaced where the model supplied a non-empty rewrite for that id. */
export function parseClauses(raw: unknown, current: DraftClause[]): DraftClause[] {
  const items = Array.isArray(raw) ? raw.filter(isRecord) : [];
  return current.map((clause) => {
    const text = str(items.find((item) => String(item.id) === clause.id)?.text);
    return text ? { ...clause, text } : clause;
  });
}

export function parseDraftClauses(raw: unknown): DraftClause[] {
  if (!Array.isArray(raw)) return [];
  const out: DraftClause[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const id = str(item.id);
    const text = str(item.text);
    if (id && text && !out.some((c) => c.id === id)) out.push({ id, title: str(item.title) ?? "Clause", text });
  }
  return out;
}

export function parseChanges(raw: unknown): ClauseChange[] {
  if (!Array.isArray(raw)) return [];
  const out: ClauseChange[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const clauseId = str(item.clauseId);
    const summary = str(item.summary);
    if (clauseId && summary) out.push({ clauseId, summary, rationale: str(item.rationale) ?? "" });
  }
  return out;
}

export function parseRuleKeys(raw: unknown): RuleKey[] {
  return Array.isArray(raw) ? RULE_KEYS.filter((key) => raw.includes(key)) : [];
}
