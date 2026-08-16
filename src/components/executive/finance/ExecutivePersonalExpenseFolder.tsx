"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  MessageSquare,
  Receipt,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  FINANCE_SYNC_EVENT,
  formatAmountForCurrencyKey,
  formatExpensePaymentMethod,
  formatExpenseRecipientType,
  formatFinanceDate,
  getExpenseTypeLabel,
  getPersonalExpensesForRole,
  type PersonalExpenseRecord,
} from "@/lib/executive-finance";
import {
  canAccessExecutiveCmoExpenseReport,
  getInquiriesForRecord,
  getPersonalExpenseFolderTitle,
  PERSONAL_EXPENSE_SYNC_EVENT,
  submitPersonalExpenseInquiry,
} from "@/lib/executive-personal-expenses";
import { ExecutiveCmoExpenseReportEntry } from "@/components/executive/finance/ExecutiveCmoExpenseReportEntry";
import { ExecutiveCmoExpenseReportFolder } from "@/components/executive/finance/ExecutiveCmoExpenseReportFolder";

interface ExecutivePersonalExpenseFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

export function ExecutivePersonalExpenseFolder({
  currentRole,
  onBack,
}: ExecutivePersonalExpenseFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const title = getPersonalExpenseFolderTitle(currentRole);
  const isCmo = currentRole === "cmo";
  const [records, setRecords] = useState<PersonalExpenseRecord[]>(() =>
    getPersonalExpensesForRole(currentRole),
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showCmoReport, setShowCmoReport] = useState(false);

  const refresh = useCallback(() => {
    setRecords(getPersonalExpensesForRole(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener(PERSONAL_EXPENSE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const selectedRecord = useMemo(
    () => records.find((record) => record.id === expandedId) ?? null,
    [records, expandedId],
  );

  const toggleRecord = (recordId: string) => {
    setExpandedId((prev) => (prev === recordId ? null : recordId));
    setMessageDraft("");
    setStatusMessage(null);
  };

  const handleSubmitInquiry = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedRecord || isCmo) return;
    const inquiry = submitPersonalExpenseInquiry(selectedRecord, currentRole, messageDraft);
    if (!inquiry) return;
    setMessageDraft("");
    setStatusMessage("Your message was sent to CMO and logged in Personal Expenses Details.");
  };

  if (showCmoReport && canAccessExecutiveCmoExpenseReport(currentRole)) {
    return (
      <ExecutiveCmoExpenseReportFolder
        currentRole={currentRole}
        onBack={() => setShowCmoReport(false)}
      />
    );
  }

  const textareaClass =
    "executive-input resize-y min-h-[72px] focus:border-amber-500";

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="executive-header sticky top-0 z-50 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-6 py-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-lg font-bold text-slate-100">
              <Receipt className="h-5 w-5 text-amber-400" />
              {title}
            </h1>
            <p className="text-xs text-slate-500">
              {isCmo
                ? "Review expenses recorded in your name · edit in Personal Expenses Details"
                : `Full explanation of expenses recorded for ${profiles[currentRole].name}`}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-6 py-6">
        <div className="executive-card rounded-2xl border border-amber-500/20 p-4 text-sm text-slate-300">
          {isCmo ? (
            <p>
              These are personal expenses recorded under your name. Read every detail here. To change
              anything, open <strong className="text-rose-200">Personal Expenses Details</strong> on your
              dashboard — that is where you edit and resolve all expense requests. Open{" "}
              <strong className="text-indigo-200">CMO Report about Expenses</strong> below for your
              individual final report.
            </p>
          ) : (
            <p>
              CMO records expenses against your name inside Finance & Profit. Open any item below for the
              full breakdown. If you have a doubt, send a message to CMO — it appears in{" "}
              <strong className="text-rose-200">Personal Expenses Details</strong> for CMO to handle (CEO
              is notified and can watch). Open{" "}
              <strong className="text-indigo-200">CMO Report about Expenses</strong> below for your
              individual final report.
            </p>
          )}
        </div>

        {canAccessExecutiveCmoExpenseReport(currentRole) && (
          <ExecutiveCmoExpenseReportEntry
            currentRole={currentRole}
            onOpen={() => setShowCmoReport(true)}
          />
        )}

        {records.length === 0 ? (
          <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-10 text-center">
            <p className="text-slate-400">No personal expenses recorded yet.</p>
          </div>
        ) : (
          records.map((record) => {
            const open = expandedId === record.id;
            const inquiries = getInquiriesForRecord(record.id);

            return (
              <article key={record.id} className="executive-card overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => toggleRecord(record.id)}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left"
                >
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-amber-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-100">{getExpenseTypeLabel(record.expenseItem)}</p>
                    <p className="text-xs text-slate-500">
                      {record.projectName} · {formatFinanceDate(record.paymentDate)}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-amber-200">
                    {formatAmountForCurrencyKey(record.expenseItem.amount, record.currencyKey)}
                  </p>
                </button>

                {open && (
                  <div className="space-y-4 border-t border-slate-800 px-5 py-4">
                    <ExpenseDetailGrid record={record} />

                    {inquiries.length > 0 && (
                      <div className="rounded-xl border border-sky-500/20 bg-sky-950/20 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-sky-300">Your messages</p>
                        <ul className="mt-2 space-y-2">
                          {inquiries.map((inquiry) => (
                            <li key={inquiry.id} className="executive-panel-muted rounded-lg px-3 py-2 text-sm">
                              <p className="text-slate-200">{inquiry.message}</p>
                              <p className="mt-1 text-[10px] text-slate-500">
                                {formatFinanceDate(inquiry.createdAt)} · {inquiry.status}
                                {inquiry.cmoReply ? ` · CMO: ${inquiry.cmoReply}` : ""}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {statusMessage && selectedRecord?.id === record.id && (
                      <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">
                        {statusMessage}
                      </p>
                    )}

                    {!isCmo && (
                      <form onSubmit={handleSubmitInquiry} className="executive-panel-muted rounded-xl p-4">
                        <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                          <MessageSquare className="h-4 w-4 text-sky-400" />
                          Message CMO about this expense
                        </label>
                        <p className="mt-1 text-xs text-slate-500">
                          Your doubt is sent to CMO in Personal Expenses Details. CEO is notified to watch.
                        </p>
                        <textarea
                          value={messageDraft}
                          onChange={(e) => setMessageDraft(e.target.value)}
                          placeholder="Describe your doubt or question..."
                          className={`${textareaClass} mt-3`}
                          rows={3}
                          required
                        />
                        <button
                          type="submit"
                          className="mt-3 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-sky-500"
                        >
                          Send to CMO
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

function ExpenseDetailGrid({ record }: { record: PersonalExpenseRecord }) {
  const item = record.expenseItem;
  const rows = [
    { label: "Project", value: record.projectName },
    { label: "Expense type", value: getExpenseTypeLabel(item) },
    { label: "Amount", value: formatAmountForCurrencyKey(item.amount, record.currencyKey) },
    { label: "Payee", value: item.paidToName },
    { label: "Category", value: item.recipientType ? formatExpenseRecipientType(item.recipientType) : undefined },
    { label: "Mobile", value: item.mobileNo },
    { label: "Bank details", value: item.bankDetails },
    { label: "Transaction ID", value: item.transactionId },
    { label: "Payment date", value: formatFinanceDate(record.paymentDate) },
    { label: "Payment mode", value: item.paymentMethod ? formatExpensePaymentMethod(item.paymentMethod) : undefined },
    { label: "Activity details", value: item.activityDetails },
    { label: "Currency", value: record.currencyLabel },
  ].filter((row) => row.value);

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label} className="executive-panel-muted rounded-lg px-3 py-2">
          <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{row.label}</dt>
          <dd className="mt-1 text-sm text-slate-200">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
