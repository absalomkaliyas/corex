"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  FolderCode,
  Pencil,
  Plus,
  Recycle,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  CODE_LANGUAGES,
  CODE_VAULT_SYNC_EVENT,
  copySnippetToClipboard,
  createSnippet,
  formatCodeVaultTimestamp,
  getProjectNamesForRole,
  groupSnippetsByProject,
  loadRecycleBinForRole,
  loadSnippetsForRole,
  moveSnippetToRecycleBin,
  permanentlyDeleteSnippet,
  restoreSnippet,
  updateSnippet,
  type CodeVaultSnippet,
} from "@/lib/executive-code-vault";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";

interface ExecutiveCodeVaultFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

type SnippetFormState = {
  projectName: string;
  title: string;
  language: string;
  customLanguage: string;
  code: string;
  notes: string;
};

const EMPTY_FORM: SnippetFormState = {
  projectName: "",
  title: "",
  language: "TypeScript",
  customLanguage: "",
  code: "",
  notes: "",
};

export function ExecutiveCodeVaultFolder({ currentRole, onBack }: ExecutiveCodeVaultFolderProps) {
  const [activeTab, setActiveTab] = useState<"vault" | "recycle">("vault");
  const [snippets, setSnippets] = useState<CodeVaultSnippet[]>([]);
  const [recycleBin, setRecycleBin] = useState<CodeVaultSnippet[]>([]);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [expandedSnippetId, setExpandedSnippetId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SnippetFormState>(EMPTY_FORM);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [filterProject, setFilterProject] = useState<string>("all");

  const { profiles } = useExecutiveProfiles();
  const profile = profiles[currentRole];

  const refresh = useCallback(() => {
    setSnippets(loadSnippetsForRole(currentRole));
    setRecycleBin(loadRecycleBinForRole(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(CODE_VAULT_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(CODE_VAULT_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const projectGroups = useMemo(() => {
    const filtered =
      filterProject === "all"
        ? snippets
        : snippets.filter((s) => (s.projectName.trim() || "Untitled project") === filterProject);
    return groupSnippetsByProject(filtered);
  }, [snippets, filterProject]);

  const existingProjects = useMemo(() => getProjectNamesForRole(currentRole), [snippets, currentRole]);

  const resolvedLanguage = (state: SnippetFormState) =>
    state.language === "Other" ? state.customLanguage.trim() || "Other" : state.language;

  const openCreateForm = (projectName = "") => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, projectName });
    setShowForm(true);
  };

  const openEditForm = (snippet: CodeVaultSnippet) => {
    const isKnownLanguage = CODE_LANGUAGES.includes(snippet.language as (typeof CODE_LANGUAGES)[number]);
    setEditingId(snippet.id);
    setForm({
      projectName: snippet.projectName,
      title: snippet.title,
      language: isKnownLanguage ? snippet.language : "Other",
      customLanguage: isKnownLanguage ? "" : snippet.language,
      code: snippet.code,
      notes: snippet.notes ?? "",
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      projectName: form.projectName,
      title: form.title,
      language: resolvedLanguage(form),
      code: form.code,
      notes: form.notes,
    };

    const result = editingId
      ? updateSnippet(editingId, currentRole, payload)
      : createSnippet(currentRole, payload);

    if (!result) return;

    refresh();
    setExpandedProjects((prev) => new Set(prev).add(result.projectName));
    setExpandedSnippetId(result.id);
    closeForm();
  };

  const handleDelete = (snippet: CodeVaultSnippet) => {
    if (
      !window.confirm(
        `Move "${snippet.title}" to recycle bin? You can restore or permanently delete it from there.`,
      )
    ) {
      return;
    }
    moveSnippetToRecycleBin(snippet.id, currentRole);
    refresh();
    if (expandedSnippetId === snippet.id) setExpandedSnippetId(null);
    if (editingId === snippet.id) closeForm();
  };

  const handleRestore = (snippet: CodeVaultSnippet) => {
    const restored = restoreSnippet(snippet.id, currentRole);
    if (restored === "expired") {
      window.alert("Restore period ended. Admin can restore within 30 days of deletion only.");
      return;
    }
    if (!restored) return;
    refresh();
    setActiveTab("vault");
    setExpandedProjects((prev) => new Set(prev).add(restored.projectName));
    setExpandedSnippetId(restored.id);
    setCopyNotice(`Restored "${restored.title}" to ${restored.projectName}.`);
    setTimeout(() => setCopyNotice(null), 3000);
  };

  const handlePermanentDelete = (snippet: CodeVaultSnippet) => {
    if (
      !window.confirm(
        `Permanently delete "${snippet.title}"? This cannot be undone.`,
      )
    ) {
      return;
    }
    permanentlyDeleteSnippet(snippet.id, currentRole);
    refresh();
    if (expandedSnippetId === snippet.id) setExpandedSnippetId(null);
  };

  const handleCopy = async (snippet: CodeVaultSnippet) => {
    const ok = await copySnippetToClipboard(snippet);
    setCopyNotice(ok ? `Copied "${snippet.title}" to clipboard.` : "Could not copy. Select and copy manually.");
    setTimeout(() => setCopyNotice(null), 3000);
  };

  const toggleProject = (name: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <Code2 className="h-5 w-5 text-indigo-400" />
              Work Code Vault
            </h1>
            <p className="text-xs text-slate-500">
              {profile.label} · Save programming work by project name · Copy anytime
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateForm()}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Plus className="h-3.5 w-3.5" />
            New snippet
          </button>
        </div>
        <div className="mx-auto mt-3 flex max-w-4xl gap-2 px-6">
          <TabButton active={activeTab === "vault"} onClick={() => setActiveTab("vault")} label="Code vault" count={snippets.length} />
          <TabButton
            active={activeTab === "recycle"}
            onClick={() => setActiveTab("recycle")}
            label="Recycle bin"
            count={recycleBin.length}
            icon={Recycle}
          />
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-6">
        {copyNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/200/10 px-4 py-2 text-sm text-emerald-200">
            <Check className="h-4 w-4 shrink-0" />
            {copyNotice}
          </div>
        )}

        {activeTab === "recycle" ? (
          <RecycleBinPanel
            items={recycleBin}
            profileLabel={profile.label}
            expandedSnippetId={expandedSnippetId}
            onToggleExpand={(id) => setExpandedSnippetId(expandedSnippetId === id ? null : id)}
            onRestore={handleRestore}
            onPermanentDelete={handlePermanentDelete}
            onCopy={handleCopy}
          />
        ) : (
          <>
        {existingProjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Filter project:</span>
            <FilterChip active={filterProject === "all"} onClick={() => setFilterProject("all")} label="All" />
            {existingProjects.map((name) => (
              <FilterChip
                key={name}
                active={filterProject === name}
                onClick={() => setFilterProject(name)}
                label={name}
              />
            ))}
          </div>
        )}

        {showForm && (
          <form onSubmit={handleSubmit} className="executive-card space-y-4 rounded-2xl border border-indigo-500/20 p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-indigo-200">
                {editingId ? "Edit snippet" : "Save new code snippet"}
              </h2>
              <button type="button" onClick={closeForm} className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Project name" required>
                <input
                  list="code-vault-projects"
                  value={form.projectName}
                  onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  placeholder="e.g. NETZOR Cloud Portal"
                  className={inputClass}
                  required
                />
                <datalist id="code-vault-projects">
                  {existingProjects.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </Field>
              <Field label="Snippet title" required>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. API auth middleware"
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Language" required>
                <select
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                  className={inputClass}
                >
                  {CODE_LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </Field>
              {form.language === "Other" && (
                <Field label="Custom language">
                  <input
                    value={form.customLanguage}
                    onChange={(e) => setForm({ ...form, customLanguage: e.target.value })}
                    placeholder="e.g. Solidity, R, Lua"
                    className={inputClass}
                  />
                </Field>
              )}
            </div>

            <Field label="Code" required>
              <textarea
                rows={12}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Paste or write your code here..."
                className={`${inputClass} font-mono text-xs leading-relaxed`}
                required
                spellCheck={false}
              />
            </Field>

            <Field label="Notes (optional)">
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="What this snippet is for..."
                className={inputClass}
              />
            </Field>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <Save className="h-4 w-4" />
                {editingId ? "Update snippet" : "Save snippet"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {projectGroups.length === 0 ? (
          <div className="executive-card rounded-2xl p-12 text-center shadow-lg">
            <FolderCode className="mx-auto h-10 w-10 text-slate-600" />
            <p className="mt-4 text-sm text-slate-400">No code saved yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Create a project name and save snippets in any programming language. Only your {profile.label} vault is shown here.
            </p>
            <button
              type="button"
              onClick={() => openCreateForm()}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              Save first snippet
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {projectGroups.map((group) => {
              const open = expandedProjects.has(group.projectName) || filterProject !== "all";
              return (
                <div key={group.projectName} className="executive-card overflow-hidden rounded-2xl shadow-lg">
                  <div className="flex items-center gap-3 border-b border-slate-800 bg-slate-950/60 px-5 py-4">
                    <button
                      type="button"
                      onClick={() => toggleProject(group.projectName)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left transition hover:opacity-90"
                    >
                      {open ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-indigo-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-bold text-white">{group.projectName}</h2>
                        <p className="text-xs text-slate-500">
                          {group.snippets.length} snippet{group.snippets.length !== 1 ? "s" : ""} · {profile.label}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCreateForm(group.projectName)}
                      className="flex shrink-0 items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-950/40 px-2.5 py-1.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-950/60"
                    >
                      <Plus className="h-3 w-3" />
                      Add
                    </button>
                  </div>

                  {open && (
                    <ul className="divide-y divide-slate-800">
                      {group.snippets.map((snippet) => {
                        const snippetOpen = expandedSnippetId === snippet.id;
                        return (
                          <li key={snippet.id}>
                            <div className="flex items-start gap-3 px-5 py-4">
                              <button
                                type="button"
                                onClick={() => setExpandedSnippetId(snippetOpen ? null : snippet.id)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-slate-100">{snippet.title}</span>
                                  <span className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                                    {snippet.language}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">
                                  Updated {formatCodeVaultTimestamp(snippet.updatedAt)}
                                  {snippet.notes && ` · ${snippet.notes}`}
                                </p>
                              </button>
                              <div className="flex shrink-0 gap-1">
                                <IconButton
                                  icon={Copy}
                                  title="Copy code"
                                  onClick={() => handleCopy(snippet)}
                                  className="hover:text-emerald-400"
                                />
                                <IconButton
                                  icon={Pencil}
                                  title="Edit"
                                  onClick={() => openEditForm(snippet)}
                                  className="hover:text-indigo-300"
                                />
                                <IconButton
                                  icon={Trash2}
                                  title="Move to recycle bin"
                                  onClick={() => handleDelete(snippet)}
                                  className="hover:text-red-400"
                                />
                              </div>
                            </div>

                            {snippetOpen && (
                              <div className="border-t border-slate-800 bg-slate-950/50 px-5 py-4">
                                <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-300">
                                  <code>{snippet.code}</code>
                                </pre>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(snippet)}
                                  className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-950/50"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy code
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
          </>
        )}
      </main>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {required && <span className="text-red-400"> *</span>}
      </label>
      {children}
    </div>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
        active
          ? "border-indigo-500/40 bg-indigo-600/20 text-indigo-200"
          : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200"
      }`}
    >
      {label}
    </button>
  );
}

function IconButton({
  icon: Icon,
  title,
  onClick,
  className = "",
}: {
  icon: typeof Copy;
  title: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`rounded p-1.5 text-slate-500 transition hover:bg-slate-800 ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function TabButton({
  label,
  count,
  active,
  onClick,
  icon: Icon,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  icon?: typeof Recycle;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
        active
          ? "border-indigo-500/40 bg-indigo-600/20 text-indigo-200"
          : "border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200"
      }`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {label}
      {count > 0 && (
        <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? "bg-indigo-500/30" : "bg-slate-800"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

function RecycleBinPanel({
  items,
  profileLabel,
  expandedSnippetId,
  onToggleExpand,
  onRestore,
  onPermanentDelete,
  onCopy,
}: {
  items: CodeVaultSnippet[];
  profileLabel: string;
  expandedSnippetId: string | null;
  onToggleExpand: (id: string) => void;
  onRestore: (snippet: CodeVaultSnippet) => void;
  onPermanentDelete: (snippet: CodeVaultSnippet) => void;
  onCopy: (snippet: CodeVaultSnippet) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="executive-card rounded-2xl p-12 text-center shadow-lg">
        <Recycle className="mx-auto h-10 w-10 text-slate-600" />
        <p className="mt-4 text-sm text-slate-400">Recycle bin is empty.</p>
        <p className="mt-1 text-xs text-slate-500">
          Deleted snippets from your {profileLabel} vault appear here. You can restore or permanently delete them.
        </p>
      </div>
    );
  }

  return (
    <div className="executive-card overflow-hidden rounded-2xl border border-red-900/30 shadow-lg">
      <div className="border-b border-red-900/30 bg-red-950/20 px-5 py-3">
        <h2 className="text-sm font-bold text-red-200">Recycle bin</h2>
        <p className="text-xs text-slate-500">
          {profileLabel} only · Restore snippets or delete permanently
        </p>
      </div>
      <ul className="divide-y divide-slate-800">
        {items.map((snippet) => {
          const open = expandedSnippetId === snippet.id;
          return (
            <li key={snippet.id}>
              <div className="flex items-start gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() => onToggleExpand(snippet.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-100">{snippet.title}</span>
                    <span className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                      {snippet.language}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                      {snippet.projectName}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Deleted {snippet.deletedAt ? formatCodeVaultTimestamp(snippet.deletedAt) : "—"}
                  </p>
                </button>
                <div className="flex shrink-0 gap-1">
                  <IconButton icon={Copy} title="Copy code" onClick={() => onCopy(snippet)} className="hover:text-emerald-400" />
                  <IconButton
                    icon={ArchiveRestore}
                    title="Restore"
                    onClick={() => onRestore(snippet)}
                    className="hover:text-indigo-300"
                  />
                  <IconButton
                    icon={Trash2}
                    title="Delete permanently"
                    onClick={() => onPermanentDelete(snippet)}
                    className="hover:text-red-400"
                  />
                </div>
              </div>
              {open && (
                <div className="border-t border-slate-800 bg-slate-950/50 px-5 py-4">
                  <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-300">
                    <code>{snippet.code}</code>
                  </pre>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
