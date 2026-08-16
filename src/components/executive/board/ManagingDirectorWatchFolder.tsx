"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, Plus, Target, Trash2 } from "lucide-react";
import {
  BOARD_ROSTER_SYNC_EVENT,
  formatBoardExecutiveRole,
  getBoardExecutiveRoster,
  type BoardExecutiveRoster,
} from "@/lib/executive-board-roster";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  ACTIVITY_CATEGORY_LABELS,
  createLeadershipTarget,
  deleteLeadershipTarget,
  formatLeadershipActivityTime,
  formatLeadershipTargetPeriodContext,
  getActiveLeadershipTargetCountByPeriod,
  getLeadershipActivityForRole,
  getLeadershipTargetsByPeriod,
  LEADERSHIP_TARGET_PERIODS,
  MD_WATCH_SYNC_EVENT,
  TARGET_ASSIGNEE_LABELS,
  TARGET_PERIOD_LABELS,
  updateLeadershipTargetStatus,
  type CompanyLeadershipTarget,
  type LeadershipActivityItem,
  type LeadershipTargetAssignee,
  type LeadershipTargetPeriod,
} from "@/lib/executive-md-watch";
import { FINANCE_SYNC_EVENT } from "@/lib/executive-finance";
import { NOTIFICATIONS_SYNC_EVENT } from "@/lib/executive-notifications";
import { NEW_WORKS_SYNC_EVENT } from "@/lib/executive-quotation-new-works";
import { QUOTATIONS_SYNC_EVENT } from "@/lib/executive-quotations";
import { TASKS_SYNC_EVENT } from "@/lib/executive-tasks";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import { CompanyTargetsChart } from "@/components/executive/board/CompanyTargetsChart";

interface ManagingDirectorWatchFolderProps {
  onBack: () => void;
}

const WATCH_ACTIVITY_ROLES: ExecutiveRoleId[] = ["ceo", "cmo", "cto"];

const ROLE_ACCENT: Record<ExecutiveRoleId, string> = {
  ceo: "border-indigo-500/25",
  cmo: "border-emerald-500/25",
  cto: "border-sky-500/25",
};

const ROLE_BADGE: Record<ExecutiveRoleId, string> = {
  ceo: "bg-indigo-500/15 text-indigo-300",
  cmo: "bg-emerald-500/15 text-emerald-300",
  cto: "bg-sky-500/15 text-sky-300",
};

function ActivityList({ items }: { items: LeadershipActivityItem[] }) {
  if (items.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">No recent activity recorded yet.</p>;
  }

  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => (
        <li
          key={item.id}
          className="rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-200">{item.title}</p>
            <span className="rounded border border-slate-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
              {ACTIVITY_CATEGORY_LABELS[item.category]}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{item.detail}</p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            {formatLeadershipActivityTime(item.timestamp)}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function ManagingDirectorWatchFolder({ onBack }: ManagingDirectorWatchFolderProps) {
  const { orgId, organization } = useActiveCeoOrganization();
  const [roster, setRoster] = useState<BoardExecutiveRoster | null>(null);
  const [targetsByPeriod, setTargetsByPeriod] = useState<
    Record<LeadershipTargetPeriod, CompanyLeadershipTarget[]>
  >({
    monthly: [],
    yearly: [],
    annual: [],
  });
  const [activityByRole, setActivityByRole] = useState<Record<ExecutiveRoleId, LeadershipActivityItem[]>>({
    ceo: [],
    cmo: [],
    cto: [],
  });
  const [targetPeriodTab, setTargetPeriodTab] = useState<LeadershipTargetPeriod>("monthly");
  const [showTargetForm, setShowTargetForm] = useState(false);
  const [targetTitle, setTargetTitle] = useState("");
  const [targetDescription, setTargetDescription] = useState("");
  const [targetValue, setTargetValue] = useState("");
  const [targetDeadline, setTargetDeadline] = useState("");
  const [targetPeriod, setTargetPeriod] = useState<LeadershipTargetPeriod>("monthly");
  const [targetAssignee, setTargetAssignee] = useState<LeadershipTargetAssignee>("company");
  const [targetError, setTargetError] = useState("");

  const refresh = useCallback(() => {
    if (!orgId) return;
    setRoster(getBoardExecutiveRoster(orgId));
    setTargetsByPeriod({
      monthly: getLeadershipTargetsByPeriod("monthly", orgId),
      yearly: getLeadershipTargetsByPeriod("yearly", orgId),
      annual: getLeadershipTargetsByPeriod("annual", orgId),
    });
    setActivityByRole({
      ceo: getLeadershipActivityForRole("ceo", 12),
      cmo: getLeadershipActivityForRole("cmo", 12),
      cto: getLeadershipActivityForRole("cto", 12),
    });
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    const events = [
      BOARD_ROSTER_SYNC_EVENT,
      MD_WATCH_SYNC_EVENT,
      NOTIFICATIONS_SYNC_EVENT,
      TASKS_SYNC_EVENT,
      QUOTATIONS_SYNC_EVENT,
      FINANCE_SYNC_EVENT,
      NEW_WORKS_SYNC_EVENT,
      "storage",
    ];
    for (const event of events) {
      window.addEventListener(event, onSync);
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, onSync);
      }
    };
  }, [refresh]);

  const visibleTargets = targetsByPeriod[targetPeriodTab];
  const periodContext = useMemo(
    () => formatLeadershipTargetPeriodContext(targetPeriodTab),
    [targetPeriodTab],
  );

  const handleOpenTargetForm = () => {
    setTargetPeriod(targetPeriodTab);
    setShowTargetForm((v) => !v);
  };

  const handleCreateTarget = () => {
    setTargetError("");
    const created = createLeadershipTarget(
      {
        title: targetTitle,
        description: targetDescription,
        targetValue,
        deadline: targetDeadline,
        period: targetPeriod,
        assignee: targetAssignee,
      },
      orgId,
    );
    if (!created) {
      setTargetError("Enter a target title.");
      return;
    }
    setTargetTitle("");
    setTargetDescription("");
    setTargetValue("");
    setTargetDeadline("");
    setTargetPeriod(targetPeriodTab);
    setTargetAssignee("company");
    setShowTargetForm(false);
    setTargetPeriodTab(created.period);
    refresh();
  };

  if (!roster) return null;

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <Eye className="h-5 w-5 text-amber-400" />
              Leadership watch
            </h1>
            <p className="text-xs text-slate-500">
              MD view · {organization?.organizationName} · CEO, CMO & CTO activity · company targets
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 p-6">
        <CompanyTargetsChart orgId={orgId} highlightPeriod={targetPeriodTab} />

        <section className="executive-card rounded-2xl border border-amber-500/20 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Target className="h-5 w-5 text-amber-400" />
                Manage company targets
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Set monthly, yearly, or annual goals — chart above updates instantly for MD watch.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenTargetForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-950/50"
            >
              <Plus className="h-3.5 w-3.5" />
              {showTargetForm ? "Cancel" : "New target"}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {LEADERSHIP_TARGET_PERIODS.map((period) => {
              const activeCount = orgId ? getActiveLeadershipTargetCountByPeriod(period, orgId) : 0;
              const isActive = targetPeriodTab === period;
              return (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTargetPeriodTab(period)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    isActive
                      ? "border-amber-500/50 bg-amber-950/40 text-amber-200"
                      : "border-slate-700 bg-slate-900/50 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  }`}
                >
                  {TARGET_PERIOD_LABELS[period]}
                  <span className="ml-1.5 text-[10px] opacity-80">({activeCount} active)</span>
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {TARGET_PERIOD_LABELS[targetPeriodTab]} view · {periodContext}
          </p>

          {showTargetForm && (
            <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Target period
                </label>
                <select
                  value={targetPeriod}
                  onChange={(e) => setTargetPeriod(e.target.value as LeadershipTargetPeriod)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {LEADERSHIP_TARGET_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {TARGET_PERIOD_LABELS[period]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Target title
                </label>
                <input
                  value={targetTitle}
                  onChange={(e) => setTargetTitle(e.target.value)}
                  placeholder="e.g. Revenue goal"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Metric / value
                  </label>
                  <input
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="e.g. ₹50L revenue"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={targetDeadline}
                    onChange={(e) => setTargetDeadline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Assign to
                </label>
                <select
                  value={targetAssignee}
                  onChange={(e) => setTargetAssignee(e.target.value as LeadershipTargetAssignee)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {(Object.keys(TARGET_ASSIGNEE_LABELS) as LeadershipTargetAssignee[]).map((key) => (
                    <option key={key} value={key}>
                      {TARGET_ASSIGNEE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Description (optional)
                </label>
                <textarea
                  value={targetDescription}
                  onChange={(e) => setTargetDescription(e.target.value)}
                  rows={2}
                  placeholder="What success looks like…"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>
              {targetError && <p className="text-xs text-red-400">{targetError}</p>}
              <button
                type="button"
                onClick={handleCreateTarget}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500"
              >
                Save {TARGET_PERIOD_LABELS[targetPeriod].toLowerCase()} target
              </button>
            </div>
          )}

          {visibleTargets.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No {TARGET_PERIOD_LABELS[targetPeriodTab].toLowerCase()} targets set yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {visibleTargets.map((target) => (
                <li
                  key={target.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-white">{target.title}</p>
                        <span className="rounded border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300/90">
                          {TARGET_PERIOD_LABELS[target.period]}
                        </span>
                      </div>
                      {target.targetValue && (
                        <p className="mt-1 text-sm text-amber-300/90">{target.targetValue}</p>
                      )}
                      {target.description && (
                        <p className="mt-1 text-sm text-slate-400">{target.description}</p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">
                        {TARGET_ASSIGNEE_LABELS[target.assignee]}
                        {target.deadline ? ` · due ${target.deadline}` : ""}
                      </p>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        target.status === "active"
                          ? "border-emerald-500/30 text-emerald-300"
                          : target.status === "completed"
                            ? "border-slate-600 text-slate-400"
                            : "border-red-500/30 text-red-300"
                      }`}
                    >
                      {target.status}
                    </span>
                  </div>
                  {target.status === "active" && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateLeadershipTargetStatus(target.id, "completed", orgId);
                          refresh();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-emerald-700/50 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-950/40"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark done
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteLeadershipTarget(target.id, orgId);
                          refresh();
                        }}
                        className="inline-flex items-center gap-1 rounded border border-red-900/50 px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-950/30"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {WATCH_ACTIVITY_ROLES.map((role) => {
          const slot = roster.slots[role];
          return (
            <section
              key={role}
              className={`executive-card rounded-2xl border p-5 ${ROLE_ACCENT[role]}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">{formatBoardExecutiveRole(role)}</h2>
                <span className={`rounded px-2 py-0.5 text-sm ${ROLE_BADGE[role]}`}>
                  {slot.fullName}
                </span>
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Recent activity
                </p>
                <ActivityList items={activityByRole[role]} />
              </div>

              {slot.duties && (
                <div className="mt-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Duties</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">{slot.duties}</p>
                </div>
              )}
              {slot.assignedWork && (
                <div className="mt-4 rounded-lg border border-emerald-500/20 bg-emerald-950/15 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-400">
                    Assigned work (from CEO)
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">
                    {slot.assignedWork}
                  </p>
                </div>
              )}
            </section>
          );
        })}

        <section className="executive-card rounded-2xl border border-amber-500/15 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">{formatBoardExecutiveRole("md")}</h2>
            <span className="text-sm text-amber-300/90">{roster.slots.md.fullName}</span>
          </div>
          {roster.slots.md.duties ? (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Duties</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-300">
                {roster.slots.md.duties}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">Board director oversight role.</p>
          )}
        </section>
      </main>
    </div>
  );
}
