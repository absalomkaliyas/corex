import { broadcastOrgScopeSync, saveOrgBucket, saveOrgValue } from "@/lib/executive-org-scope";

const INITIALIZED_KEY = "netzor-org-workspace-initialized-v1";

const EMPTY_ARRAY_BUCKETS = [
  "netzor-executive-finance-v3-org",
  "netzor-executive-tasks-v5-org",
  "netzor-executive-rejection-requests-v2-org",
  "netzor-executive-notifications-v2-org",
  "netzor-executive-quotations-v2-org",
  "netzor-executive-messenger-v3-org",
  "netzor-company-messages-v2-org",
  "netzor-new-works-pipeline-v3-org",
  "netzor-executive-code-vault-v2-org",
  "netzor-md-leadership-targets-v1-org",
] as const;

const ORG_OBJECT_BUCKETS = [
  "netzor-executive-finance-settings-v2-org",
  "netzor-accountants-v2-org",
  "netzor-executive-personal-expenses-v2-org",
  "netzor-nz-worksheet-v1-org",
] as const;

const BOARD_ROSTER_STORAGE_KEY = "netzor-board-executive-roster-v1";
const EMPLOYEES_STORAGE_KEY = "netzor-other-employees-v1";
const STAFF_JOIN_LIVE_STORAGE_KEY = "netzor-staff-join-live-v1";

function removeOrgIdFromLocalBucket(storageKey: string, orgId: string) {
  if (typeof window === "undefined" || !orgId.trim()) return;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return;
    if (!(orgId in parsed)) return;
    delete parsed[orgId];
    localStorage.setItem(storageKey, JSON.stringify(parsed));
  } catch {
    // ignore corrupt storage
  }
}

function purgeBoardRoster(orgId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(BOARD_ROSTER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Array<{ boardOrgId?: string }>;
    if (!Array.isArray(parsed)) return;
    const next = parsed.filter((roster) => roster.boardOrgId !== orgId);
    if (next.length !== parsed.length) {
      localStorage.setItem(BOARD_ROSTER_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore corrupt storage
  }
}

function purgeEmployees(orgId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(EMPLOYEES_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Array<{ ceoOrgId?: string }>;
    if (!Array.isArray(parsed)) return;
    const next = parsed.filter((record) => record.ceoOrgId !== orgId);
    if (next.length !== parsed.length) {
      localStorage.setItem(EMPLOYEES_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore corrupt storage
  }
}

function purgeStaffJoinLive(orgId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STAFF_JOIN_LIVE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Array<{ ceoOrgId?: string }>;
    if (!Array.isArray(parsed)) return;
    const next = parsed.filter((record) => record.ceoOrgId !== orgId);
    if (next.length !== parsed.length) {
      localStorage.setItem(STAFF_JOIN_LIVE_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore corrupt storage
  }
}

function readInitializedSet(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(INITIALIZED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function writeInitializedSet(ids: Set<string>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(INITIALIZED_KEY, JSON.stringify([...ids]));
}

export function isOrganizationWorkspaceInitialized(orgId: string): boolean {
  return readInitializedSet().has(orgId);
}

/** Seal a brand-new company with empty modules — never copy legacy/demo data from other orgs. */
export function initializeNewOrganizationWorkspace(orgId: string): void {
  if (typeof window === "undefined" || !orgId.trim()) return;

  const initialized = readInitializedSet();
  if (initialized.has(orgId)) return;

  for (const key of EMPTY_ARRAY_BUCKETS) {
    saveOrgBucket(key, orgId, []);
  }

  saveOrgValue("netzor-executive-finance-settings-v2-org", orgId, {});
  saveOrgValue("netzor-accountants-v2-org", orgId, {
    accountants: [],
    workItems: [],
    reports: [],
  });
  saveOrgValue("netzor-executive-personal-expenses-v2-org", orgId, {
    inquiries: [],
    editRequests: [],
    changeLogs: [],
  });
  saveOrgValue("netzor-nz-worksheet-v1-org", orgId, { mySheets: {}, items: [] });

  initialized.add(orgId);
  writeInitializedSet(initialized);
  broadcastOrgScopeSync();
}

/** Wipe module data for one company and mark it as a fresh workspace (admin repair). */
export function resetOrganizationWorkspaceAsNew(orgId: string): void {
  if (typeof window === "undefined" || !orgId.trim()) return;

  for (const key of EMPTY_ARRAY_BUCKETS) {
    saveOrgBucket(key, orgId, []);
  }

  saveOrgValue("netzor-executive-finance-settings-v2-org", orgId, {});
  saveOrgValue("netzor-accountants-v2-org", orgId, {
    accountants: [],
    workItems: [],
    reports: [],
  });
  saveOrgValue("netzor-executive-personal-expenses-v2-org", orgId, {
    inquiries: [],
    editRequests: [],
    changeLogs: [],
  });
  saveOrgValue("netzor-nz-worksheet-v1-org", orgId, { mySheets: {}, items: [] });

  const initialized = readInitializedSet();
  initialized.add(orgId);
  writeInitializedSet(initialized);
  broadcastOrgScopeSync();
}

/** Permanently delete all module data for one organization (admin removal / blocked org purge). */
export function purgeOrganizationWorkspace(orgId: string): void {
  if (typeof window === "undefined" || !orgId.trim()) return;

  for (const key of EMPTY_ARRAY_BUCKETS) {
    removeOrgIdFromLocalBucket(key, orgId);
  }
  for (const key of ORG_OBJECT_BUCKETS) {
    removeOrgIdFromLocalBucket(key, orgId);
  }

  const initialized = readInitializedSet();
  if (initialized.delete(orgId)) {
    writeInitializedSet(initialized);
  }

  purgeBoardRoster(orgId);
  purgeEmployees(orgId);
  purgeStaffJoinLive(orgId);
  broadcastOrgScopeSync();
}
