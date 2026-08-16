"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, FolderOpen } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  canViewEditedExpensesFolder,
  getCmoChangeLogCount,
  isPersonalExpenseDetailsEditor,
  PERSONAL_EXPENSE_SYNC_EVENT,
} from "@/lib/executive-personal-expenses";

interface ExecutiveEditedExpensesReportEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveEditedExpensesReportEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveEditedExpensesReportEntryProps) {
  const [editCount, setEditCount] = useState(() => getCmoChangeLogCount());
  const canEdit = isPersonalExpenseDetailsEditor(currentRole);

  const refresh = useCallback(() => {
    setEditCount(getCmoChangeLogCount());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  if (!canViewEditedExpensesFolder(currentRole)) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-purple-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FolderOpen className="h-5 w-5 text-purple-400" />
            Edited Expenses
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            CMO-applied changes · expense report · daily, monthly, or financial year PDF
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip
              label="Edited"
              value={String(editCount)}
              highlight={editCount > 0}
            />
            <StatChip label="Report" value={canEdit ? "PDF ready" : "Watch only"} />
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-purple-300 transition group-hover:border-purple-500/50 group-hover:bg-purple-600/20">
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
          ? "border-purple-500/30 bg-purple-500/10 text-purple-200"
          : "border-slate-800 bg-slate-950/60 text-slate-400"
      }`}
    >
      {label} <strong className={highlight ? "text-purple-800" : "text-slate-100"}>{value}</strong>
    </span>
  );
}
