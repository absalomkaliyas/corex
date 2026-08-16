"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CornerDownRight, Pencil, Reply, Send, Trash2, X } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { getExecutiveProfile } from "@/lib/executive-profiles";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  MESSENGER_SYNC_EVENT,
  appendMessage,
  broadcastMessengerSync,
  canDeleteMessage,
  canEditMessage,
  deleteMessage,
  editMessage,
  formatMessageTime,
  getMessageDisplayText,
  getReplyPreview,
  loadMessages,
  type CorrespondenceMessage,
} from "@/lib/executive-messenger";

interface ExecutiveCorrespondenceProps {
  currentRole: ExecutiveRoleId;
  className?: string;
  /** Compact sticky sidebar — narrow column, internal scroll */
  variant?: "default" | "sidebar";
}

export function ExecutiveCorrespondence({
  currentRole,
  className = "",
  variant = "default",
}: ExecutiveCorrespondenceProps) {
  const sidebar = variant === "sidebar";
  const [messages, setMessages] = useState<CorrespondenceMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<CorrespondenceMessage | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const feedRef = useRef<HTMLDivElement>(null);
  const composeRef = useRef<HTMLInputElement>(null);
  const { profiles } = useExecutiveProfiles();
  const profile = profiles[currentRole];

  const messageById = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  const refreshMessages = useCallback(() => {
    setMessages(loadMessages());
  }, []);

  useEffect(() => {
    refreshMessages();
    const onSync = () => refreshMessages();
    window.addEventListener(MESSENGER_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(MESSENGER_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refreshMessages]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, editingId]);

  useEffect(() => {
    if (replyingTo) composeRef.current?.focus();
  }, [replyingTo]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    appendMessage(currentRole, body, replyingTo?.id);
    broadcastMessengerSync();
    refreshMessages();
    setDraft("");
    setReplyingTo(null);
  };

  const startReply = (msg: CorrespondenceMessage) => {
    if (msg.deleted) return;
    setReplyingTo(msg);
    setEditingId(null);
    setEditDraft("");
  };

  const cancelReply = () => setReplyingTo(null);

  const startEdit = (msg: CorrespondenceMessage) => {
    if (!canEditMessage(msg, currentRole, now)) return;
    setEditingId(msg.id);
    setEditDraft(msg.body);
    setReplyingTo(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const saveEdit = (messageId: number) => {
    const updated = editMessage(messageId, currentRole, editDraft);
    if (!updated) return;
    broadcastMessengerSync();
    refreshMessages();
    cancelEdit();
  };

  const handleDelete = (messageId: number) => {
    const removed = deleteMessage(messageId, currentRole);
    if (!removed) return;
    broadcastMessengerSync();
    refreshMessages();
    if (editingId === messageId) cancelEdit();
    if (replyingTo?.id === messageId) setReplyingTo(null);
  };

  const replyPreview = getReplyPreview(replyingTo);

  return (
    <div
      className={`executive-card flex flex-col shadow-lg ${
        sidebar
          ? "h-full max-h-[min(640px,80vh)] rounded-xl p-4 lg:max-h-[calc(100vh-2rem)]"
          : "h-full rounded-2xl p-5"
      } ${className}`}
    >
      <div className={`border-b border-slate-700 ${sidebar ? "mb-3 pb-3" : "mb-3 pb-3"}`}>
        <div className="min-w-0">
          <h2 className={`font-semibold text-indigo-400 ${sidebar ? "text-sm" : "text-lg"}`}>
            Core X Chat
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Reply to any message · Edit within 10 min · Chat clears after 30 days (Core X archive)
          </p>
        </div>
      </div>

      <div
        ref={feedRef}
        className={`min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 ${
          sidebar ? "mb-3 min-h-[220px]" : "mb-3 min-h-[180px]"
        }`}
      >
        {messages.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-500">
            No messages yet. Start the executive thread.
          </p>
        )}
        {messages.map((msg) => {
          const author = profiles[msg.roleId];
          const isSelf = msg.roleId === currentRole;
          const isEditing = editingId === msg.id;
          const isReplyTarget = replyingTo?.id === msg.id;
          const allowEdit = canEditMessage(msg, currentRole, now);
          const allowDelete = canDeleteMessage(msg, currentRole, now);
          const displayText = getMessageDisplayText(msg);
          const parentMessage = msg.replyToId != null ? messageById.get(msg.replyToId) : undefined;
          const quotedReply = getReplyPreview(parentMessage);

          return (
            <div
              key={msg.id}
              className={`rounded-lg border-l-4 bg-slate-900 p-3 transition ${author.borderColor} ${
                isSelf ? "ring-1 ring-white/5" : ""
              } ${msg.deleted ? "opacity-75" : ""} ${
                isReplyTarget ? "ring-2 ring-indigo-400/60 bg-indigo-950/20" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={`font-bold ${author.textColor}`}>{author.name}</span>
                    <span className="text-slate-500">{formatMessageTime(msg.timestamp)}</span>
                    {msg.replyToId != null && (
                      <span className="flex items-center gap-0.5 rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-indigo-300">
                        <CornerDownRight className="h-3 w-3" />
                        reply
                      </span>
                    )}
                    {msg.edited && !msg.deleted && (
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-400">
                        edited
                      </span>
                    )}
                  </div>

                  {quotedReply && (
                    <div className="mt-2 rounded-md border border-slate-700/80 bg-slate-950/60 px-3 py-2">
                      <p className={`text-xs font-semibold ${quotedReply.authorColor}`}>
                        {quotedReply.authorLabel}
                      </p>
                      <p className="mt-0.5 text-sm text-slate-400">{quotedReply.text}</p>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        rows={2}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full rounded border border-slate-700 bg-slate-950 p-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(msg.id)}
                          disabled={!editDraft.trim()}
                          className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="rounded border border-slate-600 px-3 py-1.5 text-xs text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p
                      className={`mt-1.5 text-sm leading-relaxed ${
                        msg.deleted ? "italic text-slate-500" : "text-slate-300"
                      }`}
                    >
                      {displayText}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 gap-1">
                  {!msg.deleted && !isEditing && (
                    <button
                      type="button"
                      onClick={() => startReply(msg)}
                      title="Reply to this message"
                      className={`rounded p-1.5 transition ${
                        isReplyTarget
                          ? "bg-indigo-600/30 text-indigo-300"
                          : "text-slate-500 hover:bg-slate-800 hover:text-indigo-300"
                      }`}
                    >
                      <Reply className="h-4 w-4" />
                    </button>
                  )}
                  {isSelf && !msg.deleted && !isEditing && (allowEdit || allowDelete) && (
                    <>
                      {allowEdit && (
                        <button
                          type="button"
                          onClick={() => startEdit(msg)}
                          title="Edit (within 10 minutes)"
                          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-indigo-300"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {allowDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(msg.id)}
                          title="Delete (within 30 minutes)"
                          className="rounded p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {replyPreview && (
        <div className="mb-3 flex items-start gap-2 rounded-lg border border-indigo-500/30 bg-indigo-950/30 px-3 py-2.5">
          <Reply className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-indigo-300">
              Replying to <span className={replyPreview.authorColor}>{replyPreview.authorLabel}</span>
            </p>
            <p className="mt-0.5 truncate text-sm text-slate-400">{replyPreview.text}</p>
          </div>
          <button
            type="button"
            onClick={cancelReply}
            title="Cancel reply"
            className="shrink-0 rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-auto flex gap-2 border-t border-slate-700 pt-3"
      >
        <input
          ref={composeRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={replyingTo ? "Reply in Core X Chat..." : "Message in Core X Chat..."}
          className="min-w-0 flex-grow rounded border border-slate-700 bg-slate-950 p-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className={`flex shrink-0 items-center gap-1.5 rounded px-3 py-2.5 text-sm font-medium text-white transition hover:opacity-90 ${
            profile.id === "ceo" ? "bg-emerald-600" : profile.id === "cmo" ? "bg-purple-600" : "bg-sky-600"
          }`}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
