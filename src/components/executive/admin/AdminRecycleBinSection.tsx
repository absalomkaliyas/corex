"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import {
  ADMIN_SYNC_EVENT,
  canRestoreCeoOrganization,
  loadRecycledCeoOrganizations,
  permanentlyDeleteCeoOrganization,
  restoreCeoOrganization,
  type CeoOrganization,
} from "@/lib/executive-admin";
import {
  CODE_VAULT_SYNC_EVENT,
  canRestoreSnippet,
  loadAllDeletedSnippets,
  permanentlyDeleteSnippet,
  restoreSnippet,
  type CodeVaultSnippet,
} from "@/lib/executive-code-vault";
import {
  canRestoreQuotation,
  getDeletedQuotations,
  permanentlyDeleteQuotation,
  QUOTATIONS_SYNC_EVENT,
  restoreQuotation,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";
import { formatRestoreDeadlineLabel } from "@/lib/executive-recycle-policy";

interface AdminRecycleBinSectionProps {
  onMessage: (message: string) => void;
}

export function AdminRecycleBinSection({ onMessage }: AdminRecycleBinSectionProps) {
  const [recycled, setRecycled] = useState<CeoOrganization[]>(() => loadRecycledCeoOrganizations());
  const [quotations, setQuotations] = useState<ExecutiveQuotation[]>(() => getDeletedQuotations());
  const [snippets, setSnippets] = useState<CodeVaultSnippet[]>(() => loadAllDeletedSnippets());

  const refresh = useCallback(() => {
    setRecycled(loadRecycledCeoOrganizations());
    setQuotations(getDeletedQuotations());
    setSnippets(loadAllDeletedSnippets());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);
    window.addEventListener(CODE_VAULT_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);
      window.removeEventListener(CODE_VAULT_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const total = recycled.length + quotations.length + snippets.length;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/40 p-5">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <Trash2 className="h-5 w-5 text-slate-500" />
        <h2 className="text-base font-bold text-white">Recycle bin</h2>
        <span className="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-500">
          {total}
        </span>
      </div>
      <p className="text-xs text-slate-500">
        Anything removed by anyone can be restored by admin within <strong className="text-slate-400">30 days</strong>.
        After that, only permanent delete is available.
      </p>

      {total === 0 ? (
        <p className="text-sm text-slate-600">Nothing in the recycle bin.</p>
      ) : (
        <div className="space-y-6">
          {recycled.length > 0 && (
            <RecycleGroup title="Board directors" count={recycled.length}>
              {recycled.map((org) => (
                <RecycleRow
                  key={org.id}
                  title={org.organizationName}
                  subtitle={`Director: ${org.boardDirectorName}`}
                  deletedAt={org.deletedAt}
                  canRestore={canRestoreCeoOrganization(org)}
                  onRestore={() => {
                    const result = restoreCeoOrganization(org.id);
                    if (result === "expired") {
                      onMessage(`${org.organizationName}: restore period ended (30 days).`);
                      return;
                    }
                    if (result === "duplicate_company") {
                      onMessage(
                        `Could not restore ${org.organizationName} — an active organization already uses this name.`,
                      );
                      return;
                    }
                    if (!result) {
                      onMessage(`Could not restore ${org.organizationName}.`);
                      return;
                    }
                    onMessage(`${org.organizationName} restored.`);
                    refresh();
                  }}
                  onDeleteForever={() => {
                    if (
                      !window.confirm(
                        `Permanently delete ${org.organizationName}? This cannot be undone.`,
                      )
                    ) {
                      return;
                    }
                    permanentlyDeleteCeoOrganization(org.id);
                    onMessage(`${org.organizationName} permanently deleted.`);
                    refresh();
                  }}
                />
              ))}
            </RecycleGroup>
          )}

          {quotations.length > 0 && (
            <RecycleGroup title="Quotations" count={quotations.length}>
              {quotations.map((quotation) => (
                <RecycleRow
                  key={quotation.id}
                  title={quotation.quotationNo}
                  subtitle={quotation.projectName}
                  deletedAt={quotation.deletedAt}
                  canRestore={canRestoreQuotation(quotation)}
                  onRestore={() => {
                    const result = restoreQuotation(quotation.id);
                    if (result === "expired") {
                      onMessage(`${quotation.quotationNo}: restore period ended (30 days).`);
                      return;
                    }
                    if (!result) {
                      onMessage(`Could not restore ${quotation.quotationNo}.`);
                      return;
                    }
                    onMessage(`Quotation ${quotation.quotationNo} restored.`);
                    refresh();
                  }}
                  onDeleteForever={() => {
                    if (
                      !window.confirm(
                        `Permanently delete quotation ${quotation.quotationNo}? This cannot be undone.`,
                      )
                    ) {
                      return;
                    }
                    permanentlyDeleteQuotation(quotation.id);
                    onMessage(`Quotation ${quotation.quotationNo} permanently deleted.`);
                    refresh();
                  }}
                />
              ))}
            </RecycleGroup>
          )}

          {snippets.length > 0 && (
            <RecycleGroup title="Code vault" count={snippets.length}>
              {snippets.map((snippet) => (
                <RecycleRow
                  key={`${snippet.roleId}-${snippet.id}`}
                  title={snippet.title}
                  subtitle={`${snippet.projectName} · ${snippet.roleId.toUpperCase()}`}
                  deletedAt={snippet.deletedAt}
                  canRestore={canRestoreSnippet(snippet)}
                  onRestore={() => {
                    const result = restoreSnippet(snippet.id, snippet.roleId);
                    if (result === "expired") {
                      onMessage(`"${snippet.title}": restore period ended (30 days).`);
                      return;
                    }
                    if (!result) {
                      onMessage(`Could not restore "${snippet.title}".`);
                      return;
                    }
                    onMessage(`Code snippet "${snippet.title}" restored.`);
                    refresh();
                  }}
                  onDeleteForever={() => {
                    if (
                      !window.confirm(
                        `Permanently delete "${snippet.title}"? This cannot be undone.`,
                      )
                    ) {
                      return;
                    }
                    permanentlyDeleteSnippet(snippet.id, snippet.roleId);
                    onMessage(`"${snippet.title}" permanently deleted.`);
                    refresh();
                  }}
                />
              ))}
            </RecycleGroup>
          )}
        </div>
      )}
    </section>
  );
}

function RecycleGroup({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        {title} ({count})
      </h3>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function RecycleRow({
  title,
  subtitle,
  deletedAt,
  canRestore,
  onRestore,
  onDeleteForever,
}: {
  title: string;
  subtitle: string;
  deletedAt?: number;
  canRestore: boolean;
  onRestore: () => void;
  onDeleteForever: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <div>
        <p className="font-semibold text-slate-300">{title}</p>
        <p className="text-xs text-slate-500">{subtitle}</p>
        {deletedAt && (
          <p className="mt-1 text-[10px] text-slate-600">
            Removed {new Date(deletedAt).toLocaleString("en-IN")}
            {" · "}
            <span className={canRestore ? "text-emerald-400/90" : "text-amber-400/90"}>
              {formatRestoreDeadlineLabel(deletedAt)}
            </span>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onRestore}
          disabled={!canRestore}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-600/50 px-3 py-1.5 text-xs font-semibold text-emerald-200 enabled:hover:bg-emerald-950/30 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restore
        </button>
        <button
          type="button"
          onClick={onDeleteForever}
          className="inline-flex items-center gap-1 rounded-lg border border-red-900/50 px-3 py-1.5 text-xs text-red-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete forever
        </button>
      </div>
    </li>
  );
}
