"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyRound, RefreshCw, Save } from "lucide-react";
import {
  ADMIN_SYNC_EVENT,
  regenerateCeoOrgPin,
  type CeoOrganization,
} from "@/lib/executive-admin";
import {
  BOARD_EXECUTIVE_ROLES,
  BOARD_ROSTER_SYNC_EVENT,
  clearBoardExecutivePassword,
  formatBoardExecutiveRole,
  getAdminEditableExecutivePin,
  getBoardExecutiveRoster,
  hasCustomExecutivePassword,
  regenerateBoardExecutivePassword,
  saveAdminExecutiveAccessPin,
  type BoardExecutiveRole,
} from "@/lib/executive-board-roster";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import type { AdminShellTokens } from "@/lib/hooks/use-admin-theme";

interface AdminBoardExecutivePinsProps {
  org: CeoOrganization;
  t: AdminShellTokens;
  inputClass: string;
  onMessage: (message: string) => void;
}

type PinDrafts = Record<BoardExecutiveRole, string>;

function emptyDrafts(): PinDrafts {
  return { md: "", ceo: "", cmo: "", cto: "" };
}

const ROLE_BADGE: Record<BoardExecutiveRole, string> = {
  md: "MD",
  ceo: "CEO",
  cmo: "CMO",
  cto: "CTO",
};

export function AdminBoardExecutivePins({ org, t, inputClass, onMessage }: AdminBoardExecutivePinsProps) {
  const [drafts, setDrafts] = useState<PinDrafts>(emptyDrafts);
  const skipSyncReloadRef = useRef(false);
  const roster = getBoardExecutiveRoster(org.id);

  const loadDrafts = useCallback(() => {
    const next = emptyDrafts();
    BOARD_EXECUTIVE_ROLES.forEach((role) => {
      next[role] = getAdminEditableExecutivePin(org.id, role);
    });
    setDrafts(next);
  }, [org.id, org.updatedAt, org.accessPin]);

  useEffect(() => {
    loadDrafts();
  }, [loadDrafts]);

  useEffect(() => {
    const onSync = () => {
      if (skipSyncReloadRef.current) return;
      loadDrafts();
    };
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    };
  }, [loadDrafts]);

  const savePin = (role: BoardExecutiveRole) => {
    const pin = drafts[role].trim();
    if (pin.length < 4) {
      onMessage(`${formatBoardExecutiveRole(role)} access PIN must be at least 4 characters.`);
      return;
    }

    skipSyncReloadRef.current = true;
    const savedPin = saveAdminExecutiveAccessPin(org.id, role, pin);
    skipSyncReloadRef.current = false;

    if (!savedPin) {
      onMessage(`Could not save ${formatBoardExecutiveRole(role)} access PIN.`);
      return;
    }

    loadDrafts();
    onMessage(`${formatBoardExecutiveRole(role)} sign-in PIN saved: ${savedPin}`);
  };

  const generatePin = (role: BoardExecutiveRole) => {
    skipSyncReloadRef.current = true;

    if (role === "md") {
      const pin = regenerateCeoOrgPin(org.id);
      skipSyncReloadRef.current = false;
      if (!pin) {
        onMessage("Could not generate MD access PIN.");
        return;
      }
      loadDrafts();
      onMessage(`New MD sign-in PIN: ${pin}`);
      return;
    }

    const executiveRole = role as ExecutiveRoleId;
    const pin = regenerateBoardExecutivePassword(org.id, executiveRole);
    skipSyncReloadRef.current = false;

    if (!pin) {
      onMessage(`Could not generate ${formatBoardExecutiveRole(role)} access PIN.`);
      return;
    }

    loadDrafts();
    onMessage(`New ${formatBoardExecutiveRole(role)} sign-in PIN: ${pin}`);
  };

  const resetToOrgPin = (role: ExecutiveRoleId) => {
    skipSyncReloadRef.current = true;
    const result = clearBoardExecutivePassword(org.id, role);
    skipSyncReloadRef.current = false;

    if (!result) {
      onMessage(`Could not reset ${formatBoardExecutiveRole(role)} access PIN.`);
      return;
    }

    loadDrafts();
    onMessage(`${formatBoardExecutiveRole(role)} now uses the same PIN as MD / organization.`);
  };

  return (
    <div className="mt-4 border-t border-inherit pt-4">
      <p className={`mb-1 text-xs font-semibold uppercase tracking-wide ${t.cardMuted}`}>
        Executive access PINs
      </p>
      <p className={`mb-4 text-xs ${t.cardMuted}`}>
        Netzor admin sets each leader&apos;s sign-in PIN. MD uses the organization PIN — edit the
        field below and click Save MD. CEO, CMO, and CTO can have their own PIN or match MD.
      </p>
      <div className="space-y-3">
        {BOARD_EXECUTIVE_ROLES.map((role) => {
          const slot = roster.slots[role];
          const custom =
            role !== "md" && hasCustomExecutivePassword(org.id, role as ExecutiveRoleId);

          return (
            <div key={role} className={`rounded-lg border p-4 ${t.directorChip}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold tracking-widest text-indigo-400 uppercase">
                      {ROLE_BADGE[role]}
                    </span>
                    <p className="text-sm font-semibold">{formatBoardExecutiveRole(role)}</p>
                  </div>
                  <p className={`mt-1 text-xs ${t.cardMuted}`}>{slot.fullName}</p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    role === "md" || custom
                      ? "border-emerald-500/30 text-emerald-400"
                      : "border-slate-600 text-slate-500"
                  }`}
                >
                  {role === "md" ? "Organization sign-in PIN" : custom ? "Own PIN" : "Same as MD"}
                </span>
              </div>

              {role === "md" && (
                <p className={`mt-2 text-[11px] ${t.cardMuted}`}>
                  Managing Director signs in with this organization PIN on the login page.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="min-w-[12rem] flex-1">
                  <span
                    className={`mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase ${t.cardMuted}`}
                  >
                    <KeyRound className="h-3 w-3" />
                    {role === "md" ? "Organization sign-in PIN" : "Sign-in PIN"}
                  </span>
                  <input
                    type="text"
                    value={drafts[role]}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [role]: e.target.value }))}
                    className={`${inputClass} font-mono tracking-wider`}
                    placeholder="Enter PIN (min. 4 characters)"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => savePin(role)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    <Save className="h-3 w-3" />
                    Save {ROLE_BADGE[role]}
                  </button>
                  <button
                    type="button"
                    onClick={() => generatePin(role)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium ${t.cardMuted} ${t.directorChip}`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Generate
                  </button>
                  {role !== "md" && custom && (
                    <button
                      type="button"
                      onClick={() => resetToOrgPin(role as ExecutiveRoleId)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium ${t.cardMuted} ${t.directorChip}`}
                    >
                      Match MD PIN
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
