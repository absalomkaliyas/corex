"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ClipboardList, Save, UserRound } from "lucide-react";
import {
  BOARD_ROSTER_SYNC_EVENT,
  ensureBoardExecutiveRoster,
  getBoardExecutiveRoster,
  updateBoardExecutiveSlot,
} from "@/lib/executive-board-roster";
import {
  loadOtherEmployees,
  OTHER_EMPLOYEES_SYNC_EVENT,
  staffPortalOpenedMessage,
  updateEmployeeAssignments,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

type StaffAssignmentForm = { duties: string; assignedWork: string };

export function CeoExecutiveAssignmentsPanel() {
  const { orgId } = useActiveCeoOrganization();
  const [ceoSelf, setCeoSelf] = useState({ fullName: "", duties: "", assignedWork: "" });
  const [staffForms, setStaffForms] = useState<Record<string, StaffAssignmentForm>>({});
  const [employees, setEmployees] = useState<OtherEmployeeRecord[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!orgId) return;
    ensureBoardExecutiveRoster(orgId);
    const roster = getBoardExecutiveRoster(orgId);
    setCeoSelf({ ...roster.slots.ceo });

    const staff = loadOtherEmployees(orgId);
    setEmployees(staff);
    setStaffForms(
      Object.fromEntries(
        staff.map((employee) => [
          employee.id,
          { duties: employee.duties, assignedWork: employee.assignedWork },
        ]),
      ),
    );
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const flash = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 4500);
  };

  const handleSaveSelf = (e: FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    const result = updateBoardExecutiveSlot(orgId, "ceo", ceoSelf);
    if (!result) {
      flash("CEO name is required.");
      return;
    }
    flash("Updated your CEO duties and work.");
    refresh();
  };

  const handleSaveStaff = (employee: OtherEmployeeRecord) => (e: FormEvent) => {
    e.preventDefault();
    const form = staffForms[employee.id];
    if (!form) return;
    const wasPortal = employee.portalEnabled;
    const result = updateEmployeeAssignments(employee.id, form.duties, form.assignedWork);
    if (!result || typeof result === "string") {
      flash("Could not save employee assignments.");
      return;
    }
    const portalNote = staffPortalOpenedMessage(result, wasPortal);
    flash(portalNote ?? `Updated duties and work for ${employee.fullName}.`);
    refresh();
  };

  return (
    <div className="executive-card rounded-2xl border border-emerald-500/20 p-5 shadow-lg">
      <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-300">
        <ClipboardList className="h-4 w-4" />
        Assign duties & work
      </h2>
      <p className="mt-1 text-xs text-slate-500">
        CEO assigns duties and work to staff employees (not MD, CMO, or CTO) and to yourself. MD watches
        leadership separately.
      </p>
      {message && (
        <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-xs text-emerald-200">
          {message}
        </p>
      )}

      <form onSubmit={handleSaveSelf} className="mt-4 rounded-xl border border-emerald-500/25 bg-slate-950/40 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-emerald-400">CEO (self)</p>
        <label className="mt-3 block">
          <span className="mb-1 block text-[10px] text-slate-500">Name</span>
          <input
            value={ceoSelf.fullName}
            onChange={(e) => setCeoSelf((prev) => ({ ...prev, fullName: e.target.value }))}
            className="executive-input w-full"
            required
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-[10px] text-slate-500">Duties</span>
          <textarea
            value={ceoSelf.duties}
            onChange={(e) => setCeoSelf((prev) => ({ ...prev, duties: e.target.value }))}
            className="executive-input min-h-[72px] w-full resize-y"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-[10px] text-slate-500">Assigned work</span>
          <textarea
            value={ceoSelf.assignedWork}
            onChange={(e) => setCeoSelf((prev) => ({ ...prev, assignedWork: e.target.value }))}
            className="executive-input min-h-[72px] w-full resize-y"
          />
        </label>
        <button
          type="submit"
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
        >
          <Save className="h-3.5 w-3.5" />
          Save CEO (self)
        </button>
      </form>

      <div className="mt-5 space-y-4">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-400">
          <UserRound className="h-3.5 w-3.5" />
          Staff employees
        </p>
        {employees.length === 0 ? (
          <p className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3 text-sm text-slate-500">
            No staff yet. Add employees in the Employees folder, then assign duties and work here.
          </p>
        ) : (
          employees.map((employee) => {
            const form = staffForms[employee.id] ?? { duties: "", assignedWork: "" };
            return (
              <form
                key={employee.id}
                onSubmit={handleSaveStaff(employee)}
                className="rounded-xl border border-slate-800 bg-slate-950/40 p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{employee.fullName}</p>
                  <p className="text-xs text-slate-500">{employee.position}</p>
                </div>
                <label className="mt-3 block">
                  <span className="mb-1 block text-[10px] text-slate-500">Duties</span>
                  <textarea
                    value={form.duties}
                    onChange={(e) =>
                      setStaffForms((prev) => ({
                        ...prev,
                        [employee.id]: { ...form, duties: e.target.value },
                      }))
                    }
                    className="executive-input min-h-[64px] w-full resize-y"
                  />
                </label>
                <label className="mt-3 block">
                  <span className="mb-1 block text-[10px] text-slate-500">Assigned work</span>
                  <textarea
                    value={form.assignedWork}
                    onChange={(e) =>
                      setStaffForms((prev) => ({
                        ...prev,
                        [employee.id]: { ...form, assignedWork: e.target.value },
                      }))
                    }
                    className="executive-input min-h-[64px] w-full resize-y"
                  />
                </label>
                <button
                  type="submit"
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save for {employee.fullName.split(" ")[0]}
                </button>
              </form>
            );
          })
        )}
      </div>
    </div>
  );
}
