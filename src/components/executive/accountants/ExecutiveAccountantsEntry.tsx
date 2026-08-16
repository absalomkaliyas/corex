"use client";

import { useCallback, useEffect, useState } from "react";
import { Calculator, ChevronRight } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  ACCOUNTANTS_SYNC_EVENT,
  canViewAccountantModule,
  getAccountantCount,
  getAccountantMistakeReportCount,
} from "@/lib/executive-accountants";
import { OTHER_EMPLOYEES_SYNC_EVENT } from "@/lib/executive-other-employees";

interface ExecutiveAccountantsEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveAccountantsEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveAccountantsEntryProps) {
  const [accountantCount, setAccountantCount] = useState(() => getAccountantCount());
  const [reportCount, setReportCount] = useState(() => getAccountantMistakeReportCount());

  const refresh = useCallback(() => {
    setAccountantCount(getAccountantCount());
    setReportCount(getAccountantMistakeReportCount());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ACCOUNTANTS_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ACCOUNTANTS_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  if (!canViewAccountantModule(currentRole)) return null;

  const description =
    currentRole === "ceo"
      ? "Accountant staff from Employees · save notes · CMO controls work"
      : currentRole === "cmo"
        ? "Assign work · click accountant name to open watch page"
        : "View accountant mistake reports escalated by CMO";

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl border border-violet-500/25 p-6 text-left shadow-lg transition hover:border-violet-500/45 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <Calculator className="h-5 w-5 text-violet-400" />
            Accountants
          </h2>
          <p className="mt-1 text-sm text-slate-400">{description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-lg border border-violet-500/30 bg-violet-950/25 px-2.5 py-1 text-xs text-violet-200">
              {accountantCount} accountant{accountantCount !== 1 ? "s" : ""}
            </span>
            {reportCount > 0 && (
              <span className="rounded-lg border border-rose-500/35 bg-rose-950/30 px-2.5 py-1 text-xs font-semibold text-rose-200">
                {reportCount} mistake report{reportCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-violet-300 transition group-hover:border-violet-500/50 group-hover:bg-violet-600/20">
          Open
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
