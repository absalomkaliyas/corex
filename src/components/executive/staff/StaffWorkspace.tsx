"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { ExecutiveNzWorksheetEntry } from "@/components/executive/worksheet/ExecutiveNzWorksheetEntry";
import { ExecutiveNzWorksheetFolder } from "@/components/executive/worksheet/ExecutiveNzWorksheetFolder";
import { getCeoOrganizationById } from "@/lib/executive-admin";
import {
  formatStaffJoinApproverLabel,
  getStaffJoinStatus,
  isStaffSessionApproved,
  STAFF_JOIN_APPROVER_LABEL,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";
import { staffWorksheetOwnerId } from "@/lib/executive-nz-worksheet";

interface StaffWorkspaceProps {
  staff: OtherEmployeeRecord;
  onLogout: () => void;
}

export function StaffWorkspace({ staff, onLogout }: StaffWorkspaceProps) {
  const [showWorksheet, setShowWorksheet] = useState(false);
  const company = getCeoOrganizationById(staff.ceoOrgId)?.organizationName;
  const worksheetOwnerId = staffWorksheetOwnerId(staff.id);

  if (showWorksheet) {
    return (
      <ExecutiveNzWorksheetFolder
        ownerId={worksheetOwnerId}
        ownerLabel={staff.fullName}
        onBack={() => setShowWorksheet(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/netzor-2.png" alt="Netzor" className="h-10 w-10 rounded-xl border border-slate-700 object-cover" />
            <div className="min-w-0">
              <p className="text-lg font-bold text-white">
                Core <span className="text-indigo-400">X</span>
                <span className="ml-2 text-sm font-normal text-slate-500">| Staff workspace</span>
              </p>
              <p className="truncate text-xs text-slate-500">
                {company ?? "Company"} · Staff workspace
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-red-900/40 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-950/50"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        <section className="overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-slate-900/90 via-slate-950 to-indigo-950/20 p-6 shadow-xl md:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-400/90">Your workspace</p>
          <h1 className="mt-2 text-2xl font-bold text-white md:text-3xl">Welcome, {staff.fullName.split(" ")[0]}</h1>
          <p className="mt-2 text-sm text-slate-400">
            Your personal Core X workspace — same portal style as the executive team.
          </p>
        </section>

        <ExecutiveNzWorksheetEntry
          ownerId={worksheetOwnerId}
          ownerLabel={staff.fullName}
          onOpen={() => setShowWorksheet(true)}
        />

        {getStaffJoinStatus(staff) === "request_pending" && (
          <section className="rounded-2xl border border-amber-500/30 bg-amber-950/20 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-400">Join request live</p>
            <p className="mt-2 text-sm text-slate-300">
              Your request is with {STAFF_JOIN_APPROVER_LABEL}. Sign-in works only after one of them approves you.
            </p>
          </section>
        )}

        {staff.joinApproved && staff.joinApprovedByName && isStaffSessionApproved(staff) && (
          <section className="executive-card rounded-2xl border border-slate-800 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sign-in approval (this session)</p>
            <p className="mt-2 text-sm text-slate-300">
              Approved by{" "}
              <span className="font-semibold text-white">{formatStaffJoinApproverLabel(staff)}</span>
              {staff.joinApprovedAt > 0 && (
                <span className="text-slate-500">
                  {" "}
                  · {new Date(staff.joinApprovedAt).toLocaleDateString()}
                </span>
              )}
            </p>
          </section>
        )}

      </main>
    </div>
  );
}
