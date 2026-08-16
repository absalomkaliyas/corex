"use client";

import { FormEvent, useEffect, useState } from "react";
import { Pencil, Save, Users, X } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  EXECUTIVE_ROLE_IDS,
  updateExecutiveNames,
} from "@/lib/executive-profiles";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";

export function ExecutiveTeamNamesPanel() {
  const { profiles } = useExecutiveProfiles();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<ExecutiveRoleId, string>>({
    ceo: profiles.ceo.name,
    cmo: profiles.cmo.name,
    cto: profiles.cto.name,
  });
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft({
      ceo: profiles.ceo.name,
      cmo: profiles.cmo.name,
      cto: profiles.cto.name,
    });
  }, [open, profiles]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateExecutiveNames(draft);
    setSavedMessage("Executive names updated for this organization — portal-wide instantly.");
    setOpen(false);
    window.setTimeout(() => setSavedMessage(null), 4000);
  };

  return (
    <div className="executive-card rounded-2xl border border-amber-500/20 p-5 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Users className="h-4 w-4" />
            Executive team names
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            MD can update every executive name — changes apply portal-wide instantly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-950/50"
        >
          {open ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          {open ? "Close" : "Edit names"}
        </button>
      </div>

      {savedMessage && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-xs text-amber-200">
          {savedMessage}
        </p>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {EXECUTIVE_ROLE_IDS.map((roleId) => {
          const profile = profiles[roleId];
          return (
            <div
              key={roleId}
              className={`rounded-xl border bg-slate-950/50 p-3 ${profile.borderColor}`}
            >
              <p className={`text-xs font-bold uppercase tracking-wide ${profile.textColor}`}>
                {profile.label}
              </p>
              <p className="mt-1 text-sm font-semibold text-white">{profile.name}</p>
            </div>
          );
        })}
      </div>

      {open && (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 border-t border-slate-800 pt-4">
          {EXECUTIVE_ROLE_IDS.map((roleId) => {
            const profile = profiles[roleId];
            return (
              <label key={roleId} className="block">
                <span className={`mb-1.5 block text-xs font-semibold ${profile.textColor}`}>
                  {profile.label} name
                </span>
                <input
                  value={draft[roleId]}
                  onChange={(e) => setDraft((prev) => ({ ...prev, [roleId]: e.target.value }))}
                  className="executive-input"
                  placeholder="Full name"
                  required
                />
              </label>
            );
          })}
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
          >
            <Save className="h-4 w-4" />
            Save names everywhere
          </button>
        </form>
      )}
    </div>
  );
}
