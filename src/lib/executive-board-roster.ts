import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  getCeoOrganizationById,
  getVisibleCeoOrganizationById,
  setCeoOrganizationAccessPin,
  type CeoOrganization,
} from "@/lib/executive-admin";

export const BOARD_ROSTER_SYNC_EVENT = "netzor-board-roster-sync";

const STORAGE_KEY = "netzor-board-executive-roster-v1";

export type BoardExecutiveRole = "md" | ExecutiveRoleId;

export const BOARD_EXECUTIVE_ROLES: BoardExecutiveRole[] = ["md", "ceo", "cmo", "cto"];

export const MD_ASSIGNABLE_PASSWORD_ROLES: ExecutiveRoleId[] = ["ceo", "cmo", "cto"];

export interface BoardExecutiveSlot {
  role: BoardExecutiveRole;
  fullName: string;
  duties: string;
  assignedWork: string;
  accessPassword?: string;
  updatedAt: number;
}

export interface BoardExecutiveRoster {
  boardOrgId: string;
  slots: Record<BoardExecutiveRole, BoardExecutiveSlot>;
  updatedAt: number;
}

export type BoardExecutiveSlotInput = Pick<BoardExecutiveSlot, "fullName" | "duties" | "assignedWork">;

const ROLE_LABELS: Record<BoardExecutiveRole, string> = {
  md: "Managing Director",
  ceo: "CEO",
  cmo: "CMO",
  cto: "CTO",
};

function migrateSlot(
  raw: Partial<BoardExecutiveSlot> & { role: BoardExecutiveRole },
  fallbackName: string,
): BoardExecutiveSlot {
  return {
    role: raw.role,
    fullName: raw.fullName ?? fallbackName,
    duties: raw.duties ?? "",
    assignedWork: raw.assignedWork ?? "",
    accessPassword: raw.accessPassword ?? "",
    updatedAt: raw.updatedAt ?? Date.now(),
  };
}

function defaultSlot(role: BoardExecutiveRole, fullName: string): BoardExecutiveSlot {
  const now = Date.now();
  return {
    role,
    fullName,
    duties: "",
    assignedWork: "",
    accessPassword: "",
    updatedAt: now,
  };
}

function defaultRoster(boardOrgId: string, boardDirectorName: string): BoardExecutiveRoster {
  const now = Date.now();
  return {
    boardOrgId,
    slots: {
      md: defaultSlot("md", boardDirectorName),
      ceo: defaultSlot("ceo", "Not assigned yet"),
      cmo: defaultSlot("cmo", "Not assigned yet"),
      cto: defaultSlot("cto", "Not assigned yet"),
    },
    updatedAt: now,
  };
}

function normalizeRoster(raw: BoardExecutiveRoster): BoardExecutiveRoster {
  const org = getCeoOrganizationById(raw.boardOrgId);
  const mdName = org?.boardDirectorName ?? "Managing Director";
  return {
    ...raw,
    slots: {
      md: migrateSlot(raw.slots?.md ?? { role: "md" }, mdName),
      ceo: migrateSlot(raw.slots?.ceo ?? { role: "ceo" }, "Not assigned yet"),
      cmo: migrateSlot(raw.slots?.cmo ?? { role: "cmo" }, "Not assigned yet"),
      cto: migrateSlot(raw.slots?.cto ?? { role: "cto" }, "Not assigned yet"),
    },
  };
}

function loadAll(): BoardExecutiveRoster[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    const parsed = JSON.parse(stored) as BoardExecutiveRoster[];
    return parsed.map(normalizeRoster);
  } catch {
    return [];
  }
}

function saveAll(rosters: BoardExecutiveRoster[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rosters));
}

export function broadcastBoardRosterSync() {
  if (typeof window === "undefined") return;
  queueMicrotask(() => {
    window.dispatchEvent(new Event(BOARD_ROSTER_SYNC_EVENT));
  });
}

export function formatBoardExecutiveRole(role: BoardExecutiveRole): string {
  return ROLE_LABELS[role];
}

export function getBoardExecutiveRoster(boardOrgId: string): BoardExecutiveRoster {
  const existing = loadAll().find((roster) => roster.boardOrgId === boardOrgId);
  if (existing) return existing;

  const org = getCeoOrganizationById(boardOrgId);
  return defaultRoster(boardOrgId, org?.boardDirectorName ?? "Managing Director");
}

export function ensureBoardExecutiveRoster(boardOrgId: string): BoardExecutiveRoster {
  const rosters = loadAll();
  const index = rosters.findIndex((roster) => roster.boardOrgId === boardOrgId);
  if (index !== -1) return rosters[index];

  const org = getCeoOrganizationById(boardOrgId);
  const roster = defaultRoster(boardOrgId, org?.boardDirectorName ?? "Managing Director");
  rosters.push(roster);
  saveAll(rosters);
  broadcastBoardRosterSync();
  return roster;
}

export function updateBoardExecutiveSlot(
  boardOrgId: string,
  role: BoardExecutiveRole,
  input: BoardExecutiveSlotInput,
): BoardExecutiveRoster | null {
  const rosters = loadAll();
  let index = rosters.findIndex((roster) => roster.boardOrgId === boardOrgId);
  if (index === -1) {
    rosters.push(ensureBoardExecutiveRoster(boardOrgId));
    index = rosters.findIndex((roster) => roster.boardOrgId === boardOrgId);
  }

  const fullName = input.fullName.trim();
  if (!fullName) return null;

  rosters[index] = {
    ...rosters[index],
    slots: {
      ...rosters[index].slots,
      [role]: {
        ...rosters[index].slots[role],
        role,
        fullName,
        duties: input.duties.trim(),
        assignedWork: input.assignedWork.trim(),
        updatedAt: Date.now(),
      },
    },
    updatedAt: Date.now(),
  };

  saveAll(rosters);
  broadcastBoardRosterSync();
  return rosters[index];
}

export function canCeoAssignExecutiveWork(role: BoardExecutiveRole): boolean {
  return role === "md" || role === "cmo" || role === "cto";
}

export function getWatchableExecutiveRoles(): BoardExecutiveRole[] {
  return ["md", "ceo", "cmo", "cto"];
}

function generateExecutivePassword(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function authenticateBoardExecutive(
  orgId: string,
  role: BoardExecutiveRole,
  pin: string,
): CeoOrganization | null {
  const org = getVisibleCeoOrganizationById(orgId);
  if (!org?.isActive) return null;

  const trimmed = pin.trim();
  if (!trimmed) return null;

  if (role === "md") {
    return org.accessPin.trim() === trimmed ? org : null;
  }

  ensureBoardExecutiveRoster(orgId);
  const roster = getBoardExecutiveRoster(orgId);
  const slotPassword = roster.slots[role].accessPassword?.trim();
  const expected = slotPassword || org.accessPin.trim();
  return expected === trimmed ? org : null;
}

export function updateBoardExecutivePassword(
  boardOrgId: string,
  role: ExecutiveRoleId,
  password: string,
): BoardExecutiveRoster | null {
  if (!MD_ASSIGNABLE_PASSWORD_ROLES.includes(role)) return null;

  const trimmed = password.trim();
  if (!trimmed || trimmed.length < 4) return null;

  ensureBoardExecutiveRoster(boardOrgId);
  const rosters = loadAll();
  const index = rosters.findIndex((roster) => roster.boardOrgId === boardOrgId);
  if (index === -1) return null;

  const slot = rosters[index].slots[role];
  rosters[index] = {
    ...rosters[index],
    slots: {
      ...rosters[index].slots,
      [role]: {
        ...slot,
        accessPassword: trimmed,
        updatedAt: Date.now(),
      },
    },
    updatedAt: Date.now(),
  };

  saveAll(rosters);
  broadcastBoardRosterSync();
  return rosters[index];
}

export function saveAdminExecutiveAccessPin(
  boardOrgId: string,
  role: BoardExecutiveRole,
  pin: string,
): string | null {
  const trimmed = pin.trim();
  if (trimmed.length < 4) return null;

  if (role === "md") {
    return setCeoOrganizationAccessPin(boardOrgId, trimmed)?.accessPin ?? null;
  }

  const roster = updateBoardExecutivePassword(boardOrgId, role, trimmed);
  return roster?.slots[role].accessPassword?.trim() ?? null;
}

export function regenerateBoardExecutivePassword(
  boardOrgId: string,
  role: ExecutiveRoleId,
): string | null {
  const password = generateExecutivePassword();
  const result = updateBoardExecutivePassword(boardOrgId, role, password);
  return result ? password : null;
}

export function hasCustomExecutivePassword(boardOrgId: string, role: ExecutiveRoleId): boolean {
  const roster = getBoardExecutiveRoster(boardOrgId);
  return Boolean(roster.slots[role].accessPassword?.trim());
}

export function getAdminEditableExecutivePin(
  boardOrgId: string,
  role: BoardExecutiveRole,
): string {
  return getEffectiveExecutiveAccessPin(boardOrgId, role);
}

export function getEffectiveExecutiveAccessPin(
  boardOrgId: string,
  role: BoardExecutiveRole,
): string {
  const org = getCeoOrganizationById(boardOrgId);
  if (!org) return "";
  if (role === "md") return org.accessPin.trim();
  const roster = getBoardExecutiveRoster(boardOrgId);
  const custom = roster.slots[role].accessPassword?.trim();
  return custom || org.accessPin.trim();
}

export function clearBoardExecutivePassword(
  boardOrgId: string,
  role: ExecutiveRoleId,
): BoardExecutiveRoster | null {
  const rosters = loadAll();
  const index = rosters.findIndex((roster) => roster.boardOrgId === boardOrgId);
  if (index === -1) return null;

  const slot = rosters[index].slots[role];
  rosters[index] = {
    ...rosters[index],
    slots: {
      ...rosters[index].slots,
      [role]: {
        ...slot,
        accessPassword: "",
        updatedAt: Date.now(),
      },
    },
    updatedAt: Date.now(),
  };

  saveAll(rosters);
  broadcastBoardRosterSync();
  return rosters[index];
}
