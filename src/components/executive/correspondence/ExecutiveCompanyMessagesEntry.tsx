"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight, MessagesSquare } from "lucide-react";
import { getCompanyMessageCount, MESSENGER_SYNC_EVENT } from "@/lib/executive-messenger";

interface ExecutiveCompanyMessagesEntryProps {
  onOpen: () => void;
  className?: string;
}

export function ExecutiveCompanyMessagesEntry({
  onOpen,
  className = "",
}: ExecutiveCompanyMessagesEntryProps) {
  const [count, setCount] = useState(() => getCompanyMessageCount());

  const refresh = useCallback(() => {
    setCount(getCompanyMessageCount());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(MESSENGER_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(MESSENGER_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group w-full rounded-2xl p-6 text-left shadow-lg transition hover:border-indigo-500/40 hover:bg-slate-900/80 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-100">
            <MessagesSquare className="h-5 w-5 text-indigo-400" />
            Company Messages
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Archived executive chat after 30 days · delete anytime or reload back to chat
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatChip label="Archived" value={String(count)} highlight={count > 0} />
            <StatChip label="Auto purge" value="1 year" />
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-indigo-300 transition group-hover:border-indigo-500/50 group-hover:bg-indigo-600/20">
          Open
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
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <span
      className={`rounded-lg border px-2.5 py-1 text-[11px] ${
        highlight
          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-200"
          : "border-slate-700 bg-slate-900/80 text-slate-400"
      }`}
    >
      {label} <strong className={highlight ? "text-indigo-100" : "text-white"}>{value}</strong>
    </span>
  );
}
