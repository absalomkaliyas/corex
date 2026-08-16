"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  ChevronRight,
  ClipboardList,
  Eye,
  Save,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { AccountantWatchPage } from "@/components/executive/accountants/AccountantWatchPage";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  ACCOUNTANTS_SYNC_EVENT,
  canControlAccountantWork,
  canManageAccountants,
  canViewAccountantModule,
  createAccountantMistakeReport,
  createAccountantWork,
  deleteAccountant,
  deleteAccountantWork,
  formatAccountantWorkStatus,
  isEmployeeLinkedAccountant,
  loadAccountantMistakeReports,
  loadAccountants,
  loadAllWorkItems,
  loadMistakeReportsForAccountant,
  loadWorkItemsForAccountant,
  reconcileAccountantsFromEmployeeSources,
  updateAccountant,
  updateAccountantWork,
  type AccountantInput,
  type AccountantMistakeReport,
  type AccountantRecord,
  type AccountantWorkItem,
  type AccountantWorkStatus,
} from "@/lib/executive-accountants";
import {
  getOtherEmployeeById,
  loadOtherEmployees,
  loadRecycledEmployees,
  OTHER_EMPLOYEES_SYNC_EVENT,
} from "@/lib/executive-other-employees";
import { resolveSessionOrgId } from "@/lib/executive-org-scope";

interface ExecutiveAccountantsFolderProps {
  currentRole: ExecutiveRoleId;
  onBack?: () => void;
  embedded?: boolean;
}

const EMPTY_ACCOUNTANT: AccountantInput = {
  fullName: "",
  mobileNo: "",
  email: "",
  notes: "",
  isActive: true,
};

const WORK_STATUSES: AccountantWorkStatus[] = ["assigned", "in_progress", "completed", "flagged"];

const inputClass = "executive-input focus:border-violet-500";
const textareaClass = `${inputClass} resize-y min-h-[80px]`;

export function ExecutiveAccountantsFolder({
  currentRole,
  onBack,
  embedded = false,
}: ExecutiveAccountantsFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const canManage = canManageAccountants(currentRole);
  const canControlWork = canControlAccountantWork(currentRole);
  const canView = canViewAccountantModule(currentRole);

  const [accountants, setAccountants] = useState<AccountantRecord[]>(() => loadAccountants());
  const [reports, setReports] = useState<AccountantMistakeReport[]>(() => loadAccountantMistakeReports());
  const [selectedAccountantId, setSelectedAccountantId] = useState<string | null>(null);
  const [workItems, setWorkItems] = useState<AccountantWorkItem[]>([]);
  const [showAccountantForm, setShowAccountantForm] = useState(false);
  const [editingAccountantId, setEditingAccountantId] = useState<string | null>(null);
  const [editingLinkedEmployee, setEditingLinkedEmployee] = useState(false);
  const [accountantForm, setAccountantForm] = useState<AccountantInput>(EMPTY_ACCOUNTANT);
  const [showWorkForm, setShowWorkForm] = useState(false);
  const [workTitle, setWorkTitle] = useState("");
  const [workDetails, setWorkDetails] = useState("");
  const [workStatus, setWorkStatus] = useState<AccountantWorkStatus>("assigned");
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportSubject, setReportSubject] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportAccountantId, setReportAccountantId] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [watchAccountantId, setWatchAccountantId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"accountants" | "work" | "reports">(
    canManage || canControlWork ? "accountants" : "reports",
  );

  const refresh = useCallback(() => {
    const orgId = resolveSessionOrgId();
    if (orgId) {
      const sources = [
        ...loadOtherEmployees(orgId),
        ...loadRecycledEmployees(orgId),
      ].map((record) => ({
        id: record.id,
        fullName: record.fullName,
        mobileNo: record.mobileNo,
        email: record.email,
        personalNotes: record.personalNotes,
        position: record.position,
        positionCategory: record.positionCategory,
        deleted: record.deleted,
      }));
      reconcileAccountantsFromEmployeeSources(sources);
    }
    setAccountants(loadAccountants());
    setReports(loadAccountantMistakeReports());
    if (selectedAccountantId) {
      setWorkItems(loadWorkItemsForAccountant(selectedAccountantId));
    }
  }, [selectedAccountantId]);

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

  useEffect(() => {
    if (!selectedAccountantId && accountants.length > 0) {
      setSelectedAccountantId(accountants[0].id);
    }
  }, [accountants, selectedAccountantId]);

  useEffect(() => {
    if (selectedAccountantId) {
      setWorkItems(loadWorkItemsForAccountant(selectedAccountantId));
    } else {
      setWorkItems([]);
    }
  }, [selectedAccountantId]);

  const selectedAccountant = useMemo(
    () => accountants.find((record) => record.id === selectedAccountantId) ?? null,
    [accountants, selectedAccountantId],
  );

  const allWorkItems = useMemo(() => loadAllWorkItems(), [accountants, reports, workItems]);

  const watchAccountant = useMemo(
    () => (watchAccountantId ? accountants.find((record) => record.id === watchAccountantId) ?? null : null),
    [accountants, watchAccountantId],
  );

  const watchEmployee = useMemo(() => {
    if (!watchAccountant?.employeeId) return null;
    return getOtherEmployeeById(watchAccountant.employeeId);
  }, [watchAccountant]);

  const watchWorkItems = useMemo(
    () => (watchAccountantId ? loadWorkItemsForAccountant(watchAccountantId) : []),
    [watchAccountantId, workItems, accountants],
  );

  const watchReports = useMemo(
    () => (watchAccountantId ? loadMistakeReportsForAccountant(watchAccountantId) : []),
    [watchAccountantId, reports],
  );

  const openAccountantWatch = (accountantId: string) => {
    setWatchAccountantId(accountantId);
    setSelectedAccountantId(accountantId);
    setShowWorkForm(false);
    setShowReportForm(false);
    setShowAccountantForm(false);
  };

  if (!canView) {
    if (embedded) return null;
    return (
      <div className="min-h-screen bg-[#020617] p-6 text-slate-50">
        <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <p className="text-sm text-slate-400">Accountants module is for CEO, CMO, and CTO only.</p>
      </div>
    );
  }

  const flash = (message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(null), 4000);
  };

  const openEditAccountant = (record: AccountantRecord) => {
    const linked = isEmployeeLinkedAccountant(record);
    setAccountantForm({
      fullName: record.fullName,
      mobileNo: record.mobileNo,
      email: record.email,
      notes: record.notes,
      isActive: record.isActive,
    });
    setEditingAccountantId(record.id);
    setEditingLinkedEmployee(linked);
    setShowAccountantForm(true);
  };

  const handleAccountantSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || !editingAccountantId) return;

    const existing = accountants.find((record) => record.id === editingAccountantId) ?? null;
    if (!existing) return;

    const payload: AccountantInput = isEmployeeLinkedAccountant(existing)
      ? {
          fullName: existing.fullName,
          mobileNo: existing.mobileNo,
          email: existing.email,
          notes: accountantForm.notes,
          isActive: existing.isActive,
        }
      : accountantForm;

    const result = updateAccountant(editingAccountantId, payload);

    if (result === "limit") {
      flash("Accountant roster is full.");
      return;
    }
    if (!result) {
      flash("Could not save accountant.");
      return;
    }

    setShowAccountantForm(false);
    setEditingAccountantId(null);
    refresh();
    setSelectedAccountantId(result.id);
    flash("Accountant saved.");
  };

  const handleDeleteAccountant = (record: AccountantRecord) => {
    if (!canManage) return;
    if (isEmployeeLinkedAccountant(record)) {
      flash("Remove this accountant from Employees → recycle bin.");
      return;
    }
    if (!window.confirm("Remove this accountant and their work items?")) return;
    if (deleteAccountant(record.id)) {
      if (selectedAccountantId === record.id) setSelectedAccountantId(null);
      refresh();
      flash("Accountant removed.");
    }
  };

  const handleWorkSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlWork || !selectedAccountantId) return;

    const result = createAccountantWork({
      accountantId: selectedAccountantId,
      title: workTitle,
      workDetails,
      status: workStatus,
    });

    if (!result) {
      flash("Work title is required.");
      return;
    }

    setShowWorkForm(false);
    setWorkTitle("");
    setWorkDetails("");
    setWorkStatus("assigned");
    refresh();
    flash(`Work assigned to ${accountants.find((r) => r.id === selectedAccountantId)?.fullName ?? "accountant"}. They will see it in their staff workspace.`);
  };

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlWork) return;

    const result = createAccountantMistakeReport({
      accountantId: reportAccountantId,
      subject: reportSubject,
      details: reportDetails,
    });

    if (!result) {
      flash("Select accountant, subject, and details are required.");
      return;
    }

    setShowReportForm(false);
    setReportSubject("");
    setReportDetails("");
    setReportAccountantId("");
    setActiveTab("reports");
    refresh();
    flash("Mistake report sent · visible to CEO, CTO, and CMO.");
  };

  if (watchAccountant) {
    return (
      <AccountantWatchPage
        accountant={watchAccountant}
        employee={watchEmployee}
        workItems={watchWorkItems}
        reports={watchReports}
        canControlWork={canControlWork}
        onBack={() => setWatchAccountantId(null)}
        onRefresh={refresh}
        onFlash={flash}
      />
    );
  }

  const folderContent = (
    <>
        {statusMessage && (
          <p className="rounded-lg border border-violet-500/30 bg-violet-950/25 px-4 py-2 text-sm text-violet-200">
            {statusMessage}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {(canManage || canControlWork || currentRole === "cto") && (
            <TabButton active={activeTab === "accountants"} onClick={() => setActiveTab("accountants")}>
              Accountants ({accountants.length})
            </TabButton>
          )}
          {(canControlWork || currentRole !== "ceo" || accountants.length > 0) && (
            <TabButton active={activeTab === "work"} onClick={() => setActiveTab("work")}>
              Work control
            </TabButton>
          )}
          <TabButton active={activeTab === "reports"} onClick={() => setActiveTab("reports")}>
            Mistake reports ({reports.length})
          </TabButton>
        </div>

        {showAccountantForm && canManage && editingAccountantId && (
          <form onSubmit={handleAccountantSubmit} className="executive-card space-y-4 rounded-2xl border border-violet-500/25 p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                {editingLinkedEmployee ? "Save accountant profile" : "Edit accountant"}
              </h2>
              <button type="button" onClick={() => setShowAccountantForm(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            {editingLinkedEmployee && (
              <p className="text-xs text-slate-500">
                Name, mobile, and email sync from Employees. Save accountant notes here.
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Full name *</span>
                <input
                  value={accountantForm.fullName}
                  onChange={(e) => setAccountantForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  className={inputClass}
                  required
                  readOnly={editingLinkedEmployee}
                  disabled={editingLinkedEmployee}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Mobile</span>
                <input
                  value={accountantForm.mobileNo}
                  onChange={(e) => setAccountantForm((prev) => ({ ...prev, mobileNo: e.target.value }))}
                  className={inputClass}
                  readOnly={editingLinkedEmployee}
                  disabled={editingLinkedEmployee}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Email</span>
                <input
                  type="email"
                  value={accountantForm.email}
                  onChange={(e) => setAccountantForm((prev) => ({ ...prev, email: e.target.value }))}
                  className={inputClass}
                  readOnly={editingLinkedEmployee}
                  disabled={editingLinkedEmployee}
                />
              </label>
              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Notes</span>
                <textarea
                  value={accountantForm.notes}
                  onChange={(e) => setAccountantForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className={textareaClass}
                />
              </label>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500">
                <Save className="h-4 w-4" />
                Save
              </button>
              <button type="button" onClick={() => setShowAccountantForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">
                Cancel
              </button>
            </div>
          </form>
        )}

        {showReportForm && canControlWork && (
          <form onSubmit={handleReportSubmit} className="executive-card space-y-4 rounded-2xl border border-rose-500/30 p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-rose-200">
                <AlertTriangle className="h-4 w-4" />
                Report accountant mistake
              </h2>
              <button type="button" onClick={() => setShowReportForm(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              This report is sent to the CEO and shown on CEO, CTO, and CMO workspaces.
            </p>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Accountant *</span>
              <select
                value={reportAccountantId}
                onChange={(e) => setReportAccountantId(e.target.value)}
                className={inputClass}
                required
              >
                <option value="">Select accountant</option>
                {accountants.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.fullName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Subject *</span>
              <input
                value={reportSubject}
                onChange={(e) => setReportSubject(e.target.value)}
                className={inputClass}
                placeholder="Brief summary of the mistake"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Details *</span>
              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className={textareaClass}
                placeholder="What went wrong, impact, and what correction is needed…"
                required
              />
            </label>
            <div className="flex gap-3">
              <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500">
                Send report to leadership
              </button>
              <button type="button" onClick={() => setShowReportForm(false)} className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300">
                Cancel
              </button>
            </div>
          </form>
        )}

        {activeTab === "accountants" && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-300">
                {canControlWork ? "Accountants · click name to open watch page" : "Accountant roster"}
              </h2>
              {accountants.length === 0 ? (
                <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-8 text-center">
                  <UserRound className="mx-auto h-10 w-10 text-slate-600" />
                  <p className="mt-3 text-sm text-slate-400">
                    {canManage
                      ? "No accountants yet. Accountant staff from Employees will appear here."
                      : "CEO has not added accountant staff yet."}
                  </p>
                </div>
              ) : (
                accountants.map((record) => (
                  <div
                    key={record.id}
                    className={`executive-card w-full rounded-xl border p-4 transition ${
                      selectedAccountantId === record.id
                        ? "border-violet-500/50 bg-violet-950/20"
                        : "border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAccountantId(record.id);
                          if (canControlWork) openAccountantWatch(record.id);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-white hover:text-violet-200">{record.fullName}</p>
                          {isEmployeeLinkedAccountant(record) && (
                            <span className="rounded border border-cyan-500/30 bg-cyan-950/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-200">
                              From Employees
                            </span>
                          )}
                        </div>
                        {record.mobileNo && <p className="mt-1 text-xs text-slate-500">{record.mobileNo}</p>}
                        {canControlWork && (
                          <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-violet-300">
                            <Eye className="h-3 w-3" />
                            Open accountant watch page
                          </p>
                        )}
                      </button>
                      {canControlWork && (
                        <button
                          type="button"
                          onClick={() => openAccountantWatch(record.id)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-950/30 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 hover:bg-violet-950/50"
                        >
                          Watch
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
            <section className="executive-card min-h-[240px] rounded-2xl border border-slate-800 p-6">
              {!selectedAccountant ? (
                <p className="text-center text-sm text-slate-500">Select an accountant</p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-white">{selectedAccountant.fullName}</h2>
                      {selectedAccountant.email && (
                        <p className="text-sm text-violet-300/90">{selectedAccountant.email}</p>
                      )}
                    </div>
                    {canManage && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditAccountant(selectedAccountant)}
                          className="rounded-lg border border-violet-500/40 px-3 py-1.5 text-xs font-semibold text-violet-200"
                        >
                          {isEmployeeLinkedAccountant(selectedAccountant) ? "Save" : "Edit"}
                        </button>
                        {!isEmployeeLinkedAccountant(selectedAccountant) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAccountant(selectedAccountant)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 px-3 py-1.5 text-xs font-semibold text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {selectedAccountant.notes && (
                    <p className="whitespace-pre-wrap text-sm text-slate-300">{selectedAccountant.notes}</p>
                  )}
                  <p className="text-xs text-slate-500">
                    {loadWorkItemsForAccountant(selectedAccountant.id).length} work item(s) under CMO control
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "work" && (
          <div className="space-y-4">
            {accountants.length === 0 ? (
              <p className="text-sm text-slate-500">No accountants available for work assignment.</p>
            ) : (
              <>
                {canControlWork && (
                  <p className="rounded-lg border border-violet-500/20 bg-violet-950/15 px-4 py-3 text-sm text-violet-100/90">
                    Click an accountant name to open their watch page, assign work, and review everything on their page.
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {accountants.map((record) => {
                    const itemCount = loadWorkItemsForAccountant(record.id).length;
                    return (
                      <button
                        key={record.id}
                        type="button"
                        onClick={() => openAccountantWatch(record.id)}
                        className={`executive-card rounded-xl border p-4 text-left transition hover:border-violet-500/40 ${
                          selectedAccountantId === record.id
                            ? "border-violet-500/50 bg-violet-950/20"
                            : "border-slate-800"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white">{record.fullName}</p>
                            <p className="mt-1 text-xs text-slate-500">{itemCount} work item{itemCount !== 1 ? "s" : ""}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-300">
                            <Eye className="h-3.5 w-3.5" />
                            Watch
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[200px] flex-1">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-400">Quick assign · Accountant</span>
                    <select
                      value={selectedAccountantId ?? ""}
                      onChange={(e) => setSelectedAccountantId(e.target.value || null)}
                      className={inputClass}
                    >
                      {accountants.map((record) => (
                        <option key={record.id} value={record.id}>
                          {record.fullName}
                        </option>
                      ))}
                    </select>
                  </label>
                  {canControlWork && (
                    <button
                      type="button"
                      onClick={() => setShowWorkForm((value) => !value)}
                      className="inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-950/40 px-4 py-2 text-sm font-semibold text-violet-200"
                    >
                      <ClipboardList className="h-4 w-4" />
                      Assign work
                    </button>
                  )}
                </div>

                {showWorkForm && canControlWork && (
                  <form onSubmit={handleWorkSubmit} className="executive-card space-y-3 rounded-xl border border-violet-500/20 p-4">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-slate-400">Work title *</span>
                      <input value={workTitle} onChange={(e) => setWorkTitle(e.target.value)} className={inputClass} required />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-slate-400">Work details</span>
                      <textarea value={workDetails} onChange={(e) => setWorkDetails(e.target.value)} className={textareaClass} />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-slate-400">Status</span>
                      <select value={workStatus} onChange={(e) => setWorkStatus(e.target.value as AccountantWorkStatus)} className={inputClass}>
                        {WORK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {formatAccountantWorkStatus(status)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="submit" className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500">
                      Save work assignment
                    </button>
                  </form>
                )}

                <ul className="space-y-3">
                  {(canControlWork ? workItems : allWorkItems).map((item) => {
                    const accountant = accountants.find((record) => record.id === item.accountantId);
                    return (
                      <li key={item.id} className="executive-card rounded-xl border border-slate-800 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-white">{item.title}</p>
                            {canControlWork ? (
                              <button
                                type="button"
                                onClick={() => openAccountantWatch(item.accountantId)}
                                className="text-xs text-violet-300 hover:text-violet-200"
                              >
                                {accountant?.fullName ?? "Unknown"} · open watch page
                              </button>
                            ) : (
                              <p className="text-xs text-violet-300/90">{accountant?.fullName ?? "Unknown"}</p>
                            )}
                          </div>
                          {canControlWork ? (
                            <select
                              value={item.status}
                              onChange={(e) => {
                                updateAccountantWork(item.id, { status: e.target.value as AccountantWorkStatus });
                                refresh();
                              }}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                            >
                              {WORK_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {formatAccountantWorkStatus(status)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="rounded border border-slate-700 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-400">
                              {formatAccountantWorkStatus(item.status)}
                            </span>
                          )}
                        </div>
                        {item.workDetails && (
                          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-400">{item.workDetails}</p>
                        )}
                        {canControlWork && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm("Remove this work item?")) {
                                deleteAccountantWork(item.id);
                                refresh();
                              }
                            }}
                            className="mt-3 text-xs text-rose-400 hover:text-rose-300"
                          >
                            Remove work
                          </button>
                        )}
                      </li>
                    );
                  })}
                  {(canControlWork ? workItems : allWorkItems).length === 0 && (
                    <p className="text-sm text-slate-500">No work assigned yet.</p>
                  )}
                </ul>
              </>
            )}
          </div>
        )}

        {activeTab === "reports" && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              CMO mistake reports · visible to {profiles.ceo.name} (CEO), {profiles.cto.name} (CTO), and{" "}
              {profiles.cmo.name} (CMO)
            </p>
            {reports.length === 0 ? (
              <div className="executive-card rounded-2xl p-10 text-center">
                <AlertTriangle className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-3 text-sm text-slate-400">No mistake reports yet.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {reports.map((report) => (
                  <li key={report.id} className="executive-card rounded-xl border border-rose-500/25 bg-rose-950/10 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-rose-500/40 bg-rose-950/40 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                        Mistake report
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(report.createdAt).toLocaleString()} · CMO
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-white">{report.subject}</h3>
                    <p className="mt-1 text-sm text-violet-300">Accountant: {report.accountantName}</p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{report.details}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
    </>
  );

  if (embedded) {
    return (
      <section className="executive-card space-y-6 rounded-2xl border border-violet-500/25 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Calculator className="h-5 w-5 text-violet-400" />
              Accountants
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {canManage
                ? "Accountant staff from Employees · save notes · CMO controls work"
                : canControlWork
                  ? "Assign work · click accountant name to open watch page"
                  : "View accountant mistake reports escalated by CMO"}
            </p>
          </div>
          {canControlWork && accountants.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setReportAccountantId(selectedAccountantId ?? accountants[0]?.id ?? "");
                setShowReportForm(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Report mistake
            </button>
          )}
        </div>
        {folderContent}
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-white">
                <Calculator className="h-5 w-5 text-violet-400" />
                Accountants
              </h1>
              <p className="text-xs text-slate-500">
                {canManage
                  ? "CEO · manage accountant staff · save notes · CMO controls work"
                  : canControlWork
                    ? "CMO · assign work · click accountant name to open watch page"
                    : "CTO · view mistake reports"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canControlWork && accountants.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReportAccountantId(selectedAccountantId ?? accountants[0]?.id ?? "");
                  setShowReportForm(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-950/60"
              >
                <AlertTriangle className="h-4 w-4" />
                Report mistake
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">{folderContent}</main>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
        active
          ? "border-violet-500/50 bg-violet-950/40 text-violet-200"
          : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}
