import type { BoardExecutiveRole } from "@/lib/executive-board-roster";
import { loadOrgValue, resolveSessionOrgId, saveOrgValue } from "@/lib/executive-org-scope";

export const NZ_WORKSHEET_SYNC_EVENT = "netzor-nz-worksheet-sync";

const STORAGE_KEY = "netzor-nz-worksheet-v1-org";

export type NzWorksheetStatus = "in_progress" | "saved";

/** Board role id or `staff:{employeeId}` */
export type NzWorksheetOwnerId = BoardExecutiveRole | `staff:${string}`;

export interface NzWorksheetItem {
  id: string;
  ownerId: NzWorksheetOwnerId;
  title: string;
  contentHtml: string;
  status: NzWorksheetStatus;
  createdAt: number;
  updatedAt: number;
}

interface NzWorksheetStore {
  mySheets: Partial<Record<string, string>>;
  items: NzWorksheetItem[];
}

interface LegacyWorksheetItem {
  id: string;
  roleId?: BoardExecutiveRole;
  ownerId?: NzWorksheetOwnerId;
  title: string;
  contentHtml: string;
  status: NzWorksheetStatus;
  createdAt: number;
  updatedAt: number;
}

interface LegacyWorksheetStore {
  mySheets?: Partial<Record<string, string>> & Partial<Record<BoardExecutiveRole, string>>;
  items?: LegacyWorksheetItem[];
}

const BOARD_ROLES: BoardExecutiveRole[] = ["md", "ceo", "cmo", "cto"];

function emptyStore(): NzWorksheetStore {
  return { mySheets: {}, items: [] };
}

function normalizeItem(raw: LegacyWorksheetItem): NzWorksheetItem {
  const ownerId = raw.ownerId ?? raw.roleId ?? "ceo";
  return {
    id: raw.id,
    ownerId,
    title: raw.title,
    contentHtml: raw.contentHtml,
    status: raw.status === "saved" ? "saved" : "in_progress",
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function loadStore(): NzWorksheetStore {
  const orgId = resolveSessionOrgId();
  if (!orgId) return emptyStore();
  return loadOrgValue<NzWorksheetStore>(STORAGE_KEY, orgId, emptyStore(), (partial) => {
    const legacy = partial as LegacyWorksheetStore;
    const mySheets: Partial<Record<string, string>> = { ...(legacy.mySheets ?? {}) };
    return {
      mySheets,
      items: (legacy.items ?? []).map(normalizeItem),
    };
  });
}

function saveStore(store: NzWorksheetStore) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgValue(STORAGE_KEY, orgId, store);
}

export function broadcastNzWorksheetSync() {
  if (typeof window === "undefined") return;
  queueMicrotask(() => {
    window.dispatchEvent(new Event(NZ_WORKSHEET_SYNC_EVENT));
  });
}

export function staffWorksheetOwnerId(employeeId: string): NzWorksheetOwnerId {
  return `staff:${employeeId}`;
}

export function isStaffWorksheetOwner(ownerId: NzWorksheetOwnerId): ownerId is `staff:${string}` {
  return ownerId.startsWith("staff:");
}

export function canAccessNzWorksheet(
  role: BoardExecutiveRole | "staff" | null | undefined,
): boolean {
  return role === "md" || role === "ceo" || role === "cmo" || role === "cto" || role === "staff";
}

export function loadMySheetHtml(ownerId: NzWorksheetOwnerId): string {
  return loadStore().mySheets[ownerId] ?? "";
}

export function saveMySheetHtml(ownerId: NzWorksheetOwnerId, contentHtml: string): void {
  const store = loadStore();
  store.mySheets = { ...store.mySheets, [ownerId]: contentHtml };
  saveStore(store);
  broadcastNzWorksheetSync();
}

export function loadWorksheetItems(
  ownerId: NzWorksheetOwnerId,
  status?: NzWorksheetStatus,
): NzWorksheetItem[] {
  return loadStore()
    .items.filter((item) => item.ownerId === ownerId && (!status || item.status === status))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getWorksheetDashboardStats(ownerId: NzWorksheetOwnerId) {
  const store = loadStore();
  const ownerItems = store.items.filter((item) => item.ownerId === ownerId);
  const mySheet = store.mySheets[ownerId] ?? "";
  return {
    mySheetHasContent: Boolean(mySheet.replace(/<[^>]+>/g, "").trim()),
    inProgress: ownerItems.filter((item) => item.status === "in_progress").length,
    saved: ownerItems.filter((item) => item.status === "saved").length,
    total: ownerItems.length,
  };
}

function nextId(): string {
  return `NZW-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createWorksheetItem(
  ownerId: NzWorksheetOwnerId,
  title: string,
  contentHtml: string,
  status: NzWorksheetStatus = "in_progress",
): NzWorksheetItem | null {
  const trimmedTitle = title.trim() || "Untitled work";
  const store = loadStore();
  const now = Date.now();
  const item: NzWorksheetItem = {
    id: nextId(),
    ownerId,
    title: trimmedTitle,
    contentHtml,
    status,
    createdAt: now,
    updatedAt: now,
  };
  store.items = [item, ...store.items];
  saveStore(store);
  broadcastNzWorksheetSync();
  return item;
}

export function updateWorksheetItem(
  id: string,
  patch: Partial<Pick<NzWorksheetItem, "title" | "contentHtml" | "status">>,
): NzWorksheetItem | null {
  const store = loadStore();
  const index = store.items.findIndex((item) => item.id === id);
  if (index === -1) return null;

  store.items[index] = {
    ...store.items[index],
    ...patch,
    title: patch.title !== undefined ? patch.title.trim() || "Untitled work" : store.items[index].title,
    updatedAt: Date.now(),
  };
  saveStore(store);
  broadcastNzWorksheetSync();
  return store.items[index];
}

export function saveWorksheetItemToArchive(id: string): NzWorksheetItem | null {
  return updateWorksheetItem(id, { status: "saved" });
}

export function deleteWorksheetItem(id: string): boolean {
  const store = loadStore();
  const next = store.items.filter((item) => item.id !== id);
  if (next.length === store.items.length) return false;
  store.items = next;
  saveStore(store);
  broadcastNzWorksheetSync();
  return true;
}

export function getWorksheetItemById(id: string): NzWorksheetItem | null {
  return loadStore().items.find((item) => item.id === id) ?? null;
}

export const NZ_WORKSHEET_BOARD_ROLES = BOARD_ROLES;
