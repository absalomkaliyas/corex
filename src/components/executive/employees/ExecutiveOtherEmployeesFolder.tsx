"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArchiveRestore,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  Pause,
  Play,
  Plus,
  Recycle,
  RefreshCw,
  Save,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import {
  canManageOtherEmployees,
  canRestoreOtherEmployee,
  canViewOtherEmployees,
  createOtherEmployee,
  DEFAULT_CEO_ORG_ID,
  deleteOtherEmployee,
  formatEmployeeDeletedLabel,
  formatEmployeeWorkerType,
  formatStaffPositionCategory,
  formatStaffJoinApproverLabel,
  generateStaffAccessPinValue,
  getRecycledEmployeeCount,
  getStaffJoinStatus,
  getStaffCapacitySummary,
  loadOtherEmployees,
  loadRecycledEmployees,
  MAX_STAFF_ACCOUNTANTS,
  MAX_STAFF_HR,
  OTHER_EMPLOYEES_SYNC_EVENT,
  permanentlyDeleteOtherEmployee,
  restoreOtherEmployee,
  resumeOtherEmployee,
  stopOtherEmployee,
  STAFF_POSITION_CATEGORIES,
  STAFF_JOIN_APPROVER_LABEL_SHORT,
  staffPortalOpenedMessage,
  updateStaffAccessPin,
  type OtherEmployeeInput,
  type OtherEmployeeRecord,
  type StaffPositionCategory,
  updateOtherEmployee,
  validateStaffAccessPinFormat,
} from "@/lib/executive-other-employees";
import { ExecutiveStaffJoinLivePanel } from "@/components/executive/staff/ExecutiveStaffJoinLivePanel";
import { ExecutiveAccountantsFolder } from "@/components/executive/accountants/ExecutiveAccountantsFolder";
import { canViewAccountantModule } from "@/lib/executive-accountants";

interface ExecutiveOtherEmployeesFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

const EMPTY_FORM = (ceoOrgId: string): OtherEmployeeInput => ({
  ceoOrgId,
  fullName: "",
  positionCategory: "other",
  position: "",
  employmentDuration: "",
  isTemporary: false,
  duties: "",
  assignedWork: "",
  mobileNo: "",
  email: "",
  address: "",
  emergencyContact: "",
  personalNotes: "",
});

const inputClass = "executive-input focus:border-cyan-500";
const textareaClass = `${inputClass} resize-y min-h-[88px]`;

function recordToForm(record: OtherEmployeeRecord): OtherEmployeeInput {
  return {
    fullName: record.fullName,
    ceoOrgId: record.ceoOrgId,
    positionCategory: record.positionCategory,
    position: record.position,
    employmentDuration: record.employmentDuration,
    isTemporary: record.isTemporary,
    duties: record.duties,
    assignedWork: record.assignedWork,
    mobileNo: record.mobileNo,
    email: record.email,
    address: record.address,
    emergencyContact: record.emergencyContact,
    personalNotes: record.personalNotes,
  };
}

export function ExecutiveOtherEmployeesFolder({
  currentRole,
  onBack,
}: ExecutiveOtherEmployeesFolderProps) {
  const canEdit = canManageOtherEmployees(currentRole);
  const canView = canViewOtherEmployees(currentRole);
  const { orgId, organization } = useActiveCeoOrganization();
  const activeOrgId = orgId;
  const [employees, setEmployees] = useState<OtherEmployeeRecord[]>(() =>
    activeOrgId ? loadOtherEmployees(activeOrgId) : [],
  );
  const [recycledEmployees, setRecycledEmployees] = useState<OtherEmployeeRecord[]>(() =>
    activeOrgId ? loadRecycledEmployees(activeOrgId) : [],
  );
  const [activeTab, setActiveTab] = useState<"staff" | "recycle" | "add">("staff");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<OtherEmployeeInput>(() =>
    EMPTY_FORM(activeOrgId ?? DEFAULT_CEO_ORG_ID),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [enableStaffPortal, setEnableStaffPortal] = useState(false);
  const [staffAccessPin, setStaffAccessPin] = useState("");
  const [detailAccessPin, setDetailAccessPin] = useState("");

  const refresh = useCallback(() => {
    if (!activeOrgId) {
      setEmployees([]);
      setRecycledEmployees([]);
      return;
    }
    setEmployees(loadOtherEmployees(activeOrgId));
    setRecycledEmployees(loadRecycledEmployees(activeOrgId));
  }, [activeOrgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  useEffect(() => {
    if (!selectedId) {
      setDetailAccessPin("");
      return;
    }
    const record = employees.find((employee) => employee.id === selectedId);
    setDetailAccessPin(record?.accessPin || "");
  }, [selectedId, employees]);

  const resetForm = () => {
    if (!activeOrgId) return;
    setForm(EMPTY_FORM(activeOrgId));
    setEditingId(null);
    setShowForm(false);
    setEnableStaffPortal(false);
    setStaffAccessPin("");
  };

  const openAdd = () => {
    if (!activeOrgId) return;
    setForm(EMPTY_FORM(activeOrgId));
    setEditingId(null);
    setEnableStaffPortal(false);
    setStaffAccessPin("");
    setActiveTab("add");
    setShowForm(true);
    setStatusMessage(null);
  };

  const openEdit = (record: OtherEmployeeRecord) => {
    setForm(recordToForm(record));
    setEditingId(record.id);
    setEnableStaffPortal(record.portalEnabled);
    setStaffAccessPin(record.accessPin);
    setActiveTab("add");
    setShowForm(true);
    setSelectedId(record.id);
    setStatusMessage(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;

    const existing = editingId ? employees.find((record) => record.id === editingId) : null;
    const wasPortal = existing?.portalEnabled ?? false;

    if (!activeOrgId) return;

    if (enableStaffPortal && staffAccessPin.trim() && !validateStaffAccessPinFormat(staffAccessPin)) {
      setStatusMessage("Access PIN must be 4–8 digits.");
      return;
    }

    const portalOptions = {
      enablePortal: enableStaffPortal,
      accessPin: staffAccessPin,
    };

    const result = editingId
      ? updateOtherEmployee(editingId, { ...form, ceoOrgId: activeOrgId }, portalOptions)
      : createOtherEmployee({ ...form, ceoOrgId: activeOrgId }, activeOrgId, portalOptions);

    if (result === "staff_limit") {
      setStatusMessage(
        `Employee limit reached for ${organization?.organizationName ?? "this organization"} (max ${organization?.maxEmployees ?? "—"}).`,
      );
      return;
    }
    if (result === "accountant_limit") {
      setStatusMessage(`Maximum ${MAX_STAFF_ACCOUNTANTS} accountant positions allowed.`);
      return;
    }
    if (result === "hr_limit") {
      setStatusMessage(`Maximum ${MAX_STAFF_HR} HR positions allowed.`);
      return;
    }
    if (result === "invalid_pin") {
      setStatusMessage("Access PIN must be 4–8 digits.");
      return;
    }
    if (result === "pin_in_use") {
      setStatusMessage("This Access PIN is already used by another staff member in your organization.");
      return;
    }
    if (!result) {
      setStatusMessage("Name and position are required.");
      return;
    }

    const portalMsg = staffPortalOpenedMessage(result, wasPortal);
    const accountantMsg =
      result.positionCategory === "accountant" && !editingId
        ? `${result.fullName} added and saved to Accountants.`
        : result.positionCategory === "accountant" && editingId
          ? `${result.fullName} updated · Accountants roster synced.`
          : null;
    setStatusMessage(
      portalMsg ?? accountantMsg ?? (editingId ? "Employee updated." : "Employee added."),
    );
    resetForm();
    setActiveTab("staff");
    refresh();
    setSelectedId(result.id);
    window.setTimeout(() => setStatusMessage(null), portalMsg ? 8000 : 3500);
  };

  const handleDelete = (id: string) => {
    if (!canEdit) return;
    if (
      !window.confirm(
        "Move this employee to the recycle bin? You can restore them within 30 days.",
      )
    ) {
      return;
    }
    if (deleteOtherEmployee(id)) {
      if (selectedId === id) setSelectedId(null);
      refresh();
      setStatusMessage("Employee moved to recycle bin.");
      window.setTimeout(() => setStatusMessage(null), 3500);
    }
  };

  const handleStop = (employee: OtherEmployeeRecord) => {
    if (!canEdit || employee.isStopped) return;
    if (
      !window.confirm(
        `Stop ${employee.fullName}? They cannot sign in or work until you start them again.`,
      )
    ) {
      return;
    }
    const result = stopOtherEmployee(employee.id);
    if (!result) {
      setStatusMessage("Could not stop employee.");
      return;
    }
    refresh();
    setStatusMessage(`${result.fullName} stopped.`);
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleResume = (employee: OtherEmployeeRecord) => {
    if (!canEdit || !employee.isStopped) return;
    const result = resumeOtherEmployee(employee.id);
    if (!result) {
      setStatusMessage("Could not start employee.");
      return;
    }
    refresh();
    setStatusMessage(`${result.fullName} started again.`);
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleRestore = (employee: OtherEmployeeRecord) => {
    if (!canEdit) return;
    const result = restoreOtherEmployee(employee.id);
    if (result === "staff_limit") {
      setStatusMessage(`Employee limit reached (max ${capacity.max}).`);
      return;
    }
    if (result === "accountant_limit") {
      setStatusMessage(`Maximum ${MAX_STAFF_ACCOUNTANTS} accountant positions allowed.`);
      return;
    }
    if (result === "hr_limit") {
      setStatusMessage(`Maximum ${MAX_STAFF_HR} HR positions allowed.`);
      return;
    }
    if (result === "restore_expired") {
      setStatusMessage("Restore period ended (30 days). Delete permanently or keep in bin.");
      return;
    }
    if (result === "not_found" || !result) {
      setStatusMessage("Could not restore employee.");
      return;
    }
    refresh();
    setActiveTab("staff");
    setSelectedId(result.id);
    setStatusMessage(`${result.fullName} restored from recycle bin.`);
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const handlePermanentDelete = (employee: OtherEmployeeRecord) => {
    if (!canEdit) return;
    if (
      !window.confirm(
        `Permanently delete ${employee.fullName}? This cannot be undone.`,
      )
    ) {
      return;
    }
    if (permanentlyDeleteOtherEmployee(employee.id)) {
      refresh();
      setStatusMessage(`${employee.fullName} permanently deleted.`);
      window.setTimeout(() => setStatusMessage(null), 3500);
    }
  };

  const handleSaveDetailPin = () => {
    if (!canEdit || !selected) return;
    if (!validateStaffAccessPinFormat(detailAccessPin)) {
      setStatusMessage("Access PIN must be 4–8 digits.");
      return;
    }
    const wasPortal = selected.portalEnabled;
    const result = updateStaffAccessPin(selected.id, detailAccessPin, true);
    if (result === "invalid_pin") {
      setStatusMessage("Access PIN must be 4–8 digits.");
      return;
    }
    if (result === "pin_in_use") {
      setStatusMessage("This Access PIN is already used by another staff member.");
      return;
    }
    if (!result || typeof result === "string") {
      setStatusMessage("Could not save Access PIN.");
      return;
    }
    setDetailAccessPin(result.accessPin);
    refresh();
    const portalMsg = staffPortalOpenedMessage(result, !wasPortal);
    setStatusMessage(portalMsg ?? `Access PIN saved for ${result.fullName}.`);
    window.setTimeout(() => setStatusMessage(null), portalMsg ? 8000 : 3500);
  };

  const selected = selectedId ? employees.find((e) => e.id === selectedId) ?? null : null;
  const capacity = getStaffCapacitySummary(activeOrgId);
  const recycledCount = activeOrgId ? getRecycledEmployeeCount(activeOrgId) : 0;

  if (!canView) {
    return (
      <div className="min-h-screen bg-[#020617] p-6 text-slate-50">
        <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <p className="text-sm text-slate-400">This folder is available to the CEO and CMO only.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-white">
                <UserRound className="h-5 w-5 text-cyan-400" />
                Employees
              </h1>
              <p className="text-xs text-slate-500">
                {canEdit
                  ? `CEO · ${organization?.organizationName ?? "Organization"} · up to ${capacity.max} employees`
                  : `CMO · Watch-only · ${organization?.organizationName ?? "Organization"} staff`}
              </p>
            </div>
          </div>
          {canEdit && capacity.remaining > 0 && activeTab === "add" && !showForm && (
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
            >
              <Plus className="h-4 w-4" />
              New employee
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">
        {canEdit && activeOrgId && (
          <ExecutiveStaffJoinLivePanel orgId={activeOrgId} boardRole="ceo" />
        )}

        {canEdit && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 px-2.5 py-1 text-cyan-200">
              {capacity.total}/{capacity.max} staff
            </span>
            <span className="rounded-lg border border-violet-500/30 bg-violet-950/25 px-2.5 py-1 text-violet-200">
              {capacity.accountants}/{MAX_STAFF_ACCOUNTANTS} accountants
            </span>
            <span className="rounded-lg border border-pink-500/30 bg-pink-950/25 px-2.5 py-1 text-pink-200">
              {capacity.hr}/{MAX_STAFF_HR} HR
            </span>
            <span className="rounded-lg border border-indigo-500/30 bg-indigo-950/25 px-2.5 py-1 text-indigo-200">
              {capacity.portals} workspace{capacity.portals !== 1 ? "s" : ""} open
            </span>
            {recycledCount > 0 && (
              <span className="rounded-lg border border-red-500/30 bg-red-950/25 px-2.5 py-1 text-red-200">
                {recycledCount} in recycle bin
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <TabButton
            active={activeTab === "recycle"}
            onClick={() => setActiveTab("recycle")}
            label="Recycle bin"
            count={recycledEmployees.length}
            icon={Recycle}
          />
          {canEdit && (
            <TabButton
              active={activeTab === "add"}
              onClick={() => {
                setActiveTab("add");
                if (!showForm && capacity.remaining > 0) openAdd();
              }}
              label="Add employee"
              icon={Plus}
            />
          )}
          <TabButton
            active={activeTab === "staff"}
            onClick={() => setActiveTab("staff")}
            label="Staff list"
            count={employees.length}
            icon={UserRound}
          />
        </div>

        {statusMessage && (
          <p className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 px-4 py-2 text-sm text-cyan-200">
            {statusMessage}
          </p>
        )}

        {showForm && canEdit && activeTab === "add" && (
          <form
            onSubmit={handleSubmit}
            className="executive-card space-y-5 rounded-2xl border border-cyan-500/25 p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white">
                {editingId ? "Edit employee" : "New employee"}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-white"
                aria-label="Close form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Full name *</span>
                <input
                  value={form.fullName}
                  onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
                  className={inputClass}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Position category *</span>
                <select
                  value={form.positionCategory}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      positionCategory: e.target.value as StaffPositionCategory,
                    }))
                  }
                  className={inputClass}
                >
                  {STAFF_POSITION_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {formatStaffPositionCategory(category)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Position / title *</span>
                <input
                  value={form.position}
                  onChange={(e) => setForm((prev) => ({ ...prev, position: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. Senior Developer, Office Admin"
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Mobile</span>
                <input
                  value={form.mobileNo}
                  onChange={(e) => setForm((prev) => ({ ...prev, mobileNo: e.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Duration / tenure</span>
                <input
                  value={form.employmentDuration}
                  onChange={(e) => setForm((prev) => ({ ...prev, employmentDuration: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g. 6 months, Jan 2025 – Jun 2025"
                />
              </label>
              <div className="block md:col-span-2">
                <span className="mb-2 block text-xs font-semibold text-slate-400">Worker type</span>
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/50 px-4 py-2.5 text-sm text-slate-200 has-[:checked]:border-cyan-500/50 has-[:checked]:bg-cyan-950/25">
                    <input
                      type="radio"
                      name="workerType"
                      checked={!form.isTemporary}
                      onChange={() => setForm((prev) => ({ ...prev, isTemporary: false }))}
                      className="accent-cyan-500"
                    />
                    Permanent worker
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/50 px-4 py-2.5 text-sm text-slate-200 has-[:checked]:border-amber-500/50 has-[:checked]:bg-amber-950/25">
                    <input
                      type="radio"
                      name="workerType"
                      checked={form.isTemporary}
                      onChange={() => setForm((prev) => ({ ...prev, isTemporary: true }))}
                      className="accent-amber-500"
                    />
                    Temporary worker
                  </label>
                </div>
              </div>
              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Duties & responsibilities</span>
                <textarea
                  value={form.duties}
                  onChange={(e) => setForm((prev) => ({ ...prev, duties: e.target.value }))}
                  className={textareaClass}
                  placeholder="Day-to-day duties, reporting lines, key responsibilities…"
                />
              </label>
              <label className="block md:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Assigned work / projects (from CEO)</span>
                <textarea
                  value={form.assignedWork}
                  onChange={(e) => setForm((prev) => ({ ...prev, assignedWork: e.target.value }))}
                  className={textareaClass}
                  placeholder="Current work, deliverables, or project assignments…"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Duties and assigned work are shown in the staff workspace after they are approved to join.
                </p>
              </label>
            </div>

            <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/15 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-300">
                    <KeyRound className="h-3.5 w-3.5" />
                    Staff Access PIN
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Create the PIN staff use on the login page before sending a join request.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-200">
                  <input
                    type="checkbox"
                    checked={enableStaffPortal}
                    onChange={(e) => setEnableStaffPortal(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  Enable staff sign-in
                </label>
              </div>

              {enableStaffPortal && (
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="block min-w-[12rem] flex-1">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-400">Access PIN (4–8 digits)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={staffAccessPin}
                      onChange={(e) => setStaffAccessPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      className={inputClass}
                      placeholder="Type or generate PIN"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setStaffAccessPin(generateStaffAccessPinValue())}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/40 px-3 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-950/60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Generate PIN
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-slate-800 pt-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">Personal details</p>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-400">Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-400">Emergency contact</span>
                  <input
                    value={form.emergencyContact}
                    onChange={(e) => setForm((prev) => ({ ...prev, emergencyContact: e.target.value }))}
                    className={inputClass}
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-400">Address</span>
                  <textarea
                    value={form.address}
                    onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                    className={textareaClass}
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-400">Notes</span>
                  <textarea
                    value={form.personalNotes}
                    onChange={(e) => setForm((prev) => ({ ...prev, personalNotes: e.target.value }))}
                    className={textareaClass}
                    placeholder="ID, joining date, or other private notes…"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
              >
                <Save className="h-4 w-4" />
                {editingId ? "Save changes" : "Add employee"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:border-slate-600"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {activeTab === "recycle" ? (
          <EmployeeRecycleBinPanel
            items={recycledEmployees}
            canEdit={canEdit}
            onRestore={handleRestore}
            onPermanentDelete={handlePermanentDelete}
          />
        ) : activeTab === "add" ? (
          canEdit ? (
            showForm ? (
              null
            ) : (
              <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-12 text-center">
                <Plus className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-4 text-sm text-slate-400">
                  {capacity.remaining > 0
                    ? "Start a new employee record with duties, workspace PIN, and personal details."
                    : `Employee limit reached (max ${capacity.max}). Remove or recycle staff to add more.`}
                </p>
                {capacity.remaining > 0 && (
                  <button
                    type="button"
                    onClick={openAdd}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500"
                  >
                    <Plus className="h-4 w-4" />
                    Add employee
                  </button>
                )}
              </div>
            )
          ) : (
            <p className="text-sm text-slate-400">Only the CEO can add employees.</p>
          )
        ) : (
        <div className="space-y-6">
          {canViewAccountantModule(currentRole) && (
            <ExecutiveAccountantsFolder currentRole={currentRole} embedded />
          )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-slate-300">
              Staff list ({employees.length})
            </h2>
            {employees.length === 0 ? (
              <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-8 text-center">
                <UserRound className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-3 text-sm text-slate-400">
                  {canEdit
                    ? "No employees yet. Use the Add employee tab to create staff records."
                    : "CEO has not added employees yet."}
                </p>
              </div>
            ) : (
              employees.map((employee) => (
                <StaffListCard
                  key={employee.id}
                  employee={employee}
                  isSelected={selectedId === employee.id}
                  canEdit={canEdit}
                  onSelect={() => setSelectedId(employee.id)}
                  onEdit={() => openEdit(employee)}
                  onStop={() => handleStop(employee)}
                  onResume={() => handleResume(employee)}
                  onDelete={() => handleDelete(employee.id)}
                />
              ))
            )}
          </section>

          <section className="executive-card min-h-[280px] rounded-2xl border border-slate-800 p-6">
            {!selected ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center text-slate-500">
                <UserRound className="mb-3 h-10 w-10 opacity-40" />
                <p className="text-sm">Select an employee to view full details</p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-white">{selected.fullName}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-cyan-300">{selected.position}</p>
                      <WorkerTypeBadge isTemporary={selected.isTemporary} />
                    </div>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(selected)}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-950/50"
                      >
                        Edit
                      </button>
                      {selected.isStopped ? (
                        <button
                          type="button"
                          onClick={() => handleResume(selected)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/50"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStop(selected)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-700/50 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-950/50"
                        >
                          <Pause className="h-3.5 w-3.5" />
                          Stop
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(selected.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Category</p>
                    <p className="mt-1 text-sm text-slate-200">
                      {formatStaffPositionCategory(selected.positionCategory)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Worker type</p>
                    <p className="mt-1 text-sm text-slate-200">{formatEmployeeWorkerType(selected.isTemporary)}</p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Status</p>
                    <p className={`mt-1 text-sm ${selected.isStopped ? "text-amber-300" : "text-emerald-300"}`}>
                      {selected.isStopped ? "Stopped" : "Active"}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 px-3 py-2.5 sm:col-span-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-300">
                        Staff Access PIN
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Staff use this PIN on the login page, then request join approval from {STAFF_JOIN_APPROVER_LABEL_SHORT}.
                      </p>
                      <div className="mt-3 flex flex-wrap items-end gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={detailAccessPin}
                          onChange={(e) =>
                            setDetailAccessPin(e.target.value.replace(/\D/g, "").slice(0, 8))
                          }
                          className={`${inputClass} max-w-[10rem] font-mono`}
                          placeholder="4–8 digits"
                        />
                        <button
                          type="button"
                          onClick={() => setDetailAccessPin(generateStaffAccessPinValue())}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-950/40 px-2.5 py-2 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-950/60"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Generate
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveDetailPin}
                          className="rounded-lg bg-indigo-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-indigo-500"
                        >
                          Save PIN
                        </button>
                      </div>
                    </div>
                  )}
                  {selected.portalEnabled && (
                    <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 px-3 py-2.5 sm:col-span-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-300">Personal workspace</p>
                      <p className="mt-1 text-sm text-slate-200">Staff sign-in enabled on login page</p>
                      {getStaffJoinStatus(selected) === "approved" ? (
                        <p className="mt-1 text-xs text-emerald-400">
                          Join approved by {formatStaffJoinApproverLabel(selected)}
                        </p>
                      ) : getStaffJoinStatus(selected) === "request_pending" ? (
                        <p className="mt-1 text-xs text-amber-400">
                          Join request live — waiting for {STAFF_JOIN_APPROVER_LABEL_SHORT} (required every sign-in)
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-slate-400">
                          PIN active — staff must request join on the login page
                        </p>
                      )}
                      {!canEdit && (
                        <p className="mt-2 font-mono text-sm font-bold text-indigo-200">PIN: {selected.accessPin}</p>
                      )}
                    </div>
                  )}
                  {!selected.portalEnabled && !canEdit && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5 sm:col-span-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Staff sign-in</p>
                      <p className="mt-1 text-xs text-slate-400">CEO has not enabled an Access PIN yet.</p>
                    </div>
                  )}
                  {selected.employmentDuration && (
                    <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Duration</p>
                      <p className="mt-1 text-sm text-slate-200">{selected.employmentDuration}</p>
                    </div>
                  )}
                </div>

                {selected.duties && (
                  <DetailBlock title="Duties" content={selected.duties} />
                )}
                {selected.assignedWork && (
                  <DetailBlock title="Assigned work" content={selected.assignedWork} />
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.mobileNo && (
                    <ContactRow icon={Phone} label="Mobile" value={selected.mobileNo} />
                  )}
                  {selected.email && (
                    <ContactRow icon={Mail} label="Email" value={selected.email} />
                  )}
                  {selected.emergencyContact && (
                    <ContactRow icon={Phone} label="Emergency" value={selected.emergencyContact} />
                  )}
                  {selected.address && (
                    <ContactRow icon={MapPin} label="Address" value={selected.address} className="sm:col-span-2" />
                  )}
                </div>

                {selected.personalNotes && (
                  <DetailBlock title="Personal notes" content={selected.personalNotes} />
                )}

                <p className="text-[11px] text-slate-600">
                  Updated {new Date(selected.updatedAt).toLocaleString()}
                </p>
              </div>
            )}
          </section>
        </div>
        </div>
        )}
      </main>
    </div>
  );
}

function StaffListCard({
  employee,
  isSelected,
  canEdit,
  onSelect,
  onEdit,
  onStop,
  onResume,
  onDelete,
}: {
  employee: OtherEmployeeRecord;
  isSelected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onStop: () => void;
  onResume: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`executive-card w-full rounded-xl border p-4 transition ${
        isSelected ? "border-cyan-500/50 bg-cyan-950/20" : "border-slate-800 hover:border-slate-700"
      }`}
    >
      <button type="button" onClick={onSelect} className="w-full text-left">
        <p className="font-semibold text-white">{employee.fullName}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="text-xs text-cyan-300/90">{employee.position}</p>
          <WorkerTypeBadge isTemporary={employee.isTemporary} />
          {employee.isStopped && (
            <span className="rounded border border-amber-500/35 bg-amber-950/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
              Stopped
            </span>
          )}
          {employee.portalEnabled && !employee.isStopped && (
            <span className="rounded border border-indigo-500/35 bg-indigo-950/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-300">
              Workspace
            </span>
          )}
        </div>
        {employee.employmentDuration && (
          <p className="mt-1 text-xs text-slate-500">Duration: {employee.employmentDuration}</p>
        )}
        {employee.assignedWork && (
          <p className="mt-2 line-clamp-2 text-xs text-slate-500">{employee.assignedWork}</p>
        )}
      </button>

      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3">
          <StaffActionBtn onClick={onEdit} label="Edit" tone="cyan" />
          {employee.isStopped ? (
            <StaffActionBtn onClick={onResume} label="Start" tone="emerald" icon={Play} />
          ) : (
            <StaffActionBtn onClick={onStop} label="Stop" tone="amber" icon={Pause} />
          )}
          <StaffActionBtn onClick={onDelete} label="Delete" tone="red" icon={Trash2} />
        </div>
      )}
    </div>
  );
}

function StaffActionBtn({
  onClick,
  label,
  tone,
  icon: Icon,
}: {
  onClick: () => void;
  label: string;
  tone: "cyan" | "amber" | "emerald" | "red";
  icon?: typeof Trash2;
}) {
  const toneClass = {
    cyan: "border-cyan-500/40 bg-cyan-950/30 text-cyan-200 hover:bg-cyan-950/50",
    amber: "border-amber-700/50 bg-amber-950/30 text-amber-300 hover:bg-amber-950/50",
    emerald: "border-emerald-700/50 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/50",
    red: "border-red-900/50 bg-red-950/30 text-red-300 hover:bg-red-950/50",
  }[tone];

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${toneClass}`}
    >
      {Icon && <Icon className="h-3 w-3" />}
      {label}
    </button>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
  icon: Icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  icon: typeof UserRound;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
        active
          ? "border-cyan-500/40 bg-cyan-950/30 text-cyan-200"
          : "border-slate-700 bg-slate-900/50 text-slate-400 hover:border-slate-600 hover:text-slate-200"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
      {count !== undefined && (
        <span className="rounded bg-slate-950/60 px-1.5 py-0.5 text-[10px]">{count}</span>
      )}
    </button>
  );
}

function EmployeeRecycleBinPanel({
  items,
  canEdit,
  onRestore,
  onPermanentDelete,
}: {
  items: OtherEmployeeRecord[];
  canEdit: boolean;
  onRestore: (employee: OtherEmployeeRecord) => void;
  onPermanentDelete: (employee: OtherEmployeeRecord) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-12 text-center">
        <Recycle className="mx-auto h-10 w-10 text-slate-600" />
        <p className="mt-4 text-sm text-slate-400">Recycle bin is empty.</p>
        <p className="mt-1 text-xs text-slate-500">
          Staff removed by the CEO appear here for 30 days. Restore or delete permanently.
        </p>
      </div>
    );
  }

  return (
    <div className="executive-card overflow-hidden rounded-2xl border border-red-900/30 shadow-lg">
      <div className="border-b border-red-900/30 bg-red-950/20 px-5 py-3">
        <h2 className="text-sm font-bold text-red-200">Staff recycle bin</h2>
        <p className="text-xs text-slate-500">
          {canEdit
            ? "CEO · Restore within 30 days or delete permanently"
            : "CMO · Watch-only view of deleted staff"}
        </p>
      </div>
      <ul className="divide-y divide-slate-800">
        {items.map((employee) => {
          const restorable = canRestoreOtherEmployee(employee);
          return (
            <li key={employee.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="font-semibold text-white">{employee.fullName}</p>
                <p className="mt-1 text-xs text-slate-400">{employee.position}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500">
                  {formatStaffPositionCategory(employee.positionCategory)} · Deleted{" "}
                  {employee.deletedAt
                    ? new Date(employee.deletedAt).toLocaleString()
                    : "—"}
                </p>
                <p
                  className={`mt-1 text-[11px] ${
                    restorable ? "text-amber-300/90" : "text-red-300/90"
                  }`}
                >
                  {formatEmployeeDeletedLabel(employee.deletedAt)}
                </p>
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => onRestore(employee)}
                    disabled={!restorable}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-700/50 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => onPermanentDelete(employee)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete forever
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function WorkerTypeBadge({ isTemporary }: { isTemporary: boolean }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
        isTemporary
          ? "border border-amber-500/35 bg-amber-950/30 text-amber-300"
          : "border border-emerald-500/35 bg-emerald-950/30 text-emerald-300"
      }`}
    >
      {isTemporary ? "Temporary" : "Permanent"}
    </span>
  );
}

function DetailBlock({ title, content }: { title: string; content: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{content}</p>
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  value,
  className = "",
}: {
  icon: typeof Phone;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5 ${className}`}>
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </p>
      <p className="mt-1 text-sm text-slate-200">{value}</p>
    </div>
  );
}
