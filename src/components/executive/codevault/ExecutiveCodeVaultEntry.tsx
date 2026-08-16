"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Code2 } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { CODE_VAULT_SYNC_EVENT, getCodeVaultStats } from "@/lib/executive-code-vault";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";

interface ExecutiveCodeVaultEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveCodeVaultEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveCodeVaultEntryProps) {
  const [stats, setStats] = useState({ total: 0, projects: 0, languages: 0, recycleBin: 0 });

  const refresh = useCallback(() => {
    setStats(getCodeVaultStats(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(CODE_VAULT_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(CODE_VAULT_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const { profiles } = useExecutiveProfiles();
  const roleLabel = profiles[currentRole].label;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-indigo-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <Code2 className="h-5 w-5 text-indigo-400" />
            Work Code Vault
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Save code in any language · grouped by project · copy anytime · recycle bin for deleted items
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip label="Snippets" value={stats.total} />
            <StatChip label="Projects" value={stats.projects} />
            <StatChip label="Languages" value={stats.languages} />
            {stats.recycleBin > 0 && <StatChip label="Recycle bin" value={stats.recycleBin} />}
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-400">
              {roleLabel} vault
            </span>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-indigo-300 transition group-hover:border-indigo-500/50 group-hover:bg-indigo-600/20">
          Open vault
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function StatChip({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-400">
      {label} <strong className="text-slate-100">{value}</strong>
    </span>
  );
}
