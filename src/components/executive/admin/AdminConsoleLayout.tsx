"use client";

import {
  BarChart3,
  Building2,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Moon,
  Plug,
  Settings,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import { ADMIN_NAME } from "@/lib/executive-admin";
import { adminShellClass, type AdminShellTokens, type AdminTheme } from "@/lib/hooks/use-admin-theme";

export type AdminNavId =
  | "main"
  | "companies"
  | "users"
  | "analytics"
  | "billing"
  | "permissions"
  | "integrations"
  | "settings"
  | "audit";

interface AdminConsoleLayoutProps {
  theme: AdminTheme;
  onToggleTheme: () => void;
  activeNav: AdminNavId;
  onNavChange: (id: AdminNavId) => void;
  onLogout: () => void;
  breadcrumb: string;
  children: React.ReactNode;
}

const MAIN_NAV: { id: AdminNavId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "main", label: "Main", icon: LayoutDashboard },
  { id: "companies", label: "Companies", icon: Building2 },
  { id: "users", label: "All users", icon: Users },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "billing", label: "Billing", icon: CreditCard },
];

const SYSTEM_NAV: { id: AdminNavId; label: string; icon: typeof Shield }[] = [
  { id: "permissions", label: "Permissions", icon: Shield },
  { id: "integrations", label: "Integrations", icon: Plug },
  { id: "settings", label: "Settings", icon: Settings },
  { id: "audit", label: "Audit log", icon: FileText },
];

export function AdminConsoleLayout({
  theme,
  onToggleTheme,
  activeNav,
  onNavChange,
  onLogout,
  breadcrumb,
  children,
}: AdminConsoleLayoutProps) {
  const t = adminShellClass[theme];

  return (
    <div className={`flex min-h-screen ${t.root}`}>
      <aside className={`flex w-56 shrink-0 flex-col border-r ${t.sidebar}`}>
        <div className="border-b border-inherit px-4 py-5">
          <p className="text-xs font-bold tracking-[0.2em] text-indigo-400">{ADMIN_NAME} ERP</p>
          <p className="mt-0.5 text-sm font-semibold">Admin console</p>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-3">
          <div>
            <p className={`mb-2 px-2 text-[10px] font-bold uppercase tracking-wider ${t.sidebarMuted}`}>
              Main
            </p>
            <ul className="space-y-0.5">
              {MAIN_NAV.map((item) => (
                <NavItem
                  key={item.id}
                  item={item}
                  active={activeNav === item.id}
                  onClick={() => onNavChange(item.id)}
                  t={t}
                />
              ))}
            </ul>
          </div>
          <div>
            <p className={`mb-2 px-2 text-[10px] font-bold uppercase tracking-wider ${t.sidebarMuted}`}>
              System
            </p>
            <ul className="space-y-0.5">
              {SYSTEM_NAV.map((item) => (
                <NavItem
                  key={item.id}
                  item={item}
                  active={activeNav === item.id}
                  onClick={() => onNavChange(item.id)}
                  t={t}
                />
              ))}
            </ul>
          </div>
        </nav>

        <div className={`border-t border-inherit p-3`}>
          <div className={`flex items-center gap-3 rounded-lg px-2 py-2 ${t.directorChip}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              SA
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Super Admin</p>
              <p className={`truncate text-[10px] ${t.sidebarMuted}`}>Platform owner</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className={`mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${t.sidebarHover}`}
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={`sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 backdrop-blur-md ${t.header}`}>
          <div className="flex items-center gap-1.5 text-sm">
            <span className={t.cardMuted}>Companies</span>
            <ChevronRight className={`h-3.5 w-3.5 ${t.subnav}`} />
            <span className="font-medium">{breadcrumb}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium ${t.card} ${t.cardMuted}`}
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  Light mode
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  Dark mode
                </>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

function NavItem({
  item,
  active,
  onClick,
  t,
}: {
  item: { id: AdminNavId; label: string; icon: typeof LayoutDashboard };
  active: boolean;
  onClick: () => void;
  t: AdminShellTokens;
}) {
  const Icon = item.icon;
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm transition ${
          active ? t.sidebarActive : `border-transparent ${t.sidebarHover}`
        }`}
      >
        <Icon className="h-4 w-4 shrink-0 opacity-80" />
        {item.label}
      </button>
    </li>
  );
}
