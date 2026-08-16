"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Eye, FolderOpen, Save, XCircle } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_RECIPIENT_TYPES,
  EXPENSE_TYPE_SUGGESTIONS,
  FINANCE_SYNC_EVENT,
  findPersonalExpenseRecord,
  formatAmountForCurrencyKey,
  formatExpensePaymentMethod,
  formatExpenseRecipientType,
  getExpenseTypeLabel,
  type ExpenseLineInput,
  type ExpensePaymentMethod,
  type ExpenseRecipientType,
  type PersonalExpenseRecord,
} from "@/lib/executive-finance";
import {
  applyPersonalExpenseDirectEdit,
  applyPersonalExpenseEditRequest,
  getOpenInquiries,
  getPendingEditRequests,
  isPersonalExpenseDetailsEditor,
  PERSONAL_EXPENSE_SYNC_EVENT,
  rejectPersonalExpenseEditRequest,
  rejectPersonalExpenseInquiry,
  resolvePersonalExpenseInquiry,
  type PersonalExpenseEditRequest,
  type PersonalExpenseInquiry,
} from "@/lib/executive-personal-expenses";
import { ExecutiveEditedExpensesReportEntry } from "@/components/executive/finance/ExecutiveEditedExpensesReportEntry";
import { ExecutiveEditedExpensesReportFolder } from "@/components/executive/finance/ExecutiveEditedExpensesReportFolder";

interface ExecutivePersonalExpenseDetailsFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

interface ExpenseFormState {
  expenseType: string;
  amount: string;
  paidToName: string;
  recipientType: ExpenseRecipientType | "";
  mobileNo: string;
  bankDetails: string;
  transactionId: string;
  paidAt: string;
  paymentMethod: ExpensePaymentMethod | "";
  activityDetails: string;
}

const inputClass =
  "executive-input focus:border-red-500";
const textareaClass = `${inputClass} resize-y min-h-[72px]`;

function toDateInputValueFromTimestamp(timestamp?: number): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function inputToForm(input: ExpenseLineInput): ExpenseFormState {
  return {
    expenseType: input.expenseType,
    amount: String(input.amount),
    paidToName: input.paidToName ?? "",
    recipientType: input.recipientType ?? "",
    mobileNo: input.mobileNo ?? "",
    bankDetails: input.bankDetails ?? "",
    transactionId: input.transactionId ?? "",
    paidAt: toDateInputValueFromTimestamp(input.paidAt),
    paymentMethod: input.paymentMethod ?? "",
    activityDetails: input.activityDetails ?? "",
  };
}

function formToInput(form: ExpenseFormState): ExpenseLineInput {
  const paidAt = form.paidAt ? new Date(form.paidAt).getTime() : undefined;
  return {
    expenseType: form.expenseType.trim(),
    amount: Number(form.amount) || 0,
    paidToName: form.paidToName.trim() || undefined,
    recipientType: form.recipientType,
    mobileNo: form.mobileNo.trim() || undefined,
    bankDetails: form.bankDetails.trim() || undefined,
    transactionId: form.transactionId.trim() || undefined,
    paidAt: Number.isNaN(paidAt) ? undefined : paidAt,
    paymentMethod: form.paymentMethod,
    activityDetails: form.activityDetails.trim() || undefined,
  };
}

export function ExecutivePersonalExpenseDetailsFolder({
  currentRole,
  onBack,
}: ExecutivePersonalExpenseDetailsFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const canEdit = isPersonalExpenseDetailsEditor(currentRole);
  const [inquiries, setInquiries] = useState<PersonalExpenseInquiry[]>(() => getOpenInquiries());
  const [editRequests, setEditRequests] = useState<PersonalExpenseEditRequest[]>(() =>
    getPendingEditRequests(),
  );
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [rejectionDrafts, setRejectionDrafts] = useState<Record<string, string>>({});
  const [editForms, setEditForms] = useState<Record<string, ExpenseFormState>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showEditedExpenses, setShowEditedExpenses] = useState(false);

  const refresh = useCallback(() => {
    setInquiries(getOpenInquiries());
    setEditRequests(getPendingEditRequests());
  }, []);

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

  const handleResolveInquiry = (inquiryId: string) => {
    if (!canEdit) return;
    const reply = replyDrafts[inquiryId] ?? "";
    resolvePersonalExpenseInquiry(inquiryId, reply, "cmo");
    setReplyDrafts((prev) => ({ ...prev, [inquiryId]: "" }));
    setStatusMessage("Inquiry resolved. CEO and the executive were notified.");
    refresh();
  };

  const handleRejectInquiry = (inquiryId: string) => {
    if (!canEdit) return;
    const reply = replyDrafts[inquiryId] ?? "";
    rejectPersonalExpenseInquiry(inquiryId, reply, "cmo");
    setReplyDrafts((prev) => ({ ...prev, [inquiryId]: "" }));
    setStatusMessage("Inquiry rejected. CEO and the executive were notified.");
    refresh();
  };

  const handleApplyEdit = (event: FormEvent, request: PersonalExpenseEditRequest) => {
    event.preventDefault();
    if (!canEdit) return;
    const form = editForms[request.id];
    if (!form) return;
    const input = formToInput(form);
    if (!input.expenseType || input.amount < 0) return;
    applyPersonalExpenseEditRequest(request.id, input, "cmo");
    setStatusMessage("Expense updated. CEO, executives, and CMO were notified.");
    refresh();
  };

  const handleRejectEdit = (request: PersonalExpenseEditRequest) => {
    if (!canEdit) return;
    const note = rejectionDrafts[request.id] ?? "";
    rejectPersonalExpenseEditRequest(request.id, note, "cmo");
    setRejectionDrafts((prev) => ({ ...prev, [request.id]: "" }));
    setStatusMessage("Edit request rejected. CEO and the executive were notified.");
    refresh();
  };

  const handleDirectEdit = (event: FormEvent, recordId: string) => {
    event.preventDefault();
    if (!canEdit) return;
    const record = findPersonalExpenseRecord(recordId);
    const form = editForms[`direct:${recordId}`];
    if (!record || !form) return;
    const input = formToInput(form);
    if (!input.expenseType || input.amount < 0) return;
    applyPersonalExpenseDirectEdit(record, input, "cmo");
    setStatusMessage("Expense updated. CEO was notified.");
    refresh();
  };

  if (showEditedExpenses) {
    return (
      <ExecutiveEditedExpensesReportFolder
        currentRole={currentRole}
        onBack={() => setShowEditedExpenses(false)}
      />
    );
  }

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
              <FolderOpen className="h-5 w-5 text-rose-400" />
              Personal Expenses Details
            </h1>
            <p className="text-xs text-slate-500">
              {canEdit
                ? "CMO workspace · resolve doubts and edit every expense field here"
                : "CEO watch-only · CMO handles all expense requests and edits"}
            </p>
          </div>
          {!canEdit && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-600 bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-300">
              <Eye className="h-3 w-3" />
              WATCH ONLY
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
        {statusMessage && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
            {statusMessage}
          </p>
        )}

        <ExecutiveEditedExpensesReportEntry
          currentRole={currentRole}
          onOpen={() => setShowEditedExpenses(true)}
        />

        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-sky-300">Doubt messages</h2>
          {inquiries.length === 0 ? (
            <p className="executive-card rounded-xl border border-dashed border-slate-700 p-6 text-sm text-slate-500">
              No open doubt messages.
            </p>
          ) : (
            inquiries.map((inquiry) => {
              const record = findPersonalExpenseRecord(inquiry.recordId);
              const directKey = `direct:${inquiry.recordId}`;
              const directForm =
                editForms[directKey] ??
                (record ? inputToForm({
                    expenseType: record.expenseItem.expenseType,
                    amount: record.expenseItem.amount,
                    paidToName: record.expenseItem.paidToName,
                    recipientType: record.expenseItem.recipientType ?? "",
                    mobileNo: record.expenseItem.mobileNo,
                    bankDetails: record.expenseItem.bankDetails,
                    transactionId: record.expenseItem.transactionId,
                    paidAt: record.expenseItem.paidAt,
                    paymentMethod: record.expenseItem.paymentMethod ?? "",
                    activityDetails: record.expenseItem.activityDetails,
                  }) : null);

              return (
                <article key={inquiry.id} className="executive-card space-y-4 rounded-2xl border border-sky-500/20 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-100">{inquiry.expenseLabel}</p>
                      <p className="text-xs text-slate-500">
                        {inquiry.projectName} · {profiles[inquiry.actorRole].name} ·{" "}
                        {formatAmountForCurrencyKey(inquiry.amount, inquiry.currencyKey)}
                      </p>
                    </div>
                    <span className="rounded-full border border-sky-500/30 bg-sky-950/40 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                      OPEN
                    </span>
                  </div>

                  <div className="executive-panel-muted rounded-lg px-4 py-3 text-sm text-slate-200">
                    <p className="text-[10px] font-bold uppercase text-slate-500">Message to CMO</p>
                    <p className="mt-1">{inquiry.message}</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                    {canEdit ? (
                      <>
                        <textarea
                          value={replyDrafts[inquiry.id] ?? ""}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [inquiry.id]: e.target.value }))
                          }
                          placeholder="CMO reply or rejection reason"
                          className={textareaClass}
                          rows={2}
                        />
                        <div className="flex h-fit flex-col gap-2 sm:min-w-[9rem]">
                          <button
                            type="button"
                            onClick={() => handleResolveInquiry(inquiry.id)}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-sky-500"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectInquiry(inquiry.id)}
                            className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500 sm:col-span-2">
                        Waiting for CMO to resolve this request.
                      </p>
                    )}
                  </div>

                  {record && !canEdit && <ExpenseReadOnly record={record} />}

                  {record && directForm && canEdit && (
                    <form
                      onSubmit={(event) => handleDirectEdit(event, inquiry.recordId)}
                      className="space-y-3 rounded-xl border border-rose-500/20 bg-rose-950/10 p-4"
                    >
                      <p className="text-sm font-semibold text-rose-200">Edit expense (CMO)</p>
                      <ExpenseEditFields
                        form={directForm}
                        onChange={(form) => setEditForms((prev) => ({ ...prev, [directKey]: form }))}
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-rose-500"
                      >
                        <Save className="h-4 w-4" />
                        Apply changes & notify all
                      </button>
                    </form>
                  )}
                </article>
              );
            })
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-amber-300">Pending expense updates</h2>
          {editRequests.length === 0 ? (
            <p className="executive-card rounded-xl border border-dashed border-slate-700 p-6 text-sm text-slate-500">
              No pending expense updates.
            </p>
          ) : (
            editRequests.map((request) => {
              const form =
                editForms[request.id] ?? inputToForm(request.proposedExpense);

              return (
                <article key={request.id} className="executive-card space-y-4 rounded-2xl border border-amber-500/20 p-5">
                  <div>
                    <p className="font-semibold text-slate-100">{request.expenseLabel}</p>
                    <p className="text-xs text-slate-500">
                      {request.projectName} · {profiles[request.ownerRole].name} ·{" "}
                      {formatAmountForCurrencyKey(request.amount, request.currencyKey)}
                    </p>
                    {request.requestNote && (
                      <p className="mt-2 text-sm text-orange-300">CMO note: {request.requestNote}</p>
                    )}
                  </div>

                  {canEdit ? (
                    <form onSubmit={(event) => handleApplyEdit(event, request)} className="space-y-3">
                      <ExpenseEditFields
                        form={form}
                        onChange={(next) => setEditForms((prev) => ({ ...prev, [request.id]: next }))}
                      />
                      <Field label="Rejection reason (if rejecting)">
                        <textarea
                          value={rejectionDrafts[request.id] ?? ""}
                          onChange={(e) =>
                            setRejectionDrafts((prev) => ({ ...prev, [request.id]: e.target.value }))
                          }
                          placeholder="Optional reason sent to the executive when you reject"
                          className={textareaClass}
                          rows={2}
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-amber-950/200"
                        >
                          <Save className="h-4 w-4" />
                          Apply update & notify all
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectEdit(request)}
                          className="inline-flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/60"
                        >
                          <XCircle className="h-4 w-4" />
                          Reject request
                        </button>
                      </div>
                    </form>
                  ) : (
                    <ExpenseInputReadOnly form={form} />
                  )}
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}

function ExpenseEditFields({
  form,
  onChange,
}: {
  form: ExpenseFormState;
  onChange: (form: ExpenseFormState) => void;
}) {
  const update = (patch: Partial<ExpenseFormState>) => onChange({ ...form, ...patch });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Field label="Expense type" required>
        <input
          list="details-expense-types"
          value={form.expenseType}
          onChange={(e) => update({ expenseType: e.target.value })}
          className={inputClass}
          required
        />
        <datalist id="details-expense-types">
          {EXPENSE_TYPE_SUGGESTIONS.map((type) => (
            <option key={type} value={type} />
          ))}
        </datalist>
      </Field>
      <Field label="Amount" required>
        <input
          type="number"
          min={0}
          step="0.01"
          value={form.amount}
          onChange={(e) => update({ amount: e.target.value })}
          className={inputClass}
          required
        />
      </Field>
      <Field label="Payee name">
        <input value={form.paidToName} onChange={(e) => update({ paidToName: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Category">
        <select
          value={form.recipientType}
          onChange={(e) => update({ recipientType: e.target.value as ExpenseRecipientType | "" })}
          className={inputClass}
        >
          <option value="">Select</option>
          {EXPENSE_RECIPIENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {formatExpenseRecipientType(type)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Mobile">
        <input value={form.mobileNo} onChange={(e) => update({ mobileNo: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Bank details">
        <input value={form.bankDetails} onChange={(e) => update({ bankDetails: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Transaction ID">
        <input value={form.transactionId} onChange={(e) => update({ transactionId: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Payment date">
        <input type="date" value={form.paidAt} onChange={(e) => update({ paidAt: e.target.value })} className={inputClass} />
      </Field>
      <Field label="Payment mode">
        <select
          value={form.paymentMethod}
          onChange={(e) => update({ paymentMethod: e.target.value as ExpensePaymentMethod | "" })}
          className={inputClass}
        >
          <option value="">Select</option>
          {EXPENSE_PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {formatExpensePaymentMethod(method)}
            </option>
          ))}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Activity details">
          <textarea
            value={form.activityDetails}
            onChange={(e) => update({ activityDetails: e.target.value })}
            className={textareaClass}
            rows={2}
          />
        </Field>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {required ? " *" : ""}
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

function ExpenseInputReadOnly({ form }: { form: ExpenseFormState }) {
  const rows = [
    { label: "Type", value: form.expenseType },
    { label: "Amount", value: form.amount },
    { label: "Payee", value: form.paidToName },
    { label: "Category", value: form.recipientType ? formatExpenseRecipientType(form.recipientType) : undefined },
    { label: "Activity", value: form.activityDetails },
  ].filter((row) => row.value);

  return (
    <div className="executive-panel-muted rounded-xl p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Proposed changes (CMO to apply)</p>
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
