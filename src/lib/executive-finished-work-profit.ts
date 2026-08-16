import { loadProfitEntries } from "@/lib/executive-finance";
import {
  FINISHED_PIPELINE_STAGES,
  formatPipelineAmount,
  getAllPipelineRecords,
  getPipelineStageLabel,
  type NewWorkPipelineRecord,
} from "@/lib/executive-quotation-new-works";
import {
  QUOTATION_DELIVERABLES,
  QUOTATION_SERVICES,
  formatRupee,
  getQuotationById,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";

export interface FinishedWorkProfitOption {
  pipelineId: string;
  quotationId: string;
  projectName: string;
  clientName: string;
  quotationNo: string;
  taskId: string;
  grandTotal: number;
  closedAt: number;
  hasProfitRecord: boolean;
}

export interface FinishedWorkProfitPrefill {
  sourceLabel: string;
  projectName: string;
  revenue: number;
  customerBankId: string;
  infoNo: string;
  transactionId: string;
  mobileNo: string;
  emailId: string;
  gstNo: string;
  workDetails: string;
  notes: string;
  recordedAt: string;
}

function projectNameKey(name: string): string {
  return name.trim().toLowerCase();
}

function profitProjectNames(): Set<string> {
  const names = new Set<string>();
  for (const entry of loadProfitEntries()) {
    names.add(projectNameKey(entry.projectName));
  }
  return names;
}

export function getFinishedWorkProfitOptions(): FinishedWorkProfitOption[] {
  const recorded = profitProjectNames();
  return getAllPipelineRecords()
    .filter((record) => FINISHED_PIPELINE_STAGES.includes(record.stage))
    .map((record) => ({
      pipelineId: record.id,
      quotationId: record.quotationId,
      projectName: record.projectName,
      clientName: record.clientName,
      quotationNo: record.quotationNo,
      taskId: record.taskId,
      grandTotal: record.grandTotal,
      closedAt: record.cmoClosedAt ?? record.updatedAt,
      hasProfitRecord: recorded.has(projectNameKey(record.projectName)),
    }))
    .sort((a, b) => b.closedAt - a.closedAt);
}

function formatRecordDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function buildWorkDetailsFromQuotation(quotation: ExecutiveQuotation, record: NewWorkPipelineRecord): string {
  const lines: string[] = [];

  lines.push(`Project: ${quotation.projectName}`);
  lines.push(`Client: ${quotation.clientName || quotation.companyName}`);
  if (quotation.contactPerson) lines.push(`Contact: ${quotation.contactPerson}`);
  if (quotation.projectDuration) lines.push(`Duration: ${quotation.projectDuration}`);
  lines.push(`Quotation: ${quotation.quotationNo} · Task ${record.taskId}`);

  const services = QUOTATION_SERVICES.filter((service) => quotation.services[service]);
  if (services.length > 0) {
    lines.push("", "Services:", ...services.map((s) => `• ${s}`));
  }
  if (quotation.servicesOther?.trim()) {
    lines.push(`• ${quotation.servicesOther.trim()}`);
  }

  if (quotation.scopeOfWorkItems.length > 0) {
    lines.push("", "Scope:");
    for (const item of quotation.scopeOfWorkItems) {
      if (item.description.trim()) lines.push(`• ${item.description.trim()}`);
    }
  }

  if (quotation.lineItems.length > 0) {
    lines.push("", "Line items:");
    for (const item of quotation.lineItems) {
      const amount = item.quantity * item.unitPrice;
      lines.push(`• ${item.description} — ${item.quantity} × ${formatRupee(item.unitPrice)} = ${formatRupee(amount)}`);
    }
  }

  const deliverables = QUOTATION_DELIVERABLES.filter((d) => quotation.deliverables[d]);
  if (deliverables.length > 0) {
    lines.push("", "Deliverables:", ...deliverables.map((d) => `• ${d}`));
  }
  if (quotation.deliverablesOther?.trim()) {
    lines.push(`• ${quotation.deliverablesOther.trim()}`);
  }

  if (quotation.paymentSchedule.length > 0) {
    lines.push("", "Payment schedule:");
    for (const row of quotation.paymentSchedule) {
      lines.push(`• ${row.milestone}: ${row.percentage}% — ${formatRupee(row.amount)}`);
    }
  }

  if (quotation.supportPeriod || quotation.supportType) {
    lines.push(
      "",
      `Support: ${[quotation.supportPeriod, quotation.supportType].filter(Boolean).join(" · ")}`,
    );
  }

  return lines.join("\n");
}

function buildNotesFromRecord(record: NewWorkPipelineRecord, quotation: ExecutiveQuotation | null): string {
  const parts: string[] = [
    `Finished work · ${getPipelineStageLabel(record.stage)}`,
    `Closed ${formatRecordDate(record.cmoClosedAt ?? record.updatedAt)}`,
  ];
  if (record.ctoFinishNote?.trim()) {
    parts.push(`CTO finish note: ${record.ctoFinishNote.trim()}`);
  }
  if (quotation?.notes?.trim()) {
    parts.push(`Quotation notes: ${quotation.notes.trim()}`);
  }
  return parts.join("\n");
}

export function buildFinishedWorkProfitPrefill(
  record: NewWorkPipelineRecord,
): FinishedWorkProfitPrefill | null {
  const quotation = getQuotationById(record.quotationId);
  const closedAt = record.cmoClosedAt ?? record.updatedAt;

  return {
    sourceLabel: `Finished work · ${record.quotationNo}`,
    projectName: record.projectName,
    revenue: record.grandTotal,
    customerBankId: "",
    infoNo: record.quotationNo,
    transactionId: "",
    mobileNo: quotation?.phone?.trim() ?? "",
    emailId: quotation?.email?.trim() ?? "",
    gstNo: quotation ? `GST ${quotation.gstPercent}% (${formatRupee(quotation.gstAmount)})` : "",
    workDetails: quotation
      ? buildWorkDetailsFromQuotation(quotation, record)
      : `Finished delivery for ${record.clientName}.\nQuotation ${record.quotationNo} · ${formatPipelineAmount(record.grandTotal)}`,
    notes: buildNotesFromRecord(record, quotation),
    recordedAt: formatRecordDate(closedAt),
  };
}

export function getFinishedWorkProfitPrefillByProjectName(
  projectName: string,
): FinishedWorkProfitPrefill | null {
  const key = projectNameKey(projectName);
  if (!key) return null;

  const record = getAllPipelineRecords().find(
    (item) =>
      FINISHED_PIPELINE_STAGES.includes(item.stage) &&
      projectNameKey(item.projectName) === key,
  );
  if (!record) return null;
  return buildFinishedWorkProfitPrefill(record);
}

export function getFinishedWorkProfitPrefillByPipelineId(
  pipelineId: string,
): FinishedWorkProfitPrefill | null {
  const record = getAllPipelineRecords().find((item) => item.id === pipelineId);
  if (!record || !FINISHED_PIPELINE_STAGES.includes(record.stage)) return null;
  return buildFinishedWorkProfitPrefill(record);
}
