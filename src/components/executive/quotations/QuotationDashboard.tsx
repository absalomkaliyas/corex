"use client";

import { AlertTriangle, Archive, LayoutDashboard, Trash2 } from "lucide-react";
import {
  formatQuotationTimestamp,
  formatRupee,
  getQuotationStatusColor,
  getQuotationStatusLabel,
  type ExecutiveQuotation,
  type QuotationDashboardStats,
} from "@/lib/executive-quotations";

interface QuotationDashboardProps {
  stats: QuotationDashboardStats;
  rejected: ExecutiveQuotation[];
  deleted: ExecutiveQuotation[];
}

export function QuotationDashboard({ stats, rejected, deleted }: QuotationDashboardProps) {
  return (
    <div className="executive-card overflow-hidden rounded-2xl shadow-lg">
      <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <LayoutDashboard className="h-4 w-4 text-purple-400" />
          Quotation Dashboard
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Rejected by CMO/CEO and deleted by CTO appear here only.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 border-b border-slate-800 p-4 sm:grid-cols-4">
        <DashStat label="Active" value={stats.active} tone="sky" />
        <DashStat label="Pending" value={stats.pendingApproval} tone="amber" />
        <DashStat label="Rejected" value={stats.rejected} tone="red" />
        <DashStat label="Deleted" value={stats.deleted} tone="slate" />
      </div>

      {rejected.length > 0 && (
        <DashboardSection
          title="Rejected quotations"
          icon={AlertTriangle}
          iconClass="text-red-400"
          borderClass="border-red-900/30"
        >
          {rejected.map((item) => (
            <DashboardRow key={item.id} quotation={item}>
              <span className="text-xs text-red-300">
                Rejected by <strong>{item.rejectedBy?.toUpperCase()}</strong>
                {item.rejectedAt && ` · ${formatQuotationTimestamp(item.rejectedAt)}`}
              </span>
              {item.rejectReason && (
                <p className="mt-1 text-xs text-slate-400">{item.rejectReason}</p>
              )}
            </DashboardRow>
          ))}
        </DashboardSection>
      )}

      {deleted.length > 0 && (
        <DashboardSection
          title="Deleted quotations"
          icon={Archive}
          iconClass="text-slate-400"
          borderClass="border-slate-700"
        >
          {deleted.map((item) => (
            <DashboardRow key={item.id} quotation={item}>
              <span className="flex items-center gap-1.5 text-xs text-slate-400">
                <Trash2 className="h-3 w-3" />
                Deleted by <strong className="text-slate-300">CTO</strong>
                {item.deletedAt && ` · ${formatQuotationTimestamp(item.deletedAt)}`}
              </span>
            </DashboardRow>
          ))}
        </DashboardSection>
      )}

      {rejected.length === 0 && deleted.length === 0 && (
        <p className="px-5 py-8 text-center text-xs text-slate-500">
          No rejected or deleted quotations. All clear.
        </p>
      )}
    </div>
  );
}

function DashStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "sky" | "amber" | "red" | "slate";
}) {
  const colors = {
    sky: "border-sky-500/20 bg-sky-500/10 text-sky-300",
    amber: "border-amber-500/20 bg-amber-950/200/10 text-amber-300",
    red: "border-red-500/20 bg-red-950/200/10 text-red-300",
    slate: "border-slate-600 bg-slate-800/80 text-slate-300",
  };
  return (
    <div className={`rounded-xl border px-3 py-3 text-center ${colors[tone]}`}>
      <p className="text-[10px] font-bold uppercase tracking-wide opacity-80">{label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
    </div>
  );
}

function DashboardSection({
  title,
  icon: Icon,
  iconClass,
  borderClass,
  children,
}: {
  title: string;
  icon: typeof AlertTriangle;
  iconClass: string;
  borderClass: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`border-t ${borderClass} px-5 py-4`}>
      <h3 className={`mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide ${iconClass}`}>
        <Icon className="h-3.5 w-3.5" />
        {title}
      </h3>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function DashboardRow({
  quotation,
  children,
}: {
  quotation: ExecutiveQuotation;
  children: React.ReactNode;
}) {
  return (
    <li className="rounded-lg executive-panel-muted px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium text-white">{quotation.projectName}</p>
          <p className="text-[11px] text-slate-500">
            {quotation.quotationNo} · {quotation.clientName} · {formatRupee(quotation.grandTotal)}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${getQuotationStatusColor(quotation)}`}
        >
          {getQuotationStatusLabel(quotation)}
        </span>
      </div>
      <div className="mt-2">{children}</div>
    </li>
  );
}
