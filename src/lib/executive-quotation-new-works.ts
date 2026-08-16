import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { pushNotification } from "@/lib/executive-notifications";
import {
  loadAllQuotations,
  formatRupee,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";

export const NEW_WORKS_SYNC_EVENT = "netzor-quotation-new-works-sync";

const STORAGE_KEY = "netzor-new-works-pipeline-v3-org";

export type PipelineStage =
  | "awaiting_customer"
  | "awaiting_cto_start"
  | "ongoing"
  | "awaiting_cmo_finish"
  | "completed"
  | "postponed"
  | "lost";

export interface NewWorkPipelineRecord {
  id: string;
  quotationId: string;
  taskId: string;
  projectName: string;
  clientName: string;
  quotationNo: string;
  grandTotal: number;
  stage: PipelineStage;
  customerApprovedAt?: number;
  customerRejectedAt?: number;
  ctoStartApprovedAt?: number;
  ctoRejectionReport?: string;
  ctoRejectionReportAt?: number;
  ctoStatusNote?: string;
  /** Why delivery was postponed — required when moving to postponed. */
  postponedReason?: string;
  postponedAt?: number;
  /** CEO asked CTO to explain a postponement. */
  ceoPostponeInquiryAt?: number;
  ceoPostponeInquiryNote?: string;
  /** CTO permitted finish — work moves to CMO duty before closing. */
  ctoFinishedPermittedAt?: number;
  ctoFinishNote?: string;
  /** CMO confirmed delivery complete — moves to Finished work. */
  cmoClosedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface DeliveryPipelineStats {
  completed: number;
  ongoing: number;
  postponed: number;
  awaitingCmoFinish: number;
  lost: number;
  awaitingCustomer: number;
  awaitingCtoStart: number;
  total: number;
}

export interface DeliveryPipelineSegment {
  label: string;
  count: number;
  width: string;
  color: string;
  text: string;
  detail: string;
  stage: PipelineStage;
}

/** Active delivery in progress. */
export const WON_PIPELINE_STAGES: PipelineStage[] = ["ongoing"];

/** Delivery paused — separate folder; CEO can ask CTO for reason. */
export const POSTPONED_PIPELINE_STAGES: PipelineStage[] = ["postponed"];

/** CTO permitted finish — CMO must confirm before closing. */
export const CMO_FINISH_DUTY_STAGES: PipelineStage[] = ["awaiting_cmo_finish"];

/** Delivered and closed after CMO confirmation. */
export const FINISHED_PIPELINE_STAGES: PipelineStage[] = ["completed"];

/** Customer-rejected quotations with CTO rejection report. */
export const LOST_PIPELINE_STAGES: PipelineStage[] = ["lost"];

function nextId(): string {
  return `NWP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadRecords(): NewWorkPipelineRecord[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<NewWorkPipelineRecord>(STORAGE_KEY, orgId);
}

function saveRecords(records: NewWorkPipelineRecord[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, records);
}

export function broadcastNewWorksSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NEW_WORKS_SYNC_EVENT));
}

export function canAccessQuotationNewWorks(_role: ExecutiveRoleId): boolean {
  return true;
}

export function canManageNewWorksPipeline(role: ExecutiveRoleId): boolean {
  return role === "cto";
}

export function canConfirmCmoFinish(role: ExecutiveRoleId): boolean {
  return role === "cmo";
}

export function getQuotationNewWorksFolderTitle(): string {
  return "New Works";
}

function recordFromQuotation(quotation: ExecutiveQuotation): NewWorkPipelineRecord {
  const now = Date.now();
  return {
    id: nextId(),
    quotationId: quotation.id,
    taskId: quotation.taskId,
    projectName: quotation.projectName,
    clientName: quotation.clientName || quotation.companyName,
    quotationNo: quotation.quotationNo,
    grandTotal: quotation.grandTotal,
    stage: "awaiting_customer",
    createdAt: now,
    updatedAt: now,
  };
}

export function syncNewWorkFromSharedQuotation(quotation: ExecutiveQuotation): NewWorkPipelineRecord {
  const records = loadRecords();
  const existing = records.find((record) => record.quotationId === quotation.id);
  if (existing) return existing;

  const created = recordFromQuotation(quotation);
  saveRecords([created, ...records]);
  broadcastNewWorksSync();

  pushNotification({
    title: "New work — awaiting customer",
    message: `Quotation ${quotation.quotationNo} shared with customer. Awaiting customer approval before CTO can start work.`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo", "cto"],
  });

  return created;
}

export function syncAllSharedQuotationsToPipeline(): void {
  const records = loadRecords();
  const existingIds = new Set(records.map((record) => record.quotationId));
  const shared = loadAllQuotations().filter(
    (quotation) => quotation.status === "SHARED" || quotation.sharedAt,
  );

  let changed = false;
  const next = [...records];
  for (const quotation of shared) {
    if (existingIds.has(quotation.id)) continue;
    next.unshift(recordFromQuotation(quotation));
    changed = true;
  }
  if (changed) {
    saveRecords(next);
    broadcastNewWorksSync();
  }
}

function updateRecord(
  quotationId: string,
  patch: Partial<NewWorkPipelineRecord>,
): NewWorkPipelineRecord | null {
  const records = loadRecords();
  const index = records.findIndex((record) => record.quotationId === quotationId);
  if (index === -1) return null;

  records[index] = {
    ...records[index],
    ...patch,
    updatedAt: Date.now(),
  };
  saveRecords(records);
  broadcastNewWorksSync();
  return records[index];
}

export function getNewWorkByQuotationId(quotationId: string): NewWorkPipelineRecord | null {
  return loadRecords().find((record) => record.quotationId === quotationId) ?? null;
}

export function getPipelineRecordById(id: string): NewWorkPipelineRecord | null {
  return loadRecords().find((record) => record.id === id) ?? null;
}

export function getNewWorksHomeItems(): NewWorkPipelineRecord[] {
  syncAllSharedQuotationsToPipeline();
  return loadRecords()
    .filter(
      (record) => record.stage === "awaiting_customer" || record.stage === "awaiting_cto_start",
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getNewWorksHomeCount(): number {
  return getNewWorksHomeItems().length;
}

export function getAllPipelineRecords(): NewWorkPipelineRecord[] {
  syncAllSharedQuotationsToPipeline();
  return loadRecords().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getDeliveryPipelineStats(): DeliveryPipelineStats {
  const records = getAllPipelineRecords();
  const completed = records.filter((record) => record.stage === "completed").length;
  const ongoing = records.filter((record) => record.stage === "ongoing").length;
  const postponed = records.filter((record) => record.stage === "postponed").length;
  const awaitingCmoFinish = records.filter((record) => record.stage === "awaiting_cmo_finish").length;
  const lost = records.filter((record) => record.stage === "lost").length;
  const awaitingCustomer = records.filter((record) => record.stage === "awaiting_customer").length;
  const awaitingCtoStart = records.filter((record) => record.stage === "awaiting_cto_start").length;
  const total = completed + ongoing + postponed + awaitingCmoFinish + lost;

  return {
    completed,
    ongoing,
    postponed,
    awaitingCmoFinish,
    lost,
    awaitingCustomer,
    awaitingCtoStart,
    total,
  };
}

export function getDeliveryPipelineSegments(): DeliveryPipelineSegment[] {
  const stats = getDeliveryPipelineStats();
  const total = stats.total || 1;

  const segments: Omit<DeliveryPipelineSegment, "width">[] = [
    {
      label: "Completed",
      count: stats.completed,
      color: "bg-emerald-500",
      text: "text-slate-900",
      detail: `Total Completed Projects: ${stats.completed}`,
      stage: "completed",
    },
    {
      label: "CMO close",
      count: stats.awaitingCmoFinish,
      color: "bg-indigo-500",
      text: "text-white",
      detail: `Awaiting CMO finish confirmation: ${stats.awaitingCmoFinish}`,
      stage: "awaiting_cmo_finish",
    },
    {
      label: "Ongoing",
      count: stats.ongoing,
      color: "bg-blue-500",
      text: "text-white",
      detail: `Total Ongoing Projects: ${stats.ongoing}`,
      stage: "ongoing",
    },
    {
      label: "Postponed",
      count: stats.postponed,
      color: "bg-yellow-500",
      text: "text-slate-900",
      detail: `Total Postponed Projects: ${stats.postponed}`,
      stage: "postponed",
    },
    {
      label: "Lost",
      count: stats.lost,
      color: "bg-red-500",
      text: "text-white",
      detail: `Total Lost Projects: ${stats.lost}`,
      stage: "lost",
    },
  ];

  return segments.map((segment) => ({
    ...segment,
    width: `${Math.max((segment.count / total) * 100, segment.count > 0 ? 8 : 0)}%`,
  }));
}

export function getPipelineRecordsByStage(stage: PipelineStage): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => record.stage === stage);
}

export function getWonPipelineRecords(): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => WON_PIPELINE_STAGES.includes(record.stage));
}

export function getPostponedPipelineRecords(): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => POSTPONED_PIPELINE_STAGES.includes(record.stage));
}

export function getCmoFinishDutyRecords(): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => CMO_FINISH_DUTY_STAGES.includes(record.stage));
}

export function getFinishedPipelineRecords(): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => FINISHED_PIPELINE_STAGES.includes(record.stage));
}

export function getLostPipelineRecords(): NewWorkPipelineRecord[] {
  return getAllPipelineRecords().filter((record) => LOST_PIPELINE_STAGES.includes(record.stage));
}

export function getWonPipelineCount(): number {
  return getWonPipelineRecords().length;
}

export function getPostponedPipelineCount(): number {
  return getPostponedPipelineRecords().length;
}

export function getCmoFinishDutyCount(): number {
  return getCmoFinishDutyRecords().length;
}

export function getFinishedPipelineCount(): number {
  return getFinishedPipelineRecords().length;
}

export function getLostPipelineCount(): number {
  return getLostPipelineRecords().length;
}

export function getPipelineStageLabel(stage: PipelineStage): string {
  switch (stage) {
    case "awaiting_customer":
      return "Awaiting customer approval";
    case "awaiting_cto_start":
      return "Customer approved · Awaiting CTO work start";
    case "ongoing":
      return "Ongoing";
    case "awaiting_cmo_finish":
      return "Awaiting CMO close";
    case "completed":
      return "Completed";
    case "postponed":
      return "Postponed";
    case "lost":
      return "Lost — customer rejected";
    default:
      return stage;
  }
}

export function recordCustomerApproved(quotationId: string): NewWorkPipelineRecord | null {
  const updated = updateRecord(quotationId, {
    stage: "awaiting_cto_start",
    customerApprovedAt: Date.now(),
  });
  if (!updated) return null;

  pushNotification({
    title: "Customer approved quotation",
    message: `${updated.projectName} (${updated.quotationNo}) — CTO can approve work start.`,
    category: "approval",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo", "cto"],
  });
  return updated;
}

export function recordCustomerRejected(
  quotationId: string,
  report: string,
): NewWorkPipelineRecord | null {
  const trimmed = report.trim();
  if (!trimmed) return null;

  const updated = updateRecord(quotationId, {
    stage: "lost",
    customerRejectedAt: Date.now(),
    ctoRejectionReport: trimmed,
    ctoRejectionReportAt: Date.now(),
  });
  if (!updated) return null;

  pushNotification({
    title: "Work lost — customer rejected quotation",
    message: `${updated.projectName}: ${trimmed.slice(0, 120)}${trimmed.length > 120 ? "…" : ""}`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo", "cto"],
  });
  return updated;
}

export function approveWorkStart(quotationId: string): NewWorkPipelineRecord | null {
  const record = getNewWorkByQuotationId(quotationId);
  if (!record || record.stage !== "awaiting_cto_start") return null;

  const updated = updateRecord(quotationId, {
    stage: "ongoing",
    ctoStartApprovedAt: Date.now(),
  });
  if (!updated) return null;

  pushNotification({
    title: "Work started",
    message: `CTO approved start for ${updated.projectName} (${updated.quotationNo}). Now ongoing in delivery pipeline.`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo", "cto"],
  });
  return updated;
}

export function formatPipelineAmount(amount: number): string {
  return formatRupee(amount);
}

/** CTO marks work postponed — reason required. */
export function markWorkPostponed(
  quotationId: string,
  reason: string,
): NewWorkPipelineRecord | null {
  const trimmed = reason.trim();
  if (!trimmed) return null;

  const record = getNewWorkByQuotationId(quotationId);
  if (!record || record.stage !== "ongoing") return null;

  const updated = updateRecord(quotationId, {
    stage: "postponed",
    postponedReason: trimmed,
    postponedAt: Date.now(),
    ceoPostponeInquiryAt: undefined,
    ceoPostponeInquiryNote: undefined,
  });
  if (!updated) return null;

  pushNotification({
    title: "Work postponed",
    message: `${updated.projectName} (${updated.quotationNo}): ${trimmed.slice(0, 100)}${trimmed.length > 100 ? "…" : ""}`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo", "cto"],
  });
  return updated;
}

/** CTO updates or supplies postpone reason (e.g. after CEO inquiry). */
export function updatePostponedReason(
  quotationId: string,
  reason: string,
): NewWorkPipelineRecord | null {
  const trimmed = reason.trim();
  if (!trimmed) return null;

  const record = getNewWorkByQuotationId(quotationId);
  if (!record || record.stage !== "postponed") return null;

  const updated = updateRecord(quotationId, {
    postponedReason: trimmed,
    postponedAt: record.postponedAt ?? Date.now(),
    ceoPostponeInquiryAt: undefined,
    ceoPostponeInquiryNote: undefined,
  });
  if (!updated) return null;

  pushNotification({
    title: "Postpone reason updated",
    message: `${updated.projectName}: CTO provided postpone details.`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo"],
  });
  return updated;
}

/** CEO asks CTO to explain why work was postponed. */
export function ceoInquirePostponeReason(
  quotationId: string,
  note?: string,
): NewWorkPipelineRecord | null {
  const record = getNewWorkByQuotationId(quotationId);
  if (!record || record.stage !== "postponed") return null;

  const inquiryNote = note?.trim() || undefined;
  const updated = updateRecord(quotationId, {
    ceoPostponeInquiryAt: Date.now(),
    ceoPostponeInquiryNote: inquiryNote,
  });
  if (!updated) return null;

  pushNotification({
    title: "CEO requested postpone reason",
    message: inquiryNote
      ? `${updated.projectName}: ${inquiryNote.slice(0, 120)}${inquiryNote.length > 120 ? "…" : ""}`
      : `CEO asked for the reason ${updated.projectName} (${updated.quotationNo}) was postponed.`,
    category: "approval",
    actorRole: "ceo",
    targetRoles: ["cto"],
  });
  return updated;
}

/** CTO permits finish — work goes to CMO duty before closing. */
export function ctoPermitFinish(
  quotationId: string,
  note?: string,
): NewWorkPipelineRecord | null {
  const record = getNewWorkByQuotationId(quotationId);
  if (!record || !["ongoing", "postponed"].includes(record.stage)) return null;

  const updated = updateRecord(quotationId, {
    stage: "awaiting_cmo_finish",
    ctoFinishedPermittedAt: Date.now(),
    ctoFinishNote: note?.trim() || undefined,
  });
  if (!updated) return null;

  pushNotification({
    title: "CTO permitted finish — CMO action needed",
    message: `${updated.projectName} (${updated.quotationNo}) is ready for CMO to confirm and close.`,
    category: "approval",
    actorRole: "cto",
    targetRoles: ["cmo", "ceo"],
  });
  return updated;
}

/** CMO confirms delivery complete — moves to Finished work. */
export function cmoConfirmFinished(quotationId: string): NewWorkPipelineRecord | null {
  const record = getNewWorkByQuotationId(quotationId);
  if (!record || record.stage !== "awaiting_cmo_finish") return null;

  const updated = updateRecord(quotationId, {
    stage: "completed",
    cmoClosedAt: Date.now(),
  });
  if (!updated) return null;

  pushNotification({
    title: "Work finished & closed",
    message: `CMO confirmed completion for ${updated.projectName} (${updated.quotationNo}). Now in Finished work.`,
    category: "project",
    actorRole: "cmo",
    targetRoles: ["ceo", "cmo", "cto"],
  });
  return updated;
}

/** @deprecated Use markWorkPostponed or ctoPermitFinish */
export function updatePipelineDeliveryStatus(
  quotationId: string,
  stage: "completed" | "postponed",
  note?: string,
): NewWorkPipelineRecord | null {
  if (stage === "postponed") {
    return markWorkPostponed(quotationId, note ?? "");
  }
  return ctoPermitFinish(quotationId, note);
}
