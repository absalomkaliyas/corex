"use client";

import { useState, type ReactNode } from "react";
import { Download, ExternalLink, Eye, FileText } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { PORTAL_ROLES } from "@/lib/executive-portal-data";
import {
  formatPipelineAmount,
  getPipelineStageLabel,
  type NewWorkPipelineRecord,
  type PipelineStage,
} from "@/lib/executive-quotation-new-works";
import {
  QUOTATION_DELIVERABLES,
  QUOTATION_SERVICES,
  computeLineAmount,
  formatQuotationTimestamp,
  formatRupee,
  getQuotationById,
} from "@/lib/executive-quotations";
import { downloadQuotationPdf, getQuotationPdfBlob } from "@/lib/quotation-pdf";

interface PipelineWorkDetailPanelProps {
  record: NewWorkPipelineRecord;
  compact?: boolean;
  viewerRole?: ExecutiveRoleId;
}

const WORKFLOW_STEPS = [
  "CTO shares quotation with customer",
  "Awaiting customer approval",
  "Customer approved · Awaiting CTO work start",
  "Work ongoing in delivery pipeline",
  "CTO permits finish → CMO confirms close",
  "Customer rejected · Lost in pipeline",
] as const;

export function PipelineWorkDetailPanel({
  record,
  compact = false,
  viewerRole,
}: PipelineWorkDetailPanelProps) {
  const quotation = getQuotationById(record.quotationId);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const selectedServices = quotation
    ? QUOTATION_SERVICES.filter((service) => quotation.services[service])
    : [];

  const selectedDeliverables = quotation
    ? QUOTATION_DELIVERABLES.filter((item) => quotation.deliverables[item])
    : [];

  const handleDownloadPdf = async () => {
    if (!quotation) return;
    setPdfBusy(true);
    setPdfError(null);
    try {
      await downloadQuotationPdf(quotation);
    } catch {
      setPdfError("Could not generate the quotation PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleViewPdf = async () => {
    if (!quotation) return;
    setPdfBusy(true);
    setPdfError(null);
    try {
      const blob = await getQuotationPdfBlob(quotation);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setPdfError("Could not open the quotation PDF.");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className={compact ? "space-y-4" : "space-y-5"}>
      {viewerRole && (
        <div className="flex items-start gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2.5">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <p className="text-[11px] text-slate-300">
            <strong className="text-slate-100">{PORTAL_ROLES[viewerRole].badge}</strong>{" "}
            — full work and quotation details are visible at every pipeline stage. Only CTO can
            record customer decisions and update delivery status.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-white">{record.projectName}</h3>
          <p className="text-xs text-slate-500">
            {record.quotationNo} · {record.clientName}
          </p>
        </div>
        <span className="rounded-full border border-slate-600 bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold text-slate-200">
          {getPipelineStageLabel(record.stage)}
        </span>
      </div>

      <WorkflowProgress stage={record.stage} />

      <ApprovalTimeline record={record} quotation={quotation} />

      <div className="grid gap-3 sm:grid-cols-2">
        <DetailField label="Quotation no." value={record.quotationNo} />
        <DetailField label="Grand total" value={formatPipelineAmount(record.grandTotal)} />
        <DetailField label="Client" value={record.clientName} />
        <DetailField label="Task ID" value={record.taskId} />
        {quotation && (
          <>
            <DetailField label="Project name" value={quotation.projectName} />
            <DetailField label="Quotation date" value={quotation.date} />
            <DetailField label="Valid until" value={quotation.validUntil} />
            <DetailField label="Project duration" value={quotation.projectDuration} />
            <DetailField label="Prepared by" value={quotation.preparedBy} />
            <DetailField label="Quotation status" value={quotation.status} />
          </>
        )}
      </div>

      {quotation && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Client & contact
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <DetailField label="Company" value={quotation.companyName} />
            <DetailField label="Contact" value={quotation.contactPerson} />
            <DetailField label="Phone" value={quotation.phone} />
            <DetailField label="Email" value={quotation.email} />
            <DetailField label="Address" value={quotation.address} className="sm:col-span-2" />
          </div>
        </div>
      )}

      {selectedServices.length > 0 && (
        <TagSection title="Services included">
          {selectedServices.map((service) => (
            <Tag key={service} label={service} />
          ))}
          {quotation?.servicesOther && <Tag label={quotation.servicesOther} />}
        </TagSection>
      )}

      {quotation && quotation.scopeOfWorkItems.some((item) => item.description.trim()) && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Custom scope of work
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
            {quotation.scopeOfWorkItems
              .filter((item) => item.description.trim())
              .map((item) => (
                <li key={item.id}>{item.description}</li>
              ))}
          </ul>
        </div>
      )}

      {quotation && quotation.lineItems.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <p className="border-b border-slate-800 bg-slate-900/80 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Cost breakdown
          </p>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/50 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Description</th>
                <th className="px-3 py-2 font-semibold">Qty</th>
                <th className="px-3 py-2 font-semibold text-right">Unit</th>
                <th className="px-3 py-2 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              {quotation.lineItems.map((item, index) => (
                <tr key={`${item.description}-${index}`}>
                  <td className="px-3 py-2">{item.description || "—"}</td>
                  <td className="px-3 py-2">{item.quantity}</td>
                  <td className="px-3 py-2 text-right">{formatRupee(item.unitPrice)}</td>
                  <td className="px-3 py-2 text-right">{formatRupee(computeLineAmount(item))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1 border-t border-slate-700 bg-slate-950/60 px-3 py-3 text-xs text-slate-300">
            <FinancialRow label="Subtotal" value={formatRupee(quotation.subtotal)} />
            <FinancialRow label="Discount" value={formatRupee(quotation.discount)} />
            <FinancialRow
              label={`GST (${quotation.gstPercent}%)`}
              value={formatRupee(quotation.gstAmount)}
            />
            <FinancialRow
              label="Grand total"
              value={formatRupee(quotation.grandTotal)}
              bold
            />
          </div>
        </div>
      )}

      {quotation && quotation.paymentSchedule.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Payment schedule
          </p>
          <ul className="space-y-2 text-xs text-slate-300">
            {quotation.paymentSchedule.map((milestone) => (
              <li
                key={milestone.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2"
              >
                <span className="min-w-0 truncate">{milestone.milestone || "Payment milestone"}</span>
                <span className="shrink-0 text-slate-400">
                  {milestone.percentage}% · {formatRupee(milestone.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {selectedDeliverables.length > 0 && (
        <TagSection title="Deliverables">
          {selectedDeliverables.map((item) => (
            <Tag key={item} label={item} />
          ))}
          {quotation?.deliverablesOther && <Tag label={`Other: ${quotation.deliverablesOther}`} />}
        </TagSection>
      )}

      {quotation &&
        (quotation.supportPeriod || quotation.supportType || quotation.responseTime) && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Warranty & support
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <DetailField label="Support period" value={quotation.supportPeriod} />
              <DetailField label="Support type" value={quotation.supportType} />
              <DetailField label="Response time" value={quotation.responseTime} />
            </div>
          </div>
        )}

      {quotation && quotation.terms.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Terms & conditions
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-slate-300">
            {quotation.terms.map((term, index) => (
              <li key={`${term}-${index}`}>{term}</li>
            ))}
          </ul>
        </div>
      )}

      {quotation?.notes && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">Notes</p>
          <p className="text-xs text-slate-300">{quotation.notes}</p>
        </div>
      )}

      {record.ctoRejectionReport && (
        <div className="rounded-lg border border-red-500/25 bg-red-950/20 px-3 py-3 text-xs text-red-200">
          <strong className="block text-red-300">CTO rejection report</strong>
          {record.ctoRejectionReport}
          {record.ctoRejectionReportAt && (
            <p className="mt-1 text-[10px] text-red-300/80">
              Filed {formatQuotationTimestamp(record.ctoRejectionReportAt)}
            </p>
          )}
        </div>
      )}

      {record.ctoStatusNote && (
        <p className="text-xs text-slate-400">
          <strong className="text-slate-300">Pipeline note:</strong> {record.ctoStatusNote}
        </p>
      )}

      {quotation ? (
        <div className="rounded-xl border border-sky-500/25 bg-sky-950/20 p-4">
          <div className="mb-3 flex items-start gap-2">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <p className="text-sm font-semibold text-sky-200">Quotation PDF</p>
              <p className="text-[11px] text-slate-400">
                MD, CEO, CMO & CTO approved quotation — includes company emblem & seal. Any leader
                can download or view.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleViewPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-slate-900 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View PDF
            </button>
          </div>
          {pdfError && <p className="mt-2 text-[11px] text-red-300">{pdfError}</p>}
        </div>
      ) : (
        <p className="text-xs text-amber-300">
          Linked quotation not found. PDF cannot be generated for this work item.
        </p>
      )}
    </div>
  );
}

function WorkflowProgress({ stage }: { stage: PipelineStage }) {
  const getStepState = (stepIndex: number): "done" | "active" | "pending" => {
    if (stage === "lost") {
      if (stepIndex <= 1) return "done";
      if (stepIndex === 5) return "active";
      return "pending";
    }

    if (stage === "completed") {
      return stepIndex <= 4 ? "done" : "pending";
    }

    if (stage === "awaiting_cmo_finish") {
      if (stepIndex < 4) return "done";
      if (stepIndex === 4) return "active";
      return "pending";
    }

    if (stage === "postponed") {
      if (stepIndex < 3) return "done";
      if (stepIndex === 3) return "active";
      return "pending";
    }

    const activeStep =
      stage === "awaiting_customer"
        ? 1
        : stage === "awaiting_cto_start"
          ? 2
          : 3;

    if (stepIndex < activeStep) return "done";
    if (stepIndex === activeStep) return "active";
    return "pending";
  };

  return (
    <div className="rounded-xl border border-teal-500/20 bg-teal-950/10 p-4">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-teal-300/80">
        New Works workflow
      </p>
      <ol className="space-y-2">
        {WORKFLOW_STEPS.map((label, index) => {
          const state = getStepState(index);
          return (
            <li
              key={label}
              className={`flex items-start gap-2 text-xs ${
                state === "active"
                  ? "font-semibold text-teal-200"
                  : state === "done"
                    ? "text-slate-400"
                    : "text-slate-600"
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                  state === "active"
                    ? "bg-teal-500 text-slate-900"
                    : state === "done"
                      ? "bg-slate-700 text-slate-300"
                      : "border border-slate-700 text-slate-600"
                }`}
              >
                {index + 1}
              </span>
              {label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ApprovalTimeline({
  record,
  quotation,
}: {
  record: NewWorkPipelineRecord;
  quotation: ReturnType<typeof getQuotationById>;
}) {
  const steps = [
    {
      label: "CMO approved",
      at: quotation?.cmoApprovedAt,
      done: Boolean(quotation?.cmoApproved),
    },
    {
      label: "CEO approved",
      at: quotation?.ceoApprovedAt,
      done: Boolean(quotation?.ceoApproved),
    },
    {
      label: "Shared with customer",
      at: quotation?.sharedAt,
      done: Boolean(quotation?.sharedAt),
    },
    {
      label: "Customer approved",
      at: record.customerApprovedAt,
      done: Boolean(record.customerApprovedAt),
    },
    {
      label: "CTO approved work start",
      at: record.ctoStartApprovedAt,
      done: Boolean(record.ctoStartApprovedAt),
    },
    {
      label: "Work postponed",
      at: record.postponedAt,
      done: Boolean(record.postponedAt),
      postponed: true,
    },
    {
      label: "CTO permitted finish",
      at: record.ctoFinishedPermittedAt,
      done: Boolean(record.ctoFinishedPermittedAt),
    },
    {
      label: "CMO confirmed finished",
      at: record.cmoClosedAt,
      done: Boolean(record.cmoClosedAt),
    },
    {
      label: "Customer rejected",
      at: record.customerRejectedAt,
      done: Boolean(record.customerRejectedAt),
      lost: true,
    },
  ].filter((step) => {
    if (step.lost) return step.done;
    if ("postponed" in step && step.postponed) return step.done;
    return true;
  });

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        Approval timeline
      </p>
      <ul className="space-y-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center justify-between gap-3 text-xs">
            <span className={step.done ? "text-slate-200" : "text-slate-500"}>
              <span
                className={`mr-2 inline-block h-1.5 w-1.5 rounded-full ${
                  step.done ? "bg-emerald-400" : "bg-slate-600"
                }`}
              />
              {step.label}
            </span>
            <span className="shrink-0 text-[10px] text-slate-500">
              {step.done ? formatQuotationTimestamp(step.at) : "Pending"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TagSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Tag({ label }: { label: string }) {
  return (
    <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
      {label}
    </span>
  );
}

function FinancialRow({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className={`flex justify-between gap-3 ${bold ? "font-bold text-white" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function DetailField({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm text-slate-200">{value || "—"}</p>
    </div>
  );
}
