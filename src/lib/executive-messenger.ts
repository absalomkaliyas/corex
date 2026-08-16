import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";
import { getExecutiveProfile } from "@/lib/executive-profiles";
import { pushNotification } from "@/lib/executive-notifications";

export type { ExecutiveProfile } from "@/lib/executive-profiles";
export {
  getExecutiveProfiles,
  getExecutiveProfile,
  getLeadershipTeam,
  getExecutiveInitials,
  updateExecutiveNames,
  EXECUTIVE_PROFILES_SYNC_EVENT,
  EXECUTIVE_ROLE_IDS,
} from "@/lib/executive-profiles";

export interface CorrespondenceMessage {
  id: number;
  roleId: ExecutiveRoleId;
  body: string;
  timestamp: number;
  replyToId?: number;
  deleted?: boolean;
  edited?: boolean;
  editedAt?: number;
}

export interface CompanyMessage {
  id: number;
  roleId: ExecutiveRoleId;
  body: string;
  timestamp: number;
  archivedAt: number;
  replyToId?: number;
  edited?: boolean;
  editedAt?: number;
}

export const MESSAGE_EDIT_WINDOW_MS = 10 * 60 * 1000;
export const MESSAGE_DELETE_WINDOW_MS = 30 * 60 * 1000;
export const CHAT_MESSAGE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const COMPANY_MESSAGE_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;

const STORAGE_KEY = "netzor-executive-messenger-v3-org";
const COMPANY_STORAGE_KEY = "netzor-company-messages-v2-org";

const SEED_MESSAGES: CorrespondenceMessage[] = [
  {
    id: 1,
    roleId: "cto",
    body: "Architecture review for 2026 expansion completed. Awaiting your approval.",
    timestamp: Date.now() - 3_600_000,
  },
  {
    id: 2,
    roleId: "cmo",
    body: "Q2 campaign performance exceeded targets. Ready to present ROI breakdown at board sync.",
    timestamp: Date.now() - 1_800_000,
  },
];

export function formatMessageTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  return isToday ? `Today, ${time}` : `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}

function loadRawMessages(): CorrespondenceMessage[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<CorrespondenceMessage>(STORAGE_KEY, orgId)
    .map(normalizeMessage)
    .sort((a, b) => a.timestamp - b.timestamp);
}

function loadRawCompanyMessages(): CompanyMessage[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<CompanyMessage>(COMPANY_STORAGE_KEY, orgId).sort(
    (a, b) => b.archivedAt - a.archivedAt,
  );
}

function saveCompanyMessages(messages: CompanyMessage[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(COMPANY_STORAGE_KEY, orgId, messages);
}

function toCompanyMessage(message: CorrespondenceMessage, archivedAt: number): CompanyMessage {
  return {
    id: message.id,
    roleId: message.roleId,
    body: message.body,
    timestamp: message.timestamp,
    archivedAt,
    replyToId: message.replyToId,
    edited: message.edited,
    editedAt: message.editedAt,
  };
}

export function processMessageRetention(now = Date.now()): boolean {
  if (typeof window === "undefined") return false;

  let changed = false;
  const active = loadRawMessages();
  const company = loadRawCompanyMessages();
  const archiveCutoff = now - CHAT_MESSAGE_RETENTION_MS;
  const companyCutoff = now - COMPANY_MESSAGE_RETENTION_MS;

  const toArchive = active.filter(
    (message) => !message.deleted && message.body.trim() && message.timestamp <= archiveCutoff,
  );
  const nextActive =
    toArchive.length > 0
      ? active.filter((message) => !toArchive.some((item) => item.id === message.id))
      : active;

  let nextCompany = company;
  if (toArchive.length > 0) {
    const existingIds = new Set(company.map((item) => item.id));
    const additions = toArchive
      .filter((message) => !existingIds.has(message.id))
      .map((message) => toCompanyMessage(message, now));
    nextCompany = [...additions, ...company];
    changed = true;
  }

  const purgedCompany = nextCompany.filter((message) => message.archivedAt > companyCutoff);
  if (purgedCompany.length !== nextCompany.length) {
    nextCompany = purgedCompany;
    changed = true;
  }

  if (nextActive.length !== active.length) {
    saveMessages(nextActive);
    changed = true;
  }
  if (changed || nextCompany.length !== company.length) {
    saveCompanyMessages(nextCompany);
    changed = true;
  }

  return changed;
}

export function loadMessages(): CorrespondenceMessage[] {
  processMessageRetention();
  return loadRawMessages();
}

export function loadCompanyMessages(): CompanyMessage[] {
  processMessageRetention();
  return loadRawCompanyMessages().filter(
    (message) => message.archivedAt > Date.now() - COMPANY_MESSAGE_RETENTION_MS,
  );
}

export function getCompanyMessageCount(): number {
  return loadCompanyMessages().length;
}

export function deleteCompanyMessage(messageId: number): boolean {
  const company = loadRawCompanyMessages();
  const next = company.filter((message) => message.id !== messageId);
  if (next.length === company.length) return false;
  saveCompanyMessages(next);
  broadcastMessengerSync();
  return true;
}

export function reloadCompanyMessage(messageId: number): CorrespondenceMessage | null {
  const company = loadRawCompanyMessages();
  const index = company.findIndex((message) => message.id === messageId);
  if (index === -1) return null;

  const archived = company[index];
  const active = loadRawMessages();
  const restored: CorrespondenceMessage = {
    id: archived.id,
    roleId: archived.roleId,
    body: archived.body,
    timestamp: Date.now(),
    replyToId: archived.replyToId,
    edited: archived.edited,
    editedAt: archived.editedAt,
  };

  const idTaken = active.some((message) => message.id === restored.id);
  const nextMessage: CorrespondenceMessage = idTaken
    ? { ...restored, id: Date.now() }
    : restored;

  saveMessages([...active, nextMessage]);
  saveCompanyMessages(company.filter((message) => message.id !== messageId));
  broadcastMessengerSync();
  return nextMessage;
}

export function formatCompanyMessageDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function normalizeMessage(message: CorrespondenceMessage): CorrespondenceMessage {
  return {
    ...message,
    deleted: message.deleted ?? false,
    edited: message.edited ?? false,
  };
}

export function isOwnMessage(message: CorrespondenceMessage, roleId: ExecutiveRoleId): boolean {
  return message.roleId === roleId;
}

export function canEditMessage(message: CorrespondenceMessage, roleId: ExecutiveRoleId, now = Date.now()): boolean {
  if (message.deleted || !isOwnMessage(message, roleId)) return false;
  return now - message.timestamp <= MESSAGE_EDIT_WINDOW_MS;
}

export function canDeleteMessage(message: CorrespondenceMessage, roleId: ExecutiveRoleId, now = Date.now()): boolean {
  if (message.deleted || !isOwnMessage(message, roleId)) return false;
  return now - message.timestamp <= MESSAGE_DELETE_WINDOW_MS;
}

export function getMessageDisplayText(message: CorrespondenceMessage): string {
  if (message.deleted) return "This message was deleted.";
  return message.body;
}

export function getMessageById(messageId: number): CorrespondenceMessage | null {
  return loadMessages().find((m) => m.id === messageId) ?? null;
}

export function truncateMessagePreview(text: string, maxLength = 80): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength)}…`;
}

export function getReplyPreview(
  message: CorrespondenceMessage | null | undefined,
): { authorLabel: string; authorColor: string; text: string } | null {
  if (!message) return null;
  const author = getExecutiveProfile(message.roleId);
  return {
    authorLabel: author.name,
    authorColor: author.textColor,
    text: message.deleted
      ? "Original message was deleted."
      : truncateMessagePreview(getMessageDisplayText(message)),
  };
}

export function editMessage(messageId: number, roleId: ExecutiveRoleId, newBody: string): CorrespondenceMessage | null {
  const body = newBody.trim();
  if (!body) return null;

  const messages = loadMessages();
  const index = messages.findIndex((m) => m.id === messageId);
  if (index === -1) return null;

  const message = messages[index];
  if (!canEditMessage(message, roleId)) return null;

  messages[index] = {
    ...message,
    body,
    edited: true,
    editedAt: Date.now(),
  };
  saveMessages(messages);
  return messages[index];
}

export function deleteMessage(messageId: number, roleId: ExecutiveRoleId): CorrespondenceMessage | null {
  const messages = loadMessages();
  const index = messages.findIndex((m) => m.id === messageId);
  if (index === -1) return null;

  const message = messages[index];
  if (!canDeleteMessage(message, roleId)) return null;

  messages[index] = {
    ...message,
    deleted: true,
    body: "",
  };
  saveMessages(messages);
  return messages[index];
}

export function saveMessages(messages: CorrespondenceMessage[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, messages);
}

export function appendMessage(
  roleId: ExecutiveRoleId,
  body: string,
  replyToId?: number,
): CorrespondenceMessage {
  const trimmed = body.trim();
  const replyTarget = replyToId != null ? getMessageById(replyToId) : null;
  const message: CorrespondenceMessage = {
    id: Date.now(),
    roleId,
    body: trimmed,
    timestamp: Date.now(),
    ...(replyTarget ? { replyToId: replyTarget.id } : {}),
  };
  const next = [...loadRawMessages(), message];
  saveMessages(next);
  processMessageRetention();

  const preview = trimmed.length > 100 ? `${trimmed.slice(0, 100)}…` : trimmed;
  pushNotification({
    title: replyTarget ? "New reply in Core X Chat" : "New message in Core X Chat",
    message: preview,
    category: "message",
    actorRole: roleId,
    targetRoles: "all",
  });

  return message;
}

export const MESSENGER_SYNC_EVENT = "netzor-messenger-sync";

export function broadcastMessengerSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(MESSENGER_SYNC_EVENT));
}
