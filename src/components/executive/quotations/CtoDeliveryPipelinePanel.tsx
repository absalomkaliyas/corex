"use client";

import { useCallback, useEffect, useState } from "react";
import {
  NEW_WORKS_SYNC_EVENT,
  getCmoFinishDutyRecords,
  getDeliveryPipelineSegments,
  getDeliveryPipelineStats,
  getFinishedPipelineRecords,
  getLostPipelineRecords,
  getPipelineRecordsByStage,
  getPostponedPipelineRecords,
  getWonPipelineRecords,
  type DeliveryPipelineSegment,
  type NewWorkPipelineRecord,
} from "@/lib/executive-quotation-new-works";
import { QUOTATIONS_SYNC_EVENT } from "@/lib/executive-quotations";
import { BadgeCheck, Clock, FolderCheck, FolderX, PauseCircle } from "lucide-react";
import {
  PipelineWorkDetailModal,
  PipelineWorkListModal,
} from "@/components/executive/quotations/PipelineWorkModals";

interface CtoDeliveryPipelinePanelProps {
  onOpenDetail: (title: string, content: string) => void;
}

export function CtoDeliveryPipelinePanel({ onOpenDetail }: CtoDeliveryPipelinePanelProps) {
  const [segments, setSegments] = useState<DeliveryPipelineSegment[]>(() =>
    getDeliveryPipelineSegments(),
  );
  const [stats, setStats] = useState(() => getDeliveryPipelineStats());
  const [listModal, setListModal] = useState<{
    title: string;
    items: NewWorkPipelineRecord[];
  } | null>(null);
  const [detailRecord, setDetailRecord] = useState<NewWorkPipelineRecord | null>(null);

  const refresh = useCallback(() => {
    setSegments(getDeliveryPipelineSegments());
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

  const handleSegmentClick = (segment: DeliveryPipelineSegment) => {
    const items = getPipelineRecordsByStage(segment.stage);
    if (items.length === 0) {
      onOpenDetail(segment.label, segment.detail);
      return;
    }

    setDetailRecord(null);
    setListModal({
      title: `${segment.label} — ${items.length} project${items.length !== 1 ? "s" : ""}`,
      items,
    });
  };

  const closeAllModals = () => {
    setListModal(null);
    setDetailRecord(null);
  };

  const handleFolderClick = (folder: "won" | "postponed" | "cmo_finish" | "finished" | "lost") => {
    const items =
      folder === "won"
        ? getWonPipelineRecords()
        : folder === "postponed"
          ? getPostponedPipelineRecords()
          : folder === "cmo_finish"
            ? getCmoFinishDutyRecords()
            : folder === "finished"
              ? getFinishedPipelineRecords()
              : getLostPipelineRecords();

    const meta: Record<typeof folder, { title: string; empty: string; list: string }> = {
      won: {
        title: "Works we got",
        empty: "No ongoing works yet.",
        list: "Works we got",
      },
      postponed: {
        title: "Postponed work",
        empty: "No postponed works yet.",
        list: "Postponed work",
      },
      cmo_finish: {
        title: "CMO finish duty",
        empty: "No works awaiting CMO close.",
        list: "CMO finish duty",
      },
      finished: {
        title: "Finished work",
        empty: "No finished works yet.",
        list: "Finished work",
      },
      lost: {
        title: "Works we lost",
        empty: "No lost works recorded yet.",
        list: "Works we lost",
      },
    };

    const { title, empty, list } = meta[folder];

    if (items.length === 0) {
      onOpenDetail(title, empty);
      return;
    }

    setDetailRecord(null);
    setListModal({
      title: `${list} — ${items.length} project${items.length !== 1 ? "s" : ""}`,
      items,
    });
  };

  const displayWidth =
    stats.total > 0
      ? segments
      : segments.map((segment) => ({ ...segment, width: "20%" }));

  return (
    <>
      <div className="executive-card rounded-2xl p-6 shadow-lg">
        <h2 className="mb-4 text-lg font-semibold text-sky-400">CTO Delivery Pipeline</h2>
        <div className="flex flex-col gap-3">
          <div className="flex h-10 w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60 shadow-inner">
            {displayWidth.map((seg) => (
              <button
                key={seg.label}
                type="button"
                className={`chart-bar flex h-full min-w-[2rem] items-center justify-center text-xs font-bold transition hover:brightness-110 ${seg.color} ${seg.text}`}
                style={{ width: seg.width }}
                onClick={() => handleSegmentClick(seg)}
                title={seg.detail}
              >
                {stats.total > 0 ? seg.count : ""}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
            <LegendDot color="bg-emerald-500" label={`Completed (${stats.completed})`} />
            <LegendDot color="bg-indigo-500" label={`CMO close (${stats.awaitingCmoFinish})`} />
            <LegendDot color="bg-blue-500" label={`Ongoing (${stats.ongoing})`} />
            <LegendDot color="bg-yellow-500" label={`Postponed (${stats.postponed})`} />
            <LegendDot color="bg-red-500" label={`Lost (${stats.lost})`} />
          </div>
          {(stats.awaitingCustomer > 0 || stats.awaitingCtoStart > 0) && (
            <p className="text-[11px] text-slate-500">
              New Works: {stats.awaitingCustomer} awaiting customer · {stats.awaitingCtoStart} awaiting
              CTO start
            </p>
          )}
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => handleFolderClick("won")}
              className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-3 py-3 text-left transition hover:bg-emerald-950/35"
            >
              <FolderCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-200">Works we got</p>
                <p className="text-[10px] text-slate-500">{stats.ongoing} · ongoing</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleFolderClick("postponed")}
              className="flex items-center gap-2 rounded-xl border border-yellow-500/30 bg-yellow-950/20 px-3 py-3 text-left transition hover:bg-yellow-950/35"
            >
              <PauseCircle className="h-4 w-4 shrink-0 text-yellow-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-yellow-200">Postponed work</p>
                <p className="text-[10px] text-slate-500">{stats.postponed} · paused</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleFolderClick("cmo_finish")}
              className="flex items-center gap-2 rounded-xl border border-purple-500/30 bg-purple-950/20 px-3 py-3 text-left transition hover:bg-purple-950/35"
            >
              <Clock className="h-4 w-4 shrink-0 text-purple-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-purple-200">CMO finish duty</p>
                <p className="text-[10px] text-slate-500">{stats.awaitingCmoFinish} · awaiting close</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleFolderClick("finished")}
              className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-950/20 px-3 py-3 text-left transition hover:bg-sky-950/35"
            >
              <BadgeCheck className="h-4 w-4 shrink-0 text-sky-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-sky-200">Finished work</p>
                <p className="text-[10px] text-slate-500">{stats.completed} · CMO closed</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => handleFolderClick("lost")}
              className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/20 px-3 py-3 text-left transition hover:bg-red-950/35 sm:col-span-2 lg:col-span-1"
            >
              <FolderX className="h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-200">Works we lost</p>
                <p className="text-[10px] text-slate-500">{stats.lost} · customer rejected</p>
              </div>
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            onOpenDetail(
              "Pipeline summary",
              [
                `Completed: ${stats.completed}`,
                `Awaiting CMO close: ${stats.awaitingCmoFinish}`,
                `Ongoing: ${stats.ongoing}`,
                `Postponed: ${stats.postponed}`,
                `Lost: ${stats.lost}`,
                "",
                "CTO permits finish → CMO confirms → Finished work.",
                "CEO can ask CTO for postpone reasons in Postponed work folder.",
              ].join("\n"),
            )
          }
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 py-3 text-sm font-medium text-sky-400 transition hover:bg-slate-800"
        >
          Request Detailed Report
        </button>
      </div>

      {listModal && !detailRecord && (
        <PipelineWorkListModal
          title={listModal.title}
          items={listModal.items}
          onSelect={(record) => setDetailRecord(record)}
          onClose={closeAllModals}
        />
      )}

      {detailRecord && (
        <PipelineWorkDetailModal
          record={detailRecord}
          onBack={listModal ? () => setDetailRecord(null) : undefined}
          onClose={closeAllModals}
        />
      )}
    </>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`h-3 w-3 rounded-full ${color}`} />
      {label}
    </div>
  );
}
