"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FolderCheck,
  FolderX,
  PauseCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  NEW_WORKS_SYNC_EVENT,
  LOST_PIPELINE_STAGES,
  FINISHED_PIPELINE_STAGES,
  POSTPONED_PIPELINE_STAGES,
  CMO_FINISH_DUTY_STAGES,
  WON_PIPELINE_STAGES,
  approveWorkStart,
  canConfirmCmoFinish,
  canManageNewWorksPipeline,
  ceoInquirePostponeReason,
  cmoConfirmFinished,
  ctoPermitFinish,
  formatPipelineAmount,
  getAllPipelineRecords,
  getPipelineStageLabel,
  getQuotationNewWorksFolderTitle,
  markWorkPostponed,
  recordCustomerApproved,
  recordCustomerRejected,
  updatePostponedReason,
  type NewWorkPipelineRecord,
  type PipelineStage,
} from "@/lib/executive-quotation-new-works";
import { QUOTATIONS_SYNC_EVENT } from "@/lib/executive-quotations";
import { PipelineWorkDetailPanel } from "@/components/executive/quotations/PipelineWorkDetailPanel";

interface ExecutiveNewWorksFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

const HOME_STAGES: PipelineStage[] = ["awaiting_customer", "awaiting_cto_start"];

type PipelineFolderId = "won" | "postponed" | "cmo_finish" | "finished" | "lost";

const PIPELINE_FOLDERS: {
  id: PipelineFolderId;
  title: string;
  description: string;
  emptyMessage: string;
  borderClass: string;
  hoverClass: string;
  titleClass: string;
  icon: ReactNode;
}[] = [
  {
    id: "won",
    title: "Works we got",
    description: "Ongoing delivery — customer approved; Netzor is actively delivering.",
    emptyMessage: "No ongoing works in the pipeline yet.",
    borderClass: "border-emerald-500/25 hover:border-emerald-500/45",
    hoverClass: "hover:bg-emerald-950/25",
    titleClass: "text-emerald-200",
    icon: <FolderCheck className="h-5 w-5 text-emerald-400" />,
  },
  {
    id: "postponed",
    title: "Postponed work",
    description: "Delivery paused — CTO records reason; CEO can ask for details.",
    emptyMessage: "No postponed works.",
    borderClass: "border-yellow-500/25 hover:border-yellow-500/45",
    hoverClass: "hover:bg-yellow-950/25",
    titleClass: "text-yellow-200",
    icon: <PauseCircle className="h-5 w-5 text-yellow-400" />,
  },
  {
    id: "cmo_finish",
    title: "CMO finish duty",
    description: "CTO permitted finish — CMO confirms delivery complete before closing.",
    emptyMessage: "No works awaiting CMO close.",
    borderClass: "border-purple-500/25 hover:border-purple-500/45",
    hoverClass: "hover:bg-purple-950/25",
    titleClass: "text-purple-200",
    icon: <Clock className="h-5 w-5 text-purple-400" />,
  },
  {
    id: "finished",
    title: "Finished work",
    description: "Completed and delivered — closed after CMO confirmation.",
    emptyMessage: "No finished works yet.",
    borderClass: "border-sky-500/25 hover:border-sky-500/45",
    hoverClass: "hover:bg-sky-950/25",
    titleClass: "text-sky-200",
    icon: <BadgeCheck className="h-5 w-5 text-sky-400" />,
  },
  {
    id: "lost",
    title: "Works we lost",
    description: "Customer rejected the quotation — CTO rejection report on file.",
    emptyMessage: "No lost works recorded.",
    borderClass: "border-red-500/25 hover:border-red-500/45",
    hoverClass: "hover:bg-red-950/25",
    titleClass: "text-red-200",
    icon: <FolderX className="h-5 w-5 text-red-400" />,
  },
];

export function ExecutiveNewWorksFolder({ currentRole, onBack }: ExecutiveNewWorksFolderProps) {
  const isCto = canManageNewWorksPipeline(currentRole);
  const isCmo = canConfirmCmoFinish(currentRole);
  const isCeo = currentRole === "ceo";
  const [records, setRecords] = useState<NewWorkPipelineRecord[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rejectReport, setRejectReport] = useState("");
  const [postponeReason, setPostponeReason] = useState("");
  const [ceoInquiryNote, setCeoInquiryNote] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [openPipelineFolder, setOpenPipelineFolder] = useState<PipelineFolderId | null>(null);

  const refresh = useCallback(() => {
    setRecords(getAllPipelineRecords());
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

  const homeItems = records.filter((record) => HOME_STAGES.includes(record.stage));
  const wonItems = records.filter((record) => WON_PIPELINE_STAGES.includes(record.stage));
  const postponedItems = records.filter((record) => POSTPONED_PIPELINE_STAGES.includes(record.stage));
  const cmoFinishItems = records.filter((record) => CMO_FINISH_DUTY_STAGES.includes(record.stage));
  const finishedItems = records.filter((record) => FINISHED_PIPELINE_STAGES.includes(record.stage));
  const lostItems = records.filter((record) => LOST_PIPELINE_STAGES.includes(record.stage));

  const folderItems: Record<PipelineFolderId, NewWorkPipelineRecord[]> = {
    won: wonItems,
    postponed: postponedItems,
    cmo_finish: cmoFinishItems,
    finished: finishedItems,
    lost: lostItems,
  };

  const activeFolder = openPipelineFolder
    ? PIPELINE_FOLDERS.find((folder) => folder.id === openPipelineFolder)
    : null;

  const runAction = (message: string, action: () => NewWorkPipelineRecord | null) => {
    const result = action();
    if (!result) {
      setStatusMessage("Could not update this work item.");
      return;
    }
    setStatusMessage(message);
    setRejectReport("");
    setPostponeReason("");
    setCeoInquiryNote("");
    refresh();
  };

  const handleHeaderBack = () => {
    if (openPipelineFolder) {
      setOpenPipelineFolder(null);
      setExpandedId(null);
      return;
    }
    onBack();
  };

  const openFolder = (folderId: PipelineFolderId) => {
    setOpenPipelineFolder(folderId);
    setExpandedId(null);
    setStatusMessage(null);
  };

  const folderSubtitle = openPipelineFolder
    ? activeFolder?.description ?? "Delivery pipeline"
    : "CEO, CMO & CTO · View work & quotation details at every stage · CTO manages actions";

  const headerTitle = openPipelineFolder
    ? activeFolder?.title ?? "Delivery pipeline"
    : getQuotationNewWorksFolderTitle();

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <button
            type="button"
            onClick={handleHeaderBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              {openPipelineFolder ? (
                activeFolder?.icon
              ) : (
                <Sparkles className="h-5 w-5 text-teal-400" />
              )}
              {headerTitle}
              {openPipelineFolder && (
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                  {folderItems[openPipelineFolder].length}
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-500">{folderSubtitle}</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-6">
        {statusMessage && (
          <div className="rounded-lg border border-teal-500/30 bg-teal-950/30 px-4 py-3 text-xs text-teal-200">
            {statusMessage}
          </div>
        )}

        {openPipelineFolder && activeFolder ? (
          <WorkSection
            title={activeFolder.title}
            description={activeFolder.description}
            icon={activeFolder.icon}
            items={folderItems[openPipelineFolder]}
            expandedId={expandedId}
            onToggle={(id) => setExpandedId(expandedId === id ? null : id)}
            emptyMessage={activeFolder.emptyMessage}
            renderExpanded={(record) =>
              renderPipelineFolderItem(
                record,
                openPipelineFolder,
                { isCto, isCmo, isCeo, viewerRole: currentRole },
                {
                  postponeReason,
                  onPostponeReasonChange: setPostponeReason,
                  ceoInquiryNote,
                  onCeoInquiryNoteChange: setCeoInquiryNote,
                },
                runAction,
              )
            }
          />
        ) : (
          <>
            <div className="executive-card rounded-2xl border border-teal-500/20 p-4 text-sm text-slate-300">
              <p className="mb-2 text-xs font-semibold text-teal-200">
                CEO, CMO & CTO can open any work below to see full quotation details and PDF.
              </p>
              <ol className="list-decimal space-y-1 pl-4 text-xs">
                <li>CTO shares quotation with customer (Quotations folder).</li>
                <li>
                  Work appears here as <strong className="text-teal-200">Awaiting customer approval</strong>.
                </li>
                <li>
                  CTO records customer approved →{" "}
                  <strong className="text-teal-200">Awaiting CTO work start</strong>.
                </li>
                <li>
                  CTO approves work start → moves to <strong className="text-blue-300">Ongoing</strong>.
                </li>
                <li>
                  CTO can <strong className="text-yellow-300">postpone</strong> (with reason) or{" "}
                  <strong className="text-purple-300">permit finish</strong> → CMO confirms close →{" "}
                  <strong className="text-sky-300">Finished work</strong>.
                </li>
                <li>
                  CEO can ask CTO for the reason when work is in{" "}
                  <strong className="text-yellow-300">Postponed work</strong>.
                </li>
                <li>
                  If customer rejects → CTO files report → shows as{" "}
                  <strong className="text-red-300">Lost</strong> in pipeline.
                </li>
              </ol>
            </div>

            <WorkSection
              title="Awaiting customer & work start"
              description="Shown on every executive home page until CTO confirms work is starting."
              items={homeItems}
              expandedId={expandedId}
              onToggle={(id) => setExpandedId(expandedId === id ? null : id)}
              emptyMessage="No works awaiting customer decision or CTO start approval."
              renderExpanded={(record) => (
                <div className="space-y-4">
                  <PipelineWorkDetailPanel record={record} compact viewerRole={currentRole} />
                  <WorkActions
                    record={record}
                    isCto={isCto}
                    viewerRole={currentRole}
                    rejectReport={rejectReport}
                    onRejectReportChange={setRejectReport}
                    onCustomerApproved={() =>
                      runAction("Customer approval recorded. CTO can now approve work start.", () =>
                        recordCustomerApproved(record.quotationId),
                      )
                    }
                    onCustomerRejected={() =>
                      runAction("Customer rejection recorded. Work moved to Lost in delivery pipeline.", () =>
                        recordCustomerRejected(record.quotationId, rejectReport),
                      )
                    }
                    onWorkStart={() =>
                      runAction("Work start approved. Now ongoing in CTO Delivery Pipeline.", () =>
                        approveWorkStart(record.quotationId),
                      )
                    }
                  />
                </div>
              )}
            />

            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <h2 className="text-sm font-bold text-white">Delivery pipeline</h2>
                <span className="text-xs text-slate-500">
                  Open each folder separately · {wonItems.length} ongoing · {postponedItems.length} postponed ·{" "}
                  {cmoFinishItems.length} CMO duty · {finishedItems.length} finished · {lostItems.length} lost
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-1">
                {PIPELINE_FOLDERS.map((folder) => (
                  <PipelineFolderCard
                    key={folder.id}
                    folder={folder}
                    count={folderItems[folder.id].length}
                    onOpen={() => openFolder(folder.id)}
                  />
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function renderPipelineFolderItem(
  record: NewWorkPipelineRecord,
  folderId: PipelineFolderId,
  roles: {
    isCto: boolean;
    isCmo: boolean;
    isCeo: boolean;
    viewerRole: ExecutiveRoleId;
  },
  drafts: {
    postponeReason: string;
    onPostponeReasonChange: (value: string) => void;
    ceoInquiryNote: string;
    onCeoInquiryNoteChange: (value: string) => void;
  },
  runAction: (message: string, action: () => NewWorkPipelineRecord | null) => void,
) {
  const { isCto, isCmo, isCeo, viewerRole } = roles;

  return (
    <div className="space-y-4">
      <PipelineWorkDetailPanel record={record} compact viewerRole={viewerRole} />

      {record.postponedReason && (
        <div className="rounded-lg border border-yellow-500/30 bg-yellow-950/20 px-4 py-3 text-sm text-yellow-100">
          <p className="text-xs font-bold uppercase tracking-wide text-yellow-300">Postpone reason</p>
          <p className="mt-1 whitespace-pre-wrap">{record.postponedReason}</p>
        </div>
      )}

      {record.ceoPostponeInquiryAt && !record.postponedReason && isCto && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 px-4 py-3 text-sm text-amber-100">
          <p className="font-semibold text-amber-200">CEO requested postpone reason</p>
          {record.ceoPostponeInquiryNote && (
            <p className="mt-1 text-xs text-amber-200/90">{record.ceoPostponeInquiryNote}</p>
          )}
          <p className="mt-1 text-xs text-amber-300/80">Please provide the reason below.</p>
        </div>
      )}

      {folderId === "won" && isCto && record.stage === "ongoing" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                runAction("Finish permitted. Sent to CMO finish duty.", () =>
                  ctoPermitFinish(record.quotationId),
                )
              }
              className="rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-500"
            >
              Permit finish (send to CMO)
            </button>
          </div>
          <div className="space-y-2 rounded-lg border border-yellow-500/30 bg-yellow-950/15 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-yellow-300">Mark postponed</p>
            <textarea
              className="executive-input min-h-[72px] resize-y"
              placeholder="Reason for postponement — required..."
              value={drafts.postponeReason}
              onChange={(e) => drafts.onPostponeReasonChange(e.target.value)}
            />
            <button
              type="button"
              disabled={!drafts.postponeReason.trim()}
              onClick={() =>
                runAction("Marked as postponed. Moved to Postponed work.", () =>
                  markWorkPostponed(record.quotationId, drafts.postponeReason),
                )
              }
              className="rounded-lg border border-yellow-500/40 bg-yellow-950/30 px-3 py-2 text-xs font-semibold text-yellow-200 hover:bg-yellow-950/50 disabled:opacity-50"
            >
              Mark postponed
            </button>
          </div>
        </div>
      )}

      {folderId === "postponed" && (
        <div className="space-y-3">
          {isCeo && (
            <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-950/15 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-amber-300">
                Ask CTO for postpone reason
              </p>
              <textarea
                className="executive-input min-h-[56px] resize-y"
                placeholder="Optional note to CTO..."
                value={drafts.ceoInquiryNote}
                onChange={(e) => drafts.onCeoInquiryNoteChange(e.target.value)}
              />
              <button
                type="button"
                onClick={() =>
                  runAction("Request sent to CTO for postpone reason.", () =>
                    ceoInquirePostponeReason(record.quotationId, drafts.ceoInquiryNote),
                  )
                }
                className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
              >
                Ask CTO about postpone reason
              </button>
            </div>
          )}

          {isCto && (
            <div className="space-y-3">
              <div className="space-y-2 rounded-lg border border-yellow-500/30 bg-yellow-950/15 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-yellow-300">
                  {record.ceoPostponeInquiryAt ? "Reply to CEO — postpone reason" : "Update postpone reason"}
                </p>
                <textarea
                  className="executive-input min-h-[72px] resize-y"
                  placeholder="Explain why this work was postponed..."
                  value={drafts.postponeReason || record.postponedReason || ""}
                  onChange={(e) => drafts.onPostponeReasonChange(e.target.value)}
                />
                <button
                  type="button"
                  disabled={!(drafts.postponeReason || record.postponedReason || "").trim()}
                  onClick={() =>
                    runAction("Postpone reason saved.", () =>
                      updatePostponedReason(
                        record.quotationId,
                        drafts.postponeReason || record.postponedReason || "",
                      ),
                    )
                  }
                  className="rounded-lg border border-yellow-500/40 bg-yellow-950/30 px-3 py-2 text-xs font-semibold text-yellow-200 hover:bg-yellow-950/50 disabled:opacity-50"
                >
                  Save postpone reason
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  runAction("Finish permitted. Sent to CMO finish duty.", () =>
                    ctoPermitFinish(record.quotationId),
                  )
                }
                className="rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-500"
              >
                Permit finish (send to CMO)
              </button>
            </div>
          )}
        </div>
      )}

      {folderId === "cmo_finish" && isCmo && record.stage === "awaiting_cmo_finish" && (
        <div className="space-y-2 rounded-lg border border-purple-500/30 bg-purple-950/20 p-3">
          <p className="text-xs text-purple-200">
            CTO permitted finish for this project. Confirm delivery is complete to move it to Finished
            work.
          </p>
          <button
            type="button"
            onClick={() =>
              runAction("CMO confirmed finish. Moved to Finished work.", () =>
                cmoConfirmFinished(record.quotationId),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Confirm finished & close
          </button>
        </div>
      )}

      {folderId === "cmo_finish" && !isCmo && (
        <p className="rounded-lg border border-slate-700 bg-slate-900/50 px-3 py-2.5 text-xs text-slate-400">
          Waiting for CMO to confirm completion and close this work.
        </p>
      )}
    </div>
  );
}

function PipelineFolderCard({
  folder,
  count,
  onOpen,
}: {
  folder: (typeof PIPELINE_FOLDERS)[number];
  count: number;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group flex w-full items-center gap-4 rounded-2xl border p-5 text-left shadow-lg transition ${folder.borderClass} ${folder.hoverClass}`}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60">
        {folder.icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className={`text-sm font-bold ${folder.titleClass}`}>{folder.title}</h3>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300">
            {count}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">{folder.description}</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-300" />
    </button>
  );
}

function WorkSection({
  title,
  description,
  icon,
  items,
  expandedId,
  onToggle,
  emptyMessage,
  renderExpanded,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  items: NewWorkPipelineRecord[];
  expandedId: string | null;
  onToggle: (id: string) => void;
  emptyMessage: string;
  renderExpanded: (record: NewWorkPipelineRecord) => ReactNode;
}) {
  return (
    <div className="executive-card overflow-hidden rounded-2xl shadow-lg">
      <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          {icon}
          {title}
          <span className="ml-auto rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-400">
            {items.length}
          </span>
        </h2>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      {items.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-slate-800">
          {items.map((record) => {
            const open = expandedId === record.id;
            return (
              <li key={record.id}>
                <button
                  type="button"
                  onClick={() => onToggle(record.id)}
                  className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-slate-900/70"
                >
                  {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-teal-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{record.projectName}</p>
                    <p className="text-[11px] text-slate-500">
                      {record.quotationNo} · {record.clientName} · {formatPipelineAmount(record.grandTotal)}
                    </p>
                    <p className="text-[10px] text-sky-400/90">Tap to view work & quotation →</p>
                  </div>
                  <StageBadge stage={record.stage} />
                </button>
                {open && (
                  <div className="space-y-4 border-t border-slate-800 bg-slate-950/40 px-5 py-5">
                    {renderExpanded(record)}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function WorkActions({
  record,
  isCto,
  viewerRole,
  rejectReport,
  onRejectReportChange,
  onCustomerApproved,
  onCustomerRejected,
  onWorkStart,
}: {
  record: NewWorkPipelineRecord;
  isCto: boolean;
  viewerRole: ExecutiveRoleId;
  rejectReport: string;
  onRejectReportChange: (value: string) => void;
  onCustomerApproved: () => void;
  onCustomerRejected: () => void;
  onWorkStart: () => void;
}) {
  if (!isCto) {
    return (
      <div className="rounded-lg border border-slate-700 bg-slate-900/50 px-3 py-2.5 text-xs text-slate-400">
        <strong className="text-slate-300">{viewerRole.toUpperCase()} view-only.</strong> Full work
        and quotation details are shown above. CTO records customer decisions and approves work
        start.
      </div>
    );
  }

  if (record.stage === "awaiting_customer") {
    return (
      <div className="space-y-3">
        <p className="text-xs text-slate-400">
          Quotation shared with customer. Record their decision below.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCustomerApproved}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Customer approved quotation
          </button>
        </div>
        <div className="space-y-2 rounded-lg border border-red-500/25 bg-red-950/15 p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-red-300">
            Customer rejected quotation
          </p>
          <textarea
            className="executive-input min-h-[72px] resize-y"
            placeholder="CTO report — reason, feedback, next steps..."
            value={rejectReport}
            onChange={(e) => onRejectReportChange(e.target.value)}
          />
          <button
            type="button"
            onClick={onCustomerRejected}
            disabled={!rejectReport.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Submit rejection report (Lost)
          </button>
        </div>
      </div>
    );
  }

  if (record.stage === "awaiting_cto_start") {
    return (
      <div className="space-y-3">
        <p className="text-xs text-emerald-300">
          Customer approved this quotation. CTO confirms that Netzor is starting work.
        </p>
        <button
          type="button"
          onClick={onWorkStart}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Approve work start (Ongoing)
        </button>
      </div>
    );
  }

  return null;
}

function StageBadge({ stage }: { stage: PipelineStage }) {
  const colors: Record<PipelineStage, string> = {
    awaiting_customer: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    awaiting_cto_start: "border-teal-500/30 bg-teal-500/10 text-teal-300",
    ongoing: "border-blue-500/30 bg-blue-500/10 text-blue-300",
    awaiting_cmo_finish: "border-purple-500/30 bg-purple-500/10 text-purple-300",
    completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    postponed: "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
    lost: "border-red-500/30 bg-red-500/10 text-red-300",
  };

  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${colors[stage]}`}>
      {getPipelineStageLabel(stage)}
    </span>
  );
}
