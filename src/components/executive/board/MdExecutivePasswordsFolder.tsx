"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, KeyRound, RefreshCw, Shield } from "lucide-react";
import {
  BOARD_ROSTER_SYNC_EVENT,
  formatBoardExecutiveRole,
  getBoardExecutiveRoster,
  hasCustomExecutivePassword,
  MD_ASSIGNABLE_PASSWORD_ROLES,
  regenerateBoardExecutivePassword,
  updateBoardExecutivePassword,
  type BoardExecutiveRoster,
} from "@/lib/executive-board-roster";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

interface MdExecutivePasswordsFolderProps {
  onBack: () => void;
}

export function MdExecutivePasswordsFolder({ onBack }: MdExecutivePasswordsFolderProps) {
  const { orgId, organization } = useActiveCeoOrganization();
  const [roster, setRoster] = useState<BoardExecutiveRoster | null>(null);
  const [passwords, setPasswords] = useState<Record<ExecutiveRoleId, string>>({
    ceo: "",
    cmo: "",
    cto: "",
  });
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!orgId) return;
    const next = getBoardExecutiveRoster(orgId);
    setRoster(next);
    setPasswords({
      ceo: next.slots.ceo.accessPassword ?? "",
      cmo: next.slots.cmo.accessPassword ?? "",
      cto: next.slots.cto.accessPassword ?? "",
    });
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const handleSave = (e: FormEvent, role: ExecutiveRoleId) => {
    e.preventDefault();
    if (!orgId) return;
    setError(null);
    setStatus(null);

    const password = passwords[role].trim();
    if (password.length < 4) {
      setError(`${formatBoardExecutiveRole(role)} password must be at least 4 characters.`);
      return;
    }

    const result = updateBoardExecutivePassword(orgId, role, password);
    if (!result) {
      setError(`Could not save ${formatBoardExecutiveRole(role)} password.`);
      return;
    }

    setStatus(`${formatBoardExecutiveRole(role)} password saved. They can sign in with this password.`);
    refresh();
  };

  const handleGenerate = (role: ExecutiveRoleId) => {
    if (!orgId) return;
    setError(null);
    setStatus(null);

    const generated = regenerateBoardExecutivePassword(orgId, role);
    if (!generated) {
      setError(`Could not generate a new password for ${formatBoardExecutiveRole(role)}.`);
      return;
    }

    setPasswords((prev) => ({ ...prev, [role]: generated }));
    setStatus(
      `New ${formatBoardExecutiveRole(role)} password: ${generated} — share it securely with ${roster?.slots[role].fullName ?? role.toUpperCase()}.`,
    );
    refresh();
  };

  if (!roster || !orgId) return null;

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <Shield className="h-5 w-5 text-indigo-400" />
              Leadership passwords
            </h1>
            <p className="text-xs text-slate-500">
              MD · {organization?.organizationName} · CEO, CMO, CTO sign-in
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 p-6">
        <p className="rounded-xl border border-indigo-500/20 bg-indigo-950/20 px-4 py-3 text-sm text-slate-300">
          Set a separate password for each leader. Until you set one, they sign in with the
          organization PIN from Netzor admin.
        </p>

        {status && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-300">
            {status}
          </p>
        )}
        {error && (
          <p className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-300">
            {error}
          </p>
        )}

        {MD_ASSIGNABLE_PASSWORD_ROLES.map((role) => {
          const slot = roster.slots[role];
          const custom = hasCustomExecutivePassword(orgId, role);

          return (
            <section
              key={role}
              className="executive-card rounded-2xl border border-indigo-500/15 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">{formatBoardExecutiveRole(role)}</h2>
                  <p className="mt-1 text-sm text-slate-400">{slot.fullName}</p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold tracking-widest uppercase ${
                    custom
                      ? "border-emerald-500/40 text-emerald-400"
                      : "border-slate-600 text-slate-500"
                  }`}
                >
                  {custom ? "Custom password" : "Org PIN"}
                </span>
              </div>

              <form onSubmit={(e) => handleSave(e, role)} className="mt-4 space-y-3">
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <KeyRound className="h-3.5 w-3.5" />
                    Password
                  </span>
                  <input
                    type="text"
                    value={passwords[role]}
                    onChange={(e) => setPasswords((prev) => ({ ...prev, [role]: e.target.value }))}
                    className="executive-input w-full font-mono"
                    placeholder="At least 4 characters"
                    minLength={4}
                    required
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Save password
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerate(role)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-300 hover:border-slate-500 hover:text-white"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Generate new
                  </button>
                </div>
              </form>
            </section>
          );
        })}
      </main>
    </div>
  );
}
