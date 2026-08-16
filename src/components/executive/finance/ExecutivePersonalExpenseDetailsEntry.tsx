"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Eye, FolderOpen } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  canWatchPersonalExpenseDetails,
  getPersonalExpenseDetailsOpenCount,
  isPersonalExpenseDetailsEditor,
  PERSONAL_EXPENSE_SYNC_EVENT,
} from "@/lib/executive-personal-expenses";

interface ExecutivePersonalExpenseDetailsEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutivePersonalExpenseDetailsEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutivePersonalExpenseDetailsEntryProps) {
  const [openCount, setOpenCount] = useState(() => getPersonalExpenseDetailsOpenCount());
  const canEdit = isPersonalExpenseDetailsEditor(currentRole);
  const canWatch = canWatchPersonalExpenseDetails(currentRole);

  const refresh = useCallback(() => {
    setOpenCount(getPersonalExpenseDetailsOpenCount());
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

  if (!canEdit && !canWatch) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-rose-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FolderOpen className="h-5 w-5 text-rose-400" />
            Personal Expenses Details
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {canEdit
              ? "Resolve doubts and edit expenses · open Edited Expenses folder for reports"
              : "Watch-only · open Edited Expenses folder to view CMO changes and reports"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip
              label="Open items"
              value={String(openCount)}
              highlight={openCount > 0}
            />
            {canWatch && (
              <StatChip label="Access" value="Watch only" />
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-rose-300 transition group-hover:border-rose-500/50 group-hover:bg-rose-600/20">
          {canEdit ? (
            <>
              Manage
              <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              Watch
            </>
          )}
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
          ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
          : "border-slate-800 bg-slate-950/60 text-slate-400"
      }`}
    >
      {label} <strong className={highlight ? "text-red-800" : "text-slate-100"}>{value}</strong>
    </span>
  );
}
