"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BellRing } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { MESSENGER_SYNC_EVENT } from "@/lib/executive-messenger";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  CATEGORY_LABELS,
  NOTIFICATIONS_SYNC_EVENT,
  formatNotificationTime,
  getNotificationsForRole,
  markAllReadForRole,
  type ExecutiveNotification,
} from "@/lib/executive-notifications";
import { TASKS_SYNC_EVENT } from "@/lib/executive-tasks";

interface ExecutiveNotificationsFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

export function ExecutiveNotificationsFolder({ currentRole, onBack }: ExecutiveNotificationsFolderProps) {
  const { profiles } = useExecutiveProfiles();
  const [notifications, setNotifications] = useState<ExecutiveNotification[]>([]);
  const roleLabel = profiles[currentRole].label;

  const refresh = useCallback(() => {
    setNotifications(getNotificationsForRole(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    markAllReadForRole(currentRole);
    refresh();

    const onSync = () => refresh();
    window.addEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
    window.addEventListener(TASKS_SYNC_EVENT, onSync);
    window.addEventListener(MESSENGER_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
      window.removeEventListener(TASKS_SYNC_EVENT, onSync);
      window.removeEventListener(MESSENGER_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [currentRole, refresh]);

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="sticky top-0 z-50 border-b border-slate-700 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-4">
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
              <BellRing className="h-5 w-5 text-indigo-400" />
              Notifications
            </h1>
            <p className="text-xs text-slate-500">{roleLabel} · All workspace updates</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl p-6">
        <div className="executive-card overflow-hidden rounded-2xl shadow-lg">
          {notifications.length === 0 ? (
            <p className="px-6 py-16 text-center text-sm text-slate-500">
              No notifications yet. Updates from projects, approvals, and messages will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800">
              {notifications.map((item) => {
                const actor = profiles[item.actorRole];
                return (
                  <li key={item.id} className="px-5 py-4 transition hover:bg-slate-900/70">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold text-indigo-300 uppercase">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span className={`text-[10px] font-semibold ${actor.textColor}`}>
                        {actor.label}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.message}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
