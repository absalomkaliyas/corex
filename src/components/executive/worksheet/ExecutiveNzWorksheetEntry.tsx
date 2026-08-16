"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, FileSpreadsheet } from "lucide-react";
import {
  getWorksheetDashboardStats,
  NZ_WORKSHEET_SYNC_EVENT,
  type NzWorksheetOwnerId,
} from "@/lib/executive-nz-worksheet";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

interface ExecutiveNzWorksheetEntryProps {
  ownerId: NzWorksheetOwnerId;
  ownerLabel: string;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveNzWorksheetEntry({
  ownerId,
  ownerLabel,
  onOpen,
  className = "",
}: ExecutiveNzWorksheetEntryProps) {
  const { organization } = useActiveCeoOrganization();
  const [stats, setStats] = useState(() => getWorksheetDashboardStats(ownerId));

  const refresh = useCallback(() => {
    setStats(getWorksheetDashboardStats(ownerId));
  }, [ownerId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(NZ_WORKSHEET_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(NZ_WORKSHEET_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl border border-teal-500/25 p-6 text-left shadow-lg transition hover:border-teal-500/45 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FileSpreadsheet className="h-5 w-5 text-teal-400" />
            Nz-Worksheet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {ownerLabel} · {organization?.organizationName ?? "Organization"} · My Sheet, Works,
            Dashboard & saved work — locked to this company
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-lg border border-teal-500/30 bg-teal-950/25 px-2.5 py-1 text-xs text-teal-200">
              {stats.inProgress} in works
            </span>
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2.5 py-1 text-xs text-emerald-200">
              {stats.saved} saved
            </span>
            {stats.mySheetHasContent && (
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 px-2.5 py-1 text-xs text-cyan-200">
                My Sheet active
              </span>
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-teal-300 transition group-hover:border-teal-500/50 group-hover:bg-teal-600/20">
          Open
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
