"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Play } from "lucide-react";
import {
  ACCOUNTANTS_SYNC_EVENT,
  formatAccountantWorkStatus,
  loadWorkItemsForEmployee,
  updateAccountantWorkByEmployee,
  type AccountantWorkItem,
} from "@/lib/executive-accountants";

interface StaffAccountantWorkPanelProps {
  employeeId: string;
}

export function StaffAccountantWorkPanel({ employeeId }: StaffAccountantWorkPanelProps) {
  const [workItems, setWorkItems] = useState<AccountantWorkItem[]>(() =>
    loadWorkItemsForEmployee(employeeId),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setWorkItems(loadWorkItemsForEmployee(employeeId));
  }, [employeeId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ACCOUNTANTS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ACCOUNTANTS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const updateStatus = (itemId: string, status: "in_progress" | "completed", label: string) => {
    const result = updateAccountantWorkByEmployee(employeeId, itemId, status);
    if (result === "not_allowed") {
      setStatusMessage("This status change is not allowed.");
      return;
    }
    if (!result) {
      setStatusMessage("Could not update work.");
      return;
    }
    refresh();
    setStatusMessage(`${label} — "${result.title}" is now ${formatAccountantWorkStatus(result.status).toLowerCase()}.`);
    window.setTimeout(() => setStatusMessage(null), 4500);
  };

  const activeCount = workItems.filter((item) => item.status !== "completed").length;

  return (
    <section className="executive-card rounded-2xl border border-violet-500/25 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-violet-200">
            <ClipboardList className="h-4 w-4" />
            Work from CMO
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Your CMO assigns tasks here. Start work when you begin, then mark complete when done.
          </p>
        </div>
        <span className="rounded-lg border border-violet-500/30 bg-violet-950/25 px-2.5 py-1 text-xs text-violet-200">
          {activeCount} active · {workItems.length} total
        </span>
      </div>

      {statusMessage && (
        <p className="mt-4 rounded-lg border border-violet-500/30 bg-violet-950/25 px-3 py-2 text-xs text-violet-200">
          {statusMessage}
        </p>
      )}

      {workItems.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No CMO work assigned yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {workItems.map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Assigned {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                    item.status === "completed"
                      ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                      : item.status === "in_progress"
                        ? "border-amber-500/40 bg-amber-950/30 text-amber-300"
                        : "border-violet-500/40 bg-violet-950/30 text-violet-300"
                  }`}
                >
                  {formatAccountantWorkStatus(item.status)}
                </span>
              </div>

              {item.workDetails && (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">
                  {item.workDetails}
                </p>
              )}

              {item.status !== "completed" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.status === "assigned" && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, "in_progress", "Work started")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-950/50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Start work
                    </button>
                  )}
                  {(item.status === "assigned" || item.status === "in_progress" || item.status === "flagged") && (
                    <button
                      type="button"
                      onClick={() => updateStatus(item.id, "completed", "Work completed")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-950/50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark complete
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
