"use client";

import { Mail, MapPin, Shield, XCircle } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  STATUS_COLORS,
  STATUS_LABELS,
  canApproveAs,
  canAuthorizeAs,
  canRequestRejection,
  getRejectionRequestsForTask,
  hasPendingRejectionRequest,
  isDualApproved,
  type ExecutiveTask,
} from "@/lib/executive-tasks";

interface ProjectCustomerDetailProps {
  task: ExecutiveTask;
  currentRole: ExecutiveRoleId;
  previewMode: boolean;
  inputClass: string;
  rejectionDraft: { taskId: string; reason: string } | null;
  onApprove: (taskId: string, role: "cto" | "cmo") => void;
  onAuthorize: (taskId: string) => void;
  onOpenRejectionForm: (taskId: string) => void;
  onCloseRejectionForm: () => void;
  onRejectionReasonChange: (taskId: string, reason: string) => void;
  onSubmitRejection: (taskId: string) => void;
}

export function ProjectCustomerDetail({
  task,
  currentRole,
  previewMode,
  inputClass,
  rejectionDraft,
  onApprove,
  onAuthorize,
  onOpenRejectionForm,
  onCloseRejectionForm,
  onRejectionReasonChange,
  onSubmitRejection,
}: ProjectCustomerDetailProps) {
  const isCeo = currentRole === "ceo";
  const isApprovalRoleView = currentRole === "cto" || currentRole === "cmo";
  const needsMyApproval = canApproveAs(currentRole, task);
  const taskRejections = getRejectionRequestsForTask(task.id);
  const pendingFromMe =
    currentRole === "cto" || currentRole === "cmo"
      ? hasPendingRejectionRequest(task.id, currentRole)
      : false;
  const canReject = canRequestRejection(currentRole, task);
  const showRejectionForm = rejectionDraft?.taskId === task.id;
  const showRejectionPanel =
    isApprovalRoleView &&
    !previewMode &&
    task.status !== "REJECTED" &&
    ((currentRole === "cto" && task.ctoApproved) || (currentRole === "cmo" && task.cmoApproved));

  return (
    <div className="border-t border-slate-700/80 bg-slate-950/50 px-4 py-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Customer Profile</span>
        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${STATUS_COLORS[task.status]}`}>
          {STATUS_LABELS[task.status]}
        </span>
        <span className="text-xs text-slate-500">
          {task.id} · {task.category}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-slate-300">{task.description}</p>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DetailField label="Project dates" value={`${task.startDate} → ${task.endDate}`} />
        <DetailField label="Quotation period" value={task.quotation} />
        <DetailField label="Email" value={task.contactEmail} href={`mailto:${task.contactEmail}`} />
        <DetailField label="Mobile" value={task.contactMobile} href={`tel:${task.contactMobile.replace(/\s/g, "")}`} />
        <DetailField label="Place" value={task.place} icon={MapPin} />
        <DetailField label="Country" value={task.country} icon={MapPin} />
        <DetailField label="Address" value={task.address} className="sm:col-span-2 lg:col-span-3" />
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wide">
        <ApprovalChip approved={task.ctoApproved} label="CTO" />
        <ApprovalChip approved={task.cmoApproved} label="CMO" />
        {isDualApproved(task) && (
          <span className="rounded border border-emerald-500/30 bg-emerald-950/200/10 px-2 py-0.5 text-emerald-400">
            Registry
          </span>
        )}
        {taskRejections.some((r) => r.status === "PENDING_CEO") && (
          <span className="rounded border border-red-500/40 bg-red-950/200/15 px-2 py-0.5 text-red-300">
            Stop request pending
          </span>
        )}
      </div>

      {task.status === "REJECTED" && (
        <StopNotice task={task} />
      )}

      {task.status !== "AUTHORIZED" && task.status !== "REJECTED" && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {canApproveAs("cto", task) && currentRole === "cto" && !previewMode && (
            <ActionButton label="Approve as CTO" onClick={() => onApprove(task.id, "cto")} tone="sky" />
          )}
          {canApproveAs("cmo", task) && currentRole === "cmo" && !previewMode && (
            <ActionButton label="Approve as CMO" onClick={() => onApprove(task.id, "cmo")} tone="purple" />
          )}
          {canAuthorizeAs(currentRole, task) && (
            <button
              type="button"
              onClick={() => onAuthorize(task.id)}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-slate-900/600"
            >
              <Shield className="h-4 w-4" /> Final CEO Authorization
            </button>
          )}
          {needsMyApproval && isApprovalRoleView && (
            <span className="self-center text-xs text-amber-300">Awaiting your approval</span>
          )}
        </div>
      )}

      {task.status === "AUTHORIZED" && (
        <div className="mt-5 rounded-lg border border-blue-500/20 bg-blue-950/30 p-4">
          <p className="text-center text-xs font-bold tracking-wide text-emerald-400 uppercase">
            Authorized for execution
          </p>
        </div>
      )}

      {showRejectionPanel && (
        <RejectionPanel
          task={task}
          pendingFromMe={pendingFromMe}
          canReject={canReject}
          showRejectionForm={showRejectionForm}
          rejectionDraft={rejectionDraft}
          taskRejections={taskRejections}
          inputClass={inputClass}
          onOpenRejectionForm={onOpenRejectionForm}
          onCloseRejectionForm={onCloseRejectionForm}
          onRejectionReasonChange={onRejectionReasonChange}
          onSubmitRejection={onSubmitRejection}
        />
      )}

      {isCeo && task.status === "AUTHORIZED" && (
        <p className="mt-4 text-xs text-slate-500">
          CTO / CMO may request project stop with a specific reason for your review.
        </p>
      )}
    </div>
  );
}

function DetailField({
  label,
  value,
  href,
  icon: Icon,
  className = "",
}: {
  label: string;
  value: string;
  href?: string;
  icon?: typeof Mail;
  className?: string;
}) {
  return (
    <div className={`rounded-lg executive-panel-muted p-3 ${className}`}>
      <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-200">
        {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500" />}
        {href && value ? (
          <a href={href} className="text-sky-400 hover:underline">
            {value}
          </a>
        ) : (
          value || "—"
        )}
      </p>
    </div>
  );
}

function ApprovalChip({ approved, label }: { approved: boolean; label: string }) {
  return (
    <span
      className={`rounded border px-2 py-0.5 ${
        approved ? "border-emerald-500/30 bg-emerald-950/200/10 text-emerald-400" : "border-slate-600 text-slate-500"
      }`}
    >
      {label} {approved ? "✓" : "Pending"}
    </span>
  );
}

function ActionButton({
  label,
  onClick,
  tone,
}: {
  label: string;
  onClick: () => void;
  tone: "sky" | "purple";
}) {
  const colors = tone === "sky" ? "bg-sky-600 hover:bg-sky-500" : "bg-purple-600 hover:bg-purple-500";
  return (
    <button type="button" onClick={onClick} className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${colors}`}>
      {label}
    </button>
  );
}

function StopNotice({ task }: { task: ExecutiveTask }) {
  return (
    <div className="mt-5 rounded-lg border border-red-500/25 bg-red-950/30 p-4 text-xs text-red-100/90">
      <p className="font-bold text-red-300">Project stopped</p>
      {task.stopReason && (
        <p className="mt-2">
          <strong>Reason ({task.stopRequestedBy?.toUpperCase()}):</strong> {task.stopReason}
        </p>
      )}
      {task.ceoStopNote && (
        <p className="mt-1">
          <strong>CEO note:</strong> {task.ceoStopNote}
        </p>
      )}
    </div>
  );
}

function RejectionPanel({
  task,
  pendingFromMe,
  canReject,
  showRejectionForm,
  rejectionDraft,
  taskRejections,
  inputClass,
  onOpenRejectionForm,
  onCloseRejectionForm,
  onRejectionReasonChange,
  onSubmitRejection,
}: {
  task: ExecutiveTask;
  pendingFromMe: boolean;
  canReject: boolean;
  showRejectionForm: boolean;
  rejectionDraft: { taskId: string; reason: string } | null;
  taskRejections: ReturnType<typeof getRejectionRequestsForTask>;
  inputClass: string;
  onOpenRejectionForm: (taskId: string) => void;
  onCloseRejectionForm: () => void;
  onRejectionReasonChange: (taskId: string, reason: string) => void;
  onSubmitRejection: (taskId: string) => void;
}) {
  return (
    <div className="mt-5 rounded-lg border border-red-500/25 bg-red-950/15 p-4">
      <h4 className="flex items-center gap-2 text-xs font-bold tracking-wide text-red-300 uppercase">
        <XCircle className="h-3.5 w-3.5" />
        Request stop from CEO
      </h4>
      {pendingFromMe && (
        <p className="mt-2 text-xs text-amber-300">Your stop request is pending CEO review.</p>
      )}
      {canReject && !showRejectionForm && !pendingFromMe && (
        <button
          type="button"
          onClick={() => onOpenRejectionForm(task.id)}
          className="mt-3 rounded-lg border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-950/40"
        >
          Submit reason to stop project
        </button>
      )}
      {showRejectionForm && rejectionDraft && (
        <div className="mt-3 space-y-2">
          <textarea
            rows={3}
            placeholder="Specific reason to stop this project..."
            className={inputClass}
            value={rejectionDraft.reason}
            onChange={(e) => onRejectionReasonChange(task.id, e.target.value)}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!rejectionDraft.reason.trim()}
              onClick={() => onSubmitRejection(task.id)}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Send to CEO
            </button>
            <button
              type="button"
              onClick={onCloseRejectionForm}
              className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {taskRejections.some((r) => r.status === "DENIED") && (
        <p className="mt-2 text-xs text-slate-500">Previous stop request was denied by CEO.</p>
      )}
    </div>
  );
}
