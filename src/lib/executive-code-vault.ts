import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";
import { isWithinRestoreWindow } from "@/lib/executive-recycle-policy";

export const CODE_LANGUAGES = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C#",
  "C++",
  "Go",
  "Rust",
  "Ruby",
  "PHP",
  "Swift",
  "Kotlin",
  "HTML",
  "CSS",
  "SQL",
  "Bash",
  "PowerShell",
  "JSON",
  "YAML",
  "Markdown",
  "Other",
] as const;

export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

export interface CodeVaultSnippet {
  id: string;
  roleId: ExecutiveRoleId;
  projectName: string;
  title: string;
  language: string;
  code: string;
  notes?: string;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
  deletedAt?: number;
}

export interface CodeVaultProjectGroup {
  projectName: string;
  snippets: CodeVaultSnippet[];
}

const STORAGE_KEY = "netzor-executive-code-vault-v2-org";
export const CODE_VAULT_SYNC_EVENT = "netzor-code-vault-sync";

function normalizeSnippet(snippet: CodeVaultSnippet): CodeVaultSnippet {
  return {
    ...snippet,
    deleted: snippet.deleted ?? false,
  };
}

function loadAll(): CodeVaultSnippet[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<CodeVaultSnippet>(STORAGE_KEY, orgId, normalizeSnippet);
}

function saveAll(snippets: CodeVaultSnippet[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, snippets);
}

export function broadcastCodeVaultSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CODE_VAULT_SYNC_EVENT));
}

export function loadSnippetsForRole(roleId: ExecutiveRoleId): CodeVaultSnippet[] {
  return loadAll()
    .filter((s) => s.roleId === roleId && !s.deleted)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function loadRecycleBinForRole(roleId: ExecutiveRoleId): CodeVaultSnippet[] {
  return loadAll()
    .filter((s) => s.roleId === roleId && s.deleted)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

export function groupSnippetsByProject(snippets: CodeVaultSnippet[]): CodeVaultProjectGroup[] {
  const map = new Map<string, CodeVaultSnippet[]>();
  for (const snippet of snippets) {
    const key = snippet.projectName.trim() || "Untitled project";
    const list = map.get(key) ?? [];
    list.push(snippet);
    map.set(key, list);
  }
  return Array.from(map.entries())
    .map(([projectName, groupSnippets]) => ({
      projectName,
      snippets: groupSnippets.sort((a, b) => b.updatedAt - a.updatedAt),
    }))
    .sort((a, b) => a.projectName.localeCompare(b.projectName));
}

export function getCodeVaultStats(roleId: ExecutiveRoleId) {
  const snippets = loadSnippetsForRole(roleId);
  const recycleBin = loadRecycleBinForRole(roleId);
  const projects = new Set(snippets.map((s) => s.projectName.trim() || "Untitled project"));
  return {
    total: snippets.length,
    projects: projects.size,
    languages: new Set(snippets.map((s) => s.language)).size,
    recycleBin: recycleBin.length,
  };
}

export function getProjectNamesForRole(roleId: ExecutiveRoleId): string[] {
  const names = new Set<string>();
  for (const snippet of loadSnippetsForRole(roleId)) {
    names.add(snippet.projectName.trim() || "Untitled project");
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export function createSnippet(
  roleId: ExecutiveRoleId,
  input: {
    projectName: string;
    title: string;
    language: string;
    code: string;
    notes?: string;
  },
): CodeVaultSnippet | null {
  const projectName = input.projectName.trim();
  const title = input.title.trim();
  const code = input.code;
  if (!projectName || !title || !code.trim()) return null;

  const now = Date.now();
  const snippet: CodeVaultSnippet = {
    id: `CV-${now}`,
    roleId,
    projectName,
    title,
    language: input.language.trim() || "Other",
    code,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  saveAll([snippet, ...loadAll()]);
  broadcastCodeVaultSync();
  return snippet;
}

export function updateSnippet(
  id: string,
  roleId: ExecutiveRoleId,
  input: {
    projectName: string;
    title: string;
    language: string;
    code: string;
    notes?: string;
  },
): CodeVaultSnippet | null {
  const projectName = input.projectName.trim();
  const title = input.title.trim();
  const code = input.code;
  if (!projectName || !title || !code.trim()) return null;

  const all = loadAll();
  const index = all.findIndex((s) => s.id === id && s.roleId === roleId && !s.deleted);
  if (index === -1) return null;

  const updated: CodeVaultSnippet = {
    ...all[index],
    projectName,
    title,
    language: input.language.trim() || "Other",
    code,
    notes: input.notes?.trim() || undefined,
    updatedAt: Date.now(),
  };
  all[index] = updated;
  saveAll(all);
  broadcastCodeVaultSync();
  return updated;
}

export function moveSnippetToRecycleBin(id: string, roleId: ExecutiveRoleId): boolean {
  const all = loadAll();
  const index = all.findIndex((s) => s.id === id && s.roleId === roleId && !s.deleted);
  if (index === -1) return false;

  all[index] = {
    ...all[index],
    deleted: true,
    deletedAt: Date.now(),
  };
  saveAll(all);
  broadcastCodeVaultSync();
  return true;
}

export function loadAllDeletedSnippets(): CodeVaultSnippet[] {
  return loadAll()
    .filter((snippet) => snippet.deleted)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

export function canRestoreSnippet(snippet: CodeVaultSnippet): boolean {
  return Boolean(snippet.deleted && snippet.deletedAt && isWithinRestoreWindow(snippet.deletedAt));
}

export function restoreSnippet(id: string, roleId: ExecutiveRoleId): CodeVaultSnippet | "expired" | null {
  const all = loadAll();
  const index = all.findIndex((s) => s.id === id && s.roleId === roleId && s.deleted);
  if (index === -1) return null;
  if (!canRestoreSnippet(all[index])) return "expired";

  const restored: CodeVaultSnippet = {
    ...all[index],
    deleted: false,
    deletedAt: undefined,
    updatedAt: Date.now(),
  };
  all[index] = restored;
  saveAll(all);
  broadcastCodeVaultSync();
  return restored;
}

export function permanentlyDeleteSnippet(id: string, roleId: ExecutiveRoleId): boolean {
  const all = loadAll();
  const next = all.filter((s) => !(s.id === id && s.roleId === roleId && s.deleted));
  if (next.length === all.length) return false;
  saveAll(next);
  broadcastCodeVaultSync();
  return true;
}

/** @deprecated Use moveSnippetToRecycleBin */
export function deleteSnippet(id: string, roleId: ExecutiveRoleId): boolean {
  return moveSnippetToRecycleBin(id, roleId);
}

export async function copySnippetToClipboard(snippet: CodeVaultSnippet): Promise<boolean> {
  const text = snippet.code;
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  return ok;
}

export function formatCodeVaultTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
