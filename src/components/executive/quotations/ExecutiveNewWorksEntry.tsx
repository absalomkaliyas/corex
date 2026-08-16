"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Sparkles } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  NEW_WORKS_SYNC_EVENT,
  getDeliveryPipelineStats,
  getNewWorksHomeCount,
  getQuotationNewWorksFolderTitle,
} from "@/lib/executive-quotation-new-works";
import { QUOTATIONS_SYNC_EVENT } from "@/lib/executive-quotations";

interface ExecutiveNewWorksEntryProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveNewWorksEntry({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveNewWorksEntryProps) {
  const [homeCount, setHomeCount] = useState(() => getNewWorksHomeCount());
  const [stats, setStats] = useState(() => getDeliveryPipelineStats());
  const isCto = currentRole === "cto";

  const refresh = useCallback(() => {
    setHomeCount(getNewWorksHomeCount());
    setStats(getDeliveryPipelineStats());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(NEW_WORKS_SYNC_EVENT, onSync);
    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(NEW_WORKS_SYNC_EVENT, onSync);
      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl border border-teal-500/20 p-6 text-left shadow-lg transition hover:border-teal-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <Sparkles className="h-5 w-5 text-teal-400" />
            {getQuotationNewWorksFolderTitle()}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            CEO, CMO & CTO · View work & quotation at every stage · CTO manages customer approval flow
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip label="Awaiting action" value={String(homeCount)} highlight={homeCount > 0} />
            <StatChip label="Awaiting customer" value={String(stats.awaitingCustomer)} />
            <StatChip label="Ready to start" value={String(stats.awaitingCtoStart)} />
            {stats.postponed > 0 && (
              <StatChip label="Postponed" value={String(stats.postponed)} tone="warn" />
            )}
            {currentRole === "cmo" && stats.awaitingCmoFinish > 0 && (
              <StatChip
                label="CMO finish duty"
                value={String(stats.awaitingCmoFinish)}
                highlight
              />
            )}
            {stats.lost > 0 && <StatChip label="Lost (pipeline)" value={String(stats.lost)} tone="loss" />}
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-teal-300 transition group-hover:border-teal-500/50 group-hover:bg-teal-600/20">
          {isCto ? "Manage" : "View"}
          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}

function StatChip({
  label,
  value,
  highlight = false,
  tone,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  tone?: "loss" | "warn";
}) {
  const className =
    tone === "loss"
      ? "border-red-500/30 bg-red-950/20 text-red-200"
      : tone === "warn"
        ? "border-yellow-500/30 bg-yellow-950/20 text-yellow-200"
        : highlight
        ? "border-teal-500/30 bg-teal-500/10 text-teal-200"
        : "border-slate-800 bg-slate-950/60 text-slate-400";

  return (
    <span className={`rounded-lg border px-2.5 py-1 text-[11px] ${className}`}>
      {label} <strong className="text-slate-100">{value}</strong>
    </span>
  );
}
