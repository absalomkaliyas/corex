"use client";

import { FormEvent, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Calculator,
  ClipboardList,
  Eye,
  UserRound,
} from "lucide-react";
import { getCeoOrganizationById } from "@/lib/executive-admin";
import {
  createAccountantMistakeReport,
  createAccountantWork,
  deleteAccountantWork,
  formatAccountantWorkStatus,
  isEmployeeLinkedAccountant,
  updateAccountantWork,
  type AccountantMistakeReport,
  type AccountantRecord,
  type AccountantWorkItem,
  type AccountantWorkStatus,
} from "@/lib/executive-accountants";
import {
  formatEmployeeWorkerType,
  formatStaffJoinApproverLabel,
  formatStaffPositionCategory,
  getStaffJoinStatus,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";

const WORK_STATUSES: AccountantWorkStatus[] = ["assigned", "in_progress", "completed", "flagged"];

const inputClass = "executive-input focus:border-violet-500";
const textareaClass = `${inputClass} resize-y min-h-[80px]`;

interface AccountantWatchPageProps {
  accountant: AccountantRecord;
  employee: OtherEmployeeRecord | null;
  workItems: AccountantWorkItem[];
  reports: AccountantMistakeReport[];
  canControlWork: boolean;
  onBack: () => void;
  onRefresh: () => void;
  onFlash: (message: string) => void;
}

export function AccountantWatchPage({
  accountant,
  employee,
  workItems,
  reports,
  canControlWork,
  onBack,
  onRefresh,
  onFlash,
}: AccountantWatchPageProps) {
  const [showWorkForm, setShowWorkForm] = useState(false);
  const [showReportForm, setShowReportForm] = useState(false);
  const [workTitle, setWorkTitle] = useState("");
  const [workDetails, setWorkDetails] = useState("");
  const [workStatus, setWorkStatus] = useState<AccountantWorkStatus>("assigned");
  const [reportSubject, setReportSubject] = useState("");
  const [reportDetails, setReportDetails] = useState("");

  const company = employee ? getCeoOrganizationById(employee.ceoOrgId)?.organizationName : null;
  const completedCount = workItems.filter((item) => item.status === "completed").length;
  const activeCount = workItems.filter((item) => item.status !== "completed").length;

  const handleWorkSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlWork) return;

    const result = createAccountantWork({
      accountantId: accountant.id,
      title: workTitle,
      workDetails,
      status: workStatus,
    });

    if (!result) {
      onFlash("Work title is required.");
      return;
    }

    setShowWorkForm(false);
    setWorkTitle("");
    setWorkDetails("");
    setWorkStatus("assigned");
    onRefresh();
    onFlash(`Work assigned to ${accountant.fullName}. They will see it in their staff workspace.`);
  };

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlWork) return;

    const result = createAccountantMistakeReport({
      accountantId: accountant.id,
      subject: reportSubject,
      details: reportDetails,
    });

    if (!result) {
      onFlash("Subject and details are required.");
      return;
    }

    setShowReportForm(false);
    setReportSubject("");
    setReportDetails("");
    onRefresh();
    onFlash("Mistake report sent to leadership.");
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-violet-900/40 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Accountants
            </button>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-violet-400">
                <Eye className="h-3.5 w-3.5" />
                CMO watch view
              </p>
              <h1 className="flex items-center gap-2 truncate text-lg font-bold text-white">
                <Calculator className="h-5 w-5 shrink-0 text-violet-400" />
                {accountant.fullName}
              </h1>
              <p className="text-xs text-slate-500">
                Accountant page · watch profile, work, and reports
              </p>
            </div>
          </div>
          {canControlWork && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowWorkForm((value) => !value);
                  setShowReportForm(false);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-950/40 px-4 py-2 text-sm font-semibold text-violet-200 hover:bg-violet-950/60"
              >
                <ClipboardList className="h-4 w-4" />
                Assign work
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReportForm((value) => !value);
                  setShowWorkForm(false);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-950/60"
              >
                <AlertTriangle className="h-4 w-4" />
                Report mistake
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">
        <section className="overflow-hidden rounded-2xl border border-violet-500/25 bg-gradient-to-br from-slate-900/90 via-slate-950 to-violet-950/20 p-6 shadow-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-400/90">Accountant workspace</p>
          <h2 className="mt-2 text-2xl font-bold text-white">{accountant.fullName}</h2>
          <p className="mt-2 text-sm text-slate-400">
            {canControlWork
              ? "You are watching this accountant’s page — profile, CEO assignments, CMO work, and reports."
              : "Read-only view of this accountant’s profile and activity."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {isEmployeeLinkedAccountant(accountant) && (
              <span className="rounded-lg border border-cyan-500/35 bg-cyan-950/30 px-2.5 py-1 text-xs font-semibold text-cyan-200">
                From Employees
              </span>
            )}
            <span className="rounded-lg border border-violet-500/35 bg-violet-950/30 px-2.5 py-1 text-xs text-violet-200">
              {workItems.length} work item{workItems.length !== 1 ? "s" : ""}
            </span>
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2.5 py-1 text-xs text-emerald-200">
              {completedCount} completed
            </span>
            <span className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-2.5 py-1 text-xs text-amber-200">
              {activeCount} active
            </span>
            {reports.length > 0 && (
              <span className="rounded-lg border border-rose-500/35 bg-rose-950/30 px-2.5 py-1 text-xs text-rose-200">
                {reports.length} mistake report{reports.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </section>

        {showWorkForm && canControlWork && (
          <form onSubmit={handleWorkSubmit} className="executive-card space-y-3 rounded-xl border border-violet-500/25 p-5">
            <h3 className="text-sm font-bold text-violet-200">Assign work to {accountant.fullName}</h3>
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
              <select
                value={workStatus}
                onChange={(e) => setWorkStatus(e.target.value as AccountantWorkStatus)}
                className={inputClass}
              >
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

        {showReportForm && canControlWork && (
          <form onSubmit={handleReportSubmit} className="executive-card space-y-3 rounded-xl border border-rose-500/30 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-rose-200">
              <AlertTriangle className="h-4 w-4" />
              Report mistake · {accountant.fullName}
            </h3>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Subject *</span>
              <input
                value={reportSubject}
                onChange={(e) => setReportSubject(e.target.value)}
                className={inputClass}
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">Details *</span>
              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className={textareaClass}
                required
              />
            </label>
            <button type="submit" className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500">
              Send report to leadership
            </button>
          </form>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="executive-card rounded-2xl border border-slate-800 p-6">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-300">
              <UserRound className="h-4 w-4 text-violet-400" />
              Accountant profile
            </h3>
            <dl className="space-y-3 text-sm">
              <Detail label="Full name" value={accountant.fullName} />
              {accountant.mobileNo && <Detail label="Mobile" value={accountant.mobileNo} />}
              {accountant.email && <Detail label="Email" value={accountant.email} />}
              {company && <Detail label="Organization" value={company} />}
              {accountant.notes && (
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Notes</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-slate-300">{accountant.notes}</dd>
                </div>
              )}
            </dl>
          </section>

          {employee ? (
            <section className="executive-card rounded-2xl border border-cyan-500/20 p-6">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-cyan-200">
                <Briefcase className="h-4 w-4" />
                Employee record
              </h3>
              <dl className="space-y-3 text-sm">
                <Detail label="Position" value={employee.position} />
                <Detail label="Category" value={formatStaffPositionCategory(employee.positionCategory)} />
                <Detail label="Worker type" value={formatEmployeeWorkerType(employee.isTemporary)} />
                {employee.employmentDuration && (
                  <Detail label="Duration" value={employee.employmentDuration} />
                )}
                {employee.portalEnabled && (
                  <Detail
                    label="Portal"
                    value={
                      getStaffJoinStatus(employee) === "approved"
                        ? `Approved · ${formatStaffJoinApproverLabel(employee)}`
                        : "Portal enabled · pending approval"
                    }
                  />
                )}
              </dl>
            </section>
          ) : (
            <section className="executive-card rounded-2xl border border-dashed border-slate-700 p-6">
              <p className="text-sm text-slate-500">No linked employee record for this accountant.</p>
            </section>
          )}
        </div>

        {employee?.duties && (
          <section className="executive-card rounded-2xl border border-slate-800 p-6">
            <h3 className="text-sm font-bold text-slate-300">Duties from CEO</h3>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{employee.duties}</p>
          </section>
        )}

        {employee?.assignedWork && (
          <section className="executive-card rounded-2xl border border-emerald-500/20 p-6">
            <h3 className="text-sm font-bold text-emerald-300">Assigned work from CEO</h3>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{employee.assignedWork}</p>
          </section>
        )}

        <section className="executive-card rounded-2xl border border-violet-500/20 p-6">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-violet-200">
            <ClipboardList className="h-4 w-4" />
            CMO work assignments
          </h3>
          {workItems.length === 0 ? (
            <p className="text-sm text-slate-500">No work assigned yet.</p>
          ) : (
            <ul className="space-y-3">
              {workItems.map((item) => (
                <li key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">{item.title}</p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        Updated {new Date(item.updatedAt).toLocaleString()}
                      </p>
                    </div>
                    {canControlWork ? (
                      <select
                        value={item.status}
                        onChange={(e) => {
                          updateAccountantWork(item.id, { status: e.target.value as AccountantWorkStatus });
                          onRefresh();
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
                          onRefresh();
                        }
                      }}
                      className="mt-3 text-xs text-rose-400 hover:text-rose-300"
                    >
                      Remove work
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="executive-card rounded-2xl border border-rose-500/20 p-6">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-rose-200">
            <AlertTriangle className="h-4 w-4" />
            Mistake reports
          </h3>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No mistake reports for this accountant.</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <li key={report.id} className="rounded-xl border border-rose-500/25 bg-rose-950/10 p-4">
                  <p className="text-[10px] text-slate-500">{new Date(report.createdAt).toLocaleString()} · CMO</p>
                  <p className="mt-1 font-semibold text-white">{report.subject}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">{report.details}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-slate-200">{value}</dd>
    </div>
  );
}
