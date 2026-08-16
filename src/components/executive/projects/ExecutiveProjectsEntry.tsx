"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, FolderKanban } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  TASKS_SYNC_EVENT,
  countTasksAwaitingRoleApproval,
  getTaskStats,
  loadTasks,
} from "@/lib/executive-tasks";

interface ExecutiveProjectsEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
  previewMode?: boolean;
}

export function ExecutiveProjectsEntry({
  currentRole,
  onOpen,
  className = "",
  previewMode = false,
}: ExecutiveProjectsEntryProps) {
  const [stats, setStats] = useState({ total: 0, pending: 0, active: 0 });
  const [pendingApproval, setPendingApproval] = useState(0);

  const refresh = useCallback(() => {
    const tasks = loadTasks();
    setStats(getTaskStats(tasks));
    if (!previewMode) {
      setPendingApproval(countTasksAwaitingRoleApproval(tasks, currentRole));
    }
  }, [currentRole, previewMode]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(TASKS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(TASKS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-blue-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <FolderKanban className="h-5 w-5 text-blue-400" />
            Projects
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Customer names · approvals · full project details
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip label="Total" value={stats.total} />
            <StatChip label="Pending" value={stats.pending} />
            <StatChip label="Authorized" value={stats.active} />
            {!previewMode && pendingApproval > 0 && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                {pendingApproval} need approval
              </span>
            )}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-blue-300 transition group-hover:border-blue-500/50 group-hover:bg-blue-600/20">
          Open folder
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function StatChip({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-400">
      {label} <strong className="text-slate-100">{value}</strong>
    </span>
  );
}
