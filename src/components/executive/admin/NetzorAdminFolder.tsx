"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Pause,
  Play,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  ADMIN_SYNC_EVENT,
  countEmployeesForOrganization,
  createCeoOrganization,
  deleteCeoOrganization,
  isDefaultNetzorOrganization,
  loadAllCeoOrganizations,
  resumeCeoOrganization,
  stopCeoOrganization,
  updateCeoOrganization,
  type CeoOrganization,
  type CeoOrganizationInput,
  type OrganizationCompanyProfile,
} from "@/lib/executive-admin";
import {
  BOARD_EXECUTIVE_ROLES,
  BOARD_ROSTER_SYNC_EVENT,
  ensureBoardExecutiveRoster,
  getBoardExecutiveRoster,
  type BoardExecutiveRole,
} from "@/lib/executive-board-roster";
import { OTHER_EMPLOYEES_SYNC_EVENT } from "@/lib/executive-other-employees";
import {
  defaultOrganizationCompanyProfile,
  resolveOrganizationCompanyProfile,
} from "@/lib/organization-company-profile";
import { adminShellClass, useAdminTheme, type AdminShellTokens } from "@/lib/hooks/use-admin-theme";
import { AdminConsoleLayout, type AdminNavId } from "@/components/executive/admin/AdminConsoleLayout";
import { AdminRecycleBinSection } from "@/components/executive/admin/AdminRecycleBinSection";
import { AdminBoardExecutivePins } from "@/components/executive/admin/AdminBoardExecutivePins";
import { OrganizationCompanyProfileFields } from "@/components/executive/admin/OrganizationCompanyProfileFields";
import { resetOrganizationWorkspaceAsNew } from "@/lib/executive-org-init";

interface NetzorAdminFolderProps {
  onBack: () => void;
}

const EMPTY_FORM: CeoOrganizationInput = {
  boardDirectorName: "",
  organizationName: "",
  maxEmployees: 100,
  isActive: true,
  accessPin: "",
};

const BOARD_TITLES: Record<BoardExecutiveRole, string> = {
  md: "Managing Director",
  ceo: "CEO & Director",
  cmo: "Director – Marketing",
  cto: "Director – Technology",
};

function companyInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "??";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function personInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function NetzorAdminFolder({ onBack }: NetzorAdminFolderProps) {
  const { theme, toggleTheme } = useAdminTheme();
  const t = adminShellClass[theme];
  const inputClass = `w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 ${t.input}`;

  const [activeNav, setActiveNav] = useState<AdminNavId>("companies");
  const [organizations, setOrganizations] = useState<CeoOrganization[]>(() => loadAllCeoOrganizations());
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CeoOrganizationInput>(EMPTY_FORM);
  const [companyProfile, setCompanyProfile] = useState<OrganizationCompanyProfile>(() =>
    defaultOrganizationCompanyProfile(""),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setOrganizations(loadAllCeoOrganizations());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  useEffect(() => {
    organizations.forEach((org) => ensureBoardExecutiveRoster(org.id));
  }, [organizations]);

  const flash = (message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(null), 5000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return organizations;
    return organizations.filter((org) => {
      const profile = resolveOrganizationCompanyProfile(org);
      return (
        org.organizationName.toLowerCase().includes(q) ||
        profile.industry.toLowerCase().includes(q) ||
        profile.city.toLowerCase().includes(q) ||
        org.boardDirectorName.toLowerCase().includes(q)
      );
    });
  }, [organizations, search]);

  const stats = useMemo(() => {
    const industries = new Set(
      organizations
        .map((org) => resolveOrganizationCompanyProfile(org).industry.trim())
        .filter(Boolean),
    );
    let directors = 0;
    organizations.forEach((org) => {
      const roster = getBoardExecutiveRoster(org.id);
      directors += BOARD_EXECUTIVE_ROLES.filter((role) => roster.slots[role].fullName.trim()).length;
    });
    return {
      total: organizations.length,
      active: organizations.filter((org) => org.isActive).length,
      directors,
      industries: industries.size,
    };
  }, [organizations]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setCompanyProfile(defaultOrganizationCompanyProfile(""));
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (org: CeoOrganization) => {
    setForm({
      boardDirectorName: org.boardDirectorName,
      organizationName: org.organizationName,
      maxEmployees: org.maxEmployees,
      isActive: org.isActive,
      accessPin: org.accessPin,
    });
    setCompanyProfile(resolveOrganizationCompanyProfile(org));
    setEditingId(org.id);
    setShowForm(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const customPin = form.accessPin?.trim();
    if (customPin && customPin.length < 4) {
      flash("MD access PIN must be at least 4 characters.");
      return;
    }

    const result = editingId
      ? updateCeoOrganization(editingId, { ...form, companyProfile })
      : createCeoOrganization({ ...form, companyProfile });

    if (result === "duplicate_company") {
      flash("A company with this name already exists.");
      return;
    }
    if (!result) {
      flash("Board director and company name are required.");
      return;
    }
    if (!editingId) ensureBoardExecutiveRoster(result.id);

    const pinChanged =
      editingId &&
      customPin &&
      customPin.length >= 4 &&
      "accessPin" in result &&
      result.accessPin === customPin;
    const pinNote =
      !editingId && "accessPin" in result
        ? ` MD sign-in PIN: ${result.accessPin}`
        : pinChanged
          ? ` MD sign-in PIN updated: ${result.accessPin}`
          : "";
    flash((editingId ? "Company updated." : "Company added.") + pinNote);
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setCompanyProfile(defaultOrganizationCompanyProfile(""));
    refresh();
  };

  const breadcrumb =
    activeNav === "companies"
      ? "manage"
      : activeNav === "main"
        ? "overview"
        : activeNav.replace("-", " ");

  return (
    <AdminConsoleLayout
      theme={theme}
      onToggleTheme={toggleTheme}
      activeNav={activeNav}
      onNavChange={setActiveNav}
      onLogout={onBack}
      breadcrumb={breadcrumb}
    >
      {statusMessage && (
        <p className="mb-4 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-sm text-indigo-300">
          {statusMessage}
        </p>
      )}

      {activeNav === "companies" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Companies</h1>
              <p className={`mt-1 text-xs ${t.cardMuted}`}>
                Netzor Pvt. Ltd. and every other company can be removed — use Recycle bin to restore within 30 days.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Add company
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Total companies" value={stats.total} t={t} />
            <StatCard label="Active" value={stats.active} t={t} accent="emerald" />
            <StatCard label="Total directors" value={stats.directors} t={t} />
            <StatCard label="Industries" value={stats.industries} t={t} />
          </div>

          <div>
            <p className="mb-3 text-sm font-semibold">All companies</p>
            <div className="relative max-w-md">
              <Search className={`absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${t.cardMuted}`} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or industry…"
                className={`${inputClass} pl-9`}
              />
            </div>
          </div>

          <div className="space-y-4">
            {filtered.map((org) => {
              const roster = getBoardExecutiveRoster(org.id);
              const profile = resolveOrganizationCompanyProfile(org);
              const employeeCount = countEmployeesForOrganization(org.id);
              const meta = [profile.industry, profile.city].filter(Boolean).join(" · ");

              return (
                <article key={org.id} className={`rounded-xl border p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-indigo-600/20 text-sm font-bold text-indigo-400">
                      {companyInitials(org.organizationName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            org.isActive ? t.badgeActive : t.badgeStopped
                          }`}
                        >
                          {org.isActive ? "Active" : "Stopped"}
                        </span>
                        <h2 className="text-lg font-bold">{org.organizationName}</h2>
                      </div>
                      {meta && <p className={`mt-1 text-sm ${t.cardMuted}`}>{meta}</p>}
                      {profile.registrationNumber && (
                        <p className={`mt-1 font-mono text-xs ${t.cardMuted}`}>
                          {profile.registrationNumber}
                        </p>
                      )}
                      <p className={`mt-2 text-xs ${t.cardMuted}`}>
                        Employees {employeeCount}/{org.maxEmployees}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ActionBtn onClick={() => openEdit(org)} t={t}>
                        Edit
                      </ActionBtn>
                      <ActionBtn
                        onClick={() => {
                          if (org.isActive) {
                            stopCeoOrganization(org.id);
                            flash(`${org.organizationName} stopped.`);
                          } else {
                            resumeCeoOrganization(org.id);
                            flash(`${org.organizationName} activated.`);
                          }
                          refresh();
                        }}
                        t={t}
                      >
                        {org.isActive ? (
                          <>
                            <Pause className="h-3 w-3" /> Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3" /> Start
                          </>
                        )}
                      </ActionBtn>
                      <ActionBtn
                        onClick={() => {
                          if (
                            window.confirm(
                              `Reset ${org.organizationName} to a fresh empty workspace? Finance, staff, projects, and messages for this company only will be cleared.`,
                            )
                          ) {
                            resetOrganizationWorkspaceAsNew(org.id);
                            flash(`${org.organizationName} reset to a new empty workspace.`);
                            refresh();
                          }
                        }}
                        t={t}
                      >
                        Fresh workspace
                      </ActionBtn>
                      <ActionBtn
                        onClick={() => {
                          const label = org.organizationName;
                          const extra = isDefaultNetzorOrganization(org)
                            ? " This includes Netzor Pvt. Ltd. — restore within 30 days from Recycle bin."
                            : "";
                          if (window.confirm(`Remove ${label} to recycle bin?${extra}`)) {
                            deleteCeoOrganization(org.id);
                            flash(`${label} moved to recycle bin.`);
                            refresh();
                          }
                        }}
                        t={t}
                        danger
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </ActionBtn>
                    </div>
                  </div>

                  <AdminBoardExecutivePins org={org} t={t} inputClass={inputClass} onMessage={flash} />

                  <div className="mt-4 border-t border-inherit pt-4">
                    <p className={`mb-3 text-xs font-semibold uppercase tracking-wide ${t.cardMuted}`}>
                      Board of directors
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {BOARD_EXECUTIVE_ROLES.map((role) => {
                        const slot = roster.slots[role];
                        return (
                          <div
                            key={role}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${t.directorChip}`}
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600/25 text-xs font-bold text-indigo-400">
                              {personInitials(slot.fullName)}
                            </span>
                            <div>
                              <p className="text-sm font-medium leading-tight">{slot.fullName}</p>
                              <p className={`text-[10px] ${t.cardMuted}`}>{BOARD_TITLES[role]}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
            {filtered.length === 0 && (
              <p className={`py-12 text-center text-sm ${t.cardMuted}`}>No companies match your search.</p>
            )}
          </div>

          <AdminRecycleBinSection onMessage={flash} />
        </div>
      )}

      {activeNav === "main" && (
        <PlaceholderPage
          title="Main dashboard"
          description="Platform overview — open Companies to manage board directors and organizations."
          t={t}
          onGoCompanies={() => setActiveNav("companies")}
        />
      )}

      {activeNav !== "companies" && activeNav !== "main" && (
        <PlaceholderPage
          title={activeNav.charAt(0).toUpperCase() + activeNav.slice(1).replace(/([A-Z])/g, " $1")}
          description="This module is coming soon in the admin console."
          t={t}
        />
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className={`max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl ${t.card}`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">{editingId ? "Edit company" : "Add company"}</h2>
              <button type="button" onClick={() => setShowForm(false)} className={t.cardMuted}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block">
                <span className={`mb-1 block text-xs font-semibold ${t.cardMuted}`}>
                  Primary board director *
                </span>
                <input
                  value={form.boardDirectorName}
                  onChange={(e) => setForm((p) => ({ ...p, boardDirectorName: e.target.value }))}
                  className={inputClass}
                  required
                />
              </label>
              <label className="block">
                <span className={`mb-1 block text-xs font-semibold ${t.cardMuted}`}>Company name *</span>
                <input
                  value={form.organizationName}
                  onChange={(e) => {
                    const organizationName = e.target.value;
                    setForm((p) => ({ ...p, organizationName }));
                    setCompanyProfile((prev) => ({
                      ...prev,
                      legalName:
                        !prev.legalName.trim() || prev.legalName === form.organizationName
                          ? organizationName
                          : prev.legalName,
                    }));
                  }}
                  className={inputClass}
                  required
                />
              </label>
              <label className="block">
                <span className={`mb-1 block text-xs font-semibold ${t.cardMuted}`}>Max employees</span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={form.maxEmployees}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, maxEmployees: Number(e.target.value) || 1 }))
                  }
                  className={inputClass}
                  required
                />
              </label>
              <label className="flex items-end gap-2 pb-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="accent-indigo-600"
                />
                <span className="text-sm">Active company</span>
              </label>
              <label className="block md:col-span-2">
                <span className={`mb-1 block text-xs font-semibold ${t.cardMuted}`}>
                  Managing Director · organization sign-in PIN{editingId ? "" : " (optional)"}
                </span>
                <input
                  type="text"
                  value={form.accessPin ?? ""}
                  onChange={(e) => setForm((p) => ({ ...p, accessPin: e.target.value }))}
                  className={`${inputClass} font-mono`}
                  placeholder={editingId ? "Min. 4 characters" : "Leave blank to auto-generate"}
                  minLength={4}
                />
                <p className={`mt-1 text-[10px] ${t.cardMuted}`}>
                  {editingId
                    ? "Netzor admin sets the MD organization PIN used on the login page. Also editable under Executive access PINs on each company card."
                    : "Managing Director signs in with this organization PIN. Change it anytime under Executive access PINs."}
                </p>
              </label>
            </div>
            <div className="mt-4">
              <OrganizationCompanyProfileFields
                profile={companyProfile}
                onChange={(patch) => setCompanyProfile((p) => ({ ...p, ...patch }))}
                idPrefix="admin-co"
              />
            </div>
            <button
              type="submit"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Save className="h-4 w-4" />
              Save company
            </button>
          </form>
        </div>
      )}
    </AdminConsoleLayout>
  );
}

function StatCard({
  label,
  value,
  t,
  accent,
}: {
  label: string;
  value: number;
  t: AdminShellTokens;
  accent?: "emerald";
}) {
  return (
    <div className={`rounded-xl border p-4 ${t.stat}`}>
      <p className={`text-xs font-medium ${t.cardMuted}`}>{label}</p>
      <p className={`mt-1 text-2xl font-bold ${accent === "emerald" ? "text-emerald-500" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function ActionBtn({
  children,
  onClick,
  t,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  t: AdminShellTokens;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
        danger ? "border-red-500/40 text-red-400" : `${t.cardMuted} ${t.directorChip}`
      }`}
    >
      {children}
    </button>
  );
}

function PlaceholderPage({
  title,
  description,
  t,
  onGoCompanies,
}: {
  title: string;
  description: string;
  t: AdminShellTokens;
  onGoCompanies?: () => void;
}) {
  return (
    <div className={`rounded-xl border p-12 text-center ${t.card}`}>
      <Building2 className={`mx-auto h-12 w-12 ${t.cardMuted}`} />
      <h1 className="mt-4 text-xl font-bold">{title}</h1>
      <p className={`mx-auto mt-2 max-w-md text-sm ${t.cardMuted}`}>{description}</p>
      {onGoCompanies && (
        <button
          type="button"
          onClick={onGoCompanies}
          className="mt-6 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Go to Companies
        </button>
      )}
    </div>
  );
}
