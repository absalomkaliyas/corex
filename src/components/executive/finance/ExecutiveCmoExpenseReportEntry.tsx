"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, FileText } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  canAccessExecutiveCmoExpenseReport,
  getExecutiveCmoExpenseReportCount,
  getExecutiveCmoExpenseReportFolderTitle,
  PERSONAL_EXPENSE_SYNC_EVENT,
} from "@/lib/executive-personal-expenses";

interface ExecutiveCmoExpenseReportEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveCmoExpenseReportEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveCmoExpenseReportEntryProps) {
  const [editCount, setEditCount] = useState(() => getExecutiveCmoExpenseReportCount(currentRole));
  const title = getExecutiveCmoExpenseReportFolderTitle(currentRole);
  const { profiles } = useExecutiveProfiles();
  const profile = profiles[currentRole];
  const isCmo = currentRole === "cmo";

  const refresh = useCallback(() => {
    setEditCount(getExecutiveCmoExpenseReportCount(currentRole));
  }, [currentRole]);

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

  if (!canAccessExecutiveCmoExpenseReport(currentRole)) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-indigo-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FileText className="h-5 w-5 text-indigo-400" />
            {title}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {isCmo
              ? "Your individual final report · expenses recorded in your name · daily, monthly, financial year"
              : `Individual final report from CMO for ${profile.name} · daily, monthly, financial year`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip
              label="CMO updates"
              value={String(editCount)}
              highlight={editCount > 0}
            />
            <StatChip label="Scope" value={profile.label} />
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-indigo-300 transition group-hover:border-indigo-500/50 group-hover:bg-indigo-600/20">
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
          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-200"
          : "border-slate-800 bg-slate-950/60 text-slate-400"
      }`}
    >
      {label} <strong className={highlight ? "text-indigo-800" : "text-slate-100"}>{value}</strong>
    </span>
  );
}
