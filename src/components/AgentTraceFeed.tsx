"use client";

import { useEffect, useRef } from "react";
import { CircleCheck, LoaderCircle, Terminal } from "lucide-react";
import type { AgentTraceStep } from "@/types/deal";

interface AgentTraceFeedProps {
  steps: AgentTraceStep[];
  isLoading: boolean;
}

const AGENT_STYLES: Record<AgentTraceStep["agent"], string> = {
  "Clause Compiler": "text-sky-300 bg-sky-500/10 ring-sky-500/40",
  "Buyer Red Team": "text-red-300 bg-red-500/10 ring-red-500/40",
  "Payout Engine": "text-amber-300 bg-amber-500/10 ring-amber-500/40",
  "Blue Team Counsel": "text-emerald-300 bg-emerald-500/10 ring-emerald-500/40",
};

export default function AgentTraceFeed({ steps, isLoading }: AgentTraceFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [steps.length]);

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-lg">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3 py-2">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <Terminal className="ml-2 h-3.5 w-3.5 text-zinc-400" />
          <span className="font-mono text-xs text-zinc-400">agent-trace</span>
        </div>
        {isLoading ? (
          <span className="flex items-center gap-1.5 font-mono text-[11px] text-amber-300">
            <LoaderCircle className="h-3 w-3 animate-spin" />
            running
          </span>
        ) : (
          <span className="font-mono text-[11px] text-zinc-500">
            {steps.length} {steps.length === 1 ? "step" : "steps"}
          </span>
        )}
      </div>

      <div
        ref={scrollRef}
        className="max-h-64 space-y-1.5 overflow-y-auto px-3 py-2.5 font-mono text-xs leading-relaxed"
      >
        {steps.length === 0 && !isLoading && (
          <p className="text-zinc-600">
            <span className="text-zinc-500">$</span> awaiting simulation…
          </p>
        )}

        {steps.map((step, i) => (
          <div
            key={`${step.timestamp}-${i}`}
            className="flex items-start gap-2 transition-all duration-500 ease-out starting:translate-y-1 starting:opacity-0"
          >
            <span className="shrink-0 tabular-nums text-zinc-600">{step.timestamp}</span>
            <span
              className={`shrink-0 rounded px-1.5 py-px text-[10px] font-semibold ring-1 ring-inset ${AGENT_STYLES[step.agent]}`}
            >
              [{step.agent}]
            </span>
            <span className={step.status === "running" ? "text-zinc-300" : "text-zinc-400"}>
              {step.message}
            </span>
            <span className="ml-auto shrink-0 pt-0.5">
              {step.status === "running" ? (
                <LoaderCircle className="h-3 w-3 animate-spin text-amber-300" />
              ) : (
                <CircleCheck className="h-3 w-3 text-emerald-400" />
              )}
            </span>
          </div>
        ))}

        {isLoading && (
          <p className="text-zinc-500">
            <span className="text-emerald-400">❯</span>
            <span className="ml-1 inline-block h-3 w-1.5 translate-y-0.5 animate-pulse bg-zinc-400" />
          </p>
        )}
      </div>
    </div>
  );
}
