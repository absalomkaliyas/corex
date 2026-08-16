"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Plus, Save, Trash2 } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { ADMIN_SYNC_EVENT } from "@/lib/executive-admin";
import { getExecutiveProfile } from "@/lib/executive-profiles";
import { getCompanySealSrc } from "@/lib/company-branding";
import { CompanyDocumentBrandingHeader } from "@/components/executive/CompanyDocumentBrandingHeader";
import {
  QUOTATION_DELIVERABLES,
  QUOTATION_SERVICES,
  QUOTATIONS_SYNC_EVENT,
  computeLineAmount,
  computeTotals,
  createQuotationFromTask,
  formatRupee,
  getQuotationByTaskId,
  getQuotationStatusColor,
  getQuotationStatusLabel,
  saveQuotation,
  type ExecutiveQuotation,
  type PaymentMilestone,
  type QuotationLineItem,
  type QuotationScopeItem,
} from "@/lib/executive-quotations";
import type { ExecutiveTask } from "@/lib/executive-tasks";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
import { resolveOrganizationCompanyProfile } from "@/lib/organization-company-profile";

interface CmoQuotationPanelProps {
  task: ExecutiveTask;
  currentRole: ExecutiveRoleId;
  previewMode?: boolean;
  defaultExpanded?: boolean;
  embeddedInFolder?: boolean;
  onQuotationChange?: (quotation: ExecutiveQuotation) => void;
}

export function CmoQuotationPanel({
  task,
  currentRole,
  previewMode = false,
  defaultExpanded = false,
  embeddedInFolder = false,
  onQuotationChange,
}: CmoQuotationPanelProps) {
  const { organization, refresh: refreshOrganization } = useActiveCeoOrganization();
  const companyProfile = useMemo(
    () => resolveOrganizationCompanyProfile(organization),
    [organization],
  );

  useEffect(() => {
    const onBrandingSync = () => refreshOrganization();
    window.addEventListener(ADMIN_SYNC_EVENT, onBrandingSync);
    window.addEventListener("storage", onBrandingSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onBrandingSync);
      window.removeEventListener("storage", onBrandingSync);
    };
  }, [refreshOrganization]);

  const isCto = currentRole === "cto" && !previewMode;
  const [quotation, setQuotation] = useState<ExecutiveQuotation | null>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const canEdit =
    isCto &&
    task.status !== "REJECTED" &&
    (quotation?.status === "DRAFT" || quotation?.status === "REJECTED" || !quotation);

  const refresh = useCallback(() => {
    const latest = getQuotationByTaskId(task.id);
    setQuotation(latest);
    if (latest) onQuotationChange?.(latest);
  }, [task.id, onQuotationChange]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  useEffect(() => {
    if (defaultExpanded) setExpanded(true);
  }, [defaultExpanded]);

  const ensureQuotation = () => {
    const existing = getQuotationByTaskId(task.id);
    if (existing) {
      setQuotation(existing);
      return existing;
    }
    const created = createQuotationFromTask(task, getExecutiveProfile("cto").name);
    setQuotation(created);
    return created;
  };

  const handleOpen = () => {
    ensureQuotation();
    setExpanded(true);
  };

  const updateField = <K extends keyof ExecutiveQuotation>(key: K, value: ExecutiveQuotation[K]) => {
    if (!quotation || !canEdit) return;
    setQuotation({ ...quotation, [key]: value });
  };

  const updateLineItem = (id: string, patch: Partial<QuotationLineItem>) => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      lineItems: quotation.lineItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const addLineItem = () => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      lineItems: [
        ...quotation.lineItems,
        { id: `L-${Date.now()}`, description: "", quantity: 1, unitPrice: 0 },
      ],
    });
  };

  const removeLineItem = (id: string) => {
    if (!quotation || !canEdit || quotation.lineItems.length <= 1) return;
    setQuotation({
      ...quotation,
      lineItems: quotation.lineItems.filter((item) => item.id !== id),
    });
  };

  const updateMilestone = (id: string, patch: Partial<PaymentMilestone>) => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      paymentSchedule: quotation.paymentSchedule.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    });
  };

  const addMilestone = () => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      paymentSchedule: [
        ...quotation.paymentSchedule,
        {
          id: `M-${Date.now()}`,
          milestone: "",
          percentage: 0,
          amount: 0,
        },
      ],
    });
  };

  const removeMilestone = (id: string) => {
    if (!quotation || !canEdit || quotation.paymentSchedule.length <= 1) return;
    setQuotation({
      ...quotation,
      paymentSchedule: quotation.paymentSchedule.filter((m) => m.id !== id),
    });
  };

  const updateScopeItem = (id: string, patch: Partial<QuotationScopeItem>) => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      scopeOfWorkItems: quotation.scopeOfWorkItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  };

  const addScopeItem = () => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      scopeOfWorkItems: [
        ...quotation.scopeOfWorkItems,
        { id: `S-${Date.now()}`, description: "" },
      ],
    });
  };

  const removeScopeItem = (id: string) => {
    if (!quotation || !canEdit) return;
    setQuotation({
      ...quotation,
      scopeOfWorkItems: quotation.scopeOfWorkItems.filter((item) => item.id !== id),
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quotation || !canEdit) return;
    const saved = saveQuotation(quotation, "cto");
    setQuotation(saved);
    onQuotationChange?.(saved);
    setSavedNotice("Quotation saved successfully.");
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const totals = quotation
    ? computeTotals({
        lineItems: quotation.lineItems,
        discount: quotation.discount,
        gstPercent: quotation.gstPercent,
      })
    : null;

  if (task.status === "REJECTED") return null;

  if (embeddedInFolder && !quotation) return null;

  return (
    <div className={embeddedInFolder ? "" : "mt-5 border-t border-slate-800 pt-5"}>
      {!embeddedInFolder && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="flex items-center gap-2 text-xs font-bold tracking-wide text-purple-300 uppercase">
            <FileText className="h-3.5 w-3.5" />
            Quotation
          </h4>
          {!expanded && (
            <div className="flex flex-wrap items-center gap-2">
              {quotation && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getQuotationStatusColor(quotation)}`}
                >
                  {getQuotationStatusLabel(quotation)}
                </span>
              )}
              <button
                type="button"
                onClick={handleOpen}
                className="rounded-lg border border-purple-500/40 bg-purple-950/30 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-950/50"
              >
                {quotation ? (canEdit ? "Edit quotation" : "View quotation") : canEdit ? "Create quotation" : "View quotation"}
              </button>
            </div>
          )}
        </div>
      )}

      {(expanded || embeddedInFolder) && quotation && (
        <form onSubmit={handleSubmit} className={embeddedInFolder ? "space-y-6" : "mt-4 space-y-6"}>
          {embeddedInFolder && (
            <h4 className="text-xs font-bold tracking-wide text-purple-300 uppercase">Quotation details</h4>
          )}
          {savedNotice && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/200/10 px-3 py-2 text-xs text-emerald-200">
              {savedNotice}
            </p>
          )}

          <QuotationDocument
            quotation={quotation}
            companyProfile={companyProfile}
            totals={totals}
            canEdit={canEdit}
            updateField={updateField}
            updateLineItem={updateLineItem}
            addLineItem={addLineItem}
            removeLineItem={removeLineItem}
            updateMilestone={updateMilestone}
            addMilestone={addMilestone}
            removeMilestone={removeMilestone}
            updateScopeItem={updateScopeItem}
            addScopeItem={addScopeItem}
            removeScopeItem={removeScopeItem}
          />

          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-500"
              >
                <Save className="h-4 w-4" /> Save quotation
              </button>
            )}
            {!embeddedInFolder && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                Close
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

function QuotationDocument({
  quotation,
  companyProfile,
  totals,
  canEdit,
  updateField,
  updateLineItem,
  addLineItem,
  removeLineItem,
  updateMilestone,
  addMilestone,
  removeMilestone,
  updateScopeItem,
  addScopeItem,
  removeScopeItem,
}: {
  quotation: ExecutiveQuotation;
  companyProfile: OrganizationCompanyProfile;
  totals: ReturnType<typeof computeTotals> | null;
  canEdit: boolean;
  updateField: <K extends keyof ExecutiveQuotation>(key: K, value: ExecutiveQuotation[K]) => void;
  updateLineItem: (id: string, patch: Partial<QuotationLineItem>) => void;
  addLineItem: () => void;
  removeLineItem: (id: string) => void;
  updateMilestone: (id: string, patch: Partial<PaymentMilestone>) => void;
  addMilestone: () => void;
  removeMilestone: (id: string) => void;
  updateScopeItem: (id: string, patch: Partial<QuotationScopeItem>) => void;
  addScopeItem: () => void;
  removeScopeItem: (id: string) => void;
}) {
  const fieldClass = canEdit
    ? "w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-purple-500 focus:outline-none"
    : "w-full bg-transparent text-sm text-slate-800 border-0 p-0 focus:outline-none";
  const tableInputClass =
    "w-full rounded border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-purple-500 focus:outline-none";

  return (
    <div className="overflow-hidden rounded-xl border border-slate-700 bg-white text-slate-900 shadow-xl">
      <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100 px-6 py-6">
        <CompanyDocumentBrandingHeader
          profile={companyProfile}
          documentTitle="QUOTATION"
          variant="light"
        />
      </div>

      <div className="space-y-6 px-6 py-6">
        <Section title="Quotation Details">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Quotation No" value={quotation.quotationNo} onChange={(v) => updateField("quotationNo", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Date" value={quotation.date} onChange={(v) => updateField("date", v)} canEdit={canEdit} className={fieldClass} type="date" />
            <Field label="Valid Until" value={quotation.validUntil} onChange={(v) => updateField("validUntil", v)} canEdit={canEdit} className={fieldClass} type="date" />
          </div>
        </Section>

        <Section title="Client Information">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Client Name" value={quotation.clientName} onChange={(v) => updateField("clientName", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Client Company Name" value={quotation.companyName} onChange={(v) => updateField("companyName", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Contact Person" value={quotation.contactPerson} onChange={(v) => updateField("contactPerson", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Phone" value={quotation.phone} onChange={(v) => updateField("phone", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Email" value={quotation.email} onChange={(v) => updateField("email", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Address" value={quotation.address} onChange={(v) => updateField("address", v)} canEdit={canEdit} className={`${fieldClass} sm:col-span-2`} multiline />
          </div>
        </Section>

        <Section title="Project Information">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Project Name" value={quotation.projectName} onChange={(v) => updateField("projectName", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Project Duration" value={quotation.projectDuration} onChange={(v) => updateField("projectDuration", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Prepared By" value={quotation.preparedBy} onChange={(v) => updateField("preparedBy", v)} canEdit={canEdit} className={fieldClass} />
          </div>
        </Section>

        <Section title="Scope of Work — Services Included">
          {canEdit && (
            <p className="mb-3 text-xs text-slate-500">
              Tick standard services, type additional scope below, or add custom scope lines for this
              project.
            </p>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUOTATION_SERVICES.map((service) => (
              <label key={service} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={quotation.services[service]}
                  disabled={!canEdit}
                  onChange={(e) =>
                    updateField("services", { ...quotation.services, [service]: e.target.checked })
                  }
                  className="rounded border-slate-400"
                />
                {service}
              </label>
            ))}
            <div className="sm:col-span-2">
              <Field
                label="Additional scope notes"
                value={quotation.servicesOther}
                onChange={(v) => updateField("servicesOther", v)}
                canEdit={canEdit}
                className={fieldClass}
                multiline
              />
            </div>
          </div>

          {(quotation.scopeOfWorkItems.length > 0 || canEdit) && (
            <div className="mt-4 overflow-x-auto">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Custom scope lines
              </p>
              <table className="w-full min-w-[400px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-left text-xs uppercase text-slate-600">
                    <th className="px-2 py-2">Service / scope description</th>
                    {canEdit && <th className="w-10" />}
                  </tr>
                </thead>
                <tbody>
                  {quotation.scopeOfWorkItems.map((item) => (
                    <tr key={item.id} className="border-b border-slate-200">
                      <td className="px-2 py-2">
                        {canEdit ? (
                          <input
                            className={tableInputClass}
                            value={item.description}
                            placeholder="e.g. AMC, hosting, training, custom module..."
                            onChange={(e) => updateScopeItem(item.id, { description: e.target.value })}
                          />
                        ) : (
                          item.description || "—"
                        )}
                      </td>
                      {canEdit && (
                        <td className="px-1 py-2">
                          <button
                            type="button"
                            onClick={() => removeScopeItem(item.id)}
                            className="text-red-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {canEdit && (
                <button
                  type="button"
                  onClick={addScopeItem}
                  className="mt-2 flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
                >
                  <Plus className="h-3.5 w-3.5" /> Add scope line
                </button>
              )}
            </div>
          )}
        </Section>

        <Section title="Cost Breakdown">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 text-left text-xs uppercase text-slate-600">
                  <th className="px-2 py-2">Description</th>
                  <th className="px-2 py-2 w-20">Qty</th>
                  <th className="px-2 py-2 w-28">Unit Price (₹)</th>
                  <th className="px-2 py-2 w-28">Amount (₹)</th>
                  {canEdit && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {quotation.lineItems.map((item) => (
                  <tr key={item.id} className="border-b border-slate-200">
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input className={tableInputClass} value={item.description} onChange={(e) => updateLineItem(item.id, { description: e.target.value })} />
                      ) : (
                        item.description || "—"
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input type="number" min={0} className={tableInputClass} value={item.quantity} onChange={(e) => updateLineItem(item.id, { quantity: Number(e.target.value) })} />
                      ) : (
                        item.quantity
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input type="number" min={0} className={tableInputClass} value={item.unitPrice} onChange={(e) => updateLineItem(item.id, { unitPrice: Number(e.target.value) })} />
                      ) : (
                        formatRupee(item.unitPrice)
                      )}
                    </td>
                    <td className="px-2 py-2 font-medium">{formatRupee(computeLineAmount(item))}</td>
                    {canEdit && (
                      <td className="px-1 py-2">
                        <button type="button" onClick={() => removeLineItem(item.id)} className="text-red-500 hover:text-rose-400">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canEdit && (
            <button type="button" onClick={addLineItem} className="mt-2 flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900">
              <Plus className="h-3.5 w-3.5" /> Add row
            </button>
          )}
          <div className="mt-4 ml-auto max-w-xs space-y-2 text-sm">
            <TotalRow label="Subtotal" value={formatRupee(totals?.subtotal ?? 0)} />
            <TotalRow
              label="Discount"
              value={
                canEdit ? (
                  <input type="number" min={0} className={`${tableInputClass} w-32 text-right`} value={quotation.discount} onChange={(e) => updateField("discount", Number(e.target.value))} />
                ) : (
                  formatRupee(quotation.discount)
                )
              }
            />
            <TotalRow
              label={`GST (${quotation.gstPercent}%)`}
              value={
                canEdit ? (
                  <input type="number" min={0} className={`${tableInputClass} w-20 text-right`} value={quotation.gstPercent} onChange={(e) => updateField("gstPercent", Number(e.target.value))} />
                ) : (
                  formatRupee(totals?.gstAmount ?? 0)
                )
              }
            />
            <TotalRow label="Grand Total" value={formatRupee(totals?.grandTotal ?? 0)} bold />
          </div>
        </Section>

        <Section title="Payment Schedule">
          {canEdit && (
            <p className="mb-3 text-xs text-slate-500">
              Edit milestone names, percentages, and amounts. Add extra payments (e.g. maintenance,
              hosting, support) as needed.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 text-left text-xs uppercase text-slate-600">
                  <th className="px-2 py-2">Milestone / payment</th>
                  <th className="px-2 py-2 w-24">Percentage</th>
                  <th className="px-2 py-2 w-32">Amount (₹)</th>
                  {canEdit && <th className="w-10" />}
                </tr>
              </thead>
              <tbody>
                {quotation.paymentSchedule.map((m) => (
                  <tr key={m.id} className="border-b border-slate-200">
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input
                          className={tableInputClass}
                          value={m.milestone}
                          placeholder="e.g. Advance Payment, AMC, Hosting..."
                          onChange={(e) => updateMilestone(m.id, { milestone: e.target.value })}
                        />
                      ) : (
                        m.milestone || "—"
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input type="number" min={0} max={100} className={tableInputClass} value={m.percentage} onChange={(e) => updateMilestone(m.id, { percentage: Number(e.target.value) })} />
                      ) : (
                        `${m.percentage}%`
                      )}
                    </td>
                    <td className="px-2 py-2">
                      {canEdit ? (
                        <input type="number" min={0} className={tableInputClass} value={m.amount} onChange={(e) => updateMilestone(m.id, { amount: Number(e.target.value) })} />
                      ) : (
                        formatRupee(m.amount)
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-1 py-2">
                        <button
                          type="button"
                          onClick={() => removeMilestone(m.id)}
                          disabled={quotation.paymentSchedule.length <= 1}
                          className="text-red-500 hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-30"
                          title={quotation.paymentSchedule.length <= 1 ? "At least one payment row is required" : "Remove payment"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={addMilestone}
              className="mt-2 flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
            >
              <Plus className="h-3.5 w-3.5" /> Add payment milestone
            </button>
          )}
        </Section>

        <Section title="Deliverables">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUOTATION_DELIVERABLES.map((item) => (
              <label key={item} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={quotation.deliverables[item]}
                  disabled={!canEdit}
                  onChange={(e) =>
                    updateField("deliverables", { ...quotation.deliverables, [item]: e.target.checked })
                  }
                  className="rounded border-slate-400"
                />
                {item}
              </label>
            ))}
            <div className="sm:col-span-2">
              <Field label="Other" value={quotation.deliverablesOther} onChange={(v) => updateField("deliverablesOther", v)} canEdit={canEdit} className={fieldClass} />
            </div>
          </div>
        </Section>

        <Section title="Warranty & Support">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Support Period" value={quotation.supportPeriod} onChange={(v) => updateField("supportPeriod", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Support Type" value={quotation.supportType} onChange={(v) => updateField("supportType", v)} canEdit={canEdit} className={fieldClass} />
            <Field label="Response Time" value={quotation.responseTime} onChange={(v) => updateField("responseTime", v)} canEdit={canEdit} className={fieldClass} />
          </div>
        </Section>

        <Section title="Terms & Conditions">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            {quotation.terms.map((term, i) => (
              <li key={i}>{term}</li>
            ))}
          </ul>
        </Section>

        <Section title="Approval">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ApprovalBlock title="Client Approval" data={quotation.clientApproval} canEdit={canEdit} inputClass={fieldClass} onChange={(data) => updateField("clientApproval", data)} />
            <ApprovalBlock
              title="Company Authorization"
              data={{
                name: quotation.companyAuthorization.name,
                position: quotation.companyAuthorization.position,
                signature: quotation.companyAuthorization.signature,
                date: quotation.companyAuthorization.date,
              }}
              canEdit={canEdit}
              inputClass={fieldClass}
              onChange={(data) => updateField("companyAuthorization", { ...quotation.companyAuthorization, ...data })}
              showSeal
              sealImageSrc={getCompanySealSrc(companyProfile)}
            />
          </div>
        </Section>

        <Section title="Notes">
          {canEdit ? (
            <textarea rows={3} className={fieldClass} value={quotation.notes} onChange={(e) => updateField("notes", e.target.value)} placeholder="Additional notes..." />
          ) : (
            <p className="text-sm text-slate-700">{quotation.notes || "—"}</p>
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-3 border-b border-slate-300 pb-1 text-sm font-bold uppercase tracking-wide text-slate-800">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  canEdit,
  className,
  type = "text",
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  canEdit: boolean;
  className: string;
  type?: string;
  multiline?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 text-[10px] font-semibold uppercase text-slate-500">{label}</p>
      {canEdit ? (
        multiline ? (
          <textarea rows={2} className={className} value={value} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input type={type} className={className} value={value} onChange={(e) => onChange(e.target.value)} />
        )
      ) : (
        <p className="text-sm text-slate-800">{value || "_______________________"}</p>
      )}
    </div>
  );
}

function TotalRow({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: React.ReactNode;
  bold?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-4 ${bold ? "border-t border-slate-300 pt-2 font-bold" : ""}`}>
      <span className="text-slate-600">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function ApprovalBlock({
  title,
  data,
  canEdit,
  inputClass,
  onChange,
  showSeal,
  sealImageSrc,
}: {
  title: string;
  data: { name: string; position: string; signature: string; date: string };
  canEdit: boolean;
  inputClass: string;
  onChange: (data: { name: string; position: string; signature: string; date: string }) => void;
  showSeal?: boolean;
  sealImageSrc?: string | null;
}) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <p className="mb-3 text-xs font-bold uppercase text-slate-600">{title}</p>
      <div className="space-y-3">
        <Field label="Name" value={data.name} onChange={(v) => onChange({ ...data, name: v })} canEdit={canEdit} className={inputClass} />
        <Field label="Position" value={data.position} onChange={(v) => onChange({ ...data, position: v })} canEdit={canEdit} className={inputClass} />
        <Field label="Signature" value={data.signature} onChange={(v) => onChange({ ...data, signature: v })} canEdit={canEdit} className={inputClass} />
        <Field label="Date" value={data.date} onChange={(v) => onChange({ ...data, date: v })} canEdit={canEdit} className={inputClass} type="date" />
        {showSeal && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase text-slate-500">Company seal</p>
            {sealImageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={sealImageSrc}
                alt="Company seal from MD company details"
                className="h-16 w-16 object-contain"
              />
            ) : (
              <p className="text-xs text-slate-500">
                Upload seal in MD Company details — used on all PDFs automatically.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
