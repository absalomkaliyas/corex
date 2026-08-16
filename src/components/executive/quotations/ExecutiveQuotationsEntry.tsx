"use client";



import { useCallback, useEffect, useState } from "react";

import { ChevronRight, FileText } from "lucide-react";

import type { ExecutiveRoleId } from "@/lib/executive-portal-data";

import {

  QUOTATIONS_SYNC_EVENT,

  countQuotationsAwaitingRole,

  getQuotationDashboardStats,

} from "@/lib/executive-quotations";



interface ExecutiveQuotationsEntryProps {

  currentRole: ExecutiveRoleId;

  onOpen: () => void;

  className?: string;

  previewMode?: boolean;

}



export function ExecutiveQuotationsEntry({

  currentRole,

  onOpen,

  className = "",

  previewMode = false,

}: ExecutiveQuotationsEntryProps) {

  const [total, setTotal] = useState(0);

  const [pendingApproval, setPendingApproval] = useState(0);

  const [rejected, setRejected] = useState(0);

  const [deleted, setDeleted] = useState(0);



  const refresh = useCallback(() => {

    const stats = getQuotationDashboardStats();

    setTotal(stats.active);

    setRejected(stats.rejected);

    setDeleted(stats.deleted);

    if (!previewMode) {

      setPendingApproval(countQuotationsAwaitingRole(currentRole));

    }

  }, [currentRole, previewMode]);



  useEffect(() => {

    refresh();

    const onSync = () => refresh();

    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);

    window.addEventListener("storage", onSync);

    return () => {

      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);

      window.removeEventListener("storage", onSync);

    };

  }, [refresh]);



  return (

    <button

      type="button"

      onClick={onOpen}

      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-purple-500/40 hover:bg-slate-900/80 ${className}`}

    >

      <div className="flex items-start justify-between gap-4">

        <div className="min-w-0 flex-1">

          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">

            <FileText className="h-5 w-5 text-purple-400" />

            Quotations

          </h2>

          <p className="mt-1 text-xs text-slate-500">

            {currentRole === "cto"

              ? "Create & edit quotations · Scope of work · Submit for CMO & CEO approval"

              : "CTO creates · CMO & CEO approve · CTO shares PDF to customer"}

          </p>

          <div className="mt-4 flex flex-wrap gap-2">

            <StatChip label="Active" value={total} />

            {rejected > 0 && <StatChip label="Rejected" value={rejected} />}

            {deleted > 0 && <StatChip label="Deleted" value={deleted} />}

            {!previewMode && pendingApproval > 0 && (

              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold text-amber-300">

                {pendingApproval} need your approval

              </span>

            )}

          </div>

        </div>

        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-purple-300 transition group-hover:border-purple-500/50 group-hover:bg-purple-600/20">

          Open folder

          <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />

        </span>

      </div>

    </button>

  );

}



function StatChip({ label, value }: { label: string; value: number }) {

  return (

    <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-400">

      {label} <strong className="text-slate-100">{value}</strong>

    </span>

  );

}


