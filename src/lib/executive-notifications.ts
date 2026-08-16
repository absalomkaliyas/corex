import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";

export type NotificationCategory = "project" | "message" | "approval" | "system";

export interface ExecutiveNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  actorRole: ExecutiveRoleId;
  targetRoles: ExecutiveRoleId[];
  createdAt: number;
  readBy: ExecutiveRoleId[];
}

const STORAGE_KEY = "netzor-executive-notifications-v2-org";
export const NOTIFICATIONS_SYNC_EVENT = "netzor-notifications-sync";

const ALL_ROLES: ExecutiveRoleId[] = ["ceo", "cto", "cmo"];

export function broadcastNotificationsSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NOTIFICATIONS_SYNC_EVENT));
}

export function loadExecutiveNotifications(): ExecutiveNotification[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<ExecutiveNotification>(STORAGE_KEY, orgId).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}

function loadAll(): ExecutiveNotification[] {
  return loadExecutiveNotifications();
}

function saveAll(notifications: ExecutiveNotification[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, notifications);
}

function saveAllForOrganization(orgId: string, notifications: ExecutiveNotification[]) {
  if (!orgId.trim()) return;
  saveOrgBucket(STORAGE_KEY, orgId.trim(), notifications);
}

function loadAllForOrganization(orgId: string): ExecutiveNotification[] {
  if (!orgId.trim()) return [];
  return loadOrgBucket<ExecutiveNotification>(STORAGE_KEY, orgId.trim()).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}

function nextId(): string {
  return `N-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function pushNotification(input: {
  title: string;
  message: string;
  category: NotificationCategory;
  actorRole: ExecutiveRoleId;
  targetRoles: ExecutiveRoleId[] | "all";
}) {
  if (typeof window === "undefined") return;
  if (!resolveSessionOrgId()) return;

  const targets =
    input.targetRoles === "all"
      ? ALL_ROLES.filter((role) => role !== input.actorRole)
      : input.targetRoles.filter((role) => role !== input.actorRole);

  if (targets.length === 0) return;

  const notification: ExecutiveNotification = {
    id: nextId(),
    title: input.title,
    message: input.message,
    category: input.category,
    actorRole: input.actorRole,
    targetRoles: targets,
    createdAt: Date.now(),
    readBy: [],
  };

  saveAll([notification, ...loadAll()]);
  broadcastNotificationsSync();
}

/** Staff portal join requests — no executive session required. */
export function pushStaffJoinRequestAlert(
  orgId: string,
  input: { staffName: string; position: string },
) {
  if (typeof window === "undefined" || !orgId.trim()) return;

  const notification: ExecutiveNotification = {
    id: nextId(),
    title: "Live staff join request",
    message: `${input.staffName} (${input.position}) sent a join request after Access PIN verification.`,
    category: "approval",
    actorRole: "ceo",
    targetRoles: ["ceo", "cmo", "cto"],
    createdAt: Date.now(),
    readBy: [],
  };

  saveAllForOrganization(orgId, [notification, ...loadAllForOrganization(orgId)]);
  broadcastNotificationsSync();
}

export function getNotificationsForRole(roleId: ExecutiveRoleId): ExecutiveNotification[] {
  return loadAll().filter((n) => n.targetRoles.includes(roleId));
}

export function getUnreadCount(roleId: ExecutiveRoleId): number {
  return getNotificationsForRole(roleId).filter((n) => !n.readBy.includes(roleId)).length;
}

export function markAllReadForRole(roleId: ExecutiveRoleId) {
  const notifications = loadAll();
  let changed = false;
  const updated = notifications.map((n) => {
    if (n.targetRoles.includes(roleId) && !n.readBy.includes(roleId)) {
      changed = true;
      return { ...n, readBy: [...n.readBy, roleId] };
    }
    return n;
  });
  if (changed) {
    saveAll(updated);
    broadcastNotificationsSync();
  }
}

export function formatNotificationTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return isToday ? `Today, ${time}` : `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  project: "Project",
  message: "Message",
  approval: "Approval",
  system: "System",
};
