"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Coins } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  FINANCE_SYNC_EVENT,
  formatFinanceAmount,
  getFinanceSummariesByCurrency,
  getLockedCurrencyLabel,
  isFinanceManager,
  splitProfitAndLoss,
  type CurrencyFinanceSummary,
} from "@/lib/executive-finance";

interface ExecutiveFinanceEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveFinanceEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveFinanceEntryProps) {
  const [summaries, setSummaries] = useState<CurrencyFinanceSummary[]>([]);
  const isManager = isFinanceManager(currentRole);

  const refresh = useCallback(() => {
    setSummaries(getFinanceSummariesByCurrency());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const totalEntries = summaries.reduce((sum, s) => sum + s.entryCount, 0);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-purple-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <Coins className="h-5 w-5 text-purple-400" />
            Finance & Profit
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isManager
              ? getLockedCurrencyLabel()
                ? `CMO finance · revenue, expenses & period totals`
                : "CMO finance · currency set on first record"
              : getLockedCurrencyLabel()
                ? `Revenue, expenses & profit · period totals`
                : "Finance data from CMO"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {summaries.length === 0 ? (
              <StatChip label="Records" value="0" />
            ) : (
              <>
                <StatChip
                  label="Revenue"
                  value={formatSummaryAmount(summaries[0], summaries[0].totalRevenue)}
                  tone="revenue"
                />
                <StatChip
                  label="Expenses"
                  value={formatSummaryAmount(summaries[0], summaries[0].totalExpenses)}
                  tone="expenses"
                />
                {(() => {
                  const split = splitProfitAndLoss(summaries[0].totalProfit);
                  return (
                    <>
                      <StatChip
                        label="Profit"
                        value={formatSummaryAmount(summaries[0], split.profit)}
                        tone="profit"
                      />
                      <StatChip
                        label="Loss"
                        value={formatSummaryAmount(summaries[0], split.loss)}
                        tone="loss"
                      />
                    </>
                  );
                })()}
                {getLockedCurrencyLabel() && (
                  <StatChip label="Currency" value={getLockedCurrencyLabel()!} />
                )}
              </>
            )}
            {totalEntries > 0 && (
              <StatChip label="Records" value={String(totalEntries)} />
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs font-semibold text-sky-400 transition group-hover:border-blue-300 group-hover:bg-blue-100">
          {isManager ? "Manage" : "View"}
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function formatSummaryAmount(summary: CurrencyFinanceSummary, amount: number): string {
  if (summary.currencyKey === "INR") return formatFinanceAmount(amount, "INR");
  if (summary.currencyKey === "USD") return formatFinanceAmount(amount, "USD");
  return formatFinanceAmount(amount, "OTHER", summary.currencyKey);
}

function StatChip({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "profit" | "loss" | "revenue" | "expenses";
}) {
  const toneClass =
    tone === "profit"
      ? "border-emerald-500/25 bg-emerald-950/20 text-emerald-400"
      : tone === "loss"
        ? "border-rose-500/25 bg-red-950/20 text-rose-400"
        : tone === "revenue"
          ? "border-slate-700 bg-slate-900/60 text-sky-300"
          : tone === "expenses"
            ? "border-amber-500/30 bg-amber-950/20 text-orange-300"
            : "border-slate-800 bg-slate-950/60 text-slate-400";
  const valueClass =
    tone === "profit"
      ? "text-emerald-400"
      : tone === "loss"
        ? "text-rose-400"
        : tone === "revenue"
          ? "text-sky-300"
          : tone === "expenses"
            ? "text-orange-300"
            : "text-slate-100";

  return (
    <span className={`rounded-lg border px-2.5 py-1 text-[11px] ${toneClass}`}>
      {label} <strong className={valueClass}>{value}</strong>
    </span>
  );
}
