"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import type { SimulationSummary } from "@/types/deal";

interface PayoutChartProps {
  v1Summary: SimulationSummary | null;
  v2Summary: SimulationSummary | null;
  round: 0 | 1 | 2;
  /** Legend label for the redlined series, e.g. "Round 3 · Redlined (V3)". */
  currentLabel?: string;
}

interface ChartRow {
  name: string;
  v1: number | null;
  v2: number | null;
}

const V1_COLOR = "#DC2626";
const V2_COLOR = "#059669";

const formatCompact = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

const formatFull = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);

function buildRows(v1: SimulationSummary | null, v2: SimulationSummary | null): ChartRow[] {
  const primary = v1 ?? v2;
  if (!primary) return [];

  const rows: ChartRow[] = [
    {
      name: "Baseline",
      v1: v1?.baselinePayout ?? null,
      v2: v2?.baselinePayout ?? null,
    },
  ];

  for (const result of primary.scenarios) {
    const id = result.scenario.id;
    rows.push({
      name: result.scenario.title,
      v1: v1?.scenarios.find((s) => s.scenario.id === id)?.payout ?? null,
      v2: v2?.scenarios.find((s) => s.scenario.id === id)?.payout ?? null,
    });
  }

  rows.push({
    name: "Combined Stress",
    v1: v1?.combinedPayout ?? null,
    v2: v2?.combinedPayout ?? null,
  });

  return rows;
}

export default function PayoutChart({
  v1Summary,
  v2Summary,
  round,
  currentLabel = "Round 2 · Patched (V2)",
}: PayoutChartProps) {
  const showV2 = round === 2 && v2Summary !== null;
  const data = buildRows(v1Summary, showV2 ? v2Summary : null);
  const chartHeight = Math.max(260, data.length * (showV2 ? 56 : 44));

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-zinc-500" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Earnout Payout by Scenario
          </h3>
        </div>
        <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          {round === 0 ? "Not run" : round === 1 ? "Round 1 · Unpatched" : currentLabel}
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed border-zinc-200 text-sm text-zinc-400 dark:border-zinc-800">
          Run Round 1 to see payout impact.
        </div>
      ) : (
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
              barGap={2}
              barCategoryGap={showV2 ? "18%" : "28%"}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e4e4e7" />
              <XAxis
                type="number"
                tickFormatter={(v: number) => formatCompact(v)}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                tick={{ fontSize: 11, fill: "#52525b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(113,113,122,0.08)" }}
                formatter={(value) => formatFull(Number(value))}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="v1"
                name="Round 1 · Unpatched (V1)"
                fill={V1_COLOR}
                radius={[0, 4, 4, 0]}
              />
              {showV2 && (
                <Bar
                  dataKey="v2"
                  name={currentLabel}
                  fill={V2_COLOR}
                  radius={[0, 4, 4, 0]}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
