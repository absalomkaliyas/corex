"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, UserRound } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import {
  canManageOtherEmployees,
  canViewOtherEmployees,
  getOtherEmployeeCount,
  getStaffCapacitySummary,
  OTHER_EMPLOYEES_SYNC_EVENT,
} from "@/lib/executive-other-employees";

interface ExecutiveOtherEmployeesEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveOtherEmployeesEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveOtherEmployeesEntryProps) {
  const [count, setCount] = useState(() => getOtherEmployeeCount());
  const [capacity, setCapacity] = useState(() => getStaffCapacitySummary());
  const { orgId } = useActiveCeoOrganization();

  const refresh = useCallback(() => {
    setCount(getOtherEmployeeCount(orgId));
    setCapacity(getStaffCapacitySummary(orgId));
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  if (!canViewOtherEmployees(currentRole)) return null;

  const canEdit = canManageOtherEmployees(currentRole);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl border border-cyan-500/25 p-6 text-left shadow-lg transition hover:border-cyan-500/45 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <UserRound className="h-5 w-5 text-cyan-400" />
            Employees
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {canEdit
              ? `CEO · Up to ${capacity.max} employees · staff list, accountants, recycle bin & add employee`
              : "Watch-only · CEO-maintained staff list with workspaces"}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 px-2.5 py-1 text-xs text-cyan-200">
              {count}/{capacity.max} staff
            </span>
            <span className="rounded-lg border border-indigo-500/30 bg-indigo-950/25 px-2.5 py-1 text-xs text-indigo-200">
              {capacity.portals} workspace{capacity.portals !== 1 ? "s" : ""}
            </span>
            {!canEdit && (
              <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs text-slate-400">
                Watch only
              </span>
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-cyan-300 transition group-hover:border-cyan-500/50 group-hover:bg-cyan-600/20">
          {canEdit ? "Open folder" : "View list"}
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
