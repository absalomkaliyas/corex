"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Crown,
  Cpu,
  LineChart,
  LogOut,
  Megaphone,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import {
  PORTAL_ROLES,
  ROLE_COLOR_STYLES,
  type ExecutiveRoleId,
} from "@/lib/executive-portal-data";
import { formatBoardExecutiveRole } from "@/lib/executive-board-roster";
import { ExecutiveCodeVaultEntry } from "@/components/executive/codevault/ExecutiveCodeVaultEntry";
import { ExecutiveCodeVaultFolder } from "@/components/executive/codevault/ExecutiveCodeVaultFolder";
import { ExecutiveFinanceEntry } from "@/components/executive/finance/ExecutiveFinanceEntry";
import { ExecutiveFinanceChart } from "@/components/executive/finance/ExecutiveFinanceChart";
import { ExecutivePersonalExpenseEntry } from "@/components/executive/finance/ExecutivePersonalExpenseEntry";
import { ExecutivePersonalExpenseFolder } from "@/components/executive/finance/ExecutivePersonalExpenseFolder";
import { ExecutivePersonalExpenseDetailsEntry } from "@/components/executive/finance/ExecutivePersonalExpenseDetailsEntry";
import { ExecutivePersonalExpenseDetailsFolder } from "@/components/executive/finance/ExecutivePersonalExpenseDetailsFolder";
import { ExecutiveFinanceFolder } from "@/components/executive/finance/ExecutiveFinanceFolder";
import { CeoCommandCenter } from "@/components/executive/CeoCommandCenter";
import { ExecutiveCorrespondence } from "@/components/executive/ExecutiveCorrespondence";
import { ExecutiveNotificationBell } from "@/components/executive/notifications/ExecutiveNotificationBell";
import { ExecutiveNotificationsFolder } from "@/components/executive/notifications/ExecutiveNotificationsFolder";
import { ExecutiveProjectsEntry } from "@/components/executive/projects/ExecutiveProjectsEntry";
import { ExecutiveProjectsFolder } from "@/components/executive/projects/ExecutiveProjectsFolder";
import { ExecutiveQuotationsEntry } from "@/components/executive/quotations/ExecutiveQuotationsEntry";
import { ExecutiveQuotationsFolder } from "@/components/executive/quotations/ExecutiveQuotationsFolder";
import { ExecutiveNewWorksEntry } from "@/components/executive/quotations/ExecutiveNewWorksEntry";
import { ExecutiveNewWorksFolder } from "@/components/executive/quotations/ExecutiveNewWorksFolder";
import { ExecutiveAccountantsEntry } from "@/components/executive/accountants/ExecutiveAccountantsEntry";
import { ExecutiveAccountantsFolder } from "@/components/executive/accountants/ExecutiveAccountantsFolder";
import { ExecutiveNzWorksheetEntry } from "@/components/executive/worksheet/ExecutiveNzWorksheetEntry";
import { ExecutiveNzWorksheetFolder } from "@/components/executive/worksheet/ExecutiveNzWorksheetFolder";
import { ExecutiveOtherEmployeesEntry } from "@/components/executive/employees/ExecutiveOtherEmployeesEntry";
import { ExecutiveOtherEmployeesFolder } from "@/components/executive/employees/ExecutiveOtherEmployeesFolder";
import { AdminLoginBar } from "@/components/executive/admin/AdminLoginBar";
import { BoardExecutiveLoginCards } from "@/components/executive/admin/BoardExecutiveLoginCards";
import { NetzorAdminFolder } from "@/components/executive/admin/NetzorAdminFolder";
import { MdCommandCenter } from "@/components/executive/board/MdCommandCenter";
import { StaffPortalLoginSection } from "@/components/executive/staff/StaffPortalLoginSection";
import { ExecutiveStaffJoinLivePanel } from "@/components/executive/staff/ExecutiveStaffJoinLivePanel";
import { OrgDataLockBanner } from "@/components/executive/OrgDataLockBanner";
import { StaffWorkspace } from "@/components/executive/staff/StaffWorkspace";
import { resetStaffSignInSession, type OtherEmployeeRecord } from "@/lib/executive-other-employees";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import {
  ADMIN_SYNC_EVENT,
  clearActiveCeoOrgId,
  loadActiveCeoOrganizations,
  setActiveBoardRole,
  setActiveCeoOrgId,
  type CeoOrganization,
} from "@/lib/executive-admin";
import {
  ensureBoardExecutiveRoster,
  getBoardExecutiveRoster,
  type BoardExecutiveRole,
} from "@/lib/executive-board-roster";
import { updateExecutiveNames } from "@/lib/executive-profiles";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";

type Screen = "selection" | "loading" | "dashboard";

const ICON_MAP: Record<string, LucideIcon> = {
  "line-chart": LineChart,
  megaphone: Megaphone,
  cpu: Cpu,
  crown: Crown,
};

const MD_LOADING_STYLE = {
  spinner: "border-amber-500",
  icon: "text-amber-400",
};

export function ExecutiveLoginPortal() {
  const [screen, setScreen] = useState<Screen>("selection");
  const [selectionVisible, setSelectionVisible] = useState(true);
  const [selectionAnim, setSelectionAnim] = useState(true);
  const [dashboardVisible, setDashboardVisible] = useState(false);
  const [dashboardAnim, setDashboardAnim] = useState(false);
  const [activeRole, setActiveRole] = useState<ExecutiveRoleId | null>(null);
  const [portalBoardRole, setPortalBoardRole] = useState<BoardExecutiveRole | null>(null);
  const [loadingStatus, setLoadingStatus] = useState("Establishing encrypted link...");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [showQuotations, setShowQuotations] = useState(false);
  const [showNewWorks, setShowNewWorks] = useState(false);
  const [showCodeVault, setShowCodeVault] = useState(false);
  const [showFinance, setShowFinance] = useState(false);
  const [showPersonalExpense, setShowPersonalExpense] = useState(false);
  const [showPersonalExpenseDetails, setShowPersonalExpenseDetails] = useState(false);
  const [showAccountants, setShowAccountants] = useState(false);
  const [showOtherEmployees, setShowOtherEmployees] = useState(false);
  const [showWorksheet, setShowWorksheet] = useState(false);
  const [activeStaff, setActiveStaff] = useState<OtherEmployeeRecord | null>(null);
  const [showAdmin, setShowAdmin] = useState(false);
  const [activeOrgCount, setActiveOrgCount] = useState(0);
  const { profiles, leadership } = useExecutiveProfiles();
  const { orgId } = useActiveCeoOrganization();

  useEffect(() => {
    const refreshOrgCount = () => setActiveOrgCount(loadActiveCeoOrganizations().length);
    refreshOrgCount();
    const onSync = () => refreshOrgCount();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const roleData = activeRole ? PORTAL_ROLES[activeRole] : null;
  const loadingData = portalBoardRole === "md" ? null : activeRole ? PORTAL_ROLES[activeRole] : null;
  const colorStyles = roleData ? ROLE_COLOR_STYLES[roleData.colorClass] : null;

  const runLoadingSequence = (statuses: string[], onComplete: () => void) => {
    let index = 0;
    setLoadingStatus(statuses[0]);
    const interval = window.setInterval(() => {
      index++;
      if (index < statuses.length) {
        setLoadingStatus(statuses[index]);
      } else {
        window.clearInterval(interval);
        onComplete();
      }
    }, 550);
  };

  const syncRosterNames = (organization: CeoOrganization) => {
    ensureBoardExecutiveRoster(organization.id);
    const roster = getBoardExecutiveRoster(organization.id);
    updateExecutiveNames({
      ceo: roster.slots.ceo.fullName,
      cmo: roster.slots.cmo.fullName,
      cto: roster.slots.cto.fullName,
    });
  };

  const loginAsBoardExecutive = (role: BoardExecutiveRole, organization: CeoOrganization) => {
    setActiveCeoOrgId(organization.id);
    setActiveBoardRole(role);
    setPortalBoardRole(role);
    syncRosterNames(organization);
    setSelectionAnim(false);

    setTimeout(() => {
      setSelectionVisible(false);
      setScreen("loading");

      if (role === "md") {
        runLoadingSequence(
          [
            `Opening ${organization.organizationName} MD workspace...`,
            `Welcome, ${getBoardExecutiveRoster(organization.id).slots.md.fullName}...`,
            "Loading leadership watch panels...",
            "Session authorized!",
          ],
          () => {
            setScreen("dashboard");
          },
        );
        return;
      }

      setActiveRole(role);

      if (role === "ceo") {
        runLoadingSequence(
          [
            `Opening ${organization.organizationName} CEO workspace...`,
            `Welcome, ${getBoardExecutiveRoster(organization.id).slots.ceo.fullName}...`,
            "Loading employees and leadership modules...",
            "Session authorized!",
          ],
          () => loadDashboard("ceo"),
        );
        return;
      }

      runLoadingSequence(
        [
          "Verifying secure hardware token...",
          `Synchronizing ${role.toUpperCase()} workspace...`,
          "Validating security parameters...",
          "Session authorized! Loading dynamic dashboard...",
        ],
        () => loadDashboard(role),
      );
    }, 300);
  };

  const loadDashboard = useCallback((role: ExecutiveRoleId) => {
    setActiveRole(role);
    setScreen("dashboard");
    setDashboardVisible(true);
    setTimeout(() => setDashboardAnim(true), 50);
  }, []);

  const goBackToPortal = () => {
    setDashboardAnim(false);

    setTimeout(() => {
      setDashboardVisible(false);
      setActiveRole(null);
      setPortalBoardRole(null);
      setActiveStaff(null);
      clearActiveCeoOrgId();
      setScreen("selection");
      setSelectionVisible(true);
      setTimeout(() => setSelectionAnim(true), 50);
    }, 300);
  };

  const LoadingIcon = loadingData ? ICON_MAP[loadingData.icon] ?? LineChart : LineChart;
  const ActiveIcon = roleData ? ICON_MAP[roleData.icon] ?? LineChart : LineChart;

  if (showAdmin) {
    return <NetzorAdminFolder onBack={() => setShowAdmin(false)} />;
  }

  if (activeStaff) {
    return (
      <StaffWorkspace
        staff={activeStaff}
        onLogout={() => {
          resetStaffSignInSession(activeStaff.id);
          goBackToPortal();
        }}
      />
    );
  }

  if (portalBoardRole === "md" && screen === "dashboard") {
    return <MdCommandCenter onLogout={goBackToPortal} />;
  }

  if (activeRole === "ceo" && dashboardVisible) {
    return <CeoCommandCenter onLogout={goBackToPortal} />;
  }

  if (showNotifications && activeRole && dashboardVisible) {
    return (
      <ExecutiveNotificationsFolder
        currentRole={activeRole}
        onBack={() => setShowNotifications(false)}
      />
    );
  }

  if (showProjects && activeRole && dashboardVisible) {
    return (
      <ExecutiveProjectsFolder
        currentRole={activeRole}
        onBack={() => setShowProjects(false)}
      />
    );
  }

  if (showNewWorks && activeRole && dashboardVisible) {
    return (
      <ExecutiveNewWorksFolder
        currentRole={activeRole}
        onBack={() => setShowNewWorks(false)}
      />
    );
  }

  if (showQuotations && activeRole && dashboardVisible) {
    return (
      <ExecutiveQuotationsFolder
        currentRole={activeRole}
        onBack={() => setShowQuotations(false)}
      />
    );
  }

  if (showCodeVault && activeRole && dashboardVisible) {
    return (
      <ExecutiveCodeVaultFolder
        currentRole={activeRole}
        onBack={() => setShowCodeVault(false)}
      />
    );
  }

  if (showPersonalExpenseDetails && activeRole === "cmo" && dashboardVisible) {
    return (
      <ExecutivePersonalExpenseDetailsFolder
        currentRole={activeRole}
        onBack={() => setShowPersonalExpenseDetails(false)}
      />
    );
  }

  if (showPersonalExpense && activeRole && dashboardVisible) {
    return (
      <ExecutivePersonalExpenseFolder
        currentRole={activeRole}
        onBack={() => setShowPersonalExpense(false)}
      />
    );
  }

  if (showFinance && activeRole && dashboardVisible && activeRole !== "cto") {
    return (
      <ExecutiveFinanceFolder
        currentRole={activeRole}
        onBack={() => setShowFinance(false)}
      />
    );
  }

  if (showWorksheet && activeRole && dashboardVisible) {
    return (
      <ExecutiveNzWorksheetFolder
        ownerId={activeRole}
        ownerLabel={formatBoardExecutiveRole(activeRole)}
        onBack={() => setShowWorksheet(false)}
      />
    );
  }

  if (showAccountants && activeRole && dashboardVisible) {
    return (
      <ExecutiveAccountantsFolder
        currentRole={activeRole}
        onBack={() => setShowAccountants(false)}
      />
    );
  }

  if (showOtherEmployees && activeRole && dashboardVisible) {
    return (
      <ExecutiveOtherEmployeesFolder
        currentRole={activeRole}
        onBack={() => setShowOtherEmployees(false)}
      />
    );
  }

  return (
    <div className="grid-bg flex h-full flex-col justify-between overflow-x-hidden bg-slate-950 text-slate-100 selection:bg-indigo-500/30">
      <div className="pointer-events-none absolute top-0 left-1/4 -z-10 h-[500px] w-[500px] rounded-full bg-indigo-900/10 blur-[120px]" />
      <div className="pointer-events-none absolute right-1/4 bottom-0 -z-10 h-[600px] w-[600px] rounded-full bg-emerald-900/5 blur-[150px]" />

      <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/60 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <button type="button" onClick={goBackToPortal} className="flex cursor-pointer items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-slate-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/netzor-2.png" alt="Netzor Logo" className="h-full w-full object-cover" />
            </div>
            <div className="text-left">
              <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-lg font-extrabold tracking-wider text-transparent">
                Core <span className="text-indigo-400">X</span>
              </span>
            </div>
          </button>
          <div className="flex items-center space-x-4">
            <div className="hidden items-center space-x-2 rounded-full border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs text-slate-400 md:flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-950/200" />
              <span>SYSTEM ONLINE • v4.8.12</span>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-1.5 text-xs text-slate-400 transition-colors hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>
      </header>

      <main className="z-10 flex flex-grow flex-col items-center justify-center p-4 md:p-8">
        {screen === "selection" && (
          <div className="mx-auto mb-12 w-full max-w-7xl overflow-hidden rounded-3xl border border-slate-800 shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero-banner.png" alt="Netzor Tech Hero" className="h-auto w-full object-cover" />
          </div>
        )}

        {selectionVisible && (
          <div
            className={`mx-auto w-full max-w-7xl space-y-10 py-8 transition-all duration-500 ${
              selectionAnim ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            <div className="space-y-3 text-center">
              <h1 className="text-3xl font-black tracking-tight text-white md:text-5xl">
                Core <span className="text-indigo-400">X</span>
              </h1>
              <p className="mx-auto max-w-2xl text-sm text-slate-400 md:text-base">
                Sign in as Managing Director, CEO, CMO, CTO, or Staff — type organization, credentials,
                and staff approval details.
              </p>
            </div>

            {activeOrgCount === 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-200">
                No active organizations are registered. Sign in as Netzor admin below to add a company,
                restore one from the recycle bin, or reactivate a stopped organization.
              </div>
            )}

            <div className="flex gap-4 overflow-x-auto pt-4 pb-2 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:pb-0 xl:gap-6">
              <BoardExecutiveLoginCards onExecutiveLogin={loginAsBoardExecutive} />
              <StaffPortalLoginSection
                onEnter={(staff) => {
                  setActiveCeoOrgId(staff.ceoOrgId);
                  setActiveStaff(staff);
                }}
              />
            </div>

            <AdminLoginBar onAuthenticated={() => setShowAdmin(true)} />
          </div>
        )}

        {screen === "loading" && (loadingData || portalBoardRole === "md") && (
          <div className="mx-auto w-full max-w-md space-y-6 py-20 text-center transition-all duration-300">
            <div className="relative mx-auto h-24 w-24">
              <div className="absolute inset-0 rounded-full border-4 border-slate-800" />
              <div
                className={`absolute inset-0 animate-spin rounded-full border-4 border-t-transparent ${
                  portalBoardRole === "md"
                    ? MD_LOADING_STYLE.spinner
                    : loadingData
                      ? ROLE_COLOR_STYLES[loadingData.colorClass].spinner
                      : ""
                }`}
              />
              <div className="absolute inset-2 flex items-center justify-center rounded-full bg-slate-950">
                {portalBoardRole === "md" ? (
                  <Crown className={`h-8 w-8 ${MD_LOADING_STYLE.icon}`} />
                ) : (
                  <LoadingIcon
                    className={`h-8 w-8 ${
                      loadingData ? ROLE_COLOR_STYLES[loadingData.colorClass].icon : ""
                    }`}
                  />
                )}
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold tracking-wide text-white">Securing Session...</h3>
              <p className="mono text-xs tracking-wider text-slate-400">{loadingStatus}</p>
            </div>
          </div>
        )}

        {dashboardVisible && roleData && colorStyles && (
          <div
            className={`mx-auto w-full max-w-7xl py-4 transition-all duration-500 ${
              dashboardAnim ? "scale-100 opacity-100" : "scale-95 opacity-0"
            }`}
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-5">
              <div className="min-w-0 flex-1 space-y-8">
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 backdrop-blur-md lg:flex-row lg:items-center">
              <div className="flex items-center gap-4">
                <div className={`rounded-xl border p-3.5 ${colorStyles.badge}`}>
                  <ActiveIcon className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold tracking-widest text-slate-400 uppercase">Active Workspace</span>
                    <span className={`mono rounded-full border px-2 py-0.5 text-[10px] font-bold ${roleData.badgeColor}`}>
                      {roleData.badge}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-2xl font-black text-white">{roleData.title}</h2>
                  <p className="mono text-xs text-slate-400">{roleData.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <ExecutiveNotificationBell
                  currentRole={activeRole!}
                  onOpen={() => setShowNotifications(true)}
                />
                <button
                  type="button"
                  onClick={goBackToPortal}
                  className="flex items-center gap-1.5 rounded-lg border border-red-900/30 bg-red-950/20 px-4 py-2 text-xs font-semibold text-red-400 transition-all hover:bg-red-950/40"
                >
                  <LogOut className="h-3.5 w-3.5" /> Log Out
                </button>
              </div>
            </div>

            <OrgDataLockBanner />

            {orgId && (activeRole === "cmo" || activeRole === "cto") && (
              <ExecutiveStaffJoinLivePanel orgId={orgId} boardRole={activeRole} />
            )}

            <ExecutiveFinanceChart
              currentRole={activeRole!}
              onOpen={activeRole === "cto" ? undefined : () => setShowFinance(true)}
            />

            <ExecutiveNewWorksEntry
              currentRole={activeRole!}
              onOpen={() => setShowNewWorks(true)}
            />

            {activeRole && (
              <ExecutiveNzWorksheetEntry
                ownerId={activeRole}
                ownerLabel={formatBoardExecutiveRole(activeRole)}
                onOpen={() => setShowWorksheet(true)}
                className="mt-6"
              />
            )}

            {(activeRole === "cmo" || activeRole === "cto") && (
              <ExecutiveAccountantsEntry
                currentRole={activeRole!}
                onOpen={() => setShowAccountants(true)}
              />
            )}

            {activeRole === "cmo" && (
              <ExecutiveOtherEmployeesEntry
                currentRole={activeRole!}
                onOpen={() => setShowOtherEmployees(true)}
              />
            )}

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <ExecutivePersonalExpenseEntry
                currentRole={activeRole!}
                onOpen={() => setShowPersonalExpense(true)}
              />
              {activeRole === "cmo" && (
                <ExecutivePersonalExpenseDetailsEntry
                  currentRole={activeRole!}
                  onOpen={() => setShowPersonalExpenseDetails(true)}
                />
              )}
              <ExecutiveProjectsEntry currentRole={activeRole!} onOpen={() => setShowProjects(true)} />
              <ExecutiveQuotationsEntry currentRole={activeRole!} onOpen={() => setShowQuotations(true)} />
              {activeRole !== "cto" && (
                <ExecutiveFinanceEntry currentRole={activeRole!} onOpen={() => setShowFinance(true)} />
              )}
              <ExecutiveCodeVaultEntry currentRole={activeRole!} onOpen={() => setShowCodeVault(true)} />
            </div>

            {activeRole === "ceo" && leadership.length > 0 && (
              <div className="space-y-6 rounded-2xl border border-slate-800/80 bg-slate-900/40 p-6 backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <h4 className="text-base font-bold text-white">Executive Leadership Team</h4>
                    <p className="mt-1 text-xs text-slate-400">Netzor Pvt. Ltd. core leadership structure.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {leadership.map((leader) => (
                    <div key={leader.role} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950 p-4">
                      <h5 className="text-sm font-bold text-white">{leader.name}</h5>
                      <p className="text-xs font-medium tracking-wider text-indigo-400 uppercase">{leader.role}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {leader.focus.map((f) => (
                          <span key={f} className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-400">
                            {f}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

              </div>

              <aside className="w-full shrink-0 lg:sticky lg:top-4 lg:w-[min(100%,360px)] lg:self-start xl:w-[400px]">
                <ExecutiveCorrespondence currentRole={activeRole!} variant="sidebar" />
              </aside>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-900 bg-slate-950/80 px-6 py-12 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 md:flex-row">
          <div className="w-full overflow-hidden rounded-xl border border-slate-800 md:w-1/3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/footer-banner.png" alt="Company Profile" className="h-auto w-full opacity-80 transition-opacity hover:opacity-100" />
          </div>
          <div className="flex flex-col items-center gap-4 md:items-start">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-400">Core X</span>
              <span>• Complete Control System</span>
            </div>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => alert("Demo Mode: Returning to Main Landing Page.")}
                className="flex items-center gap-1 transition-colors hover:text-slate-300"
              >
                <ArrowLeftRight className="h-3 w-3" /> Interactive Ecosystem
              </button>
              <span className="text-slate-700">|</span>
              <span className="text-slate-400">Security Standard SSL 256-bit</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
