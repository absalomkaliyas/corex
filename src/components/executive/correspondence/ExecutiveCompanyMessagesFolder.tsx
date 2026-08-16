"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MessagesSquare, RefreshCw, Trash2 } from "lucide-react";
import {
  deleteCompanyMessage,
  formatCompanyMessageDate,
  formatMessageTime,
  loadCompanyMessages,
  MESSENGER_SYNC_EVENT,
  reloadCompanyMessage,
  type CompanyMessage,
} from "@/lib/executive-messenger";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";

interface ExecutiveCompanyMessagesFolderProps {
  onBack: () => void;
}

export function ExecutiveCompanyMessagesFolder({ onBack }: ExecutiveCompanyMessagesFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const [messages, setMessages] = useState<CompanyMessage[]>(() => loadCompanyMessages());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setMessages(loadCompanyMessages());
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

  const handleDelete = (messageId: number) => {
    if (!deleteCompanyMessage(messageId)) return;
    setStatusMessage("Message permanently deleted from Company Messages.");
    refresh();
  };

  const handleReload = (message: CompanyMessage) => {
    const restored = reloadCompanyMessage(message.id);
    if (!restored) return;
    const author = profiles[message.roleId];
    setStatusMessage(
      `Reloaded to Core X Chat · will show as sent by ${author.name}.`,
    );
    refresh();
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="executive-header sticky top-0 z-50 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-6 py-4">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <MessagesSquare className="h-5 w-5 text-indigo-400" />
              Company Messages
            </h1>
            <p className="text-xs text-slate-500">
              Chat messages archived after 30 days · auto-deleted here after 1 year if not removed
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-6 py-6">
        <div className="executive-card rounded-2xl border border-indigo-500/20 p-4 text-sm text-slate-300">
          Messages leave live Core X Chat after 30 days and appear here. You can
          delete any archived message immediately, or reload it back into the chat — reloaded messages
          show the original sender&apos;s name. Unmanaged archives are removed automatically after one year.
        </div>

        {statusMessage && (
          <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
            {statusMessage}
          </p>
        )}

        {messages.length === 0 ? (
          <div className="executive-card rounded-2xl border border-dashed border-slate-700 p-10 text-center">
            <p className="text-slate-400">No archived company messages yet.</p>
            <p className="mt-1 text-xs text-slate-600">
              Messages older than 30 days move here from Core X Chat.
            </p>
          </div>
        ) : (
          messages.map((message) => {
            const author = profiles[message.roleId];
            return (
              <article
                key={message.id}
                className={`executive-card rounded-2xl p-5 border-l-4 ${author.borderColor}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-bold ${author.textColor}`}>
                      {author.name}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Sent {formatCompanyMessageDate(message.timestamp)} · Archived{" "}
                      {formatMessageTime(message.archivedAt)}
                    </p>
                    {message.edited && (
                      <span className="mt-1 inline-block rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-400">
                        edited before archive
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleReload(message)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-950/40 px-3 py-1.5 text-[10px] font-semibold text-indigo-200 hover:bg-indigo-950/60"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reload to chat
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(message.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-1.5 text-[10px] font-semibold text-red-300 hover:bg-red-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
                <p className="mt-3 text-sm text-slate-200">{message.body}</p>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}
