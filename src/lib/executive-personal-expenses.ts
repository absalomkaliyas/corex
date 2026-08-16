import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { getExecutiveProfile, getExecutiveProfiles } from "@/lib/executive-profiles";
import { pushNotification } from "@/lib/executive-notifications";
import {
  expenseItemToInput,
  getExpenseTypeLabel,
  matchPayeeToExecutiveRole,
  type ExpenseLineInput,
  type ExpenseLineItem,
  type PersonalExpenseRecord,
  updateProfitEntryExpenseLine,
} from "@/lib/executive-finance";
import { loadOrgValue, resolveSessionOrgId, saveOrgValue } from "@/lib/executive-org-scope";

export const PERSONAL_EXPENSE_SYNC_EVENT = "netzor-personal-expense-sync";

export type PersonalExpenseInquiryStatus = "open" | "resolved" | "rejected";
export type PersonalExpenseEditStatus = "pending" | "applied" | "rejected";

export interface PersonalExpenseInquiry {
  id: string;
  recordId: string;
  profitEntryId: string;
  expenseItemId: string;
  ownerRole: ExecutiveRoleId;
  actorRole: ExecutiveRoleId;
  projectName: string;
  expenseLabel: string;
  amount: number;
  currencyKey: string;
  message: string;
  status: PersonalExpenseInquiryStatus;
  cmoReply?: string;
  /** @deprecated Use cmoReply */
  ceoReply?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PersonalExpenseEditRequest {
  id: string;
  recordId: string;
  profitEntryId: string;
  expenseItemId: string;
  ownerRole: ExecutiveRoleId;
  requestedBy: ExecutiveRoleId;
  projectName: string;
  expenseLabel: string;
  amount: number;
  currencyKey: string;
  proposedExpense: ExpenseLineInput;
  originalSnapshot: ExpenseLineItem;
  status: PersonalExpenseEditStatus;
  requestNote?: string;
  rejectionNote?: string;
  createdAt: number;
  updatedAt: number;
  appliedAt?: number;
  rejectedAt?: number;
}

interface PersonalExpenseStorage {
  inquiries: PersonalExpenseInquiry[];
  editRequests: PersonalExpenseEditRequest[];
  changeLogs: PersonalExpenseChangeLog[];
}

export type PersonalExpenseChangeType = "edit_applied" | "direct_edit";

export interface PersonalExpenseChangeLog {
  id: string;
  recordId: string;
  ownerRole: ExecutiveRoleId;
  changedBy: ExecutiveRoleId;
  changeType: PersonalExpenseChangeType;
  projectName: string;
  expenseLabel: string;
  currencyKey: string;
  previousAmount: number;
  newAmount: number;
  payeeName?: string;
  note?: string;
  changedAt: number;
}

export type PersonalExpenseReportScope = "all" | ExecutiveRoleId;
export type PersonalExpenseReportPeriod = "daily" | "monthly" | "yearly";

export interface PersonalExpenseReportSection {
  ownerRole: ExecutiveRoleId;
  ownerName: string;
  ownerLabel: string;
  changes: PersonalExpenseChangeLog[];
  subtotalPrevious: number;
  subtotalNew: number;
}

export interface PersonalExpenseReport {
  periodKind: PersonalExpenseReportPeriod;
  periodLabel: string;
  periodRangeLabel: string;
  scope: PersonalExpenseReportScope;
  scopeLabel: string;
  reportTitle: string;
  generatedAt: number;
  sections: PersonalExpenseReportSection[];
  totalChanges: number;
  totalPreviousAmount: number;
  totalNewAmount: number;
}

/** @deprecated Use PersonalExpenseReport */
export type PersonalExpenseAnnualReport = PersonalExpenseReport;

export interface PersonalExpenseReportParams {
  periodKind: PersonalExpenseReportPeriod;
  anchor: Date;
  scope: PersonalExpenseReportScope;
}

export const FINANCIAL_YEAR_START_MONTH = 3;

const STORAGE_KEY = "netzor-executive-personal-expenses-v2-org";

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeInquiry(
  inquiry: PersonalExpenseInquiry & { ceoReply?: string },
): PersonalExpenseInquiry {
  return {
    ...inquiry,
    cmoReply: inquiry.cmoReply ?? inquiry.ceoReply,
  };
}

function emptyStorage(): PersonalExpenseStorage {
  return { inquiries: [], editRequests: [], changeLogs: [] };
}

function loadStorage(): PersonalExpenseStorage {
  const orgId = resolveSessionOrgId();
  if (!orgId) return emptyStorage();
  return loadOrgValue<PersonalExpenseStorage>(STORAGE_KEY, orgId, emptyStorage(), (partial) => ({
    inquiries: (partial.inquiries ?? []).map((item) =>
      normalizeInquiry(item as PersonalExpenseInquiry & { ceoReply?: string }),
    ),
    editRequests: partial.editRequests ?? [],
    changeLogs: partial.changeLogs ?? [],
  }));
}

function recordCmoChange(
  input: Omit<PersonalExpenseChangeLog, "id" | "changedBy" | "changedAt">,
) {
  const data = loadStorage();
  data.changeLogs.unshift({
    ...input,
    id: nextId("PEL"),
    changedBy: "cmo",
    changedAt: Date.now(),
  });
  saveStorage(data);
}

export function getCurrentFinancialYearStart(now = new Date()): number {
  const year = now.getFullYear();
  return now.getMonth() >= FINANCIAL_YEAR_START_MONTH ? year : year - 1;
}

export function getFinancialYearRange(fyStartYear: number): {
  start: number;
  end: number;
  label: string;
  rangeLabel: string;
} {
  const start = new Date(fyStartYear, FINANCIAL_YEAR_START_MONTH, 1, 0, 0, 0, 0).getTime();
  const end = new Date(fyStartYear + 1, FINANCIAL_YEAR_START_MONTH, 0, 23, 59, 59, 999).getTime();
  const endYearShort = String(fyStartYear + 1).slice(-2);
  return {
    start,
    end,
    label: `FY ${fyStartYear}-${endYearShort}`,
    rangeLabel: `Apr ${fyStartYear} – Mar ${fyStartYear + 1}`,
  };
}

export function getFinancialYearOptions(count = 6): number[] {
  const current = getCurrentFinancialYearStart();
  return Array.from({ length: count }, (_, index) => current - index);
}

export function getExpenseReportPeriodRange(
  periodKind: PersonalExpenseReportPeriod,
  anchor: Date,
): { start: number; end: number; label: string; rangeLabel: string } {
  if (periodKind === "daily") {
    const start = new Date(anchor);
    start.setHours(0, 0, 0, 0);
    const end = new Date(anchor);
    end.setHours(23, 59, 59, 999);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: "Daily Expense Report",
      rangeLabel: anchor.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    };
  }

  if (periodKind === "monthly") {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
    return {
      start: start.getTime(),
      end: end.getTime(),
      label: "Monthly Expense Report",
      rangeLabel: anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    };
  }

  const fyStart =
    anchor.getMonth() >= FINANCIAL_YEAR_START_MONTH ? anchor.getFullYear() : anchor.getFullYear() - 1;
  const fy = getFinancialYearRange(fyStart);
  return {
    start: fy.start,
    end: fy.end,
    label: "Financial Year Expense Report",
    rangeLabel: fy.rangeLabel,
  };
}

export function getAllCmoChangeLogs(): PersonalExpenseChangeLog[] {
  return loadStorage()
    .changeLogs.filter((log) => log.changedBy === "cmo")
    .sort((a, b) => b.changedAt - a.changedAt);
}

export function getCmoChangeLogCount(): number {
  return loadStorage().changeLogs.filter((log) => log.changedBy === "cmo").length;
}

export function canViewEditedExpensesFolder(role: ExecutiveRoleId): boolean {
  return role === "cmo" || role === "ceo";
}

/** @deprecated Use canViewEditedExpensesFolder */
export function canAccessEditedExpenseReport(role: ExecutiveRoleId): boolean {
  return canViewEditedExpensesFolder(role);
}

export function getCmoChangeLogsForPeriod(
  periodKind: PersonalExpenseReportPeriod,
  anchor: Date,
  scope: PersonalExpenseReportScope = "all",
): PersonalExpenseChangeLog[] {
  const { start, end } = getExpenseReportPeriodRange(periodKind, anchor);
  return getAllCmoChangeLogs().filter((log) => {
    if (log.changedAt < start || log.changedAt > end) return false;
    if (scope !== "all" && log.ownerRole !== scope) return false;
    return true;
  });
}

/** @deprecated Use getCmoChangeLogsForPeriod */
export function getCmoChangeLogsForFinancialYear(
  fyStartYear: number,
  scope: PersonalExpenseReportScope = "all",
): PersonalExpenseChangeLog[] {
  return getCmoChangeLogsForPeriod(
    "yearly",
    new Date(fyStartYear, FINANCIAL_YEAR_START_MONTH, 1),
    scope,
  );
}

function buildReportScopeLabel(scope: PersonalExpenseReportScope): string {
  if (scope === "all") return "All executives (common report)";
  const profile = getExecutiveProfile(scope);
  return `${profile.name} (${profile.label})`;
}

export function buildPersonalExpenseReport(
  params: PersonalExpenseReportParams,
): PersonalExpenseReport {
  const period = getExpenseReportPeriodRange(params.periodKind, params.anchor);
  const changes = getCmoChangeLogsForPeriod(params.periodKind, params.anchor, params.scope);
  const roles: ExecutiveRoleId[] =
    params.scope === "all" ? ["ceo", "cmo", "cto"] : [params.scope];

  const sections: PersonalExpenseReportSection[] = roles
    .map((ownerRole) => {
      const sectionChanges = changes.filter((log) => log.ownerRole === ownerRole);
      if (sectionChanges.length === 0 && params.scope === "all") return null;
      const profile = getExecutiveProfile(ownerRole);
      return {
        ownerRole,
        ownerName: profile.name,
        ownerLabel: profile.label,
        changes: sectionChanges,
        subtotalPrevious: sectionChanges.reduce((sum, log) => sum + log.previousAmount, 0),
        subtotalNew: sectionChanges.reduce((sum, log) => sum + log.newAmount, 0),
      };
    })
    .filter((section): section is PersonalExpenseReportSection => section !== null && section.changes.length > 0);

  return {
    periodKind: params.periodKind,
    periodLabel: period.label,
    periodRangeLabel: period.rangeLabel,
    scope: params.scope,
    scopeLabel: buildReportScopeLabel(params.scope),
    reportTitle: "Expense Report",
    generatedAt: Date.now(),
    sections,
    totalChanges: changes.length,
    totalPreviousAmount: changes.reduce((sum, log) => sum + log.previousAmount, 0),
    totalNewAmount: changes.reduce((sum, log) => sum + log.newAmount, 0),
  };
}

function saveStorage(data: PersonalExpenseStorage) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgValue(STORAGE_KEY, orgId, data);
}

export function broadcastPersonalExpenseSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PERSONAL_EXPENSE_SYNC_EVENT));
}

function notifyRoles(
  title: string,
  message: string,
  actorRole: ExecutiveRoleId,
  targetRoles: ExecutiveRoleId[],
) {
  const uniqueTargets = Array.from(new Set(targetRoles));
  pushNotification({
    title,
    message,
    category: "approval",
    actorRole,
    targetRoles: uniqueTargets,
  });
}

function notifyPersonalExpenseEdit(
  title: string,
  message: string,
  actorRole: ExecutiveRoleId,
  ownerRole: ExecutiveRoleId,
) {
  const targets: ExecutiveRoleId[] = ["ceo", "cmo", "cto", ownerRole];
  for (const role of targets) {
    if (role === actorRole) continue;
    pushNotification({
      title,
      message,
      category: "approval",
      actorRole,
      targetRoles: [role],
    });
  }
}

export function getOpenInquiries(): PersonalExpenseInquiry[] {
  return loadStorage()
    .inquiries.filter((item) => item.status === "open")
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getPendingEditRequests(): PersonalExpenseEditRequest[] {
  return loadStorage()
    .editRequests.filter((item) => item.status === "pending")
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function isPersonalExpenseDetailsEditor(role: ExecutiveRoleId): boolean {
  return role === "cmo";
}

export function canWatchPersonalExpenseDetails(role: ExecutiveRoleId): boolean {
  return role === "ceo";
}

export function getPersonalExpenseDetailsOpenCount(): number {
  const data = loadStorage();
  return (
    data.inquiries.filter((item) => item.status === "open").length +
    data.editRequests.filter((item) => item.status === "pending").length
  );
}

export function getInquiriesForRecord(recordId: string): PersonalExpenseInquiry[] {
  return loadStorage()
    .inquiries.filter((item) => item.recordId === recordId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getEditRequestsForRecord(recordId: string): PersonalExpenseEditRequest[] {
  return loadStorage()
    .editRequests.filter((item) => item.recordId === recordId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function submitPersonalExpenseInquiry(
  record: PersonalExpenseRecord,
  actorRole: ExecutiveRoleId,
  message: string,
): PersonalExpenseInquiry | null {
  const trimmed = message.trim();
  if (!trimmed) return null;

  const inquiry: PersonalExpenseInquiry = {
    id: nextId("PEI"),
    recordId: record.id,
    profitEntryId: record.profitEntryId,
    expenseItemId: record.expenseItem.id,
    ownerRole: matchPayeeToExecutiveRole(record.expenseItem.paidToName) ?? actorRole,
    actorRole,
    projectName: record.projectName,
    expenseLabel: getExpenseTypeLabel(record.expenseItem),
    amount: record.expenseItem.amount,
    currencyKey: record.currencyKey,
    message: trimmed,
    status: "open",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const data = loadStorage();
  data.inquiries.unshift(inquiry);
  saveStorage(data);
  broadcastPersonalExpenseSync();

  notifyRoles(
    "Personal expense inquiry",
    `${getExecutiveProfile(actorRole).label} asked about ${inquiry.expenseLabel} (${record.projectName}): ${trimmed}`,
    actorRole,
    ["cmo", "ceo"],
  );

  return inquiry;
}

export function submitPersonalExpenseEditRequest(
  record: PersonalExpenseRecord,
  requestedBy: ExecutiveRoleId,
  proposedExpense: ExpenseLineInput,
  requestNote?: string,
): PersonalExpenseEditRequest | null {
  const request: PersonalExpenseEditRequest = {
    id: nextId("PEE"),
    recordId: record.id,
    profitEntryId: record.profitEntryId,
    expenseItemId: record.expenseItem.id,
    ownerRole: requestedBy,
    requestedBy,
    projectName: record.projectName,
    expenseLabel: getExpenseTypeLabel(record.expenseItem),
    amount: record.expenseItem.amount,
    currencyKey: record.currencyKey,
    proposedExpense,
    originalSnapshot: record.expenseItem,
    status: "pending",
    requestNote: requestNote?.trim() || undefined,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const data = loadStorage();
  data.editRequests = data.editRequests.filter(
    (item) => !(item.recordId === record.id && item.status === "pending"),
  );
  data.editRequests.unshift(request);
  saveStorage(data);
  broadcastPersonalExpenseSync();

  notifyRoles(
    "Personal expense edit request",
    `${getExecutiveProfile(requestedBy).label} requested changes to ${request.expenseLabel} (${record.projectName}).`,
    requestedBy,
    ["ceo"],
  );

  return request;
}

export function resolvePersonalExpenseInquiry(
  inquiryId: string,
  cmoReply?: string,
  resolvedBy: ExecutiveRoleId = "cmo",
): PersonalExpenseInquiry | null {
  const data = loadStorage();
  const index = data.inquiries.findIndex((item) => item.id === inquiryId);
  if (index === -1 || data.inquiries[index].status !== "open") return null;

  const updated: PersonalExpenseInquiry = {
    ...data.inquiries[index],
    status: "resolved",
    cmoReply: cmoReply?.trim() || undefined,
    updatedAt: Date.now(),
  };
  data.inquiries[index] = updated;
  saveStorage(data);
  broadcastPersonalExpenseSync();

  notifyRoles(
    "Personal expense inquiry resolved",
    `${getExecutiveProfile(resolvedBy).label} resolved the inquiry about ${updated.expenseLabel}.${cmoReply ? ` Reply: ${cmoReply}` : ""}`,
    resolvedBy,
    ["ceo", updated.ownerRole],
  );

  if (updated.ownerRole !== "ceo") {
    pushNotification({
      title: "Personal expense inquiry resolved",
      message: `CMO resolved your question about ${updated.expenseLabel}.${cmoReply ? ` Reply: ${cmoReply}` : ""}`,
      category: "approval",
      actorRole: resolvedBy,
      targetRoles: [updated.ownerRole],
    });
  }

  return updated;
}

export function rejectPersonalExpenseInquiry(
  inquiryId: string,
  cmoReply?: string,
  rejectedBy: ExecutiveRoleId = "cmo",
): PersonalExpenseInquiry | null {
  const data = loadStorage();
  const index = data.inquiries.findIndex((item) => item.id === inquiryId);
  if (index === -1 || data.inquiries[index].status !== "open") return null;

  const reason = cmoReply?.trim() || "Request rejected by CMO.";
  const updated: PersonalExpenseInquiry = {
    ...data.inquiries[index],
    status: "rejected",
    cmoReply: reason,
    updatedAt: Date.now(),
  };
  data.inquiries[index] = updated;
  saveStorage(data);
  broadcastPersonalExpenseSync();

  notifyRoles(
    "Personal expense inquiry rejected",
    `${getExecutiveProfile(rejectedBy).label} rejected the inquiry about ${updated.expenseLabel}. Reason: ${reason}`,
    rejectedBy,
    ["ceo", updated.actorRole, updated.ownerRole],
  );

  if (updated.actorRole !== "ceo") {
    pushNotification({
      title: "Personal expense inquiry rejected",
      message: `CMO rejected your question about ${updated.expenseLabel}. Reason: ${reason}`,
      category: "approval",
      actorRole: rejectedBy,
      targetRoles: [updated.actorRole],
    });
  }

  return updated;
}

export function rejectPersonalExpenseEditRequest(
  editId: string,
  rejectionNote?: string,
  rejectedBy: ExecutiveRoleId = "cmo",
): PersonalExpenseEditRequest | null {
  const data = loadStorage();
  const index = data.editRequests.findIndex((item) => item.id === editId);
  if (index === -1 || data.editRequests[index].status !== "pending") return null;

  const reason = rejectionNote?.trim() || "Edit request rejected by CMO.";
  const request = data.editRequests[index];
  const updated: PersonalExpenseEditRequest = {
    ...request,
    status: "rejected",
    rejectionNote: reason,
    updatedAt: Date.now(),
    rejectedAt: Date.now(),
  };
  data.editRequests[index] = updated;
  saveStorage(data);
  broadcastPersonalExpenseSync();

  notifyRoles(
    "Personal expense edit rejected",
    `${getExecutiveProfile(rejectedBy).label} rejected the edit request for ${updated.expenseLabel}. Reason: ${reason}`,
    rejectedBy,
    ["ceo", request.ownerRole, request.requestedBy],
  );

  pushNotification({
    title: "Personal expense edit rejected",
    message: `CMO rejected your requested changes to ${updated.expenseLabel}. Reason: ${reason}`,
    category: "approval",
    actorRole: rejectedBy,
    targetRoles: [request.requestedBy],
  });

  return updated;
}

export function applyPersonalExpenseEditRequest(
  editId: string,
  finalExpense: ExpenseLineInput,
  appliedBy: ExecutiveRoleId = "cmo",
): PersonalExpenseEditRequest | null {
  const data = loadStorage();
  const index = data.editRequests.findIndex((item) => item.id === editId);
  if (index === -1 || data.editRequests[index].status !== "pending") return null;

  const request = data.editRequests[index];
  const updatedEntry = updateProfitEntryExpenseLine(
    request.profitEntryId,
    request.expenseItemId,
    finalExpense,
  );
  if (!updatedEntry) return null;

  const updated: PersonalExpenseEditRequest = {
    ...request,
    proposedExpense: finalExpense,
    status: "applied",
    updatedAt: Date.now(),
    appliedAt: Date.now(),
  };
  data.editRequests[index] = updated;
  saveStorage(data);
  broadcastPersonalExpenseSync();

  if (appliedBy === "cmo") {
    recordCmoChange({
      recordId: request.recordId,
      ownerRole: request.ownerRole,
      changeType: "edit_applied",
      projectName: request.projectName,
      expenseLabel: updated.expenseLabel,
      currencyKey: request.currencyKey,
      previousAmount: request.originalSnapshot.amount,
      newAmount: finalExpense.amount,
      payeeName: finalExpense.paidToName,
      note: request.requestNote,
    });
  }

  notifyPersonalExpenseEdit(
    "Personal expense updated",
    `${getExecutiveProfile(appliedBy).label} updated ${updated.expenseLabel} for ${getExecutiveProfile(request.ownerRole).name}.`,
    appliedBy,
    request.ownerRole,
  );

  pushNotification({
    title: "Personal expense updated",
    message: `${getExecutiveProfile(appliedBy).label} updated ${updated.expenseLabel} for ${getExecutiveProfile(request.ownerRole).name}.`,
    category: "approval",
    actorRole: appliedBy,
    targetRoles: ["ceo"],
  });

  return updated;
}

export function applyPersonalExpenseDirectEdit(
  record: PersonalExpenseRecord,
  finalExpense: ExpenseLineInput,
  appliedBy: ExecutiveRoleId,
): boolean {
  const updatedEntry = updateProfitEntryExpenseLine(
    record.profitEntryId,
    record.expenseItem.id,
    finalExpense,
  );
  if (!updatedEntry) return false;

  const data = loadStorage();
  data.editRequests = data.editRequests.filter(
    (item) => !(item.recordId === record.id && item.status === "pending"),
  );
  saveStorage(data);
  broadcastPersonalExpenseSync();

  const ownerRole = matchPayeeToExecutiveRole(record.expenseItem.paidToName) ?? "cmo";
  if (appliedBy === "cmo") {
    recordCmoChange({
      recordId: record.id,
      ownerRole,
      changeType: "direct_edit",
      projectName: record.projectName,
      expenseLabel: getExpenseTypeLabel(record.expenseItem),
      currencyKey: record.currencyKey,
      previousAmount: record.expenseItem.amount,
      newAmount: finalExpense.amount,
      payeeName: finalExpense.paidToName,
    });
  }

  notifyPersonalExpenseEdit(
    "Personal expense updated",
    `${getExecutiveProfile(appliedBy).label} updated ${getExpenseTypeLabel(record.expenseItem)} for ${getExecutiveProfile(ownerRole).name}.`,
    appliedBy,
    ownerRole,
  );

  if (appliedBy !== "ceo") {
    pushNotification({
      title: "Personal expense updated",
      message: `${getExecutiveProfile(appliedBy).label} updated a personal expense record.`,
      category: "approval",
      actorRole: appliedBy,
      targetRoles: ["ceo"],
    });
  }

  return true;
}

export function getCmoChangeLogsForExecutive(role: ExecutiveRoleId): PersonalExpenseChangeLog[] {
  return getAllCmoChangeLogs().filter((log) => log.ownerRole === role);
}

export function getExecutiveCmoExpenseReportCount(role: ExecutiveRoleId): number {
  return getCmoChangeLogsForExecutive(role).length;
}

export function canAccessExecutiveCmoExpenseReport(role: ExecutiveRoleId): boolean {
  return role === "ceo" || role === "cmo" || role === "cto";
}

export function getExecutiveCmoExpenseReportFolderTitle(role: ExecutiveRoleId): string {
  return "CMO Report about Expenses";
}

export function getPersonalExpenseFolderTitle(_role?: ExecutiveRoleId): string {
  return "My Expense";
}
