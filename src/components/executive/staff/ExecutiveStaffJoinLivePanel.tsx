"use client";

import { useCallback, useEffect, useState } from "react";
import { Radio, UserCheck } from "lucide-react";
import type { BoardExecutiveRole } from "@/lib/executive-board-roster";
import { formatBoardExecutiveRole } from "@/lib/executive-board-roster";
import {
  approveStaffJoinByExecutive,
  formatStaffPositionCategory,
  getPendingStaffJoinCount,
  loadPendingStaffJoinRequests,
  OTHER_EMPLOYEES_SYNC_EVENT,
  STAFF_JOIN_LIVE_SYNC_EVENT,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";
import { NOTIFICATIONS_SYNC_EVENT } from "@/lib/executive-notifications";

interface ExecutiveStaffJoinLivePanelProps {
  orgId: string;
  boardRole: BoardExecutiveRole;
  className?: string;
}

export function ExecutiveStaffJoinLivePanel({
  orgId,
  boardRole,
  className = "",
}: ExecutiveStaffJoinLivePanelProps) {
  const [pending, setPending] = useState<OtherEmployeeRecord[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    const next = loadPendingStaffJoinRequests(orgId);
    setPending(next);
    setLiveCount(getPendingStaffJoinCount(orgId));
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    const events = [OTHER_EMPLOYEES_SYNC_EVENT, STAFF_JOIN_LIVE_SYNC_EVENT, NOTIFICATIONS_SYNC_EVENT, "storage"];
    for (const event of events) {
      window.addEventListener(event, onSync);
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, onSync);
      }
    };
  }, [refresh]);

  const handleApprove = (targetId: string, targetName: string) => {
    setStatus(null);
    setError(null);
    const result = approveStaffJoinByExecutive(orgId, targetId, boardRole);
    if (result === "not_found") {
      setError("Join request not found.");
      return;
    }
    if (result === "not_allowed") {
      setError("This request cannot be approved.");
      return;
    }
    if (!result) {
      setError("Approval failed.");
      return;
    }
    setStatus(
      `${targetName} approved as ${formatBoardExecutiveRole(boardRole)}. They can sign in with their Access PIN.`,
    );
    refresh();
  };

  return (
    <section
      className={`executive-card rounded-2xl border p-6 ${
        liveCount > 0 ? "border-rose-500/35 bg-rose-950/10" : "border-slate-800"
      } ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <UserCheck className="h-4 w-4 text-rose-400" />
            Live staff join requests
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Staff use the CEO Access PIN first, then send a join request here. Approve as{" "}
            {formatBoardExecutiveRole(boardRole)} so they can sign in.
          </p>
        </div>
        {liveCount > 0 && (
          <span className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-950/40 px-3 py-1 text-[10px] font-bold tracking-widest text-rose-300 uppercase">
            <Radio className="h-3 w-3 animate-pulse text-rose-400" />
            Live · {liveCount}
          </span>
        )}
      </div>

      {status && (
        <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
          {status}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
          {error}
        </p>
      )}

      {pending.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No live join requests right now.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {pending.map((request) => (
            <li
              key={request.id}
              className="rounded-xl border border-rose-500/20 bg-slate-950/60 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />
                    <p className="font-semibold text-white">{request.fullName}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{request.position}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">
                    {formatStaffPositionCategory(request.positionCategory)} · Requested{" "}
                    {new Date(request.joinRequestSubmittedAt).toLocaleString()}
                  </p>
                  {request.duties && (
                    <p className="mt-2 line-clamp-2 text-xs text-slate-500">{request.duties}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleApprove(request.id, request.fullName)}
                  className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Approve join
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
