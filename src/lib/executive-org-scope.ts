import {
  ACTIVE_CEO_ORG_SESSION_KEY,
  getVisibleCeoOrganizationById,
  loadActiveCeoOrganizations,
} from "@/lib/executive-admin";

export const ORG_SCOPE_SYNC_EVENT = "netzor-org-scope-sync";

type OrgBucket<T> = Record<string, T>;

function isArrayLegacy<T>(value: unknown): value is T[] {
  return Array.isArray(value);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function broadcastOrgScopeSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ORG_SCOPE_SYNC_EVENT));
}

/** Active org from session only — never falls back to another company. */
export function resolveSessionOrgId(explicitOrgId?: string | null): string | null {
  if (explicitOrgId?.trim()) {
    const org = getVisibleCeoOrganizationById(explicitOrgId.trim());
    return org?.isActive ? org.id : null;
  }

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

export function assertSameOrg(recordOrgId: string, contextOrgId?: string | null): boolean {
  const sessionOrgId = resolveSessionOrgId(contextOrgId);
  if (!sessionOrgId) return false;
  return recordOrgId === sessionOrgId;
}

function legacyDefaultOrgId(): string {
  return loadActiveCeoOrganizations()[0]?.id ?? "CEOORG-default-netzor";
}

function readRaw(storageKey: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeRaw(storageKey: string, value: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(storageKey, JSON.stringify(value));
}

function readBuckets<T>(storageKey: string): OrgBucket<T> {
  const parsed = readRaw(storageKey);
  if (!parsed) return {};
  if (isObjectRecord(parsed) && !isArrayLegacy(parsed)) {
    return parsed as OrgBucket<T>;
  }
  return {};
}

/** Per-organization array storage with one-time legacy flat-array migration. */
export function loadOrgBucket<T>(
  storageKey: string,
  orgId: string,
  normalize?: (item: T) => T,
): T[] {
  const parsed = readRaw(storageKey);
  if (!parsed) return [];

  if (isArrayLegacy<T>(parsed)) {
    const legacyOrgId = legacyDefaultOrgId();
    const items = normalize ? parsed.map(normalize) : parsed;
    writeRaw(storageKey, { [legacyOrgId]: items } satisfies OrgBucket<T[]>);
    return orgId === legacyOrgId ? items : [];
  }

  const buckets = parsed as OrgBucket<T[]>;
  const items = buckets[orgId] ?? [];
  return normalize ? items.map(normalize) : items;
}

export function saveOrgBucket<T>(storageKey: string, orgId: string, items: T[]) {
  const buckets = readBuckets<T[]>(storageKey);
  buckets[orgId] = items;
  writeRaw(storageKey, buckets);
}

const EMPTY_OBJECT = {};

/** Per-organization object storage (e.g. settings, nested stores). */
export function loadOrgValue<T extends object>(
  storageKey: string,
  orgId: string,
  empty: T,
  normalize?: (value: Partial<T>) => T,
): T {
  const parsed = readRaw(storageKey);
  if (!parsed) return empty;

  if (!isObjectRecord(parsed) || isArrayLegacy(parsed)) {
    const legacyOrgId = legacyDefaultOrgId();
    const value = normalize
      ? normalize(parsed as Partial<T>)
      : ({ ...empty, ...(parsed as Partial<T>) } as T);
    writeRaw(storageKey, { [legacyOrgId]: value } satisfies OrgBucket<T>);
    return orgId === legacyOrgId ? value : empty;
  }

  const buckets = parsed as OrgBucket<T>;
  const value = buckets[orgId];
  if (!value) return empty;
  return normalize ? normalize(value as Partial<T>) : value;
}

export function saveOrgValue<T extends object>(storageKey: string, orgId: string, value: T) {
  const buckets = readBuckets<T>(storageKey);
  buckets[orgId] = value;
  writeRaw(storageKey, buckets);
}

export function withSessionOrg<T>(fn: (orgId: string) => T, fallback: T): T {
  const orgId = resolveSessionOrgId();
  if (!orgId) return fallback;
  return fn(orgId);
}
