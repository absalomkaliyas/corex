"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Crown,
  Cpu,
  KeyRound,
  LineChart,
  Megaphone,
  Plus,
  X,
} from "lucide-react";
import {
  ADMIN_SYNC_EVENT,
  findActiveOrganizationByName,
  loadActiveCeoOrganizations,
  type CeoOrganization,
} from "@/lib/executive-admin";
import {
  authenticateBoardExecutive,
  BOARD_ROSTER_SYNC_EVENT,
  type BoardExecutiveRole,
} from "@/lib/executive-board-roster";

const ROLE_CARD_CONFIG: Record<
  BoardExecutiveRole,
  {
    title: string;
    badge: string;
    duties: string[];
    extraCount: number;
    icon: typeof LineChart;
    checkColor: string;
    tagColor: string;
    topGradient: string;
    titleHover: string;
    btnColor: string;
    badgeClass: string;
  }
> = {
  md: {
    title: "Managing Director",
    badge: "MD",
    duties: [
      "Board-level governance and strategic oversight",
      "Watch MD, CEO, CMO, and CTO work across the organization",
      "Align leadership with board director vision",
      "Executive performance and accountability",
    ],
    extraCount: 2,
    icon: Crown,
    checkColor: "text-amber-500",
    tagColor: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    topGradient: "from-amber-500 to-orange-400",
    titleHover: "group-hover:text-amber-400",
    btnColor: "bg-amber-600 hover:bg-amber-500",
    badgeClass: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  ceo: {
    title: "Chief Executive Officer",
    badge: "CEO",
    duties: [
      "Corporate vision and global business strategy",
      "Assign duties and work to staff employees (not MD, CMO, or CTO)",
      "Overall business performance and growth",
      "Team productivity and organizational leadership",
    ],
    extraCount: 3,
    icon: LineChart,
    checkColor: "text-emerald-500",
    tagColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    topGradient: "from-emerald-500 to-teal-400",
    titleHover: "group-hover:text-emerald-400",
    btnColor: "bg-emerald-600 hover:bg-emerald-500",
    badgeClass: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  cmo: {
    title: "Chief Marketing Officer",
    badge: "CMO",
    duties: [
      "Finance holder — record profit by project",
      "Brand development and market positioning",
      "Demand generation and customer acquisition",
      "Digital marketing and campaign strategy",
    ],
    extraCount: 4,
    icon: Megaphone,
    checkColor: "text-purple-500",
    tagColor: "text-purple-500 bg-purple-500/10 border-purple-500/20",
    topGradient: "from-purple-500 to-fuchsia-400",
    titleHover: "group-hover:text-purple-400",
    btnColor: "bg-purple-600 hover:bg-purple-500",
    badgeClass: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  },
  cto: {
    title: "Chief Technology Officer",
    badge: "CTO",
    duties: [
      "Enterprise architecture and cloud strategy",
      "Product development and engineering leadership",
      "Infrastructure health and platform uptime",
      "Application performance and DevOps",
    ],
    extraCount: 3,
    icon: Cpu,
    checkColor: "text-sky-500",
    tagColor: "text-sky-500 bg-sky-500/10 border-sky-500/20",
    topGradient: "from-sky-500 to-blue-400",
    titleHover: "group-hover:text-sky-400",
    btnColor: "bg-sky-600 hover:bg-sky-500",
    badgeClass: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
};

const EXECUTIVE_ROLES: BoardExecutiveRole[] = ["md", "ceo", "cmo", "cto"];

interface BoardExecutiveLoginCardsProps {
  onExecutiveLogin: (role: BoardExecutiveRole, organization: CeoOrganization) => void;
}

export function BoardExecutiveLoginCards({ onExecutiveLogin }: BoardExecutiveLoginCardsProps) {
  const [organizations, setOrganizations] = useState<CeoOrganization[]>([]);
  const [pendingRole, setPendingRole] = useState<BoardExecutiveRole | null>(null);
  const [organizationName, setOrganizationName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setOrganizations(loadActiveCeoOrganizations());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const openPinModal = (role: BoardExecutiveRole) => {
    setPendingRole(role);
    setOrganizationName("");
    setPin("");
    setError(null);
  };

  const closePinModal = () => {
    setPendingRole(null);
    setOrganizationName("");
    setPin("");
    setError(null);
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!pendingRole) return;

    const matched = findActiveOrganizationByName(organizationName);
    if (!matched) {
      setError("Organization not found. Type the exact name from Netzor admin.");
      return;
    }

    const org = authenticateBoardExecutive(matched.id, pendingRole, pin);
    if (!org) {
      const hint =
        pendingRole === "md"
          ? "Contact Netzor admin."
          : "Contact your Managing Director.";
      setError(`Incorrect password for this organization. ${hint}`);
      return;
    }
    const role = pendingRole;
    closePinModal();
    onExecutiveLogin(role, org);
  };

  const pendingConfig = pendingRole ? ROLE_CARD_CONFIG[pendingRole] : null;
  const credentialLabel =
    pendingRole === "md"
      ? "Organization sign-in PIN"
      : pendingRole
        ? "Password"
        : "Access PIN";

  return (
    <>
      {EXECUTIVE_ROLES.map((role) => {
        const config = ROLE_CARD_CONFIG[role];
        const Icon = config.icon;
        return (
          <div
            key={role}
            className="group relative flex min-w-[17.5rem] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 backdrop-blur-sm transition-all duration-300 hover:bg-slate-900/70 lg:min-w-0"
          >
            <div
              className={`absolute top-0 left-0 h-1 w-full origin-left scale-x-0 bg-gradient-to-r ${config.topGradient} transition-transform duration-300 group-hover:scale-x-100`}
            />
            <div className="p-5 xl:p-6">
              <div className="flex items-start justify-between gap-2">
                <div className={`rounded-xl border p-3 ${config.badgeClass}`}>
                  <Icon className="h-7 w-7" />
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold tracking-widest uppercase ${config.tagColor}`}
                >
                  {config.badge}
                </span>
              </div>
              <div className="mt-6">
                <h2 className={`text-xl font-bold text-white transition-colors ${config.titleHover}`}>
                  {config.title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">Board director organization workspace</p>
              </div>
              <div className="mt-8 space-y-4">
                <h3 className="border-b border-slate-800 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  Key Duties
                </h3>
                <ul className="space-y-3 text-sm text-slate-300">
                  {config.duties.map((duty) => (
                    <li key={duty} className="flex items-start gap-2.5">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${config.checkColor}`} />
                      <span>{duty}</span>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-1 pt-1 text-xs text-slate-500">
                  <Plus className="h-3 w-3" /> {config.extraCount} more responsibilities
                </div>
              </div>
            </div>
            <div className="border-t border-slate-900 bg-slate-950/40 p-5 xl:p-6">
              <button
                type="button"
                onClick={() => openPinModal(role)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl ${config.btnColor} px-4 py-3 font-medium text-white transition-all duration-200 group-hover:shadow-lg`}
              >
                Sign In as {config.badge}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        );
      })}

      {pendingRole && pendingConfig && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handlePinSubmit}
            className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">Sign in as {pendingConfig.badge}</h3>
                <p className="mt-1 text-xs text-slate-400">{pendingConfig.title}</p>
              </div>
              <button type="button" onClick={closePinModal} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="mt-5 block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <Building2 className="h-3.5 w-3.5" />
                Organization
              </span>
              <input
                type="text"
                list="executive-org-suggestions"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="executive-input w-full"
                placeholder="Type your organization name…"
                autoComplete="organization"
                autoFocus
                required
              />
              <datalist id="executive-org-suggestions">
                {organizations.map((org) => (
                  <option key={org.id} value={org.organizationName} />
                ))}
              </datalist>
            </label>

            <label className="mt-4 block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                <KeyRound className="h-3.5 w-3.5" />
                {credentialLabel}
              </span>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="executive-input w-full"
              />
              {pendingRole === "md" && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Organization PIN set by Netzor admin. Contact admin if you need a new PIN.
                </p>
              )}
            </label>
            {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-500"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
