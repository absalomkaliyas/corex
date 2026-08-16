"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, FileText, FolderOpen } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { EXECUTIVE_ROLE_IDS } from "@/lib/executive-profiles";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  FINANCE_SYNC_EVENT,
  findPersonalExpenseRecord,
  formatAmountForCurrencyKey,
  formatExpensePaymentMethod,
  formatExpenseRecipientType,
  formatFinanceDate,
  getExpenseTypeLabel,
  type PersonalExpenseRecord,
} from "@/lib/executive-finance";
import {
  buildPersonalExpenseReport,
  FINANCIAL_YEAR_START_MONTH,
  getAllCmoChangeLogs,
  getCmoChangeLogsForPeriod,
  getCurrentFinancialYearStart,
  getFinancialYearOptions,
  getFinancialYearRange,
  isPersonalExpenseDetailsEditor,
  PERSONAL_EXPENSE_SYNC_EVENT,
  type PersonalExpenseChangeLog,
  type PersonalExpenseReportPeriod,
  type PersonalExpenseReportScope,
} from "@/lib/executive-personal-expenses";
import { downloadPersonalExpenseReportPdf } from "@/lib/personal-expense-pdf";

interface ExecutiveEditedExpensesReportFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

const inputClass =
  "executive-input focus:border-purple-500";

function toDateInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function toMonthInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}`;
}

function buildReportAnchor(
  periodKind: PersonalExpenseReportPeriod,
  dailyDate: string,
  monthValue: string,
  fyStartYear: number,
): Date {
  if (periodKind === "daily") {
    const parsed = new Date(dailyDate);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  if (periodKind === "monthly") {
    const [year, month] = monthValue.split("-").map(Number);
    if (year && month) return new Date(year, month - 1, 1);
    return new Date();
  }
  return new Date(fyStartYear, FINANCIAL_YEAR_START_MONTH, 1);
}

export function ExecutiveEditedExpensesReportFolder({
  currentRole,
  onBack,
}: ExecutiveEditedExpensesReportFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const canEdit = isPersonalExpenseDetailsEditor(currentRole);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [periodKind, setPeriodKind] = useState<PersonalExpenseReportPeriod>("monthly");
  const [dailyDate, setDailyDate] = useState(() => toDateInputValue(new Date()));
  const [monthValue, setMonthValue] = useState(() => toMonthInputValue(new Date()));
  const [fyStartYear, setFyStartYear] = useState(() => getCurrentFinancialYearStart());
  const [reportScope, setReportScope] = useState<"all" | "individual">("all");
  const [individualRole, setIndividualRole] = useState<ExecutiveRoleId>("ceo");
  const [showPdfConfirm, setShowPdfConfirm] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [editedExpenses, setEditedExpenses] = useState<PersonalExpenseChangeLog[]>(() =>
    getAllCmoChangeLogs(),
  );

  const effectiveScope: PersonalExpenseReportScope =
    reportScope === "all" ? "all" : individualRole;

  const reportAnchor = useMemo(
    () => buildReportAnchor(periodKind, dailyDate, monthValue, fyStartYear),
    [periodKind, dailyDate, monthValue, fyStartYear],
  );

  const reportPreview = useMemo(
    () =>
      buildPersonalExpenseReport({
        periodKind,
        anchor: reportAnchor,
        scope: effectiveScope,
      }),
    [periodKind, reportAnchor, effectiveScope],
  );

  const [changeLogs, setChangeLogs] = useState(() =>
    getCmoChangeLogsForPeriod("monthly", new Date(), "all"),
  );

  const refresh = useCallback(() => {
    setEditedExpenses(getAllCmoChangeLogs());
    setChangeLogs(getCmoChangeLogsForPeriod(periodKind, reportAnchor, effectiveScope));
  }, [periodKind, reportAnchor, effectiveScope]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  useEffect(() => {
    setChangeLogs(getCmoChangeLogsForPeriod(periodKind, reportAnchor, effectiveScope));
  }, [periodKind, reportAnchor, effectiveScope]);

  const handleConfirmPdf = async () => {
    setPdfLoading(true);
    try {
      await downloadPersonalExpenseReportPdf(reportPreview);
      setStatusMessage("PDF report downloaded successfully.");
      setShowPdfConfirm(false);
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="executive-header sticky top-0 z-50 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-100">
              <FolderOpen className="h-5 w-5 text-purple-400" />
              Edited Expenses
            </h1>
            <p className="text-xs text-slate-500">
              All CMO-applied changes · personal expense report · daily, monthly, or financial year
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {statusMessage && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
            {statusMessage}
          </p>
        )}

        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-purple-300">All edited expenses</h2>
          {editedExpenses.length === 0 ? (
            <p className="executive-card rounded-xl border border-dashed border-slate-700 p-6 text-sm text-slate-500">
              No edited expenses yet. Apply an update in Personal Expenses Details to see it here.
            </p>
          ) : (
            <ul className="space-y-3">
              {editedExpenses.map((log) => {
                const record = findPersonalExpenseRecord(log.recordId);
                return (
                  <li
                    key={log.id}
                    className="executive-card space-y-3 rounded-2xl border border-purple-500/20 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-100">{log.expenseLabel}</p>
                        <p className="text-xs text-slate-500">
                          {profiles[log.ownerRole].name} · {log.projectName} · edited{" "}
                          {formatFinanceDate(log.changedAt)}
                        </p>
                      </div>
                      <p className="text-sm font-bold text-purple-200">
                        {formatAmountForCurrencyKey(log.previousAmount, log.currencyKey)} →{" "}
                        {formatAmountForCurrencyKey(log.newAmount, log.currencyKey)}
                      </p>
                    </div>
                    {log.note && <p className="text-xs text-slate-400">Note: {log.note}</p>}
                    {record ? (
                      <ExpenseReadOnly record={record} />
                    ) : (
                      <p className="text-xs text-slate-500">Current expense record is no longer available.</p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="executive-card space-y-4 rounded-2xl border border-purple-500/25 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-purple-300">
                <FileText className="h-4 w-4" />
                Expense Report
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                CMO expense changes · daily, monthly, or financial year · individual or common report
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowPdfConfirm(true)}
                disabled={reportPreview.totalChanges === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-purple-500/40 bg-purple-950/40 px-3 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-950/60 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "daily", label: "Daily" },
                { id: "monthly", label: "Monthly" },
                { id: "yearly", label: "Financial year" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setPeriodKind(option.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  periodKind === option.id
                    ? "bg-purple-600 text-white"
                    : "border border-slate-700 bg-slate-900 text-slate-400 hover:border-purple-500/40 hover:text-purple-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {periodKind === "daily" && (
              <Field label="Day">
                <input
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}
            {periodKind === "monthly" && (
              <Field label="Month">
                <input
                  type="month"
                  value={monthValue}
                  onChange={(e) => setMonthValue(e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}
            {periodKind === "yearly" && (
              <Field label="Financial year">
                <select
                  value={fyStartYear}
                  onChange={(e) => setFyStartYear(Number(e.target.value))}
                  className={inputClass}
                >
                  {getFinancialYearOptions().map((year) => {
                    const fy = getFinancialYearRange(year);
                    return (
                      <option key={year} value={year}>
                        {fy.label} ({fy.rangeLabel})
                      </option>
                    );
                  })}
                </select>
              </Field>
            )}
            <Field label="Report scope">
              <select
                value={reportScope}
                onChange={(e) => setReportScope(e.target.value as "all" | "individual")}
                className={inputClass}
              >
                <option value="all">Common (everyone)</option>
                <option value="individual">Individual executive</option>
              </select>
            </Field>
            {reportScope === "individual" && (
              <Field label="Executive">
                <select
                  value={individualRole}
                  onChange={(e) => setIndividualRole(e.target.value as ExecutiveRoleId)}
                  className={inputClass}
                >
                  {EXECUTIVE_ROLE_IDS.map((role) => (
                    <option key={role} value={role}>
                      {profiles[role].name} ({profiles[role].label})
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>

          <div className="executive-panel-muted rounded-xl p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Report preview</p>
            <p className="mt-1 text-sm text-slate-100">{reportPreview.reportTitle}</p>
            <p className="text-xs text-slate-500">
              {reportPreview.periodLabel} · {reportPreview.periodRangeLabel}
            </p>
            <p className="text-xs text-slate-500">
              {reportPreview.scopeLabel} · {reportPreview.totalChanges} change
              {reportPreview.totalChanges !== 1 ? "s" : ""}
            </p>
          </div>

          {changeLogs.length === 0 ? (
            <p className="text-sm text-slate-500">
              No CMO changes for {reportPreview.periodRangeLabel} in this scope.
            </p>
          ) : (
            <ul className="space-y-3">
              {changeLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-purple-500/15 bg-purple-950/10 px-4 py-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-purple-800">{log.expenseLabel}</p>
                      <p className="text-xs text-slate-500">
                        {profiles[log.ownerRole].name} · {log.projectName} ·{" "}
                        {formatFinanceDate(log.changedAt)}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-slate-100">
                      {formatAmountForCurrencyKey(log.previousAmount, log.currencyKey)} →{" "}
                      {formatAmountForCurrencyKey(log.newAmount, log.currencyKey)}
                    </p>
                  </div>
                  {log.note && <p className="mt-2 text-xs text-slate-400">Note: {log.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      {showPdfConfirm && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-purple-500/30 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-100">Generate PDF report?</h3>
            <p className="mt-2 text-sm text-slate-400">
              Please confirm before creating the personal expense report PDF.
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-800 pb-2">
                <dt className="text-slate-500">Report</dt>
                <dd className="text-right font-medium text-white">{reportPreview.reportTitle}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-800 pb-2">
                <dt className="text-slate-500">Period</dt>
                <dd className="text-right text-white">
                  {reportPreview.periodLabel}
                  <span className="block text-xs text-slate-500">{reportPreview.periodRangeLabel}</span>
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-800 pb-2">
                <dt className="text-slate-500">Scope</dt>
                <dd className="text-right text-white">{reportPreview.scopeLabel}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">CMO changes</dt>
                <dd className="text-right font-medium text-purple-200">{reportPreview.totalChanges}</dd>
              </div>
            </dl>
            {reportPreview.totalChanges === 0 && (
              <p className="mt-3 text-xs text-amber-300">No changes to include in this report.</p>
            )}
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setShowPdfConfirm(false)}
                className="flex-1 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPdf}
                disabled={pdfLoading || reportPreview.totalChanges === 0}
                className="flex-1 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-purple-500 disabled:opacity-50"
              >
                {pdfLoading ? "Generating..." : "Yes, download PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function ExpenseReadOnly({ record }: { record: PersonalExpenseRecord }) {
  const item = record.expenseItem;
  const rows = [
    { label: "Type", value: getExpenseTypeLabel(item) },
    { label: "Amount", value: formatAmountForCurrencyKey(item.amount, record.currencyKey) },
    { label: "Payee", value: item.paidToName },
    { label: "Category", value: item.recipientType ? formatExpenseRecipientType(item.recipientType) : undefined },
    { label: "Payment mode", value: item.paymentMethod ? formatExpensePaymentMethod(item.paymentMethod) : undefined },
    { label: "Activity", value: item.activityDetails },
  ].filter((row) => row.value);

  return (
    <div className="executive-panel-muted rounded-xl p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Current expense record</p>
      <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-[10px] text-slate-500">{row.label}</dt>
            <dd className="text-sm text-slate-200">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
