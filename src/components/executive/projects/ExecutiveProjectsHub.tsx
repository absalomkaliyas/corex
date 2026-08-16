"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  Plus,
  Save,
  X,
  XCircle,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import type { ComponentProps } from "react";
import { ProjectCustomerDetail } from "@/components/executive/projects/ProjectCustomerDetail";
import {
  STATUS_COLORS,
  STATUS_LABELS,
  TASK_CATEGORIES,
  TASKS_SYNC_EVENT,
  addTask,
  approveTask,
  authorizeTask,
  broadcastTasksSync,
  countTasksAwaitingRoleApproval,
  getTaskStats,
  getTasksAwaitingRoleApproval,
  loadRejectionRequests,
  loadTasks,
  resolveRejectionRequest,
  sortTasksForRole,
  submitRejectionRequest,
  type ExecutiveTask,
  type NewTaskInput,
  type RejectionRequest,
  type TaskCategory,
} from "@/lib/executive-tasks";

export interface ExecutiveProjectsHubProps {
  currentRole: ExecutiveRoleId;
  className?: string;
  previewMode?: boolean;
  folderMode?: boolean;
}

const EMPTY_FORM: NewTaskInput = {
  title: "",
  category: "Service Catalog",
  startDate: "",
  endDate: "",
  quotation: "",
  description: "",
  contactEmail: "",
  contactMobile: "",
  place: "",
  country: "",
  address: "",
};

export function ExecutiveProjectsHub({
  currentRole,
  className = "",
  previewMode = false,
  folderMode = false,
}: ExecutiveProjectsHubProps) {
  const isCeo = currentRole === "ceo";
  const isApprover = (currentRole === "cto" || currentRole === "cmo") && !previewMode;
  const [tasks, setTasks] = useState<ExecutiveTask[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<NewTaskInput>(EMPTY_FORM);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);
  const [rejectionRequests, setRejectionRequests] = useState<RejectionRequest[]>([]);
  const [rejectionDraft, setRejectionDraft] = useState<{ taskId: string; reason: string } | null>(null);
  const [rejectionNotice, setRejectionNotice] = useState<string | null>(null);
  const [stopNoteDrafts, setStopNoteDrafts] = useState<Record<string, string>>({});

  const refreshTasks = useCallback(() => {
    setTasks(loadTasks());
    setRejectionRequests(loadRejectionRequests());
  }, []);

  useEffect(() => {
    refreshTasks();
    const onSync = () => refreshTasks();
    window.addEventListener(TASKS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(TASKS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refreshTasks]);

  const stats = getTaskStats(tasks);
  const approvalQueue = getTasksAwaitingRoleApproval(tasks, currentRole);
  const pendingApprovalCount = countTasksAwaitingRoleApproval(tasks, currentRole);
  const visibleTasks = sortTasksForRole(tasks, currentRole);
  const activeProjects = visibleTasks.filter((t) => t.status !== "REJECTED");
  const stoppedProjects = visibleTasks.filter((t) => t.status === "REJECTED");
  const pendingRejectionRequests = rejectionRequests.filter((r) => r.status === "PENDING_CEO");

  const inputClass =
    "executive-input";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const task = addTask(formData);
    broadcastTasksSync();
    refreshTasks();
    setFormData(EMPTY_FORM);
    setShowForm(false);
    setExpandedId(task.id);
    setCreatedNotice(`"${task.title}" added and sent to CTO & CMO for approval.`);
  };

  const handleApprove = (taskId: string, role: "cto" | "cmo") => {
    approveTask(taskId, role);
    broadcastTasksSync();
    refreshTasks();
  };

  const handleAuthorize = (taskId: string) => {
    authorizeTask(taskId);
    broadcastTasksSync();
    refreshTasks();
  };

  const handleSubmitRejectionRequest = (taskId: string) => {
    if (!rejectionDraft || rejectionDraft.taskId !== taskId || !rejectionDraft.reason.trim()) return;
    if (currentRole !== "cto" && currentRole !== "cmo") return;
    const request = submitRejectionRequest(taskId, currentRole, rejectionDraft.reason);
    if (!request) return;
    broadcastTasksSync();
    refreshTasks();
    setRejectionDraft(null);
    setRejectionNotice(`Stop request sent to CEO for "${request.taskTitle}".`);
  };

  const handleResolveRejection = (requestId: string, action: "approve" | "deny") => {
    const ceoStopNote = stopNoteDrafts[requestId] ?? "";
    const result = resolveRejectionRequest(requestId, action, ceoStopNote);
    if (!result) return;
    broadcastTasksSync();
    refreshTasks();
    setStopNoteDrafts((prev) => {
      const next = { ...prev };
      delete next[requestId];
      return next;
    });
    setRejectionNotice(
      action === "approve"
        ? `Project "${result.request.taskTitle}" stopped.`
        : `Stop request denied — project continues.`,
    );
  };

  const detailProps = {
    currentRole,
    previewMode,
    inputClass,
    rejectionDraft,
    onApprove: handleApprove,
    onAuthorize: handleAuthorize,
    onOpenRejectionForm: (id: string) => setRejectionDraft({ taskId: id, reason: "" }),
    onCloseRejectionForm: () => setRejectionDraft(null),
    onRejectionReasonChange: (id: string, reason: string) => setRejectionDraft({ taskId: id, reason }),
    onSubmitRejection: handleSubmitRejectionRequest,
  };

  return (
    <div
      className={
        folderMode
          ? "executive-card overflow-hidden rounded-2xl p-6 shadow-lg"
          : `executive-card rounded-2xl p-6 shadow-lg ${className}`
      }
    >
      {!folderMode && (
        <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
              <FolderKanban className="h-5 w-5 text-blue-400" />
              Projects
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Customer names only · open a project to view full details · shared by CEO, CTO & CMO
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatPill label="Total" value={stats.total} />
            <StatPill label="Pending" value={stats.pending} />
            <StatPill label="Authorized" value={stats.active} />
            {isApprover && pendingApprovalCount > 0 && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                {pendingApprovalCount} need approval
              </span>
            )}
            {isCeo && (
              <button
                type="button"
                onClick={() => setShowForm(!showForm)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900/600"
              >
                {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {showForm ? "Cancel" : "New Customer Project"}
              </button>
            )}
          </div>
        </div>
      )}

      {folderMode && (
        <div className="mb-5 flex flex-col gap-3 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <StatPill label="Total" value={stats.total} />
            <StatPill label="Pending" value={stats.pending} />
            <StatPill label="Authorized" value={stats.active} />
            {isApprover && pendingApprovalCount > 0 && (
              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                {pendingApprovalCount} need approval
              </span>
            )}
          </div>
          {isCeo && (
            <button
              type="button"
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900/600"
            >
              {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showForm ? "Cancel" : "New Customer Project"}
            </button>
          )}
        </div>
      )}

      {(rejectionNotice || createdNotice) && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-sky-500/20 bg-sky-500/10 px-3 py-2.5 text-xs text-sky-100">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {rejectionNotice || createdNotice}
        </div>
      )}

      {isCeo && pendingRejectionRequests.length > 0 && (
        <CeoRejectionQueue
          requests={pendingRejectionRequests}
          stopNoteDrafts={stopNoteDrafts}
          inputClass={inputClass}
          onStopNoteChange={(id, note) => setStopNoteDrafts((p) => ({ ...p, [id]: note }))}
          onResolve={handleResolveRejection}
        />
      )}

      {isApprover && approvalQueue.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-950/200/5 px-3 py-2">
          <BellRing className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-xs text-amber-200">Awaiting your approval:</span>
          {approvalQueue.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setExpandedId(t.id)}
              className="rounded-full border border-amber-400/20 bg-slate-900 px-2 py-0.5 text-[11px] text-amber-100 hover:bg-slate-800"
            >
              {t.title}
            </button>
          ))}
        </div>
      )}

      {showForm && isCeo && (
        <NewProjectForm formData={formData} inputClass={inputClass} onChange={setFormData} onSubmit={handleSubmit} />
      )}

      <ProjectFolder
        title="Active & pending projects"
        emptyMessage="No customer projects yet. CEO can add a new customer project above."
        projects={activeProjects}
        expandedId={expandedId}
        onToggle={(id) => setExpandedId((prev) => (prev === id ? null : id))}
        detailProps={detailProps}
      />

      {stoppedProjects.length > 0 && (
        <ProjectFolder
          title="Stopped projects"
          emptyMessage=""
          projects={stoppedProjects}
          expandedId={expandedId}
          onToggle={(id) => setExpandedId((prev) => (prev === id ? null : id))}
          detailProps={detailProps}
          stopped
        />
      )}
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-400">
      {label} <strong className="text-slate-100">{value}</strong>
    </span>
  );
}

function ProjectFolder({
  title,
  emptyMessage,
  projects,
  expandedId,
  onToggle,
  detailProps,
  stopped = false,
}: {
  title: string;
  emptyMessage: string;
  projects: ExecutiveTask[];
  expandedId: string | null;
  onToggle: (id: string) => void;
  detailProps: Omit<ComponentProps<typeof ProjectCustomerDetail>, "task">;
  stopped?: boolean;
}) {
  return (
    <div
      className={`mt-6 overflow-hidden rounded-xl border ${stopped ? "border-red-900/40" : "border-slate-700"} bg-slate-950/40`}
    >
      <div
        className={`border-b px-4 py-3 ${stopped ? "border-red-900/30 bg-red-950/20" : "border-slate-800 bg-slate-900/60"}`}
      >
        <p className={`text-xs font-bold tracking-wide uppercase ${stopped ? "text-red-300" : "text-slate-400"}`}>
          {title}
        </p>
      </div>
      {projects.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <ul>
          {projects.map((task) => {
            const open = expandedId === task.id;
            return (
              <li key={task.id} className="border-b border-slate-800/80 last:border-b-0">
                <button
                  type="button"
                  onClick={() => onToggle(task.id)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-900/70"
                >
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-blue-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{task.title}</p>
                    <p className="text-[11px] text-slate-500">Click to view customer & project details</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${STATUS_COLORS[task.status]}`}
                  >
                    {STATUS_LABELS[task.status]}
                  </span>
                </button>
                {open && <ProjectCustomerDetail task={task} {...detailProps} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NewProjectForm({
  formData,
  inputClass,
  onChange,
  onSubmit,
}: {
  formData: NewTaskInput;
  inputClass: string;
  onChange: (data: NewTaskInput) => void;
  onSubmit: (e: FormEvent) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4 rounded-xl border border-slate-700 bg-slate-950/80 p-4">
      <p className="text-xs font-semibold text-slate-400">New customer project details</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <input
          required
          placeholder="Customer / company name"
          className={inputClass}
          value={formData.title}
          onChange={(e) => onChange({ ...formData, title: e.target.value })}
        />
        <select
          className={inputClass}
          value={formData.category}
          onChange={(e) => onChange({ ...formData, category: e.target.value as TaskCategory })}
        >
          {TASK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          required
          type="date"
          className={inputClass}
          value={formData.startDate}
          onChange={(e) => onChange({ ...formData, startDate: e.target.value })}
        />
        <input
          required
          type="date"
          className={inputClass}
          value={formData.endDate}
          onChange={(e) => onChange({ ...formData, endDate: e.target.value })}
        />
        <input
          required
          placeholder="Quotation period"
          className={`${inputClass} md:col-span-2`}
          value={formData.quotation}
          onChange={(e) => onChange({ ...formData, quotation: e.target.value })}
        />
        <input
          required
          type="email"
          placeholder="Contact email"
          className={inputClass}
          value={formData.contactEmail}
          onChange={(e) => onChange({ ...formData, contactEmail: e.target.value })}
        />
        <input
          required
          type="tel"
          placeholder="Contact mobile"
          className={inputClass}
          value={formData.contactMobile}
          onChange={(e) => onChange({ ...formData, contactMobile: e.target.value })}
        />
        <input
          required
          placeholder="Place"
          className={inputClass}
          value={formData.place}
          onChange={(e) => onChange({ ...formData, place: e.target.value })}
        />
        <input
          required
          placeholder="Country"
          className={inputClass}
          value={formData.country}
          onChange={(e) => onChange({ ...formData, country: e.target.value })}
        />
        <textarea
          required
          placeholder="Full address"
          rows={2}
          className={`${inputClass} md:col-span-2`}
          value={formData.address}
          onChange={(e) => onChange({ ...formData, address: e.target.value })}
        />
        <textarea
          required
          placeholder="Project description"
          rows={3}
          className={`${inputClass} md:col-span-2`}
          value={formData.description}
          onChange={(e) => onChange({ ...formData, description: e.target.value })}
        />
      </div>
      <button
        type="submit"
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white hover:bg-slate-900/600"
      >
        <Save className="h-4 w-4" /> Save & send for approval
      </button>
    </form>
  );
}

function CeoRejectionQueue({
  requests,
  stopNoteDrafts,
  inputClass,
  onStopNoteChange,
  onResolve,
}: {
  requests: RejectionRequest[];
  stopNoteDrafts: Record<string, string>;
  inputClass: string;
  onStopNoteChange: (id: string, note: string) => void;
  onResolve: (id: string, action: "approve" | "deny") => void;
}) {
  return (
    <div className="mt-4 rounded-xl border border-red-500/25 bg-red-950/15 p-4">
      <h3 className="flex items-center gap-2 text-xs font-bold text-red-300 uppercase">
        <XCircle className="h-3.5 w-3.5" />
        Stop requests ({requests.length})
      </h3>
      <div className="mt-3 space-y-3">
        {requests.map((request) => (
          <div key={request.id} className="rounded-lg border border-red-500/15 bg-slate-900/60 p-3">
            <p className="font-semibold text-white">{request.taskTitle}</p>
            <p className="mt-1 text-xs text-slate-500">
              From {request.requestedBy.toUpperCase()} · {request.taskId}
            </p>
            <p className="mt-2 rounded border border-amber-500/15 bg-amber-950/200/5 p-2 text-xs text-slate-200">
              {request.reason}
            </p>
            <textarea
              rows={2}
              placeholder="CEO confirmation (optional)"
              className={`${inputClass} mt-2`}
              value={stopNoteDrafts[request.id] ?? ""}
              onChange={(e) => onStopNoteChange(request.id, e.target.value)}
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => onResolve(request.id, "approve")}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Stop project
              </button>
              <button
                type="button"
                onClick={() => onResolve(request.id, "deny")}
                className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300"
              >
                Deny
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
