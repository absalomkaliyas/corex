"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Receipt } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  FINANCE_SYNC_EVENT,
  formatAmountForCurrencyKey,
  getPersonalExpensesForRole,
  sumPersonalExpenses,
} from "@/lib/executive-finance";
import {
  getPersonalExpenseFolderTitle,
  PERSONAL_EXPENSE_SYNC_EVENT,
} from "@/lib/executive-personal-expenses";

interface ExecutivePersonalExpenseEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutivePersonalExpenseEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutivePersonalExpenseEntryProps) {
  const [records, setRecords] = useState(() => getPersonalExpensesForRole(currentRole));
  const title = getPersonalExpenseFolderTitle(currentRole);

  const refresh = useCallback(() => {
    setRecords(getPersonalExpensesForRole(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const total = useMemo(() => sumPersonalExpenses(records), [records]);
  const currencyKey = records[0]?.currencyKey ?? "INR";

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-amber-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <Receipt className="h-5 w-5 text-amber-400" />
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {currentRole === "cmo"
              ? "Your expenses recorded in your name · edit in Personal Expenses Details"
              : "Expenses recorded for you by CMO · full details and individual report inside"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip label="Items" value={String(records.length)} />
            <StatChip
              label="Total"
              value={formatAmountForCurrencyKey(total, currencyKey)}
              highlight
            />
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-amber-300 transition group-hover:border-amber-500/50 group-hover:bg-amber-600/20">
          Open
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function StatChip({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <span
      className={`rounded-lg border px-2.5 py-1 text-[11px] ${
        highlight
          ? "border-amber-500/30 bg-amber-950/200/10 text-amber-200"
          : "border-slate-800 bg-slate-950/60 text-slate-400"
      }`}
    >
      {label} <strong className={highlight ? "text-orange-300" : "text-slate-100"}>{value}</strong>
    </span>
  );
}
