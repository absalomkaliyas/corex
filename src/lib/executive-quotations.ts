import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { pushNotification } from "@/lib/executive-notifications";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";
import { getActiveOrganizationCompanyProfile } from "@/lib/organization-company-profile";
import { isWithinRestoreWindow } from "@/lib/executive-recycle-policy";
import { syncNewWorkFromSharedQuotation } from "@/lib/executive-quotation-new-works";
import type { ExecutiveTask } from "@/lib/executive-tasks";

export const QUOTATION_SERVICES = [
  "Software Development",
  "ERP Development",
  "Mobile Application Development",
  "Website Development",
  "Cloud Solutions",
  "Cybersecurity Services",
  "Network Infrastructure Setup",
  "Managed IT Services",
  "AI & Automation Solutions",
  "IT Consulting",
] as const;

export const QUOTATION_DELIVERABLES = [
  "Source Code",
  "Technical Documentation",
  "User Manual",
  "Training",
  "Deployment Support",
  "Security Report",
  "Infrastructure Documentation",
] as const;

export type QuotationService = (typeof QUOTATION_SERVICES)[number];
export type QuotationDeliverable = (typeof QUOTATION_DELIVERABLES)[number];

export interface QuotationLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface PaymentMilestone {
  id: string;
  milestone: string;
  percentage: number;
  amount: number;
}

export interface QuotationScopeItem {
  id: string;
  description: string;
}

export interface ApprovalBlock {
  name: string;
  position: string;
  signature: string;
  date: string;
}

export type QuotationStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "SHARED";

export interface ExecutiveQuotation {
  id: string;
  taskId: string;
  status: QuotationStatus;
  cmoApproved: boolean;
  ceoApproved: boolean;
  cmoApprovedAt?: number;
  ceoApprovedAt?: number;
  submittedAt?: number;
  sharedAt?: number;
  rejectedBy?: "cmo" | "ceo";
  rejectReason?: string;
  rejectedAt?: number;
  quotationNo: string;
  date: string;
  validUntil: string;
  clientName: string;
  companyName: string;
  contactPerson: string;
  address: string;
  phone: string;
  email: string;
  projectName: string;
  projectDuration: string;
  preparedBy: string;
  services: Record<QuotationService, boolean>;
  servicesOther: string;
  /** CTO-added scope lines beyond the standard service checklist. */
  scopeOfWorkItems: QuotationScopeItem[];
  lineItems: QuotationLineItem[];
  subtotal: number;
  discount: number;
  gstPercent: number;
  gstAmount: number;
  grandTotal: number;
  paymentSchedule: PaymentMilestone[];
  deliverables: Record<QuotationDeliverable, boolean>;
  deliverablesOther: string;
  supportPeriod: string;
  supportType: string;
  responseTime: string;
  terms: string[];
  clientApproval: ApprovalBlock;
  companyAuthorization: ApprovalBlock & { companySeal: string };
  notes: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
  deletedAt?: number;
  deletedBy?: "cto";
}

export interface QuotationDashboardStats {
  active: number;
  pendingApproval: number;
  rejected: number;
  deleted: number;
}

const STORAGE_KEY = "netzor-executive-quotations-v2-org";
export const QUOTATIONS_SYNC_EVENT = "netzor-quotations-sync";

export const DEFAULT_TERMS = [
  "This quotation is valid until the specified validity date.",
  "Additional requirements outside the agreed scope will be billed separately.",
  "Project work begins upon receipt of the agreed advance payment.",
  "Timeline may be adjusted based on client approvals and feedback.",
  "Ownership and intellectual property rights transfer upon full payment unless otherwise agreed.",
];

const DEFAULT_MILESTONES = [
  "Advance Payment",
  "Development Phase",
  "Testing & Deployment",
  "Final Payment",
];

function emptyServices(): Record<QuotationService, boolean> {
  return QUOTATION_SERVICES.reduce(
    (acc, service) => {
      acc[service] = false;
      return acc;
    },
    {} as Record<QuotationService, boolean>,
  );
}

function emptyDeliverables(): Record<QuotationDeliverable, boolean> {
  return QUOTATION_DELIVERABLES.reduce(
    (acc, item) => {
      acc[item] = false;
      return acc;
    },
    {} as Record<QuotationDeliverable, boolean>,
  );
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadAll(): ExecutiveQuotation[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<ExecutiveQuotation>(STORAGE_KEY, orgId);
}

function saveAll(quotations: ExecutiveQuotation[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, quotations);
}

export function broadcastQuotationsSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(QUOTATIONS_SYNC_EVENT));
}

function normalizeQuotation(quotation: ExecutiveQuotation & { ctoApproved?: boolean }): ExecutiveQuotation {
  return {
    ...quotation,
    status: quotation.status ?? "DRAFT",
    cmoApproved: quotation.cmoApproved ?? false,
    ceoApproved: quotation.ceoApproved ?? false,
    deleted: quotation.deleted ?? false,
    scopeOfWorkItems: quotation.scopeOfWorkItems ?? [],
  };
}

export function isQuotationManager(role: ExecutiveRoleId): boolean {
  return role === "cto";
}

export function isQuotationApprover(role: ExecutiveRoleId): boolean {
  return role === "cmo" || role === "ceo";
}

function isNotDeleted(q: ExecutiveQuotation): boolean {
  return !q.deleted;
}

export function loadAllQuotations(): ExecutiveQuotation[] {
  return loadAll()
    .map(normalizeQuotation)
    .filter(isNotDeleted)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getActiveQuotations(): ExecutiveQuotation[] {
  return loadAllQuotations().filter((q) => q.status !== "REJECTED");
}

export function getRejectedQuotations(): ExecutiveQuotation[] {
  return loadAllQuotations().filter((q) => q.status === "REJECTED");
}

export function getDeletedQuotations(): ExecutiveQuotation[] {
  return loadAll()
    .map(normalizeQuotation)
    .filter((q) => q.deleted)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

export function getQuotationDashboardStats(): QuotationDashboardStats {
  const activeItems = getActiveQuotations();
  return {
    active: activeItems.length,
    pendingApproval: activeItems.filter((q) => q.status === "PENDING_APPROVAL").length,
    rejected: getRejectedQuotations().length,
    deleted: getDeletedQuotations().length,
  };
}

export function canDeleteQuotation(role: ExecutiveRoleId, quotation: ExecutiveQuotation): boolean {
  return role === "cto" && !quotation.deleted;
}

export function getQuotationById(id: string): ExecutiveQuotation | null {
  const found = loadAll().find((q) => q.id === id);
  return found ? normalizeQuotation(found) : null;
}

export function getQuotationByTaskId(taskId: string): ExecutiveQuotation | null {
  const found = loadAll().find((q) => q.taskId === taskId && !q.deleted);
  return found ? normalizeQuotation(found) : null;
}

export function countQuotationsAwaitingRole(role: ExecutiveRoleId): number {
  return getActiveQuotations().filter((q) => canApproveQuotationAs(role, q)).length;
}

export function canApproveQuotationAs(role: ExecutiveRoleId, quotation: ExecutiveQuotation): boolean {
  if (quotation.deleted || quotation.status !== "PENDING_APPROVAL") return false;
  if (role === "cmo") return !quotation.cmoApproved;
  if (role === "ceo") return !quotation.ceoApproved;
  return false;
}

export function canRejectQuotationAs(role: ExecutiveRoleId, quotation: ExecutiveQuotation): boolean {
  if (quotation.deleted) return false;
  if (role !== "cmo" && role !== "ceo") return false;
  if (quotation.status === "DRAFT" || quotation.status === "SHARED" || quotation.status === "REJECTED") {
    return false;
  }
  return quotation.status === "PENDING_APPROVAL" || quotation.status === "APPROVED";
}

export function canShareQuotation(quotation: ExecutiveQuotation): boolean {
  return quotation.status === "APPROVED" || quotation.status === "SHARED";
}

export function getQuotationStatusLabel(quotation: ExecutiveQuotation): string {
  if (quotation.deleted) return "Deleted by CTO";
  if (quotation.status === "DRAFT") return "Draft";
  if (quotation.status === "PENDING_APPROVAL") {
    const parts: string[] = [];
    if (!quotation.cmoApproved) parts.push("CMO pending");
    if (!quotation.ceoApproved) parts.push("CEO pending");
    return parts.length ? parts.join(" · ") : "Pending approval";
  }
  if (quotation.status === "APPROVED") return "Approved — ready to share";
  if (quotation.status === "REJECTED") {
    const by = quotation.rejectedBy?.toUpperCase() ?? "Executive";
    return `Rejected by ${by}`;
  }
  return "Shared with customer";
}

export function getQuotationStatusColor(quotation: ExecutiveQuotation): string {
  if (quotation.deleted) return "bg-slate-600/20 text-slate-400 border-slate-500/30";
  if (quotation.status === "DRAFT") return "bg-slate-500/10 text-slate-300 border-slate-500/30";
  if (quotation.status === "PENDING_APPROVAL") return "bg-amber-500/10 text-amber-300 border-amber-500/30";
  if (quotation.status === "APPROVED") return "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
  if (quotation.status === "REJECTED") return "bg-red-500/10 text-red-300 border-red-500/30";
  return "bg-sky-500/10 text-sky-300 border-sky-500/30";
}

export function computeLineAmount(item: QuotationLineItem): number {
  return item.quantity * item.unitPrice;
}

export function computeTotals(input: {
  lineItems: QuotationLineItem[];
  discount: number;
  gstPercent: number;
}) {
  const subtotal = input.lineItems.reduce((sum, item) => sum + computeLineAmount(item), 0);
  const afterDiscount = Math.max(0, subtotal - input.discount);
  const gstAmount = (afterDiscount * input.gstPercent) / 100;
  const grandTotal = afterDiscount + gstAmount;
  return { subtotal, gstAmount, grandTotal };
}

export function createQuotationFromTask(task: ExecutiveTask, preparedBy: string): ExecutiveQuotation {
  const existing = getQuotationByTaskId(task.id);
  if (existing) return existing;

  const today = new Date().toISOString().slice(0, 10);
  const validUntil = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  const quotation: ExecutiveQuotation = {
    id: nextId("Q"),
    taskId: task.id,
    quotationNo: `QT-${task.id.replace("T-", "")}-${new Date().getFullYear()}`,
    date: today,
    validUntil,
    clientName: task.title,
    companyName: task.title,
    contactPerson: "",
    address: task.address,
    phone: task.contactMobile,
    email: task.contactEmail,
    projectName: task.title,
    projectDuration: `${task.startDate} to ${task.endDate}`,
    preparedBy,
    services: emptyServices(),
    servicesOther: "",
    scopeOfWorkItems: [],
    lineItems: [
      { id: nextId("L"), description: "", quantity: 1, unitPrice: 0 },
      { id: nextId("L"), description: "", quantity: 1, unitPrice: 0 },
    ],
    subtotal: 0,
    discount: 0,
    gstPercent: 18,
    gstAmount: 0,
    grandTotal: 0,
    paymentSchedule: DEFAULT_MILESTONES.map((milestone) => ({
      id: nextId("M"),
      milestone,
      percentage: 0,
      amount: 0,
    })),
    deliverables: emptyDeliverables(),
    deliverablesOther: "",
    supportPeriod: "",
    supportType: "",
    responseTime: "",
    terms: [...DEFAULT_TERMS],
    clientApproval: { name: "", position: "", signature: "", date: "" },
    companyAuthorization: {
      name: preparedBy,
      position: "Chief Technology Officer",
      signature: "",
      date: "",
      companySeal: "",
    },
    notes: "",
    status: "DRAFT",
    cmoApproved: false,
    ceoApproved: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  saveAll([quotation, ...loadAll()]);
  broadcastQuotationsSync();
  return quotation;
}

export function saveQuotation(
  quotation: ExecutiveQuotation,
  actorRole: ExecutiveRoleId,
): ExecutiveQuotation {
  const totals = computeTotals({
    lineItems: quotation.lineItems,
    discount: quotation.discount,
    gstPercent: quotation.gstPercent,
  });

  const existing = getQuotationById(quotation.id);
  const resetApproval =
    actorRole === "cto" &&
    existing &&
    (existing.status === "PENDING_APPROVAL" || existing.status === "APPROVED" || existing.status === "SHARED" || existing.status === "REJECTED");

  const updated: ExecutiveQuotation = {
    ...normalizeQuotation(quotation),
    ...totals,
    updatedAt: Date.now(),
    ...(resetApproval
      ? {
          status: "DRAFT" as const,
          cmoApproved: false,
          ceoApproved: false,
          cmoApprovedAt: undefined,
          ceoApprovedAt: undefined,
          submittedAt: undefined,
          sharedAt: undefined,
          rejectedBy: undefined,
          rejectReason: undefined,
          rejectedAt: undefined,
        }
      : {}),
  };

  const all = loadAll().map(normalizeQuotation);
  const index = all.findIndex((q) => q.id === updated.id);
  if (index === -1) {
    saveAll([updated, ...all]);
  } else {
    all[index] = updated;
    saveAll(all);
  }

  if (actorRole === "cto") {
    pushNotification({
      title: resetApproval ? "Quotation revised" : "Quotation saved",
      message: `CTO ${resetApproval ? "revised" : "saved"} quotation ${updated.quotationNo} for "${updated.projectName}".`,
      category: "project",
      actorRole: "cto",
      targetRoles: resetApproval ? ["ceo", "cmo"] : ["ceo", "cmo"],
    });
  }

  broadcastQuotationsSync();
  return updated;
}

function updateQuotationRecord(
  id: string,
  patch: Partial<ExecutiveQuotation>,
): ExecutiveQuotation | null {
  const all = loadAll().map(normalizeQuotation);
  const index = all.findIndex((q) => q.id === id);
  if (index === -1) return null;
  const updated = { ...all[index], ...patch, updatedAt: Date.now() };
  all[index] = updated;
  saveAll(all);
  broadcastQuotationsSync();
  return updated;
}

export function submitQuotationForApproval(quotationId: string): ExecutiveQuotation | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation || quotation.deleted || quotation.status !== "DRAFT") return null;

  const updated = updateQuotationRecord(quotationId, {
    status: "PENDING_APPROVAL",
    cmoApproved: false,
    ceoApproved: false,
    cmoApprovedAt: undefined,
    ceoApprovedAt: undefined,
    submittedAt: Date.now(),
    sharedAt: undefined,
  });
  if (!updated) return null;

  pushNotification({
    title: "Quotation submitted for approval",
    message: `CTO submitted quotation ${updated.quotationNo} for "${updated.projectName}". CMO & CEO review required.`,
    category: "approval",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo"],
  });
  return updated;
}

export function approveQuotation(
  quotationId: string,
  role: "cmo" | "ceo",
): ExecutiveQuotation | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation || quotation.deleted || !canApproveQuotationAs(role, quotation)) return null;

  const now = Date.now();
  const cmoApproved = role === "cmo" ? true : quotation.cmoApproved;
  const ceoApproved = role === "ceo" ? true : quotation.ceoApproved;
  const fullyApproved = cmoApproved && ceoApproved;

  const updated = updateQuotationRecord(quotationId, {
    cmoApproved,
    ceoApproved,
    cmoApprovedAt: role === "cmo" ? now : quotation.cmoApprovedAt,
    ceoApprovedAt: role === "ceo" ? now : quotation.ceoApprovedAt,
    status: fullyApproved ? "APPROVED" : "PENDING_APPROVAL",
  });
  if (!updated) return null;

  const roleLabel = role === "cmo" ? "CMO" : "CEO";
  pushNotification({
    title: fullyApproved ? "Quotation fully approved" : `Quotation approved by ${roleLabel}`,
    message: fullyApproved
      ? `Quotation ${updated.quotationNo} is approved. CTO can share with the customer.`
      : `${roleLabel} approved quotation ${updated.quotationNo}. Awaiting ${role === "cmo" ? "CEO" : "CMO"} approval.`,
    category: "approval",
    actorRole: role,
    targetRoles: fullyApproved ? ["cto"] : role === "cmo" ? ["ceo", "cto"] : ["cmo", "cto"],
  });
  return updated;
}

export function rejectQuotation(
  quotationId: string,
  role: "cmo" | "ceo",
  reason: string,
): ExecutiveQuotation | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation || quotation.deleted || !canRejectQuotationAs(role, quotation)) return null;

  const trimmedReason = reason.trim() || "Revision required before approval.";
  const updated = updateQuotationRecord(quotationId, {
    status: "REJECTED",
    cmoApproved: false,
    ceoApproved: false,
    cmoApprovedAt: undefined,
    ceoApprovedAt: undefined,
    rejectedBy: role,
    rejectReason: trimmedReason,
    rejectedAt: Date.now(),
    sharedAt: undefined,
  });
  if (!updated) return null;

  const roleLabel = role === "cmo" ? "CMO" : "CEO";
  pushNotification({
    title: "Quotation rejected",
    message: `${roleLabel} rejected quotation ${updated.quotationNo}: ${trimmedReason}`,
    category: "approval",
    actorRole: role,
    targetRoles: ["cto"],
  });
  return updated;
}

export function markQuotationShared(quotationId: string): ExecutiveQuotation | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation || quotation.deleted || !canShareQuotation(quotation)) return null;
  const updated = updateQuotationRecord(quotationId, {
    status: "SHARED",
    sharedAt: Date.now(),
  });
  if (updated) syncNewWorkFromSharedQuotation(updated);
  return updated;
}

export function canRestoreQuotation(quotation: ExecutiveQuotation): boolean {
  return Boolean(quotation.deleted && quotation.deletedAt && isWithinRestoreWindow(quotation.deletedAt));
}

export function restoreQuotation(quotationId: string): ExecutiveQuotation | "expired" | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation?.deleted) return null;
  if (!canRestoreQuotation(quotation)) return "expired";

  return updateQuotationRecord(quotationId, {
    deleted: false,
    deletedAt: undefined,
    deletedBy: undefined,
  });
}

export function permanentlyDeleteQuotation(quotationId: string): boolean {
  const quotation = getQuotationById(quotationId);
  if (!quotation?.deleted) return false;
  const all = loadAll();
  const next = all.filter((q) => q.id !== quotationId);
  if (next.length === all.length) return false;
  saveAll(next);
  broadcastQuotationsSync();
  return true;
}

export function deleteQuotation(quotationId: string): ExecutiveQuotation | null {
  const quotation = getQuotationById(quotationId);
  if (!quotation || quotation.deleted) return null;

  const updated = updateQuotationRecord(quotationId, {
    deleted: true,
    deletedAt: Date.now(),
    deletedBy: "cto",
  });
  if (!updated) return null;

  pushNotification({
    title: "Quotation deleted",
    message: `CTO deleted quotation ${updated.quotationNo} for "${updated.projectName}".`,
    category: "project",
    actorRole: "cto",
    targetRoles: ["ceo", "cmo"],
  });
  return updated;
}

export function formatQuotationTimestamp(timestamp?: number): string {
  if (!timestamp) return "—";
  const date = new Date(timestamp);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function buildQuotationShareMessage(quotation: ExecutiveQuotation): string {
  const company = getActiveOrganizationCompanyProfile();
  return [
    `${company.legalName} — Quotation`,
    `Quotation No: ${quotation.quotationNo}`,
    `Project: ${quotation.projectName}`,
    `Grand Total: ${formatRupee(quotation.grandTotal)}`,
    `Valid Until: ${quotation.validUntil}`,
    "",
    "Please find the detailed quotation PDF attached / downloaded separately.",
    company.tagline.trim() || "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatRupee(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
