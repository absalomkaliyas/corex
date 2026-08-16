"use client";

import { ArrowLeft, FolderKanban } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import { ExecutiveProjectsHub } from "@/components/executive/projects/ExecutiveProjectsHub";

interface ExecutiveProjectsFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
  previewMode?: boolean;
}

export function ExecutiveProjectsFolder({
  currentRole,
  onBack,
  previewMode = false,
}: ExecutiveProjectsFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const roleLabel = profiles[currentRole].label;

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <FolderKanban className="h-5 w-5 text-blue-400" />
              Projects
            </h1>
            <p className="text-xs text-slate-500">
              {roleLabel} · Customer projects & approvals
              {previewMode ? " · preview" : ""}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl p-6">
        <ExecutiveProjectsHub currentRole={currentRole} previewMode={previewMode} folderMode />
      </main>
    </div>
  );
}
