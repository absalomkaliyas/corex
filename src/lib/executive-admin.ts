export const ADMIN_NAME = "Netzor";
export const ADMIN_SYNC_EVENT = "netzor-admin-sync";
export const ACTIVE_CEO_ORG_SESSION_KEY = "netzor-active-ceo-org-id";
export const ACTIVE_BOARD_ROLE_SESSION_KEY = "netzor-active-board-role";

import { isWithinRestoreWindow } from "@/lib/executive-recycle-policy";
import { initializeNewOrganizationWorkspace, purgeOrganizationWorkspace } from "@/lib/executive-org-init";

const CEO_ORGS_STORAGE_KEY = "netzor-ceo-organizations-v1";
const ADMIN_PIN_STORAGE_KEY = "netzor-admin-pin-v1";

export const DEFAULT_ADMIN_PIN = "netzor";
export const DEFAULT_NETZOR_ORG_ID = "CEOORG-default-netzor";

export const DEFAULT_COMPANY_TAGLINE =
  "IT Infrastructure • Cybersecurity • Software Development • Cloud Solutions";

/** Organizations removed from the platform — purged from storage on load. */
const BLOCKED_ORGANIZATION_NAMES = ["international apostolic mission"];

function matchesBlockedOrganizationName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return BLOCKED_ORGANIZATION_NAMES.some(
    (blocked) => normalized === blocked || normalized.includes(blocked),
  );
}

function isBlockedOrganization(org: CeoOrganization): boolean {
  if (matchesBlockedOrganizationName(org.organizationName)) return true;
  const profile = org.companyProfile;
  if (!profile) return false;
  return (
    matchesBlockedOrganizationName(profile.legalName) ||
    matchesBlockedOrganizationName(profile.tagline) ||
    matchesBlockedOrganizationName(profile.industry) ||
    matchesBlockedOrganizationName(profile.address)
  );
}

function removeBlockedOrganizations(organizations: CeoOrganization[]): CeoOrganization[] {
  const blocked = organizations.filter(isBlockedOrganization);
  if (blocked.length === 0) return organizations;

  for (const org of blocked) {
    purgeOrganizationWorkspace(org.id);
  }

  const kept = organizations.filter((org) => !isBlockedOrganization(org));
  saveOrganizations(kept);
  if (blocked.some((org) => getActiveCeoOrgId() === org.id)) {
    clearActiveCeoOrgId();
  }
  broadcastAdminSync();
  return kept;
}

export interface OrganizationCompanyProfile {
  legalName: string;
  tagline: string;
  industry: string;
  city: string;
  registrationNumber: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  gstNumber: string;
  panNumber: string;
  bankName: string;
  bankAccount: string;
  ifscCode: string;
  /** Company emblem / logo — base64 data URL for bills & PDFs */
  emblemDataUrl?: string;
  /** Official company seal — base64 data URL for bills & PDFs */
  sealDataUrl?: string;
}

export interface CeoOrganization {
  id: string;
  boardDirectorName: string;
  organizationName: string;
  companyProfile?: OrganizationCompanyProfile;
  maxEmployees: number;
  accessPin: string;
  isActive: boolean;
  deleted?: boolean;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
  ceoName?: string;
  companyName?: string;
}

export type CeoOrganizationInput = {
  boardDirectorName: string;
  organizationName: string;
  maxEmployees: number;
  isActive: boolean;
  accessPin?: string;
  companyProfile?: Partial<OrganizationCompanyProfile>;
};

export type CeoOrgSaveResult = CeoOrganization | "duplicate_company" | null;

export type CeoOrgRestoreResult = CeoOrganization | "duplicate_company" | "expired" | null;

function nextId(): string {
  return `BDORG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function generatePin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function defaultOrganizationCompanyProfile(organizationName: string): OrganizationCompanyProfile {
  return {
    legalName: organizationName.trim(),
    tagline: DEFAULT_COMPANY_TAGLINE,
    industry: "",
    city: "",
    registrationNumber: "",
    address: "",
    phone: "",
    email: "",
    website: "",
    gstNumber: "",
    panNumber: "",
    bankName: "",
    bankAccount: "",
    ifscCode: "",
  };
}

function mergeCompanyProfile(
  organizationName: string,
  raw?: Partial<OrganizationCompanyProfile>,
): OrganizationCompanyProfile {
  const base = defaultOrganizationCompanyProfile(organizationName);
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    legalName: raw.legalName?.trim() || organizationName,
  };
}

function migrateOrganization(
  raw: Partial<CeoOrganization> & { id: string },
): CeoOrganization {
  const organizationName = raw.organizationName ?? raw.companyName ?? "";
  return {
    id: raw.id,
    boardDirectorName: raw.boardDirectorName ?? raw.ceoName ?? "",
    organizationName,
    companyProfile: mergeCompanyProfile(organizationName, raw.companyProfile),
    maxEmployees: raw.maxEmployees ?? 100,
    accessPin: raw.accessPin ?? "100001",
    isActive: raw.isActive ?? true,
    deleted: raw.deleted ?? false,
    deletedAt: raw.deletedAt,
    createdAt: raw.createdAt ?? Date.now(),
    updatedAt: raw.updatedAt ?? Date.now(),
  };
}

function defaultOrganization(): CeoOrganization {
  const now = Date.now();
  const organizationName = "Netzor Pvt. Ltd.";
  return {
    id: DEFAULT_NETZOR_ORG_ID,
    boardDirectorName: "Absalom K Aliyas",
    organizationName,
    companyProfile: {
      ...defaultOrganizationCompanyProfile(organizationName),
      tagline: DEFAULT_COMPANY_TAGLINE,
      industry: "ERP / SaaS",
      city: "Bengaluru",
      registrationNumber: "U72900KA2022PTC654321",
    },
    maxEmployees: 1000,
    accessPin: "100001",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

function loadOrganizations(): CeoOrganization[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(CEO_ORGS_STORAGE_KEY);
    if (!stored) {
      const seed = [defaultOrganization()];
      localStorage.setItem(CEO_ORGS_STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(stored) as Array<Partial<CeoOrganization> & { id: string }>;
    if (!Array.isArray(parsed)) return [];
    return removeBlockedOrganizations(parsed.map(migrateOrganization));
  } catch {
    return [];
  }
}

export function isDefaultNetzorOrganization(org: Pick<CeoOrganization, "id" | "organizationName">): boolean {
  return org.id === DEFAULT_NETZOR_ORG_ID;
}

function saveOrganizations(organizations: CeoOrganization[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CEO_ORGS_STORAGE_KEY, JSON.stringify(organizations));
}

export function broadcastAdminSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ADMIN_SYNC_EVENT));
}

export function getAdminPin(): string {
  if (typeof window === "undefined") return DEFAULT_ADMIN_PIN;
  try {
    return localStorage.getItem(ADMIN_PIN_STORAGE_KEY)?.trim() || DEFAULT_ADMIN_PIN;
  } catch {
    return DEFAULT_ADMIN_PIN;
  }
}

export function setAdminPin(pin: string) {
  if (typeof window === "undefined") return;
  const trimmed = pin.trim();
  if (!trimmed) return;
  localStorage.setItem(ADMIN_PIN_STORAGE_KEY, trimmed);
  broadcastAdminSync();
}

export function authenticateAdmin(pin: string): boolean {
  return pin.trim() === getAdminPin();
}

function isOrgVisible(org: CeoOrganization): boolean {
  return !org.deleted;
}

export function loadActiveCeoOrganizations(): CeoOrganization[] {
  return loadOrganizations()
    .filter((org) => isOrgVisible(org) && org.isActive)
    .sort((a, b) => a.organizationName.localeCompare(b.organizationName));
}

export function loadAllCeoOrganizations(): CeoOrganization[] {
  return loadOrganizations()
    .filter(isOrgVisible)
    .sort((a, b) => a.organizationName.localeCompare(b.organizationName));
}

export function loadRecycledCeoOrganizations(): CeoOrganization[] {
  return loadOrganizations()
    .filter((org) => org.deleted)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

export function getCeoOrganizationById(id: string): CeoOrganization | null {
  return loadOrganizations().find((org) => org.id === id) ?? null;
}

export function getVisibleCeoOrganizationById(id: string): CeoOrganization | null {
  const org = getCeoOrganizationById(id);
  return org && isOrgVisible(org) ? org : null;
}

export function getActiveCeoOrgId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = sessionStorage.getItem(ACTIVE_CEO_ORG_SESSION_KEY);
    if (!stored) return null;
    const org = getVisibleCeoOrganizationById(stored);
    if (!org?.isActive) {
      sessionStorage.removeItem(ACTIVE_CEO_ORG_SESSION_KEY);
      return null;
    }
    return stored;
  } catch {
    return null;
  }
}

export function setActiveCeoOrgId(id: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACTIVE_CEO_ORG_SESSION_KEY, id);
  broadcastAdminSync();
  window.dispatchEvent(new Event("netzor-org-scope-sync"));
}

export function getActiveBoardRole(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACTIVE_BOARD_ROLE_SESSION_KEY);
}

export function setActiveBoardRole(role: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACTIVE_BOARD_ROLE_SESSION_KEY, role);
  broadcastAdminSync();
}

export function clearActiveCeoOrgId() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ACTIVE_CEO_ORG_SESSION_KEY);
  sessionStorage.removeItem(ACTIVE_BOARD_ROLE_SESSION_KEY);
  window.dispatchEvent(new Event("netzor-org-scope-sync"));
}

export function getActiveCeoOrganization(): CeoOrganization | null {
  const id = getActiveCeoOrgId();
  return id ? getVisibleCeoOrganizationById(id) : null;
}

export function findActiveOrganizationByName(name: string): CeoOrganization | null {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) return null;
  return (
    loadActiveCeoOrganizations().find(
      (org) => org.organizationName.trim().toLowerCase() === trimmed,
    ) ?? null
  );
}

export function authenticateCeoOrganization(orgId: string, pin: string): CeoOrganization | null {
  const org = getVisibleCeoOrganizationById(orgId);
  if (!org?.isActive) return null;
  if (org.accessPin.trim() !== pin.trim()) return null;
  return org;
}

export function countEmployeesForOrganization(orgId: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const stored = localStorage.getItem("netzor-other-employees-v1");
    if (!stored) return 0;
    const records = JSON.parse(stored) as Array<{ ceoOrgId?: string; deleted?: boolean }>;
    return records.filter(
      (record) => (record.ceoOrgId ?? "CEOORG-default-netzor") === orgId && !record.deleted,
    ).length;
  } catch {
    return 0;
  }
}

function normalizeOrgInput(input: CeoOrganizationInput): CeoOrganizationInput {
  return {
    boardDirectorName: input.boardDirectorName.trim(),
    organizationName: input.organizationName.trim(),
    maxEmployees: Math.max(1, Math.min(10000, Math.floor(input.maxEmployees) || 1)),
    isActive: input.isActive,
    companyProfile: input.companyProfile,
  };
}

function applyCompanyProfilePatch(
  existing: CeoOrganization,
  organizationName: string,
  patch?: Partial<OrganizationCompanyProfile>,
): OrganizationCompanyProfile {
  const current = mergeCompanyProfile(existing.organizationName, existing.companyProfile);
  const next = mergeCompanyProfile(organizationName, { ...current, ...patch });
  if (!patch?.legalName?.trim() && current.legalName === existing.organizationName) {
    next.legalName = organizationName;
  }
  return next;
}

export function updateOrganizationCompanyProfile(
  id: string,
  patch: Partial<OrganizationCompanyProfile>,
): CeoOrganization | null {
  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1) return null;

  organizations[index] = {
    ...organizations[index],
    companyProfile: applyCompanyProfilePatch(
      organizations[index],
      organizations[index].organizationName,
      patch,
    ),
    updatedAt: Date.now(),
  };

  saveOrganizations(organizations);
  broadcastAdminSync();
  return organizations[index];
}

export function createCeoOrganization(input: CeoOrganizationInput): CeoOrgSaveResult {
  const data = normalizeOrgInput(input);
  if (!data.boardDirectorName || !data.organizationName) return null;

  const organizations = loadOrganizations();
  const duplicate = organizations.some(
    (org) =>
      isOrgVisible(org) &&
      org.organizationName.toLowerCase() === data.organizationName.toLowerCase(),
  );
  if (duplicate) return "duplicate_company";

  const now = Date.now();
  const customPin = input.accessPin?.trim();
  const record: CeoOrganization = {
    id: nextId(),
    ...data,
    companyProfile: mergeCompanyProfile(data.organizationName, data.companyProfile),
    accessPin: customPin && customPin.length >= 4 ? customPin : generatePin(),
    createdAt: now,
    updatedAt: now,
  };

  saveOrganizations([record, ...organizations]);
  initializeNewOrganizationWorkspace(record.id);
  broadcastAdminSync();
  return record;
}

export function updateCeoOrganization(id: string, input: CeoOrganizationInput): CeoOrgSaveResult {
  const data = normalizeOrgInput(input);
  if (!data.boardDirectorName || !data.organizationName) return null;

  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1) return null;

  const duplicate = organizations.some(
    (org) =>
      isOrgVisible(org) &&
      org.id !== id &&
      org.organizationName.toLowerCase() === data.organizationName.toLowerCase(),
  );
  if (duplicate) return "duplicate_company";

  const previousAccessPin = organizations[index].accessPin;
  const customPin = input.accessPin?.trim();
  const nextAccessPin =
    customPin && customPin.length >= 4 ? customPin : previousAccessPin;

  organizations[index] = {
    ...organizations[index],
    ...data,
    accessPin: nextAccessPin,
    companyProfile: applyCompanyProfilePatch(
      organizations[index],
      data.organizationName,
      data.companyProfile ?? organizations[index].companyProfile,
    ),
    updatedAt: Date.now(),
  };

  saveOrganizations(organizations);
  broadcastAdminSync();
  return organizations[index];
}

export function setCeoOrganizationActive(id: string, isActive: boolean): CeoOrganization | null {
  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1 || organizations[index].deleted) return null;

  organizations[index] = {
    ...organizations[index],
    isActive,
    updatedAt: Date.now(),
  };

  saveOrganizations(organizations);
  broadcastAdminSync();
  return organizations[index];
}

export function stopCeoOrganization(id: string): CeoOrganization | null {
  return setCeoOrganizationActive(id, false);
}

export function resumeCeoOrganization(id: string): CeoOrganization | null {
  return setCeoOrganizationActive(id, true);
}

export function deleteCeoOrganization(id: string): boolean {
  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1 || organizations[index].deleted) return false;

  const now = Date.now();
  organizations[index] = {
    ...organizations[index],
    isActive: false,
    deleted: true,
    deletedAt: now,
    updatedAt: now,
  };

  saveOrganizations(organizations);
  if (getActiveCeoOrgId() === id) clearActiveCeoOrgId();
  broadcastAdminSync();
  return true;
}

export function canRestoreCeoOrganization(org: CeoOrganization): boolean {
  return Boolean(org.deleted && org.deletedAt && isWithinRestoreWindow(org.deletedAt));
}

export function restoreCeoOrganization(id: string): CeoOrgRestoreResult {
  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1 || !organizations[index].deleted) return null;

  if (!canRestoreCeoOrganization(organizations[index])) {
    return "expired";
  }

  const name = organizations[index].organizationName.toLowerCase();
  const duplicate = organizations.some(
    (org) => isOrgVisible(org) && org.organizationName.toLowerCase() === name,
  );
  if (duplicate) return "duplicate_company";

  organizations[index] = {
    ...organizations[index],
    deleted: false,
    deletedAt: undefined,
    isActive: true,
    updatedAt: Date.now(),
  };

  saveOrganizations(organizations);
  broadcastAdminSync();
  return organizations[index];
}

export function permanentlyDeleteCeoOrganization(id: string): boolean {
  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1 || !organizations[index].deleted) return false;

  const next = organizations.filter((org) => org.id !== id);
  saveOrganizations(next);
  if (getActiveCeoOrgId() === id) clearActiveCeoOrgId();
  broadcastAdminSync();
  return true;
}

export function regenerateCeoOrgPin(id: string): string | null {
  return setCeoOrganizationAccessPin(id, generatePin())?.accessPin ?? null;
}

export function setCeoOrganizationAccessPin(id: string, pin: string): CeoOrganization | null {
  const trimmed = pin.trim();
  if (!trimmed || trimmed.length < 4) return null;

  const organizations = loadOrganizations();
  const index = organizations.findIndex((org) => org.id === id);
  if (index === -1 || organizations[index].deleted) return null;

  organizations[index] = {
    ...organizations[index],
    accessPin: trimmed,
    updatedAt: Date.now(),
  };

  saveOrganizations(organizations);
  broadcastAdminSync();
  return organizations[index];
}
