"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, FileText, Plus } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { getExecutiveProfile } from "@/lib/executive-profiles";
import { CmoQuotationPanel } from "@/components/executive/projects/CmoQuotationPanel";
import { QuotationWorkflowBar } from "@/components/executive/projects/QuotationWorkflowBar";
import { QuotationDashboard } from "@/components/executive/quotations/QuotationDashboard";
import {
  QUOTATIONS_SYNC_EVENT,
  createQuotationFromTask,
  formatRupee,
  getActiveQuotations,
  getDeletedQuotations,
  getQuotationByTaskId,
  getQuotationDashboardStats,
  getQuotationStatusColor,
  getQuotationStatusLabel,
  getRejectedQuotations,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";
import { TASKS_SYNC_EVENT, loadTasks, type ExecutiveTask } from "@/lib/executive-tasks";

interface ExecutiveQuotationsFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
  previewMode?: boolean;
}

export function ExecutiveQuotationsFolder({
  currentRole,
  onBack,
  previewMode = false,
}: ExecutiveQuotationsFolderProps) {
  const [activeQuotations, setActiveQuotations] = useState<ExecutiveQuotation[]>([]);
  const [rejectedQuotations, setRejectedQuotations] = useState<ExecutiveQuotation[]>([]);
  const [deletedQuotations, setDeletedQuotations] = useState<ExecutiveQuotation[]>([]);
  const [dashboardStats, setDashboardStats] = useState(getQuotationDashboardStats());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [projectsWithoutQuotation, setProjectsWithoutQuotation] = useState<ExecutiveTask[]>([]);
  const isCto = currentRole === "cto" && !previewMode;

  const refresh = useCallback(() => {
    setActiveQuotations(getActiveQuotations());
    setRejectedQuotations(getRejectedQuotations());
    setDeletedQuotations(getDeletedQuotations());
    setDashboardStats(getQuotationDashboardStats());
    const tasks = loadTasks().filter((t) => t.status !== "REJECTED");
    setProjectsWithoutQuotation(tasks.filter((t) => !getQuotationByTaskId(t.id)));
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);
    window.addEventListener(TASKS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);
      window.removeEventListener(TASKS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const handleCreateForProject = (task: ExecutiveTask) => {
    const created = createQuotationFromTask(task, getExecutiveProfile("cto").name);
    refresh();
    setExpandedId(created.id);
  };

  const taskForQuotation = (quotation: ExecutiveQuotation) =>
    loadTasks().find((t) => t.id === quotation.taskId) ?? null;

  const handleQuotationUpdate = (updated: ExecutiveQuotation) => {
    refresh();
    if (updated.status === "REJECTED") {
      setExpandedId(updated.id);
    }
  };

  const handleQuotationDeleted = () => {
    setExpandedId(null);
    refresh();
  };

  const folderSubtitle =
    currentRole === "ceo"
      ? "CEO · Review quotations · Approve with CMO"
      : currentRole === "cmo"
        ? "CMO · Review quotations · Approve with CEO"
        : "CTO · Create & edit quotations · Add scope of work · Submit for CMO & CEO approval";

  const allVisible = [...activeQuotations, ...rejectedQuotations];
  const expandedQuotation = allVisible.find((q) => q.id === expandedId) ?? null;

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <FileText className="h-5 w-5 text-purple-400" />
              Quotations
            </h1>
            <p className="text-xs text-slate-500">{folderSubtitle}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-6">
        <QuotationDashboard
          stats={dashboardStats}
          rejected={rejectedQuotations}
          deleted={deletedQuotations}
        />

        {expandedQuotation && rejectedQuotations.some((q) => q.id === expandedQuotation.id) && (
          <QuotationDetailPanel
            quotation={expandedQuotation}
            currentRole={currentRole}
            previewMode={previewMode}
            task={taskForQuotation(expandedQuotation)}
            onUpdate={handleQuotationUpdate}
            onDeleted={handleQuotationDeleted}
            onClose={() => setExpandedId(null)}
            title="Revise rejected quotation"
          />
        )}

        {isCto && projectsWithoutQuotation.length > 0 && (
          <div className="executive-card rounded-2xl border border-purple-500/20 p-5 shadow-lg">
            <h2 className="text-sm font-bold text-purple-200">Create new quotation</h2>
            <p className="mt-1 text-xs text-slate-500">Select a project to prepare a customer quotation.</p>
            <ul className="mt-4 space-y-2">
              {projectsWithoutQuotation.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-lg executive-panel-muted px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{task.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {task.id} · {task.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCreateForProject(task)}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="executive-card overflow-hidden rounded-2xl shadow-lg">
          <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-3">
            <h2 className="text-sm font-bold text-white">Active quotations</h2>
            <p className="text-xs text-slate-500">Draft, pending approval, approved, and shared.</p>
          </div>
          {activeQuotations.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-slate-500">
              No active quotations.
              {isCto ? " Create one from a project above." : " CTO creates quotations in this folder."}
            </p>
          ) : (
            <QuotationList
              quotations={activeQuotations}
              expandedId={expandedId}
              currentRole={currentRole}
              previewMode={previewMode}
              taskForQuotation={taskForQuotation}
              onToggle={(id) => setExpandedId(expandedId === id ? null : id)}
              onUpdate={handleQuotationUpdate}
              onDeleted={handleQuotationDeleted}
            />
          )}
        </div>

        {rejectedQuotations.length > 0 && isCto && (
          <div className="executive-card overflow-hidden rounded-2xl border border-red-900/30 shadow-lg">
            <div className="border-b border-red-900/30 bg-red-950/20 px-5 py-3">
              <h2 className="text-sm font-bold text-red-200">Revise rejected quotations</h2>
              <p className="text-xs text-slate-500">Edit and resubmit after CMO or CEO rejection.</p>
            </div>
            <QuotationList
              quotations={rejectedQuotations}
              expandedId={expandedId}
              currentRole={currentRole}
              previewMode={previewMode}
              taskForQuotation={taskForQuotation}
              onToggle={(id) => setExpandedId(expandedId === id ? null : id)}
              onUpdate={handleQuotationUpdate}
              onDeleted={handleQuotationDeleted}
            />
          </div>
        )}
      </main>
    </div>
  );
}

function QuotationList({
  quotations,
  expandedId,
  currentRole,
  previewMode,
  taskForQuotation,
  onToggle,
  onUpdate,
  onDeleted,
}: {
  quotations: ExecutiveQuotation[];
  expandedId: string | null;
  currentRole: ExecutiveRoleId;
  previewMode?: boolean;
  taskForQuotation: (q: ExecutiveQuotation) => ExecutiveTask | null;
  onToggle: (id: string) => void;
  onUpdate: (q: ExecutiveQuotation) => void;
  onDeleted: () => void;
}) {
  return (
    <ul className="divide-y divide-slate-800">
      {quotations.map((item) => {
        const open = expandedId === item.id;
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onToggle(item.id)}
              className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-slate-900/70"
            >
              {open ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{item.projectName}</p>
                <p className="text-[11px] text-slate-500">
                  {item.quotationNo} · {item.clientName} · {formatRupee(item.grandTotal)}
                </p>
                <QuotationApprovalBadges quotation={item} className="mt-2" />
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getQuotationStatusColor(item)}`}
              >
                {getQuotationStatusLabel(item)}
              </span>
            </button>
            {open && (
              <QuotationDetailPanel
                quotation={item}
                currentRole={currentRole}
                previewMode={previewMode}
                task={taskForQuotation(item)}
                onUpdate={onUpdate}
                onDeleted={onDeleted}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function QuotationDetailPanel({
  quotation,
  currentRole,
  previewMode,
  task,
  onUpdate,
  onDeleted,
  onClose,
  title,
}: {
  quotation: ExecutiveQuotation;
  currentRole: ExecutiveRoleId;
  previewMode?: boolean;
  task: ExecutiveTask | null;
  onUpdate: (q: ExecutiveQuotation) => void;
  onDeleted: () => void;
  onClose?: () => void;
  title?: string;
}) {
  return (
    <div className="border-t border-slate-800 bg-slate-950/40 px-5 py-5 space-y-4">
      {title && <h3 className="text-xs font-bold uppercase tracking-wide text-red-300">{title}</h3>}
      <QuotationSummary quotation={quotation} />
      <QuotationWorkflowBar
        quotation={quotation}
        currentRole={currentRole}
        previewMode={previewMode}
        onUpdate={onUpdate}
        onDeleted={onDeleted}
      />
      {task && (
        <CmoQuotationPanel
          task={task}
          currentRole={currentRole}
          previewMode={previewMode}
          defaultExpanded
          embeddedInFolder
          onQuotationChange={onUpdate}
        />
      )}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
        >
          Close
        </button>
      )}
    </div>
  );
}

function QuotationSummary({ quotation }: { quotation: ExecutiveQuotation }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <SummaryField label="Quotation No" value={quotation.quotationNo} />
      <SummaryField label="Date" value={quotation.date} />
      <SummaryField label="Valid Until" value={quotation.validUntil} />
      <SummaryField label="Client" value={quotation.clientName} />
      <SummaryField label="Email" value={quotation.email} />
      <SummaryField label="Phone" value={quotation.phone} />
      <SummaryField label="Grand Total" value={formatRupee(quotation.grandTotal)} />
      <SummaryField label="Prepared By" value={quotation.preparedBy} />
      <SummaryField label="Project" value={quotation.projectName} />
    </div>
  );
}

function QuotationApprovalBadges({
  quotation,
  className = "",
}: {
  quotation: ExecutiveQuotation;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wide ${className}`}>
      <ApprovalChip label="CMO" approved={quotation.cmoApproved} />
      <ApprovalChip label="CEO" approved={quotation.ceoApproved} />
    </div>
  );
}

function ApprovalChip({ label, approved }: { label: string; approved: boolean }) {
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

function SummaryField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg executive-panel-muted p-3">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm text-slate-200">{value || "—"}</p>
    </div>
  );
}
