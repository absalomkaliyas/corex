"use client";

import { useCallback, useEffect, useState } from "react";

export type AdminTheme = "dark" | "light";

const STORAGE_KEY = "netzor-admin-console-theme";

export function getStoredAdminTheme(): AdminTheme {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function useAdminTheme() {
  const [theme, setThemeState] = useState<AdminTheme>(() => getStoredAdminTheme());

  const setTheme = useCallback((next: AdminTheme) => {
    setThemeState(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, next);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  return { theme, setTheme, toggleTheme, isDark: theme === "dark" };
}

export const adminShellClass = {
  dark: {
    root: "bg-[#0f1419] text-slate-100",
    sidebar: "bg-[#111827] border-slate-800",
    sidebarMuted: "text-slate-500",
    sidebarActive: "bg-indigo-600/20 text-indigo-300 border-indigo-500/30",
    sidebarHover: "hover:bg-slate-800/80 text-slate-300",
    header: "bg-[#111827]/95 border-slate-800",
    card: "bg-[#1a2332] border-slate-700/80",
    cardMuted: "text-slate-400",
    input: "bg-[#0f1419] border-slate-700 text-slate-100 placeholder:text-slate-500",
    stat: "bg-[#1a2332] border-slate-700/60",
    badgeActive: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    badgeStopped: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    directorChip: "bg-slate-800/80 border-slate-700",
    subnav: "text-slate-500",
  },
  light: {
    root: "bg-slate-100 text-slate-900",
    sidebar: "bg-white border-slate-200",
    sidebarMuted: "text-slate-500",
    sidebarActive: "bg-indigo-50 text-indigo-700 border-indigo-200",
    sidebarHover: "hover:bg-slate-50 text-slate-700",
    header: "bg-white/95 border-slate-200",
    card: "bg-white border-slate-200 shadow-sm",
    cardMuted: "text-slate-500",
    input: "bg-white border-slate-300 text-slate-900 placeholder:text-slate-400",
    stat: "bg-white border-slate-200 shadow-sm",
    badgeActive: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badgeStopped: "bg-amber-50 text-amber-700 border-amber-200",
    directorChip: "bg-slate-50 border-slate-200",
    subnav: "text-slate-400",
  },
} as const;

export type AdminShellTokens = (typeof adminShellClass)[AdminTheme];
