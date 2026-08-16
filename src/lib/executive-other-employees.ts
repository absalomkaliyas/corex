import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  formatBoardExecutiveRole,
  getBoardExecutiveRoster,
  type BoardExecutiveRole,
} from "@/lib/executive-board-roster";
import {
  findActiveOrganizationByName,
  getActiveCeoOrgId,
  getCeoOrganizationById,
  countEmployeesForOrganization,
} from "@/lib/executive-admin";
import { assertSameOrg, resolveSessionOrgId } from "@/lib/executive-org-scope";
import { pushStaffJoinRequestAlert } from "@/lib/executive-notifications";
import { formatRestoreDeadlineLabel, isWithinRestoreWindow } from "@/lib/executive-recycle-policy";
import {
  deactivateAccountantByEmployeeId,
  removeAccountantByEmployeeId,
  upsertAccountantFromEmployeeSource,
  type EmployeeAccountantSource,
} from "@/lib/executive-accountants";

function toEmployeeAccountantSource(record: OtherEmployeeRecord): EmployeeAccountantSource {
  return {
    id: record.id,
    fullName: record.fullName,
    mobileNo: record.mobileNo,
    email: record.email,
    personalNotes: record.personalNotes,
    position: record.position,
    positionCategory: record.positionCategory,
    deleted: record.deleted,
  };
}

function syncAccountantForEmployee(record: OtherEmployeeRecord): void {
  if (record.positionCategory === "accountant" && !record.deleted) {
    upsertAccountantFromEmployeeSource(toEmployeeAccountantSource(record));
    return;
  }
  deactivateAccountantByEmployeeId(record.id);
}


export const OTHER_EMPLOYEES_SYNC_EVENT = "netzor-other-employees-sync";
export const STAFF_JOIN_LIVE_SYNC_EVENT = "netzor-staff-join-live-sync";
export const STAFF_JOIN_APPROVER_ROLES: BoardExecutiveRole[] = ["md", "ceo", "cmo", "cto"];
/** @deprecated Use STAFF_JOIN_APPROVER_ROLES */
export const STAFF_JOIN_EXECUTIVE_ROLES = STAFF_JOIN_APPROVER_ROLES.filter(
  (role): role is ExecutiveRoleId => role !== "md",
);

export const STAFF_JOIN_APPROVER_LABEL = "Managing Director, CEO, CMO, or CTO";
export const STAFF_JOIN_APPROVER_LABEL_SHORT = "MD, CEO, CMO, or CTO";

const LIVE_JOIN_STORAGE_KEY = "netzor-staff-join-live-v1";

export const MAX_ORG_STAFF = 1000;
export const DEFAULT_CEO_ORG_ID = "CEOORG-default-netzor";
export const MAX_STAFF_ACCOUNTANTS = 20;
export const MAX_STAFF_HR = 10;

export const STAFF_POSITION_CATEGORIES = ["accountant", "hr", "other"] as const;
export type StaffPositionCategory = (typeof STAFF_POSITION_CATEGORIES)[number];

const STORAGE_KEY = "netzor-other-employees-v1";

export type StaffSaveResult =
  | OtherEmployeeRecord
  | "staff_limit"
  | "accountant_limit"
  | "hr_limit"
  | "invalid_pin"
  | "pin_in_use"
  | null;

export type StaffPortalSetupOptions = {
  enablePortal: boolean;
  accessPin?: string;
};

export interface OtherEmployeeRecord {
  id: string;
  ceoOrgId: string;
  fullName: string;
  positionCategory: StaffPositionCategory;
  position: string;
  employmentDuration: string;
  isTemporary: boolean;
  duties: string;
  assignedWork: string;
  mobileNo: string;
  email: string;
  address: string;
  emergencyContact: string;
  personalNotes: string;
  portalEnabled: boolean;
  accessPin: string;
  joinRequestSubmittedAt: number;
  joinApproved: boolean;
  joinApprovedByExecutiveRole: BoardExecutiveRole | "";
  joinApprovedByStaffId: string;
  joinApprovedByName: string;
  joinApprovedAt: number;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
  deletedAt?: number;
  isStopped?: boolean;
  stoppedAt?: number;
}

export type OtherEmployeeInput = Omit<
  OtherEmployeeRecord,
  | "id"
  | "createdAt"
  | "updatedAt"
  | "portalEnabled"
  | "accessPin"
  | "joinRequestSubmittedAt"
  | "joinApproved"
  | "joinApprovedByExecutiveRole"
  | "joinApprovedByStaffId"
  | "joinApprovedByName"
  | "joinApprovedAt"
>;

function resolveCeoOrgId(orgId?: string | null): string | null {
  if (orgId?.trim()) return orgId.trim();
  return resolveSessionOrgId();
}

interface StaffJoinLiveRecord {
  staffId: string;
  ceoOrgId: string;
  submittedAt: number;
}

function loadLiveJoinRecords(): StaffJoinLiveRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LIVE_JOIN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StaffJoinLiveRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLiveJoinRecords(records: StaffJoinLiveRecord[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LIVE_JOIN_STORAGE_KEY, JSON.stringify(records));
}

export function broadcastStaffJoinLiveSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(STAFF_JOIN_LIVE_SYNC_EVENT));
}

function registerStaffJoinLiveRequest(staff: OtherEmployeeRecord, submittedAt: number) {
  const records = loadLiveJoinRecords().filter((entry) => entry.staffId !== staff.id);
  records.push({
    staffId: staff.id,
    ceoOrgId: staff.ceoOrgId,
    submittedAt,
  });
  saveLiveJoinRecords(records);
  broadcastStaffJoinLiveSync();
}

function clearStaffJoinLiveRequest(staffId: string) {
  const records = loadLiveJoinRecords();
  const next = records.filter((entry) => entry.staffId !== staffId);
  if (next.length === records.length) return;
  saveLiveJoinRecords(next);
  broadcastStaffJoinLiveSync();
}

function orgEmployeeLimit(orgId: string): number {
  const org = getCeoOrganizationById(orgId);
  return org?.maxEmployees ?? MAX_ORG_STAFF;
}

function recordsForOrg(records: OtherEmployeeRecord[], orgId: string): OtherEmployeeRecord[] {
  return records.filter((record) => record.ceoOrgId === orgId);
}

function isActiveEmployee(record: OtherEmployeeRecord): boolean {
  return !record.deleted;
}

function nextId(): string {
  return `EMP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function generateAccessPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function generateStaffAccessPinValue(): string {
  return generateAccessPin();
}

export function validateStaffAccessPinFormat(pin: string): boolean {
  const trimmed = pin.trim();
  return /^\d{4,8}$/.test(trimmed);
}

export function isStaffAccessPinAvailable(
  ceoOrgId: string,
  pin: string,
  excludeStaffId?: string,
): boolean {
  const trimmed = pin.trim();
  if (!trimmed) return false;
  return !recordsForOrg(loadRaw(), ceoOrgId).some(
    (record) =>
      record.id !== excludeStaffId &&
      record.portalEnabled &&
      record.accessPin.trim() === trimmed,
  );
}

function normalizeCategory(value?: string): StaffPositionCategory {
  return STAFF_POSITION_CATEGORIES.includes(value as StaffPositionCategory)
    ? (value as StaffPositionCategory)
    : "other";
}

function shouldAutoEnablePortal(data: Pick<OtherEmployeeInput, "position" | "duties" | "assignedWork">): boolean {
  return Boolean(data.position.trim() && (data.duties.trim() || data.assignedWork.trim()));
}

function namesMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function hasBoardJoinApproverRole(role: string): role is BoardExecutiveRole {
  return STAFF_JOIN_APPROVER_ROLES.includes(role as BoardExecutiveRole);
}

export function canApproveStaffJoinAsBoardRole(role: BoardExecutiveRole): boolean {
  return STAFF_JOIN_APPROVER_ROLES.includes(role);
}

/** @deprecated Use canApproveStaffJoinAsBoardRole */
export function canApproveStaffJoinAsExecutive(role: ExecutiveRoleId): boolean {
  return STAFF_JOIN_APPROVER_ROLES.includes(role);
}

export function loadExecutiveJoinApproverOptions(ceoOrgId: string) {
  const roster = getBoardExecutiveRoster(ceoOrgId);
  return STAFF_JOIN_APPROVER_ROLES.map((role) => ({
    role,
    label: formatBoardExecutiveRole(role),
    name: roster.slots[role].fullName,
  }));
}

export function loadPendingStaffJoinRequests(ceoOrgId?: string | null): OtherEmployeeRecord[] {
  const orgId = resolveCeoOrgId(ceoOrgId);
  if (!orgId) return [];

  const liveSubmittedAt = new Map(
    loadLiveJoinRecords()
      .filter((entry) => entry.ceoOrgId === orgId)
      .map((entry) => [entry.staffId, entry.submittedAt] as const),
  );

  return recordsForOrg(loadRaw(), orgId)
    .filter((record) => {
      if (!isActiveEmployee(record) || !record.portalEnabled || isStaffSessionApproved(record)) return false;
      return record.joinRequestSubmittedAt > 0 || liveSubmittedAt.has(record.id);
    })
    .map((record) => {
      const submittedAt = liveSubmittedAt.get(record.id);
      if (!submittedAt || record.joinRequestSubmittedAt >= submittedAt) {
        return record;
      }
      return {
        ...record,
        joinRequestSubmittedAt: submittedAt,
      };
    })
    .sort((a, b) => b.joinRequestSubmittedAt - a.joinRequestSubmittedAt);
}

export type StaffJoinStatus = "no_portal" | "pin_only" | "request_pending" | "approved";

export function isStaffSessionApproved(record: OtherEmployeeRecord): boolean {
  return (
    record.joinApproved &&
    record.joinRequestSubmittedAt > 0 &&
    record.joinApprovedAt >= record.joinRequestSubmittedAt
  );
}

export function getStaffJoinStatus(record: OtherEmployeeRecord): StaffJoinStatus {
  if (!record.portalEnabled) return "no_portal";
  if (isStaffSessionApproved(record)) return "approved";
  if (record.joinRequestSubmittedAt > 0) return "request_pending";
  return "pin_only";
}

/** Clears sign-in approval so staff must request and get approved again. */
export function resetStaffSignInSession(staffId: string): void {
  const records = loadRaw();
  const index = records.findIndex((record) => record.id === staffId);
  if (index === -1) return;

  records[index] = {
    ...records[index],
    joinApproved: false,
    joinApprovedByExecutiveRole: "",
    joinApprovedByStaffId: "",
    joinApprovedByName: "",
    joinApprovedAt: 0,
    joinRequestSubmittedAt: 0,
    updatedAt: Date.now(),
  };

  saveAll(records);
  clearStaffJoinLiveRequest(staffId);
  broadcastOtherEmployeesSync();
}

function resolvePortalFields(
  data: OtherEmployeeInput,
  existing?: OtherEmployeeRecord,
  portalOptions?: StaffPortalSetupOptions,
): Pick<OtherEmployeeRecord, "portalEnabled" | "accessPin"> | "invalid_pin" | "pin_in_use" {
  if (portalOptions) {
    if (!portalOptions.enablePortal) {
      return { portalEnabled: false, accessPin: existing?.accessPin ?? "" };
    }

    const pin =
      portalOptions.accessPin?.trim() || existing?.accessPin?.trim() || generateAccessPin();
    if (!validateStaffAccessPinFormat(pin)) return "invalid_pin";
    if (!isStaffAccessPinAvailable(data.ceoOrgId, pin, existing?.id)) return "pin_in_use";

    return { portalEnabled: true, accessPin: pin };
  }

  if (existing) {
    return {
      portalEnabled: existing.portalEnabled,
      accessPin: existing.accessPin,
    };
  }

  const autoEnable = shouldAutoEnablePortal(data);
  if (!autoEnable) {
    return { portalEnabled: false, accessPin: "" };
  }

  const pin = generateAccessPin();
  return { portalEnabled: true, accessPin: pin };
}

function portalFields(
  data: OtherEmployeeInput,
  existing?: OtherEmployeeRecord,
  portalOptions?: StaffPortalSetupOptions,
): Pick<OtherEmployeeRecord, "portalEnabled" | "accessPin"> {
  const resolved = resolvePortalFields(data, existing, portalOptions);
  if (resolved === "invalid_pin" || resolved === "pin_in_use") {
    return existing
      ? { portalEnabled: existing.portalEnabled, accessPin: existing.accessPin }
      : { portalEnabled: false, accessPin: "" };
  }
  return resolved;
}

function migrateRecord(record: Partial<OtherEmployeeRecord> & { id: string }): OtherEmployeeRecord {
  const position = record.position ?? "";
  const duties = record.duties ?? "";
  const assignedWork = record.assignedWork ?? "";
  const base: OtherEmployeeInput = {
    ceoOrgId: record.ceoOrgId ?? DEFAULT_CEO_ORG_ID,
    fullName: record.fullName ?? "",
    positionCategory: normalizeCategory(record.positionCategory),
    position,
    employmentDuration: record.employmentDuration ?? "",
    isTemporary: record.isTemporary ?? false,
    duties,
    assignedWork,
    mobileNo: record.mobileNo ?? "",
    email: record.email ?? "",
    address: record.address ?? "",
    emergencyContact: record.emergencyContact ?? "",
    personalNotes: record.personalNotes ?? "",
  };

  const portal = portalFields(base, record as OtherEmployeeRecord);
  const portalEnabled = portal.portalEnabled;
  const joinApproved = record.joinApproved ?? false;

  return {
    id: record.id,
    ...base,
    ...portal,
    joinRequestSubmittedAt: record.joinRequestSubmittedAt ?? 0,
    joinApproved,
    joinApprovedByExecutiveRole: hasBoardJoinApproverRole(record.joinApprovedByExecutiveRole ?? "")
      ? (record.joinApprovedByExecutiveRole as BoardExecutiveRole)
      : "",
    joinApprovedByStaffId: record.joinApprovedByStaffId ?? "",
    joinApprovedByName: record.joinApprovedByName ?? "",
    joinApprovedAt: record.joinApprovedAt ?? (joinApproved ? record.updatedAt ?? Date.now() : 0),
    createdAt: record.createdAt ?? Date.now(),
    updatedAt: record.updatedAt ?? Date.now(),
    deleted: record.deleted ?? false,
    deletedAt: record.deletedAt,
    isStopped: record.isStopped ?? false,
    stoppedAt: record.stoppedAt,
  };
}

function loadRaw(): OtherEmployeeRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored) as Array<Partial<OtherEmployeeRecord> & { id: string }>;
    return parsed.map(migrateRecord);
  } catch {
    return [];
  }
}

function saveAll(records: OtherEmployeeRecord[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function broadcastOtherEmployeesSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OTHER_EMPLOYEES_SYNC_EVENT));
}

export function canManageOtherEmployees(role: ExecutiveRoleId): boolean {
  return role === "ceo";
}

export function canViewOtherEmployees(role: ExecutiveRoleId): boolean {
  return role === "ceo" || role === "cmo";
}

export function canViewEmployeesForFinance(role: ExecutiveRoleId): boolean {
  return canViewOtherEmployees(role);
}

export function formatStaffPositionCategory(category: StaffPositionCategory): string {
  switch (category) {
    case "accountant":
      return "Accountant";
    case "hr":
      return "HR";
    default:
      return "Other position";
  }
}

export function getStaffCapacitySummary(ceoOrgId?: string | null) {
  const orgId = resolveCeoOrgId(ceoOrgId);
  if (!orgId) {
    return {
      total: 0,
      max: MAX_ORG_STAFF,
      remaining: MAX_ORG_STAFF,
      accountants: 0,
      maxAccountants: MAX_STAFF_ACCOUNTANTS,
      hr: 0,
      maxHr: MAX_STAFF_HR,
      portals: 0,
      ceoOrgId: "",
    };
  }
  const records = recordsForOrg(loadRaw(), orgId).filter(isActiveEmployee);
  const max = orgEmployeeLimit(orgId);
  return {
    total: records.length,
    max,
    remaining: Math.max(0, max - records.length),
    accountants: records.filter((record) => record.positionCategory === "accountant").length,
    maxAccountants: MAX_STAFF_ACCOUNTANTS,
    hr: records.filter((record) => record.positionCategory === "hr").length,
    maxHr: MAX_STAFF_HR,
    portals: records.filter((record) => record.portalEnabled).length,
    ceoOrgId: orgId,
  };
}

export function loadOtherEmployees(ceoOrgId?: string | null): OtherEmployeeRecord[] {
  const orgId = resolveCeoOrgId(ceoOrgId);
  if (!orgId) return [];
  return recordsForOrg(loadRaw(), orgId)
    .filter(isActiveEmployee)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function loadRecycledEmployees(ceoOrgId?: string | null): OtherEmployeeRecord[] {
  const orgId = resolveCeoOrgId(ceoOrgId);
  if (!orgId) return [];
  return recordsForOrg(loadRaw(), orgId)
    .filter((record) => record.deleted)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

export function getRecycledEmployeeCount(ceoOrgId?: string | null): number {
  return loadRecycledEmployees(ceoOrgId).length;
}

export function canRestoreOtherEmployee(record: OtherEmployeeRecord): boolean {
  return Boolean(record.deleted && record.deletedAt && isWithinRestoreWindow(record.deletedAt));
}

export function loadStaffWithPortalAccess(ceoOrgId?: string | null): OtherEmployeeRecord[] {
  const orgId = resolveCeoOrgId(ceoOrgId);
  if (!orgId) return [];
  return recordsForOrg(loadRaw(), orgId)
    .filter((record) => isActiveEmployee(record) && record.portalEnabled && !record.isStopped)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export function getOtherEmployeeCount(ceoOrgId?: string | null): number {
  return loadOtherEmployees(ceoOrgId).length;
}

export function getOtherEmployeeById(id: string): OtherEmployeeRecord | null {
  return loadRaw().find((record) => record.id === id) ?? null;
}

export function authenticateStaffPortal(staffId: string, pin: string): OtherEmployeeRecord | null {
  const record = getOtherEmployeeById(staffId);
  if (!record?.portalEnabled || record.deleted || record.isStopped) return null;
  if (record.accessPin.trim() !== pin.trim()) return null;
  return record;
}

export function authenticateStaffPortalByOrganization(
  ceoOrgId: string,
  pin: string,
): OtherEmployeeRecord | null {
  const trimmed = pin.trim();
  if (!trimmed) return null;

  const matches = loadStaffWithPortalAccess(ceoOrgId).filter(
    (record) => record.accessPin.trim() === trimmed,
  );
  if (matches.length !== 1) return null;
  return matches[0];
}

export function authenticateStaffPortalWithDetails(
  ceoOrgId: string,
  fullName: string,
  position: string,
  pin: string,
): OtherEmployeeRecord | null {
  const trimmedPin = pin.trim();
  const trimmedName = fullName.trim();
  const trimmedPosition = position.trim();

  if (!trimmedPin || !trimmedName || !trimmedPosition) return null;

  const matches = loadStaffWithPortalAccess(ceoOrgId).filter(
    (record) =>
      namesMatch(record.fullName, trimmedName) &&
      namesMatch(record.position, trimmedPosition) &&
      record.accessPin.trim() === trimmedPin,
  );

  if (matches.length !== 1) return null;
  const staff = matches[0];

  if (!staff.joinApproved) return null;
  if (!isStaffSessionApproved(staff)) return null;
  return staff;
}

export type StaffPinVerificationResult =
  | { success: true; staff: OtherEmployeeRecord }
  | { success: false; error: "organization" | "invalid_pin" | "portal_closed" | "stopped" };

export function verifyStaffAccessPin(
  organizationName: string,
  pin: string,
): StaffPinVerificationResult {
  const matched = findActiveOrganizationByName(organizationName);
  if (!matched) return { success: false, error: "organization" };

  const trimmedPin = pin.trim();
  if (!trimmedPin) return { success: false, error: "invalid_pin" };

  const orgId = matched.id;
  const records = recordsForOrg(loadRaw(), orgId);
  const pinMatches = records.filter(
    (record) =>
      isActiveEmployee(record) &&
      record.portalEnabled &&
      record.accessPin.trim() === trimmedPin,
  );
  if (pinMatches.length !== 1) return { success: false, error: "invalid_pin" };

  const staff = pinMatches[0];
  if (staff.isStopped) return { success: false, error: "stopped" };
  if (!staff.portalEnabled) return { success: false, error: "portal_closed" };

  return { success: true, staff };
}

/** Start a new staff sign-in — clears any previous session approval for this login. */
export function prepareStaffSignInAttempt(
  organizationName: string,
  pin: string,
): StaffPinVerificationResult {
  const verified = verifyStaffAccessPin(organizationName, pin);
  if (!verified.success) return verified;

  resetStaffSignInSession(verified.staff.id);
  const refreshed = loadRaw().find((record) => record.id === verified.staff.id);
  if (!refreshed) return { success: false, error: "invalid_pin" };
  return { success: true, staff: refreshed };
}

export type StaffJoinRequestResult =
  | { success: true; staff: OtherEmployeeRecord; alreadyPending?: boolean }
  | {
      success: false;
      error: "organization" | "invalid_pin" | "portal_closed" | "stopped";
    };

export function submitStaffJoinRequest(
  organizationName: string,
  pin: string,
): StaffJoinRequestResult {
  const verified = verifyStaffAccessPin(organizationName, pin);
  if (!verified.success) return { success: false, error: verified.error };

  const staff = verified.staff;
  if (isStaffSessionApproved(staff)) {
    return { success: true, staff, alreadyPending: true };
  }
  if (staff.joinRequestSubmittedAt > 0) {
    if (!loadLiveJoinRecords().some((entry) => entry.staffId === staff.id)) {
      registerStaffJoinLiveRequest(staff, staff.joinRequestSubmittedAt);
    }
    return { success: true, staff, alreadyPending: true };
  }

  const records = loadRaw();
  const index = records.findIndex((record) => record.id === staff.id);
  if (index === -1) return { success: false, error: "invalid_pin" };

  const now = Date.now();
  records[index] = {
    ...records[index],
    joinApproved: false,
    joinApprovedByExecutiveRole: "",
    joinApprovedByStaffId: "",
    joinApprovedByName: "",
    joinApprovedAt: 0,
    joinRequestSubmittedAt: now,
    updatedAt: now,
  };

  saveAll(records);
  registerStaffJoinLiveRequest(records[index], now);
  pushStaffJoinRequestAlert(records[index].ceoOrgId, {
    staffName: records[index].fullName,
    position: records[index].position,
  });
  broadcastOtherEmployeesSync();
  return { success: true, staff: records[index] };
}

export type StaffPortalSignInResult =
  | { success: true; staff: OtherEmployeeRecord }
  | {
      success: false;
      error:
        | "organization"
        | "invalid_pin"
        | "portal_closed"
        | "stopped"
        | "request_required"
        | "pending_approval";
    };

export function signInStaffPortal(
  organizationName: string,
  pin: string,
): StaffPortalSignInResult {
  const verified = verifyStaffAccessPin(organizationName, pin);
  if (!verified.success) return { success: false, error: verified.error };

  const staff = verified.staff;
  if (staff.isStopped) return { success: false, error: "stopped" };
  if (isStaffSessionApproved(staff)) return { success: true, staff };
  if (staff.joinRequestSubmittedAt > 0) return { success: false, error: "pending_approval" };
  return { success: false, error: "request_required" };
}

export type StaffJoinApprovalResult = OtherEmployeeRecord | "not_found" | "not_allowed" | null;

export function approveStaffJoinByExecutive(
  orgId: string,
  targetStaffId: string,
  boardRole: BoardExecutiveRole,
): StaffJoinApprovalResult {
  if (!canApproveStaffJoinAsBoardRole(boardRole)) return "not_allowed";

  const records = loadRaw();
  const targetIndex = records.findIndex((record) => record.id === targetStaffId);
  if (targetIndex === -1) return "not_found";

  const target = records[targetIndex];
  if (target.ceoOrgId !== orgId) return "not_allowed";
  if (!target.portalEnabled || isStaffSessionApproved(target)) return "not_allowed";
  if (target.joinRequestSubmittedAt <= 0 && !loadLiveJoinRecords().some((entry) => entry.staffId === target.id)) {
    return "not_allowed";
  }

  const roster = getBoardExecutiveRoster(orgId);
  const approverName = roster.slots[boardRole].fullName;

  records[targetIndex] = {
    ...target,
    joinApproved: true,
    joinApprovedByExecutiveRole: boardRole,
    joinApprovedByStaffId: "",
    joinApprovedByName: approverName,
    joinApprovedAt: Date.now(),
    updatedAt: Date.now(),
  };

  saveAll(records);
  clearStaffJoinLiveRequest(targetStaffId);
  broadcastOtherEmployeesSync();
  return records[targetIndex];
}

export function getPendingStaffJoinCount(ceoOrgId?: string | null): number {
  return loadPendingStaffJoinRequests(ceoOrgId).length;
}

export function formatStaffJoinApproverLabel(record: OtherEmployeeRecord): string {
  if (record.joinApprovedByExecutiveRole) {
    return `${formatBoardExecutiveRole(record.joinApprovedByExecutiveRole)} · ${record.joinApprovedByName}`;
  }
  return record.joinApprovedByName;
}

export function formatEmployeeWorkerType(isTemporary: boolean): string {
  return isTemporary ? "Temporary worker" : "Permanent worker";
}

function countByCategory(
  records: OtherEmployeeRecord[],
  category: StaffPositionCategory,
  excludeId?: string,
): number {
  return records.filter(
    (record) => record.id !== excludeId && record.positionCategory === category,
  ).length;
}

function normalizeInput(input: OtherEmployeeInput): OtherEmployeeInput | null {
  const orgId = resolveCeoOrgId(input.ceoOrgId);
  if (!orgId) return null;
  return {
    ceoOrgId: orgId,
    fullName: input.fullName.trim(),
    positionCategory: normalizeCategory(input.positionCategory),
    position: input.position.trim(),
    employmentDuration: input.employmentDuration.trim(),
    isTemporary: input.isTemporary,
    duties: input.duties.trim(),
    assignedWork: input.assignedWork.trim(),
    mobileNo: input.mobileNo.trim(),
    email: input.email.trim(),
    address: input.address.trim(),
    emergencyContact: input.emergencyContact.trim(),
    personalNotes: input.personalNotes.trim(),
  };
}

function validateLimits(
  data: OtherEmployeeInput,
  records: OtherEmployeeRecord[],
  excludeId?: string,
): StaffSaveResult | "ok" {
  if (!data.fullName || !data.position) return null;

  const orgRecords = recordsForOrg(records, data.ceoOrgId).filter(isActiveEmployee);
  const isNew = !excludeId || !orgRecords.some((record) => record.id === excludeId);
  const orgMax = orgEmployeeLimit(data.ceoOrgId);

  if (isNew && orgRecords.length >= orgMax) return "staff_limit";

  if (
    data.positionCategory === "accountant" &&
    countByCategory(orgRecords, "accountant", excludeId) >= MAX_STAFF_ACCOUNTANTS
  ) {
    return "accountant_limit";
  }

  if (
    data.positionCategory === "hr" &&
    countByCategory(orgRecords, "hr", excludeId) >= MAX_STAFF_HR
  ) {
    return "hr_limit";
  }

  return "ok";
}

export function createOtherEmployee(
  input: OtherEmployeeInput,
  ceoOrgId?: string | null,
  portalOptions?: StaffPortalSetupOptions,
): StaffSaveResult {
  const data = normalizeInput({ ...input, ceoOrgId: input.ceoOrgId || ceoOrgId || "" });
  if (!data) return null;
  const records = loadRaw();
  const limit = validateLimits(data, records);
  if (limit !== "ok") return limit;

  const portal = resolvePortalFields(data, undefined, portalOptions);
  if (portal === "invalid_pin") return "invalid_pin";
  if (portal === "pin_in_use") return "pin_in_use";

  const now = Date.now();

  const record: OtherEmployeeRecord = {
    id: nextId(),
    ...data,
    ...portal,
    joinRequestSubmittedAt: 0,
    joinApproved: false,
    joinApprovedByExecutiveRole: "",
    joinApprovedByStaffId: "",
    joinApprovedByName: "",
    joinApprovedAt: 0,
    createdAt: now,
    updatedAt: now,
  };

  saveAll([record, ...records]);
  broadcastOtherEmployeesSync();
  syncAccountantForEmployee(record);
  return record;
}

export function updateEmployeeAssignments(
  id: string,
  duties: string,
  assignedWork: string,
): StaffSaveResult {
  const existing = getOtherEmployeeById(id);
  if (!existing) return null;
  return updateOtherEmployee(id, {
    ceoOrgId: existing.ceoOrgId,
    fullName: existing.fullName,
    positionCategory: existing.positionCategory,
    position: existing.position,
    employmentDuration: existing.employmentDuration,
    isTemporary: existing.isTemporary,
    duties,
    assignedWork,
    mobileNo: existing.mobileNo,
    email: existing.email,
    address: existing.address,
    emergencyContact: existing.emergencyContact,
    personalNotes: existing.personalNotes,
  });
}

export function updateOtherEmployee(
  id: string,
  input: OtherEmployeeInput,
  portalOptions?: StaffPortalSetupOptions,
): StaffSaveResult {
  const data = normalizeInput(input);
  if (!data) return null;
  const prior = getOtherEmployeeById(id);
  if (prior && !assertSameOrg(prior.ceoOrgId, data.ceoOrgId)) return null;
  const records = loadRaw();
  const limit = validateLimits(data, records, id);
  if (limit !== "ok") return limit;

  const index = records.findIndex((record) => record.id === id);
  if (index === -1) return null;

  const existing = records[index];
  const wasPortal = existing.portalEnabled;
  const resolvedPortal = resolvePortalFields(data, existing, portalOptions);
  if (resolvedPortal === "invalid_pin") return "invalid_pin";
  if (resolvedPortal === "pin_in_use") return "pin_in_use";
  const nextPortal = resolvedPortal;
  const portalNewlyEnabled = !wasPortal && nextPortal.portalEnabled;

  let joinApproved = existing.joinApproved;
  let joinRequestSubmittedAt = existing.joinRequestSubmittedAt;
  let joinApprovedByExecutiveRole = existing.joinApprovedByExecutiveRole;
  let joinApprovedByStaffId = existing.joinApprovedByStaffId;
  let joinApprovedByName = existing.joinApprovedByName;
  let joinApprovedAt = existing.joinApprovedAt;

  if (!nextPortal.portalEnabled) {
    joinApproved = false;
    joinRequestSubmittedAt = 0;
    joinApprovedByExecutiveRole = "";
    joinApprovedByStaffId = "";
    joinApprovedByName = "";
    joinApprovedAt = 0;
    clearStaffJoinLiveRequest(id);
  } else if (portalNewlyEnabled) {
    joinApproved = false;
    joinRequestSubmittedAt = 0;
    joinApprovedByExecutiveRole = "";
    joinApprovedByStaffId = "";
    joinApprovedByName = "";
    joinApprovedAt = 0;
  }

  records[index] = {
    ...existing,
    ...data,
    ...nextPortal,
    joinRequestSubmittedAt,
    joinApproved,
    joinApprovedByExecutiveRole,
    joinApprovedByStaffId,
    joinApprovedByName,
    joinApprovedAt,
    updatedAt: Date.now(),
  };

  saveAll(records);
  broadcastOtherEmployeesSync();
  syncAccountantForEmployee(records[index]);
  return records[index];
}

export function updateStaffAccessPin(
  staffId: string,
  accessPin: string,
  enablePortal = true,
): StaffSaveResult {
  const existing = getOtherEmployeeById(staffId);
  if (!existing) return null;

  return updateOtherEmployee(
    staffId,
    {
      ceoOrgId: existing.ceoOrgId,
      fullName: existing.fullName,
      positionCategory: existing.positionCategory,
      position: existing.position,
      employmentDuration: existing.employmentDuration,
      isTemporary: existing.isTemporary,
      duties: existing.duties,
      assignedWork: existing.assignedWork,
      mobileNo: existing.mobileNo,
      email: existing.email,
      address: existing.address,
      emergencyContact: existing.emergencyContact,
      personalNotes: existing.personalNotes,
    },
    { enablePortal, accessPin },
  );
}

export function deleteOtherEmployee(id: string): boolean {
  const records = loadRaw();
  const index = records.findIndex((record) => record.id === id);
  if (index === -1 || records[index].deleted) return false;

  clearStaffJoinLiveRequest(id);
  records[index] = {
    ...records[index],
    deleted: true,
    deletedAt: Date.now(),
    portalEnabled: false,
    updatedAt: Date.now(),
  };
  saveAll(records);
  broadcastOtherEmployeesSync();
  deactivateAccountantByEmployeeId(id);
  return true;
}

export function stopOtherEmployee(id: string): OtherEmployeeRecord | null {
  const records = loadRaw();
  const index = records.findIndex((record) => record.id === id);
  if (index === -1 || records[index].deleted || records[index].isStopped) return null;

  clearStaffJoinLiveRequest(id);
  records[index] = {
    ...records[index],
    isStopped: true,
    stoppedAt: Date.now(),
    updatedAt: Date.now(),
  };
  saveAll(records);
  broadcastOtherEmployeesSync();
  deactivateAccountantByEmployeeId(id);
  return records[index];
}

export function resumeOtherEmployee(id: string): OtherEmployeeRecord | null {
  const records = loadRaw();
  const index = records.findIndex((record) => record.id === id);
  if (index === -1 || records[index].deleted || !records[index].isStopped) return null;

  records[index] = {
    ...records[index],
    isStopped: false,
    stoppedAt: undefined,
    updatedAt: Date.now(),
  };
  saveAll(records);
  broadcastOtherEmployeesSync();
  syncAccountantForEmployee(records[index]);
  return records[index];
}

export type StaffRestoreResult =
  | OtherEmployeeRecord
  | "staff_limit"
  | "accountant_limit"
  | "hr_limit"
  | "restore_expired"
  | "not_found"
  | null;

export function restoreOtherEmployee(id: string): StaffRestoreResult {
  const records = loadRaw();
  const index = records.findIndex((record) => record.id === id);
  if (index === -1) return "not_found";

  const employee = records[index];
  if (!employee.deleted) return null;
  if (!canRestoreOtherEmployee(employee)) return "restore_expired";

  records[index] = {
    ...employee,
    deleted: false,
    deletedAt: undefined,
    updatedAt: Date.now(),
  };
  saveAll(records);
  broadcastOtherEmployeesSync();
  syncAccountantForEmployee(records[index]);
  return records[index];
}

export function permanentlyDeleteOtherEmployee(id: string): boolean {
  const records = loadRaw();
  const target = records.find((record) => record.id === id);
  if (!target?.deleted) return false;

  const next = records.filter((record) => record.id !== id);
  if (next.length === records.length) return false;
  clearStaffJoinLiveRequest(id);
  saveAll(next);
  broadcastOtherEmployeesSync();
  removeAccountantByEmployeeId(id);
  return true;
}

export function formatEmployeeDeletedLabel(deletedAt?: number): string {
  if (!deletedAt) return "Deleted";
  return formatRestoreDeadlineLabel(deletedAt);
}

export function staffPortalOpenedMessage(record: OtherEmployeeRecord, wasPortal: boolean): string | null {
  if (!record.portalEnabled) return null;
  if (!wasPortal) {
    return `Personal workspace opened for ${record.fullName}. Access PIN: ${record.accessPin}. Staff sign in with this PIN, send a join request to ${STAFF_JOIN_APPROVER_LABEL}, and get approval — required every sign-in.`;
  }
  return null;
}
