"use client";

import { useCallback, useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { ExecutiveCodeVaultEntry } from "@/components/executive/codevault/ExecutiveCodeVaultEntry";
import { ExecutiveCodeVaultFolder } from "@/components/executive/codevault/ExecutiveCodeVaultFolder";
import { ExecutiveCorrespondence } from "@/components/executive/ExecutiveCorrespondence";
import { ExecutiveCompanyMessagesEntry } from "@/components/executive/correspondence/ExecutiveCompanyMessagesEntry";
import { ExecutiveCompanyMessagesFolder } from "@/components/executive/correspondence/ExecutiveCompanyMessagesFolder";
import { ExecutiveFinanceEntry } from "@/components/executive/finance/ExecutiveFinanceEntry";
import { ExecutiveFinanceChart } from "@/components/executive/finance/ExecutiveFinanceChart";
import { ExecutivePersonalExpenseDetailsEntry } from "@/components/executive/finance/ExecutivePersonalExpenseDetailsEntry";
import { ExecutivePersonalExpenseDetailsFolder } from "@/components/executive/finance/ExecutivePersonalExpenseDetailsFolder";
import { ExecutivePersonalExpenseEntry } from "@/components/executive/finance/ExecutivePersonalExpenseEntry";
import { ExecutivePersonalExpenseFolder } from "@/components/executive/finance/ExecutivePersonalExpenseFolder";
import { ExecutiveFinanceFolder } from "@/components/executive/finance/ExecutiveFinanceFolder";
import { ExecutiveNotificationBell } from "@/components/executive/notifications/ExecutiveNotificationBell";
import { ExecutiveNotificationsFolder } from "@/components/executive/notifications/ExecutiveNotificationsFolder";
import { ExecutiveProjectsEntry } from "@/components/executive/projects/ExecutiveProjectsEntry";
import { ExecutiveProjectsFolder } from "@/components/executive/projects/ExecutiveProjectsFolder";
import { ExecutiveQuotationsEntry } from "@/components/executive/quotations/ExecutiveQuotationsEntry";
import { ExecutiveQuotationsFolder } from "@/components/executive/quotations/ExecutiveQuotationsFolder";
import { ExecutiveNewWorksEntry } from "@/components/executive/quotations/ExecutiveNewWorksEntry";
import { ExecutiveNewWorksFolder } from "@/components/executive/quotations/ExecutiveNewWorksFolder";
import { CtoDeliveryPipelinePanel } from "@/components/executive/quotations/CtoDeliveryPipelinePanel";
import { CeoExecutiveAssignmentsPanel } from "@/components/executive/board/CeoExecutiveAssignmentsPanel";
import { ExecutiveStaffJoinLivePanel } from "@/components/executive/staff/ExecutiveStaffJoinLivePanel";
import { OrgDataLockBanner } from "@/components/executive/OrgDataLockBanner";
import { NewOrganizationBanner } from "@/components/executive/NewOrganizationBanner";
import { ExecutiveOtherEmployeesEntry } from "@/components/executive/employees/ExecutiveOtherEmployeesEntry";
import { ExecutiveOtherEmployeesFolder } from "@/components/executive/employees/ExecutiveOtherEmployeesFolder";
import { ExecutiveAccountantsEntry } from "@/components/executive/accountants/ExecutiveAccountantsEntry";
import { ExecutiveAccountantsFolder } from "@/components/executive/accountants/ExecutiveAccountantsFolder";
import { ExecutiveNzWorksheetEntry } from "@/components/executive/worksheet/ExecutiveNzWorksheetEntry";
import { ExecutiveNzWorksheetFolder } from "@/components/executive/worksheet/ExecutiveNzWorksheetFolder";
import { getExecutiveInitials } from "@/lib/executive-profiles";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";
import {
  FINANCE_SYNC_EVENT,
  formatAmountForCurrencyKey,
  formatProfitMargin,
  getFinanceSummariesByCurrency,
  splitProfitAndLoss,
  type CurrencyFinanceSummary,
} from "@/lib/executive-finance";

interface CeoCommandCenterProps {
  onLogout: () => void;
}

type ViewTab = "CEO" | "CTO" | "CMO";

export function CeoCommandCenter({ onLogout }: CeoCommandCenterProps) {
  const { profiles, leadership } = useExecutiveProfiles();
  const { organization, orgId } = useActiveCeoOrganization();
  const ceoProfile = profiles.ceo;
  const [activeView, setActiveView] = useState<ViewTab>("CEO");
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [showQuotations, setShowQuotations] = useState(false);
  const [showNewWorks, setShowNewWorks] = useState(false);
  const [showCodeVault, setShowCodeVault] = useState(false);
  const [showFinance, setShowFinance] = useState(false);
  const [showPersonalExpense, setShowPersonalExpense] = useState(false);
  const [showPersonalExpenseDetails, setShowPersonalExpenseDetails] = useState(false);
  const [showCompanyMessages, setShowCompanyMessages] = useState(false);
  const [showOtherEmployees, setShowOtherEmployees] = useState(false);
  const [showAccountants, setShowAccountants] = useState(false);
  const [showWorksheet, setShowWorksheet] = useState(false);
  const [financeSummaries, setFinanceSummaries] = useState<CurrencyFinanceSummary[]>(() =>
    getFinanceSummariesByCurrency(),
  );
  const [modal, setModal] = useState<{ title: string; content: React.ReactNode } | null>(null);

  const refreshFinance = useCallback(() => {
    setFinanceSummaries(getFinanceSummariesByCurrency());
  }, []);

  useEffect(() => {
    refreshFinance();
    const onSync = () => refreshFinance();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refreshFinance]);

  const openDetailModal = (title: string, content: string) => {
    setModal({ title, content: <p className="whitespace-pre-wrap">{content}</p> });
  };

  const viewBtnClass = (view: ViewTab) =>
    `rounded px-3 py-1 text-xs font-bold transition ${
      activeView === view ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
    }`;

  if (showNotifications) {
    return (
      <ExecutiveNotificationsFolder
        currentRole="ceo"
        onBack={() => setShowNotifications(false)}
      />
    );
  }

  if (showProjects) {
    const previewRole = activeView === "CTO" ? "cto" : activeView === "CMO" ? "cmo" : "ceo";
    return (
      <ExecutiveProjectsFolder
        currentRole={previewRole}
        previewMode={activeView !== "CEO"}
        onBack={() => setShowProjects(false)}
      />
    );
  }

  if (showNewWorks) {
    const previewRole = activeView === "CTO" ? "cto" : activeView === "CMO" ? "cmo" : "ceo";
    return (
      <ExecutiveNewWorksFolder
        currentRole={previewRole}
        onBack={() => setShowNewWorks(false)}
      />
    );
  }

  if (showQuotations) {
    const previewRole = activeView === "CTO" ? "cto" : activeView === "CMO" ? "cmo" : "ceo";
    return (
      <ExecutiveQuotationsFolder
        currentRole={previewRole}
        previewMode={activeView !== "CEO"}
        onBack={() => setShowQuotations(false)}
      />
    );
  }

  if (showCodeVault) {
    return (
      <ExecutiveCodeVaultFolder
        currentRole="ceo"
        onBack={() => setShowCodeVault(false)}
      />
    );
  }

  if (showCompanyMessages) {
    return <ExecutiveCompanyMessagesFolder onBack={() => setShowCompanyMessages(false)} />;
  }

  if (showOtherEmployees) {
    return (
      <ExecutiveOtherEmployeesFolder
        currentRole="ceo"
        onBack={() => setShowOtherEmployees(false)}
      />
    );
  }

  if (showWorksheet) {
    return (
      <ExecutiveNzWorksheetFolder
        ownerId="ceo"
        ownerLabel="CEO"
        onBack={() => setShowWorksheet(false)}
      />
    );
  }

  if (showAccountants) {
    const previewRole = activeView === "CTO" ? "cto" : activeView === "CMO" ? "cmo" : "ceo";
    return (
      <ExecutiveAccountantsFolder
        currentRole={previewRole}
        onBack={() => setShowAccountants(false)}
      />
    );
  }

  if (showPersonalExpenseDetails) {
    return (
      <ExecutivePersonalExpenseDetailsFolder
        currentRole="ceo"
        onBack={() => setShowPersonalExpenseDetails(false)}
      />
    );
  }

  if (showPersonalExpense) {
    return (
      <ExecutivePersonalExpenseFolder
        currentRole={activeView === "CTO" ? "cto" : "ceo"}
        onBack={() => setShowPersonalExpense(false)}
      />
    );
  }

  if (showFinance) {
    return (
      <ExecutiveFinanceFolder
        currentRole="ceo"
        onBack={() => setShowFinance(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/90 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/netzor-2.png" alt="Netzor" className="h-11 w-11 rounded-xl border border-slate-700 object-cover shadow-lg" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-white">
                Core <span className="text-indigo-400">X</span>
                <span className="ml-2 font-normal text-slate-500">| Executive Command</span>
              </p>
              <p className="truncate text-xs text-slate-500">
                {organization?.organizationName ?? "Netzor Pvt. Ltd."} · CEO workspace
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden rounded-lg border border-slate-800 bg-slate-900/80 px-2 py-1 sm:flex">
              <button type="button" onClick={() => setActiveView("CEO")} className={viewBtnClass("CEO")}>
                CEO
              </button>
              <button type="button" onClick={() => setActiveView("CTO")} className={viewBtnClass("CTO")}>
                CTO
              </button>
              <button type="button" onClick={() => setActiveView("CMO")} className={viewBtnClass("CMO")}>
                CMO
              </button>
            </div>
            <ExecutiveNotificationBell currentRole="ceo" onOpen={() => setShowNotifications(true)} />
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg border border-red-900/40 bg-red-950/30 px-3 py-1.5 text-xs font-semibold text-red-400 transition hover:bg-red-950/50"
            >
              Log Out
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-950/40 text-xs font-bold text-emerald-300">
              {getExecutiveInitials(ceoProfile.name)}
            </div>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <OrgDataLockBanner />
        <NewOrganizationBanner />

        {activeView === "CEO" && (
          <section className="overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-slate-900/90 via-slate-950 to-emerald-950/20 p-6 shadow-xl md:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400/90">
                  Chief Executive Office
                </p>
                <h1 className="mt-2 text-2xl font-bold text-white md:text-3xl">
                  Welcome, {ceoProfile.name.split(" ")[0]}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Core X executive command — strategy, delivery pipeline, finance oversight, and leadership
                  coordination in one professional workspace.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {leadership.map((leader) => (
                  <div
                    key={leader.name}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2.5"
                  >
                    <p className="truncate text-xs font-semibold text-white">{leader.name}</p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-500">{leader.role}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {orgId && <ExecutiveStaffJoinLivePanel orgId={orgId} boardRole="ceo" />}

        {activeView === "CEO" && (
          <ExecutiveNzWorksheetEntry
            ownerId="ceo"
            ownerLabel="CEO"
            onOpen={() => setShowWorksheet(true)}
            className="mb-6"
          />
        )}

        {activeView === "CEO" && (
          <ExecutiveOtherEmployeesEntry
            currentRole="ceo"
            onOpen={() => setShowOtherEmployees(true)}
          />
        )}

        {activeView !== "CEO" && (
          <ExecutiveAccountantsEntry
            currentRole={activeView === "CTO" ? "cto" : "cmo"}
            onOpen={() => setShowAccountants(true)}
          />
        )}

        <ExecutiveFinanceChart
          currentRole="ceo"
          onOpen={() => setShowFinance(true)}
          className="mb-6"
        />

        <ExecutiveNewWorksEntry
          currentRole="ceo"
          onOpen={() => setShowNewWorks(true)}
          className="mb-6"
        />

        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ExecutivePersonalExpenseEntry
            currentRole={activeView === "CTO" ? "cto" : "ceo"}
            onOpen={() => setShowPersonalExpense(true)}
          />
          <ExecutivePersonalExpenseDetailsEntry
            currentRole="ceo"
            onOpen={() => setShowPersonalExpenseDetails(true)}
          />
          <ExecutiveCompanyMessagesEntry onOpen={() => setShowCompanyMessages(true)} />
        </div>

        {activeView === "CEO" ? (
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1 space-y-6">
              <CeoExecutiveAssignmentsPanel />

              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <div className="lg:col-span-1">
              <CtoDeliveryPipelinePanel onOpenDetail={openDetailModal} />
            </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setShowFinance(true)}
            className="executive-card rounded-2xl p-6 text-left shadow-lg transition hover:border-purple-500/30"
          >
            <h2 className="mb-1 text-lg font-semibold text-sky-400">Financial Performance</h2>
            <p className="mb-4 text-[10px] tracking-wide text-slate-400 uppercase">
              CMO finance holder
              {financeSummaries[0] ? ` · ${financeSummaries[0].currencyLabel}` : ""}
            </p>
            {financeSummaries.length === 0 ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="executive-panel-muted rounded-lg p-3">
                  <div className="text-xs text-slate-400">Profit</div>
                  <div className="text-xl font-bold text-slate-400">—</div>
                </div>
                <div className="executive-panel-muted rounded-lg p-3">
                  <div className="text-xs text-slate-400">Loss</div>
                  <div className="text-xl font-bold text-slate-400">—</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {(() => {
                  const split = splitProfitAndLoss(financeSummaries[0].totalProfit);
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-400">
                          Profit · {financeSummaries[0].currencyLabel}
                        </p>
                        <p className="mt-2 text-xl font-bold text-emerald-400">
                          {formatAmountForCurrencyKey(split.profit, financeSummaries[0].currencyKey)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-rose-500/25 bg-red-950/20 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-rose-400">
                          Loss · {financeSummaries[0].currencyLabel}
                        </p>
                        <p className="mt-2 text-xl font-bold text-rose-400">
                          {formatAmountForCurrencyKey(split.loss, financeSummaries[0].currencyKey)}
                        </p>
                      </div>
                    </div>
                  );
                })()}
                <div className="executive-panel-muted rounded-lg p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {financeSummaries[0].currencyLabel}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs text-slate-400">Revenue</div>
                      <div className="text-lg font-bold text-sky-300">
                        {formatAmountForCurrencyKey(
                          financeSummaries[0].totalRevenue,
                          financeSummaries[0].currencyKey,
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-400">Expenses</div>
                      <div className="text-lg font-bold text-orange-300">
                        {formatAmountForCurrencyKey(
                          financeSummaries[0].totalExpenses,
                          financeSummaries[0].currencyKey,
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Margin {formatProfitMargin(financeSummaries[0].profitMargin)}
                  </p>
                </div>
              </div>
            )}
            <p className="mt-3 text-xs text-sky-400">Tap to view profit by project & currency →</p>
          </button>
          <div className="executive-card rounded-2xl border border-orange-500/20 p-6 shadow-lg">
            <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-orange-400">
              <Shield className="h-5 w-5" />
              Org. Performance & Culture
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="executive-panel-muted rounded-xl p-3 text-center">
                <p className="text-xs text-slate-400">Alignment</p>
                <p className="text-xl font-bold text-slate-100">94%</p>
              </div>
              <div className="executive-panel-muted rounded-xl p-3 text-center">
                <p className="text-xs text-slate-400">Retention</p>
                <p className="text-xl font-bold text-slate-100">92%</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <ExecutiveProjectsEntry
            currentRole="ceo"
            onOpen={() => setShowProjects(true)}
          />
          <ExecutiveQuotationsEntry
            currentRole="ceo"
            onOpen={() => setShowQuotations(true)}
          />
          <ExecutiveFinanceEntry
            currentRole="ceo"
            onOpen={() => setShowFinance(true)}
          />
          <ExecutiveCodeVaultEntry
            currentRole="ceo"
            onOpen={() => setShowCodeVault(true)}
          />
        </div>
          </div>
            </div>

            <aside className="w-full shrink-0 lg:sticky lg:top-6 lg:w-[min(100%,360px)] lg:self-start xl:w-[400px]">
              <ExecutiveCorrespondence currentRole="ceo" variant="sidebar" />
            </aside>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="executive-panel-muted rounded-xl px-4 py-3">
              <p className="text-sm text-slate-400">
                {activeView === "CTO"
                  ? "Preview of tasks routed to the CTO for technical approval after CEO delegation."
                  : "Preview of tasks routed to the CMO for business approval after CEO delegation."}
              </p>
            </div>
            <ExecutiveNewWorksEntry
              currentRole={activeView === "CTO" ? "cto" : "cmo"}
              onOpen={() => setShowNewWorks(true)}
            />
            <ExecutiveProjectsEntry
              currentRole={activeView === "CTO" ? "cto" : "cmo"}
              previewMode
              onOpen={() => setShowProjects(true)}
            />
            <ExecutiveQuotationsEntry
              currentRole={activeView === "CTO" ? "cto" : "cmo"}
              previewMode
              onOpen={() => setShowQuotations(true)}
            />
          </div>
        )}
      </main>

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <h3 className="mb-4 border-b border-slate-700 pb-2 text-lg font-bold text-white">{modal.title}</h3>
            <div className="space-y-2 text-sm text-slate-300">{modal.content}</div>
            <button
              type="button"
              onClick={() => setModal(null)}
              className="mt-6 w-full rounded-lg border border-slate-700 bg-slate-800 py-2 text-sm transition hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
