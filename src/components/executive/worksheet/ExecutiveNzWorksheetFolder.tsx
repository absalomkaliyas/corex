"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  FolderOpen,
  Save,
  Trash2,
} from "lucide-react";
import { NzMySheetEditor } from "@/components/executive/worksheet/NzMySheetEditor";
import { OrgDataLockBanner } from "@/components/executive/OrgDataLockBanner";
import {
  createWorksheetItem,
  deleteWorksheetItem,
  getWorksheetDashboardStats,
  getWorksheetItemById,
  loadMySheetHtml,
  loadWorksheetItems,
  NZ_WORKSHEET_SYNC_EVENT,
  saveMySheetHtml,
  saveWorksheetItemToArchive,
  updateWorksheetItem,
  type NzWorksheetItem,
  type NzWorksheetOwnerId,
} from "@/lib/executive-nz-worksheet";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

type WorksheetTab = "my_sheet" | "works" | "dashboard" | "saved";

interface ExecutiveNzWorksheetFolderProps {
  ownerId: NzWorksheetOwnerId;
  ownerLabel: string;
  onBack: () => void;
}

export function ExecutiveNzWorksheetFolder({ ownerId, ownerLabel, onBack }: ExecutiveNzWorksheetFolderProps) {
  const { organization } = useActiveCeoOrganization();
  const [activeTab, setActiveTab] = useState<WorksheetTab>("my_sheet");
  const [mySheetHtml, setMySheetHtml] = useState("");
  const [works, setWorks] = useState<NzWorksheetItem[]>([]);
  const [saved, setSaved] = useState<NzWorksheetItem[]>([]);
  const [stats, setStats] = useState(() => getWorksheetDashboardStats(ownerId));
  const [editingWorkId, setEditingWorkId] = useState<string | null>(null);
  const [editHtml, setEditHtml] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setMySheetHtml(loadMySheetHtml(ownerId));
    setWorks(loadWorksheetItems(ownerId, "in_progress"));
    setSaved(loadWorksheetItems(ownerId, "saved"));
    setStats(getWorksheetDashboardStats(ownerId));
  }, [ownerId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(NZ_WORKSHEET_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(NZ_WORKSHEET_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const flash = (message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleMySheetChange = (html: string) => {
    setMySheetHtml(html);
    saveMySheetHtml(ownerId, html);
  };

  const saveMySheetToWorks = () => {
    const title = prompt("Work title:", "My Sheet work")?.trim() || "My Sheet work";
    const item = createWorksheetItem(ownerId, title, mySheetHtml, "in_progress");
    if (!item) return;
    flash(`"${item.title}" added to Works.`);
    refresh();
    setActiveTab("works");
  };

  const openWorkEditor = (item: NzWorksheetItem) => {
    setEditingWorkId(item.id);
    setEditHtml(item.contentHtml);
    setEditTitle(item.title);
  };

  const saveWorkEditor = () => {
    if (!editingWorkId) return;
    updateWorksheetItem(editingWorkId, { title: editTitle, contentHtml: editHtml });
    flash("Work updated.");
    setEditingWorkId(null);
    refresh();
  };

  const archiveWork = (id: string) => {
    const item = saveWorksheetItemToArchive(id);
    if (item) flash(`"${item.title}" saved to archive.`);
    refresh();
    if (editingWorkId === id) setEditingWorkId(null);
  };

  const removeWork = (id: string) => {
    if (!window.confirm("Delete this work permanently?")) return;
    deleteWorksheetItem(id);
    flash("Work deleted.");
    refresh();
    if (editingWorkId === id) setEditingWorkId(null);
  };

  const createBlankWork = () => {
    const title = prompt("New work title:", "Untitled work")?.trim() || "Untitled work";
    const item = createWorksheetItem(ownerId, title, "", "in_progress");
    if (item) {
      openWorkEditor(item);
      setActiveTab("works");
    }
  };

  if (editingWorkId) {
    const item = getWorksheetItemById(editingWorkId);
    return (
      <div className="min-h-screen bg-[#020617] text-slate-50">
        <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setEditingWorkId(null)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Works
            </button>
            <input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="executive-input max-w-xs font-semibold"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={saveWorkEditor} className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white">
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
              {item?.status === "in_progress" && (
                <button type="button" onClick={() => archiveWork(editingWorkId)} className="rounded-lg border border-emerald-600/40 px-3 py-2 text-xs font-semibold text-emerald-300">
                  Save to archive
                </button>
              )}
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4">
          <NzMySheetEditor
            key={editingWorkId}
            sheetKey={editingWorkId}
            initialHtml={editHtml}
            onChange={setEditHtml}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-white">
                <FileSpreadsheet className="h-5 w-5 text-teal-400" />
                Nz-Worksheet
              </h1>
              <p className="text-xs text-slate-500">
                {ownerLabel} · {organization?.organizationName ?? "Organization"} · company-locked workspace
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 p-6">
        <OrgDataLockBanner />

        {statusMessage && (
          <p className="rounded-lg border border-teal-500/30 bg-teal-950/25 px-4 py-2 text-sm text-teal-200">
            {statusMessage}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <TabBtn active={activeTab === "my_sheet"} onClick={() => setActiveTab("my_sheet")} icon={FileSpreadsheet} label="My Sheet" />
          <TabBtn active={activeTab === "works"} onClick={() => setActiveTab("works")} icon={ClipboardList} label="Works" count={works.length} />
          <TabBtn active={activeTab === "dashboard"} onClick={() => setActiveTab("dashboard")} icon={BarChart3} label="Dashboard" />
          <TabBtn active={activeTab === "saved"} onClick={() => setActiveTab("saved")} icon={FolderOpen} label="Saved work" count={saved.length} />
        </div>

        {activeTab === "my_sheet" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">
                Personal paper for {ownerLabel} — auto-saves to this company only.
              </p>
              <button
                type="button"
                onClick={saveMySheetToWorks}
                className="inline-flex items-center gap-2 rounded-lg border border-teal-500/40 bg-teal-950/40 px-4 py-2 text-xs font-semibold text-teal-200"
              >
                <ClipboardList className="h-4 w-4" />
                Copy to Works
              </button>
            </div>
            <NzMySheetEditor
              key={`my-${ownerId}`}
              sheetKey={`my-${ownerId}`}
              initialHtml={mySheetHtml}
              onChange={handleMySheetChange}
            />
          </div>
        )}

        {activeTab === "works" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">Work in progress — open, edit, then save to archive.</p>
              <button type="button" onClick={createBlankWork} className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white">
                + New work
              </button>
            </div>
            {works.length === 0 ? (
              <EmptyPanel message="No works yet. Copy from My Sheet or create new work." />
            ) : (
              <ul className="space-y-3">
                {works.map((item) => (
                  <WorkRow key={item.id} item={item} onOpen={() => openWorkEditor(item)} onArchive={() => archiveWork(item.id)} onDelete={() => removeWork(item.id)} />
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === "dashboard" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="My Sheet" value={stats.mySheetHasContent ? "Active" : "Empty"} />
            <StatCard label="Works in progress" value={String(stats.inProgress)} />
            <StatCard label="Saved work" value={String(stats.saved)} />
            <StatCard label="Total items" value={String(stats.total)} />
          </div>
        )}

        {activeTab === "saved" && (
          <div className="space-y-4">
            <p className="text-sm text-slate-400">All work saved to archive for this company and workspace.</p>
            {saved.length === 0 ? (
              <EmptyPanel message="No saved work yet. Save from Works when finished." />
            ) : (
              <ul className="space-y-3">
                {saved.map((item) => (
                  <WorkRow key={item.id} item={item} onOpen={() => openWorkEditor(item)} onDelete={() => removeWork(item.id)} saved />
                ))}
              </ul>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon: Icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof FileSpreadsheet;
  label: string;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
        active ? "border-teal-500/40 bg-teal-950/30 text-teal-200" : "border-slate-700 text-slate-400"
      }`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
      {count !== undefined && <span className="rounded bg-slate-950/60 px-1.5 py-0.5 text-[10px]">{count}</span>}
    </button>
  );
}

function WorkRow({
  item,
  onOpen,
  onArchive,
  onDelete,
  saved,
}: {
  item: NzWorksheetItem;
  onOpen: () => void;
  onArchive?: () => void;
  onDelete: () => void;
  saved?: boolean;
}) {
  return (
    <li className="executive-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 p-4">
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="font-semibold text-white">{item.title}</p>
        <p className="mt-1 text-xs text-slate-500">Updated {new Date(item.updatedAt).toLocaleString()}</p>
      </button>
      <div className="flex gap-2">
        {!saved && onArchive && (
          <button type="button" onClick={onArchive} className="rounded-lg border border-emerald-600/40 px-2.5 py-1.5 text-xs text-emerald-300">
            Save
          </button>
        )}
        <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 px-2.5 py-1.5 text-xs text-red-300">
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>
    </li>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="executive-card rounded-xl border border-slate-800 p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
    </div>
  );
}

function EmptyPanel({ message }: { message: string }) {
  return (
    <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-12 text-center text-sm text-slate-400">
      {message}
    </div>
  );
}
