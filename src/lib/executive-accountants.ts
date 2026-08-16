import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { pushNotification } from "@/lib/executive-notifications";
import { loadOrgValue, resolveSessionOrgId, saveOrgValue } from "@/lib/executive-org-scope";

export const ACCOUNTANTS_SYNC_EVENT = "netzor-accountants-sync";
export const MAX_ACCOUNTANTS = 20;

const STORAGE_KEY = "netzor-accountants-v2-org";

export type AccountantWorkStatus = "assigned" | "in_progress" | "completed" | "flagged";

export interface AccountantRecord {
  id: string;
  employeeId?: string;
  fullName: string;
  mobileNo: string;
  email: string;
  notes: string;
  isActive: boolean;
  createdAt: number;
  updatedAt: number;
}

export type AccountantInput = Omit<AccountantRecord, "id" | "createdAt" | "updatedAt">;

export interface AccountantWorkItem {
  id: string;
  accountantId: string;
  title: string;
  workDetails: string;
  status: AccountantWorkStatus;
  createdAt: number;
  updatedAt: number;
}

export type AccountantWorkInput = Pick<AccountantWorkItem, "accountantId" | "title" | "workDetails" | "status">;

export interface AccountantMistakeReport {
  id: string;
  accountantId: string;
  accountantName: string;
  subject: string;
  details: string;
  reportedByRole: "cmo";
  createdAt: number;
}

export type AccountantMistakeReportInput = Pick<
  AccountantMistakeReport,
  "accountantId" | "subject" | "details"
>;

interface AccountantStore {
  accountants: AccountantRecord[];
  workItems: AccountantWorkItem[];
  reports: AccountantMistakeReport[];
}

function emptyStore(): AccountantStore {
  return { accountants: [], workItems: [], reports: [] };
}

function loadStore(): AccountantStore {
  const orgId = resolveSessionOrgId();
  if (!orgId) return emptyStore();
  return loadOrgValue<AccountantStore>(STORAGE_KEY, orgId, emptyStore(), (partial) => ({
    accountants: (partial.accountants ?? []).map((record) => ({
      ...record,
      employeeId: record.employeeId ?? undefined,
    })),
    workItems: partial.workItems ?? [],
    reports: (partial.reports ?? []).sort((a, b) => b.createdAt - a.createdAt),
  }));
}

function saveStore(store: AccountantStore) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgValue(STORAGE_KEY, orgId, store);
}

export function broadcastAccountantsSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ACCOUNTANTS_SYNC_EVENT));
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function canManageAccountants(role: ExecutiveRoleId): boolean {
  return role === "ceo";
}

export function canControlAccountantWork(role: ExecutiveRoleId): boolean {
  return role === "cmo";
}

export function canViewAccountantModule(role: ExecutiveRoleId): boolean {
  return role === "ceo" || role === "cmo" || role === "cto";
}

export function loadAccountants(): AccountantRecord[] {
  return loadStore()
    .accountants.filter((record) => record.isActive)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function loadAllAccountants(): AccountantRecord[] {
  return loadStore().accountants.sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function getAccountantCount(): number {
  return loadAccountants().length;
}

export function getAccountantByEmployeeId(employeeId: string): AccountantRecord | null {
  return loadStore().accountants.find((record) => record.employeeId === employeeId) ?? null;
}

export function isEmployeeLinkedAccountant(record: AccountantRecord): boolean {
  return Boolean(record.employeeId);
}

export type EmployeeAccountantSource = {
  id: string;
  fullName: string;
  mobileNo: string;
  email: string;
  personalNotes: string;
  position: string;
  positionCategory: string;
  deleted?: boolean;
};

function buildAccountantNotesFromEmployee(source: EmployeeAccountantSource): string {
  const parts = [source.personalNotes.trim(), source.position.trim() ? `Position: ${source.position.trim()}` : ""]
    .filter(Boolean);
  return parts.join("\n");
}

function upsertAccountantInStore(
  store: AccountantStore,
  source: EmployeeAccountantSource,
): AccountantRecord | "limit" | null {
  if (source.positionCategory !== "accountant") return null;

  const fullName = source.fullName.trim();
  if (!fullName) return null;

  const existing = store.accountants.find((record) => record.employeeId === source.id);
  const now = Date.now();

  if (source.deleted) {
    if (!existing) return null;
    existing.isActive = false;
    existing.updatedAt = now;
    return existing;
  }

  if (existing) {
    existing.fullName = fullName;
    existing.mobileNo = source.mobileNo.trim();
    existing.email = source.email.trim();
    existing.isActive = true;
    existing.updatedAt = now;
    return existing;
  }

  const activeCount = store.accountants.filter((record) => record.isActive).length;
  if (activeCount >= MAX_ACCOUNTANTS) return "limit";

  const record: AccountantRecord = {
    id: nextId("ACC"),
    employeeId: source.id,
    fullName,
    mobileNo: source.mobileNo.trim(),
    email: source.email.trim(),
    notes: buildAccountantNotesFromEmployee(source),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  store.accountants = [record, ...store.accountants];
  return record;
}

export function upsertAccountantFromEmployeeSource(
  source: EmployeeAccountantSource,
): AccountantRecord | "limit" | null {
  if (source.positionCategory !== "accountant") {
    deactivateAccountantByEmployeeId(source.id);
    return null;
  }

  const store = loadStore();
  const result = upsertAccountantInStore(store, source);
  if (!result) return null;
  if (result === "limit") return "limit";

  saveStore(store);
  broadcastAccountantsSync();
  return result;
}

export function deactivateAccountantByEmployeeId(employeeId: string): boolean {
  const store = loadStore();
  const record = store.accountants.find((item) => item.employeeId === employeeId);
  if (!record || !record.isActive) return false;

  record.isActive = false;
  record.updatedAt = Date.now();
  saveStore(store);
  broadcastAccountantsSync();
  return true;
}

export function reactivateAccountantByEmployeeId(
  source: EmployeeAccountantSource,
): AccountantRecord | "limit" | null {
  return upsertAccountantFromEmployeeSource({ ...source, deleted: false });
}

export function removeAccountantByEmployeeId(employeeId: string): boolean {
  const store = loadStore();
  const target = store.accountants.find((record) => record.employeeId === employeeId);
  if (!target) return false;

  store.accountants = store.accountants.filter((record) => record.id !== target.id);
  store.workItems = store.workItems.filter((item) => item.accountantId !== target.id);
  saveStore(store);
  broadcastAccountantsSync();
  return true;
}

export function reconcileAccountantsFromEmployeeSources(sources: EmployeeAccountantSource[]): void {
  const store = loadStore();

  for (const source of sources) {
    if (source.positionCategory === "accountant") {
      upsertAccountantInStore(store, source);
    }
  }

  for (const record of store.accountants) {
    if (!record.employeeId) continue;
    const source = sources.find((item) => item.id === record.employeeId);
    if (!source || source.deleted || source.positionCategory !== "accountant") {
      record.isActive = false;
      record.updatedAt = Date.now();
    }
  }

  saveStore(store);
  broadcastAccountantsSync();
}

export function getAccountantById(id: string): AccountantRecord | null {
  return loadStore().accountants.find((record) => record.id === id) ?? null;
}

export function getRemainingAccountantSlots(): number {
  return Math.max(0, MAX_ACCOUNTANTS - loadAccountants().length);
}

function normalizeAccountantInput(input: AccountantInput): AccountantInput {
  return {
    fullName: input.fullName.trim(),
    mobileNo: input.mobileNo.trim(),
    email: input.email.trim(),
    notes: input.notes.trim(),
    isActive: input.isActive,
  };
}

export function createAccountant(input: AccountantInput): AccountantRecord | "limit" | null {
  const data = normalizeAccountantInput(input);
  if (!data.fullName) return null;

  const store = loadStore();
  const activeCount = store.accountants.filter((record) => record.isActive).length;
  if (data.isActive && activeCount >= MAX_ACCOUNTANTS) return "limit";

  const now = Date.now();
  const record: AccountantRecord = {
    id: nextId("ACC"),
    ...data,
    createdAt: now,
    updatedAt: now,
  };

  store.accountants = [record, ...store.accountants];
  saveStore(store);
  broadcastAccountantsSync();
  return record;
}

export function updateAccountant(id: string, input: AccountantInput): AccountantRecord | "limit" | null {
  const data = normalizeAccountantInput(input);
  if (!data.fullName) return null;

  const store = loadStore();
  const index = store.accountants.findIndex((record) => record.id === id);
  if (index === -1) return null;

  const wasActive = store.accountants[index].isActive;
  if (!wasActive && data.isActive) {
    const activeCount = store.accountants.filter((record) => record.isActive).length;
    if (activeCount >= MAX_ACCOUNTANTS) return "limit";
  }

  store.accountants[index] = {
    ...store.accountants[index],
    ...data,
    updatedAt: Date.now(),
  };

  saveStore(store);
  broadcastAccountantsSync();
  return store.accountants[index];
}

export function deleteAccountant(id: string): boolean {
  const store = loadStore();
  const next = store.accountants.filter((record) => record.id !== id);
  if (next.length === store.accountants.length) return false;
  store.accountants = next;
  store.workItems = store.workItems.filter((item) => item.accountantId !== id);
  saveStore(store);
  broadcastAccountantsSync();
  return true;
}

export function loadWorkItemsForAccountant(accountantId: string): AccountantWorkItem[] {
  return loadStore()
    .workItems.filter((item) => item.accountantId === accountantId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadWorkItemsForEmployee(employeeId: string): AccountantWorkItem[] {
  const accountant = getAccountantByEmployeeId(employeeId);
  if (!accountant?.isActive) return [];
  return loadWorkItemsForAccountant(accountant.id);
}

const ACCOUNTANT_SELF_WORK_STATUSES: AccountantWorkStatus[] = ["in_progress", "completed"];

export function canAccountantStaffSetWorkStatus(status: AccountantWorkStatus): boolean {
  return ACCOUNTANT_SELF_WORK_STATUSES.includes(status);
}

export function updateAccountantWorkByEmployee(
  employeeId: string,
  workItemId: string,
  status: AccountantWorkStatus,
): AccountantWorkItem | null | "not_allowed" {
  if (!canAccountantStaffSetWorkStatus(status)) return "not_allowed";

  const accountant = getAccountantByEmployeeId(employeeId);
  if (!accountant?.isActive) return null;

  const item = loadStore().workItems.find((entry) => entry.id === workItemId);
  if (!item || item.accountantId !== accountant.id) return null;

  return updateAccountantWork(workItemId, { status });
}

export function loadAllWorkItems(): AccountantWorkItem[] {
  return loadStore().workItems.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function createAccountantWork(input: AccountantWorkInput): AccountantWorkItem | null {
  const title = input.title.trim();
  const workDetails = input.workDetails.trim();
  if (!input.accountantId || !title) return null;
  if (!getAccountantById(input.accountantId)?.isActive) return null;

  const now = Date.now();
  const item: AccountantWorkItem = {
    id: nextId("ACW"),
    accountantId: input.accountantId,
    title,
    workDetails,
    status: input.status,
    createdAt: now,
    updatedAt: now,
  };

  const store = loadStore();
  store.workItems = [item, ...store.workItems];
  saveStore(store);
  broadcastAccountantsSync();

  const accountant = getAccountantById(input.accountantId);
  if (accountant) {
    pushNotification({
      title: `CMO work · ${accountant.fullName}`,
      message: `"${title}" assigned — accountant can view and complete it in their staff workspace.`,
      category: "system",
      actorRole: "cmo",
      targetRoles: ["ceo", "cmo"],
    });
  }

  return item;
}

export function updateAccountantWork(
  id: string,
  patch: Partial<Pick<AccountantWorkItem, "title" | "workDetails" | "status">>,
): AccountantWorkItem | null {
  const store = loadStore();
  const index = store.workItems.findIndex((item) => item.id === id);
  if (index === -1) return null;

  const title = patch.title !== undefined ? patch.title.trim() : store.workItems[index].title;
  const workDetails =
    patch.workDetails !== undefined ? patch.workDetails.trim() : store.workItems[index].workDetails;
  if (!title) return null;

  store.workItems[index] = {
    ...store.workItems[index],
    title,
    workDetails,
    status: patch.status ?? store.workItems[index].status,
    updatedAt: Date.now(),
  };

  saveStore(store);
  broadcastAccountantsSync();
  return store.workItems[index];
}

export function deleteAccountantWork(id: string): boolean {
  const store = loadStore();
  const next = store.workItems.filter((item) => item.id !== id);
  if (next.length === store.workItems.length) return false;
  store.workItems = next;
  saveStore(store);
  broadcastAccountantsSync();
  return true;
}

export function loadAccountantMistakeReports(): AccountantMistakeReport[] {
  return loadStore().reports;
}

export function loadMistakeReportsForAccountant(accountantId: string): AccountantMistakeReport[] {
  return loadStore()
    .reports.filter((report) => report.accountantId === accountantId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getAccountantMistakeReportCount(): number {
  return loadStore().reports.length;
}

export function createAccountantMistakeReport(
  input: AccountantMistakeReportInput,
): AccountantMistakeReport | null {
  const subject = input.subject.trim();
  const details = input.details.trim();
  if (!input.accountantId || !subject || !details) return null;

  const accountant = getAccountantById(input.accountantId);
  if (!accountant) return null;

  const report: AccountantMistakeReport = {
    id: nextId("ACR"),
    accountantId: accountant.id,
    accountantName: accountant.fullName,
    subject,
    details,
    reportedByRole: "cmo",
    createdAt: Date.now(),
  };

  const store = loadStore();
  store.reports = [report, ...store.reports];
  saveStore(store);
  broadcastAccountantsSync();

  pushNotification({
    title: `Accountant mistake · ${accountant.fullName}`,
    message: `${subject} — reported by CMO for CEO, CTO, and CMO review.`,
    category: "approval",
    actorRole: "cmo",
    targetRoles: ["ceo", "cto"],
  });

  return report;
}

export function formatAccountantWorkStatus(status: AccountantWorkStatus): string {
  switch (status) {
    case "assigned":
      return "Assigned";
    case "in_progress":
      return "In progress";
    case "completed":
      return "Completed";
    case "flagged":
      return "Flagged issue";
    default:
      return status;
  }
}
