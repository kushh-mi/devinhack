"use client";

import { useEffect, useState } from "react";
import { Check, Copy, FileText, Printer, X } from "lucide-react";
import type { ContractClause, PnlInputs, SimulationSummary } from "@/types/deal";

interface ExportExhibitModalProps {
  isOpen: boolean;
  onClose: () => void;
  pnl: PnlInputs;
  clauses: ContractClause[];
  v1Summary: SimulationSummary | null;
  v2Summary: SimulationSummary | null;
}

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);

const formatSigned = (n: number) => `${n < 0 ? "(" : ""}${formatCurrency(Math.abs(n))}${n < 0 ? ")" : ""}`;

function buildMarkdown(
  pnlRows: [string, number][],
  clauses: ContractClause[],
  v1: SimulationSummary | null,
  v2: SimulationSummary | null,
): string {
  const money = (n: number | undefined) => (n === undefined ? "—" : formatCurrency(n));
  const lines: string[] = [
    "# EXHIBIT A: SPA EARNOUT WORKED EXAMPLES SCHEDULE",
    "",
    "_Illustrative calculations only. In the event of conflict, the operative provisions of the Agreement control._",
    "",
    "## Part 1 — Agreed Baseline P&L",
    "",
    "| Item | Amount |",
    "| --- | ---: |",
    ...pnlRows.map(([label, value]) => `| ${label} | ${formatSigned(value)} |`),
    "",
    "## Part 2 — Worked Examples (Unpatched vs. Hardened)",
    "",
    "| Example | Clause | EBITDA Adj. | Unpatched EBITDA | Unpatched Payout | Hardened EBITDA | Hardened Payout |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
    `| Baseline | — | — | ${money(v1?.baselineEbitda)} | ${money(v1?.baselinePayout)} | ${money(v2?.baselineEbitda)} | ${money(v2?.baselinePayout)} |`,
  ];
  const primary = v1 ?? v2;
  primary?.scenarios.forEach((row, i) => {
    const id = row.scenario.id;
    const a = v1?.scenarios.find((s) => s.scenario.id === id);
    const b = v2?.scenarios.find((s) => s.scenario.id === id);
    lines.push(
      `| ${String.fromCharCode(65 + i)}. ${row.scenario.title} | ${row.scenario.clauseId} | ${formatSigned(row.scenario.ebitdaImpact)} | ${money(a?.adjustedEbitda)} | ${money(a?.payout)} | ${money(b?.adjustedEbitda)} | ${money(b?.payout)} |`,
    );
  });
  lines.push(
    `| **Combined Stress** | — | — | ${money(v1?.combinedEbitda)} | ${money(v1?.combinedPayout)} | ${money(v2?.combinedEbitda)} | ${money(v2?.combinedPayout)} |`,
    "",
    `- Unpatched worst-case payout: ${money(v1?.worstCasePayout)}`,
    `- Hardened worst-case payout: ${money(v2?.worstCasePayout)}`,
    `- Value protected vs. V1: ${money(v2?.valueProtectedVsV1)}`,
    "",
    "## Part 3 — Final Agreed Clauses",
    "",
  );
  for (const c of clauses) {
    lines.push(`### Section ${c.id} — ${c.title}`, "");
    if (c.v2RemovedText) lines.push(`Removed: ~~${c.v2RemovedText}~~`, "");
    if (c.v2AddedText) lines.push(`Added: **${c.v2AddedText}**`, "");
    lines.push(`> ${c.v2FullText}`, "");
  }
  return lines.join("\n");
}

export default function ExportExhibitModal({
  isOpen,
  onClose,
  pnl,
  clauses,
  v1Summary,
  v2Summary,
}: ExportExhibitModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const grossProfit = pnl.revenue - pnl.cogs;
  const ebitda = grossProfit - pnl.opex;
  const primary = v1Summary ?? v2Summary;

  const pnlRows: [string, number][] = [
    ["Upfront Cash Consideration", pnl.upfrontCash],
    ["Maximum Earnout", pnl.maxEarnout],
    ["Target EBITDA", pnl.targetEbitda],
    ["Floor EBITDA (sliding scale)", pnl.floorEbitda],
    ["Revenue", pnl.revenue],
    ["Cost of Goods Sold", -pnl.cogs],
    ["Gross Profit", grossProfit],
    ["Operating Expenses", -pnl.opex],
    ["Baseline EBITDA", ebitda],
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdown(pnlRows, clauses, v1Summary, v2Summary));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exhibit-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-zinc-950"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <FileText className="h-4 w-4" />
            Export Exhibit
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy Markdown"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <Printer className="h-4 w-4" /> Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto px-8 py-6 font-serif text-zinc-900 dark:text-zinc-100">
          <header className="mb-6 border-b-2 border-zinc-900 pb-4 text-center dark:border-zinc-100">
            <h2 id="exhibit-title" className="text-lg font-bold tracking-wide">
              EXHIBIT A: SPA EARNOUT WORKED EXAMPLES SCHEDULE
            </h2>
            <p className="mt-1 text-xs italic text-zinc-500">
              Illustrative calculations only. In the event of conflict, the operative provisions of the Agreement control.
            </p>
          </header>

          <section className="mb-6">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">Part 1 — Agreed Baseline P&amp;L</h3>
            <table className="w-full text-sm">
              <tbody>
                {pnlRows.map(([label, value]) => (
                  <tr key={label} className="border-b border-zinc-100 dark:border-zinc-800">
                    <td className="py-1.5">{label}</td>
                    <td className="py-1.5 text-right font-mono tabular-nums">{formatSigned(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mb-6">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">Part 2 — Worked Examples (Unpatched vs. Hardened)</h3>
            {!primary ? (
              <p className="text-sm italic text-zinc-500">Run the simulation to populate worked examples.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-zinc-900 text-left text-xs uppercase dark:border-zinc-100">
                      <th className="py-2 pr-2">Example</th>
                      <th className="py-2 pr-2">§</th>
                      <th className="py-2 pr-2 text-right">EBITDA Adj.</th>
                      <th className="py-2 pr-2 text-right">Unpatched EBITDA</th>
                      <th className="py-2 pr-2 text-right">Unpatched Payout</th>
                      <th className="py-2 pr-2 text-right">Hardened EBITDA</th>
                      <th className="py-2 text-right">Hardened Payout</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    <tr className="border-b border-zinc-100 dark:border-zinc-800">
                      <td className="py-1.5 pr-2 font-serif">Baseline</td>
                      <td className="py-1.5 pr-2">—</td>
                      <td className="py-1.5 pr-2 text-right">—</td>
                      <td className="py-1.5 pr-2 text-right">{v1Summary ? formatCurrency(v1Summary.baselineEbitda) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right">{v1Summary ? formatCurrency(v1Summary.baselinePayout) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right">{v2Summary ? formatCurrency(v2Summary.baselineEbitda) : "—"}</td>
                      <td className="py-1.5 text-right">{v2Summary ? formatCurrency(v2Summary.baselinePayout) : "—"}</td>
                    </tr>
                    {primary.scenarios.map((row, i) => {
                      const id = row.scenario.id;
                      const v1 = v1Summary?.scenarios.find((s) => s.scenario.id === id);
                      const v2 = v2Summary?.scenarios.find((s) => s.scenario.id === id);
                      return (
                        <tr key={id} className="border-b border-zinc-100 dark:border-zinc-800">
                          <td className="py-1.5 pr-2 font-serif">
                            {String.fromCharCode(65 + i)}. {row.scenario.title}
                          </td>
                          <td className="py-1.5 pr-2">{row.scenario.clauseId}</td>
                          <td className="py-1.5 pr-2 text-right">{formatSigned(row.scenario.ebitdaImpact)}</td>
                          <td className="py-1.5 pr-2 text-right">{v1 ? formatCurrency(v1.adjustedEbitda) : "—"}</td>
                          <td className="py-1.5 pr-2 text-right text-red-700 dark:text-red-400">
                            {v1 ? formatCurrency(v1.payout) : "—"}
                          </td>
                          <td className="py-1.5 pr-2 text-right">{v2 ? formatCurrency(v2.adjustedEbitda) : "—"}</td>
                          <td className="py-1.5 text-right text-emerald-700 dark:text-emerald-400">
                            {v2 ? formatCurrency(v2.payout) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="border-t-2 border-zinc-900 font-semibold dark:border-zinc-100">
                      <td className="py-1.5 pr-2 font-serif">Combined Stress</td>
                      <td className="py-1.5 pr-2">—</td>
                      <td className="py-1.5 pr-2 text-right">—</td>
                      <td className="py-1.5 pr-2 text-right">{v1Summary ? formatCurrency(v1Summary.combinedEbitda) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right">{v1Summary ? formatCurrency(v1Summary.combinedPayout) : "—"}</td>
                      <td className="py-1.5 pr-2 text-right">{v2Summary ? formatCurrency(v2Summary.combinedEbitda) : "—"}</td>
                      <td className="py-1.5 text-right">{v2Summary ? formatCurrency(v2Summary.combinedPayout) : "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="mb-6">
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wide">Part 3 — Final Agreed Clauses</h3>
            {clauses.length === 0 ? (
              <p className="text-sm italic text-zinc-500">No clauses provided.</p>
            ) : (
              <div className="space-y-4">
                {clauses.map((clause) => (
                  <div key={clause.id} className="text-sm">
                    <p className="font-bold">
                      Section {clause.id} — {clause.title}
                      <span className="ml-2 align-middle font-sans text-[10px] font-semibold uppercase text-zinc-500">
                        [{clause.severity}]
                      </span>
                    </p>
                    {clause.v2RemovedText && (
                      <p className="mt-1 text-red-700 line-through decoration-red-500 dark:text-red-400">
                        {clause.v2RemovedText}
                      </p>
                    )}
                    {clause.v2AddedText && (
                      <p className="mt-1 text-emerald-700 underline decoration-emerald-500 dark:text-emerald-400">
                        {clause.v2AddedText}
                      </p>
                    )}
                    <p className="mt-1.5 border-l-2 border-zinc-300 pl-3 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
                      {clause.v2FullText}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {(v1Summary || v2Summary) && (
            <section className="grid grid-cols-1 gap-3 font-sans sm:grid-cols-3">
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-[11px] uppercase text-zinc-500">Unpatched Worst-Case Payout</p>
                <p className="font-mono tabular-nums text-base font-semibold text-red-700 dark:text-red-400">
                  {v1Summary ? formatCurrency(v1Summary.worstCasePayout) : "—"}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <p className="text-[11px] uppercase text-zinc-500">Hardened Worst-Case Payout</p>
                <p className="font-mono tabular-nums text-base font-semibold text-emerald-700 dark:text-emerald-400">
                  {v2Summary ? formatCurrency(v2Summary.worstCasePayout) : "—"}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                <p className="text-[11px] uppercase text-emerald-700 dark:text-emerald-400">Value Protected vs V1</p>
                <p className="font-mono tabular-nums text-base font-semibold text-emerald-700 dark:text-emerald-400">
                  {v2Summary ? formatCurrency(v2Summary.valueProtectedVsV1) : "—"}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
