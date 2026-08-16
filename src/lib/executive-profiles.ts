import type { ExecutiveRoleId, PortalLeader } from "@/lib/executive-portal-data";
import {
  getBoardExecutiveRoster,
  updateBoardExecutiveSlot,
} from "@/lib/executive-board-roster";
import { resolveSessionOrgId } from "@/lib/executive-org-scope";

export interface ExecutiveProfile {
  id: ExecutiveRoleId;
  name: string;
  label: string;
  borderColor: string;
  textColor: string;
  badgeBg: string;
}

export const EXECUTIVE_ROLE_IDS: ExecutiveRoleId[] = ["ceo", "cmo", "cto"];
export const EXECUTIVE_PROFILES_SYNC_EVENT = "netzor-executive-profiles-sync";

const PROFILE_STYLES: Record<
  ExecutiveRoleId,
  Pick<ExecutiveProfile, "label" | "borderColor" | "textColor" | "badgeBg">
> = {
  ceo: {
    label: "CEO",
    borderColor: "border-emerald-500",
    textColor: "text-emerald-400",
    badgeBg: "bg-emerald-500/10",
  },
  cmo: {
    label: "CMO",
    borderColor: "border-purple-500",
    textColor: "text-purple-400",
    badgeBg: "bg-purple-500/10",
  },
  cto: {
    label: "CTO",
    borderColor: "border-sky-500",
    textColor: "text-sky-400",
    badgeBg: "bg-sky-500/10",
  },
};

const DEFAULT_NAMES: Record<ExecutiveRoleId, string> = {
  ceo: "Chief Executive Officer",
  cmo: "Chief Marketing Officer",
  cto: "Chief Technology Officer",
};

const LEADERSHIP_META: Record<ExecutiveRoleId, { role: string; focus: string[] }> = {
  ceo: {
    role: "Founder / CEO / CCSO",
    focus: ["Strategy", "Security", "Growth", "Governance", "Risk"],
  },
  cto: {
    role: "Cofounder / CTO / CDO",
    focus: ["Technology", "Innovation", "Delivery", "Architecture", "Transformation"],
  },
  cmo: {
    role: "CFO / CMO",
    focus: ["Finance", "Marketing", "Growth", "Analytics", "Value Creation"],
  },
};

const LEADERSHIP_ORDER: ExecutiveRoleId[] = ["ceo", "cto", "cmo"];

function buildProfile(roleId: ExecutiveRoleId, name: string): ExecutiveProfile {
  return {
    id: roleId,
    name: name.trim() || DEFAULT_NAMES[roleId],
    ...PROFILE_STYLES[roleId],
  };
}

function namesFromRoster(orgId: string): Record<ExecutiveRoleId, string> {
  const roster = getBoardExecutiveRoster(orgId);
  return {
    ceo: roster.slots.ceo.fullName,
    cmo: roster.slots.cmo.fullName,
    cto: roster.slots.cto.fullName,
  };
}

export function getExecutiveProfiles(): Record<ExecutiveRoleId, ExecutiveProfile> {
  const orgId = resolveSessionOrgId();
  if (!orgId) {
    return {
      ceo: buildProfile("ceo", DEFAULT_NAMES.ceo),
      cmo: buildProfile("cmo", DEFAULT_NAMES.cmo),
      cto: buildProfile("cto", DEFAULT_NAMES.cto),
    };
  }

  const names = namesFromRoster(orgId);
  return {
    ceo: buildProfile("ceo", names.ceo),
    cmo: buildProfile("cmo", names.cmo),
    cto: buildProfile("cto", names.cto),
  };
}

export function getExecutiveProfile(roleId: ExecutiveRoleId): ExecutiveProfile {
  return getExecutiveProfiles()[roleId];
}

export function getLeadershipTeam(): PortalLeader[] {
  const profiles = getExecutiveProfiles();
  return LEADERSHIP_ORDER.map((roleId) => ({
    name: profiles[roleId].name,
    role: LEADERSHIP_META[roleId].role,
    focus: LEADERSHIP_META[roleId].focus,
  }));
}

export function getExecutiveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function broadcastExecutiveProfilesSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(EXECUTIVE_PROFILES_SYNC_EVENT));
}

export function updateExecutiveNames(
  names: Partial<Record<ExecutiveRoleId, string>>,
): Record<ExecutiveRoleId, ExecutiveProfile> {
  const orgId = resolveSessionOrgId();
  if (!orgId) return getExecutiveProfiles();

  for (const roleId of EXECUTIVE_ROLE_IDS) {
    const value = names[roleId];
    if (!value?.trim()) continue;
    const roster = getBoardExecutiveRoster(orgId);
    const slot = roster.slots[roleId];
    updateBoardExecutiveSlot(orgId, roleId, {
      fullName: value.trim(),
      duties: slot.duties,
      assignedWork: slot.assignedWork,
    });
  }

  broadcastExecutiveProfilesSync();
  return getExecutiveProfiles();
}
