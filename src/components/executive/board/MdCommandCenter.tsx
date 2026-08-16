"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Eye, FileSpreadsheet, KeyRound, LogOut, Users } from "lucide-react";
import { BoardDirectorCompanyProfileFolder } from "@/components/executive/board/BoardDirectorCompanyProfileFolder";
import { ManagingDirectorWatchFolder } from "@/components/executive/board/ManagingDirectorWatchFolder";
import { ExecutiveStaffJoinLivePanel } from "@/components/executive/staff/ExecutiveStaffJoinLivePanel";
import { MdExecutivePasswordsFolder } from "@/components/executive/board/MdExecutivePasswordsFolder";
import { OrgDataLockBanner } from "@/components/executive/OrgDataLockBanner";
import { NewOrganizationBanner } from "@/components/executive/NewOrganizationBanner";
import { ExecutiveOtherEmployeesFolder } from "@/components/executive/employees/ExecutiveOtherEmployeesFolder";
import { ExecutiveNzWorksheetFolder } from "@/components/executive/worksheet/ExecutiveNzWorksheetFolder";
import { ExecutiveTeamNamesPanel } from "@/components/executive/board/ExecutiveTeamNamesPanel";
import { CompanyTargetsChart } from "@/components/executive/board/CompanyTargetsChart";
import {
  BOARD_ROSTER_SYNC_EVENT,
  formatBoardExecutiveRole,
  getBoardExecutiveRoster,
  type BoardExecutiveRoster,
} from "@/lib/executive-board-roster";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

interface MdCommandCenterProps {
  onLogout: () => void;
}

export function MdCommandCenter({ onLogout }: MdCommandCenterProps) {
  const { orgId, organization } = useActiveCeoOrganization();
  const [roster, setRoster] = useState<BoardExecutiveRoster | null>(null);
  const [showLeadershipWatch, setShowLeadershipWatch] = useState(false);
  const [showStaffWatch, setShowStaffWatch] = useState(false);
  const [showCompanyProfile, setShowCompanyProfile] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [showWorksheet, setShowWorksheet] = useState(false);

  const refresh = useCallback(() => {
    if (orgId) setRoster(getBoardExecutiveRoster(orgId));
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

  if (showCompanyProfile) {
    return <BoardDirectorCompanyProfileFolder onBack={() => setShowCompanyProfile(false)} />;
  }

  if (showWorksheet) {
    return (
      <ExecutiveNzWorksheetFolder
        ownerId="md"
        ownerLabel={formatBoardExecutiveRole("md")}
        onBack={() => setShowWorksheet(false)}
      />
    );
  }

  if (showPasswords) {
    return <MdExecutivePasswordsFolder onBack={() => setShowPasswords(false)} />;
  }

  if (showLeadershipWatch) {
    return <ManagingDirectorWatchFolder onBack={() => setShowLeadershipWatch(false)} />;
  }

  if (showStaffWatch) {
    return (
      <ExecutiveOtherEmployeesFolder currentRole="cmo" onBack={() => setShowStaffWatch(false)} />
    );
  }

  const mdName = roster?.slots.md.fullName ?? organization?.boardDirectorName ?? "Managing Director";

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-lg font-bold text-white">
              Core <span className="text-indigo-400">X</span>
              <span className="ml-2 font-normal text-slate-500">| Managing Director</span>
            </p>
            <p className="truncate text-xs text-slate-500">
              {organization?.organizationName ?? "Organization"} · Netzor board director oversight
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/40 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-950/50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log Out
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <section className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-slate-900/90 via-slate-950 to-amber-950/15 p-6 shadow-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400/90">Managing Director</p>
          <h1 className="mt-2 text-2xl font-bold text-white">Welcome, {mdName.split(" ")[0]}</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Watch CEO, CMO, and CTO activity, set company targets, and review leadership duties and
            assigned work under your board director organization.
          </p>
        </section>

        <OrgDataLockBanner />
        <NewOrganizationBanner />

        {orgId && <ExecutiveStaffJoinLivePanel orgId={orgId} boardRole="md" />}

        <ExecutiveTeamNamesPanel />

        <CompanyTargetsChart orgId={orgId} onOpen={() => setShowLeadershipWatch(true)} />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setShowCompanyProfile(true)}
            className="executive-card rounded-2xl border border-emerald-500/25 p-6 text-left transition hover:border-emerald-400/40 md:col-span-2"
          >
            <Building2 className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 text-lg font-bold text-white">Company details (bills & PDFs)</h2>
            <p className="mt-2 text-sm text-slate-400">
              Upload emblem & seal, set legal name, address, GST, bank details, and all company
              information for {organization?.organizationName} — used on bills, PDFs, and payments.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setShowPasswords(true)}
            className="executive-card rounded-2xl border border-indigo-500/25 p-6 text-left transition hover:border-indigo-400/40 md:col-span-2"
          >
            <KeyRound className="h-6 w-6 text-indigo-400" />
            <h2 className="mt-4 text-lg font-bold text-white">CEO, CMO & CTO passwords</h2>
            <p className="mt-2 text-sm text-slate-400">
              Set or reset sign-in passwords for your leadership team. Each role can have its own
              password separate from the organization PIN.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setShowWorksheet(true)}
            className="executive-card rounded-2xl border border-teal-500/25 p-6 text-left transition hover:border-teal-400/40 md:col-span-2"
          >
            <FileSpreadsheet className="h-6 w-6 text-teal-400" />
            <h2 className="mt-4 text-lg font-bold text-white">Nz-Worksheet</h2>
            <p className="mt-2 text-sm text-slate-400">
              My Sheet, Works, Dashboard & saved work — MD workspace locked to{" "}
              {organization?.organizationName}.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setShowLeadershipWatch(true)}
            className="executive-card rounded-2xl border border-amber-500/25 p-6 text-left transition hover:border-amber-400/40"
          >
            <Eye className="h-6 w-6 text-amber-400" />
            <h2 className="mt-4 text-lg font-bold text-white">Leadership watch</h2>
            <p className="mt-2 text-sm text-slate-400">
              Watch CEO, CMO & CTO activity, company targets graph, set goals, and review duties for{" "}
              {organization?.organizationName}.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setShowStaffWatch(true)}
            className="executive-card rounded-2xl border border-slate-700 p-6 text-left transition hover:border-slate-500"
          >
            <Users className="h-6 w-6 text-slate-300" />
            <h2 className="mt-4 text-lg font-bold text-white">Staff directory</h2>
            <p className="mt-2 text-sm text-slate-400">
              Watch-only view of employees under this board director (up to {organization?.maxEmployees}).
            </p>
          </button>
        </div>
      </main>
    </div>
  );
}
