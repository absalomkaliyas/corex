"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { MESSENGER_SYNC_EVENT } from "@/lib/executive-messenger";
import { getUnreadCount, NOTIFICATIONS_SYNC_EVENT } from "@/lib/executive-notifications";
import { QUOTATIONS_SYNC_EVENT } from "@/lib/executive-quotations";
import { TASKS_SYNC_EVENT } from "@/lib/executive-tasks";

interface ExecutiveNotificationBellProps {
  currentRole: ExecutiveRoleId;
  onOpen: () => void;
  className?: string;
}

export function ExecutiveNotificationBell({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveNotificationBellProps) {
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    setUnread(getUnreadCount(currentRole));
  }, [currentRole]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
    window.addEventListener(TASKS_SYNC_EVENT, onSync);
    window.addEventListener(MESSENGER_SYNC_EVENT, onSync);
    window.addEventListener(QUOTATIONS_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, onSync);
      window.removeEventListener(TASKS_SYNC_EVENT, onSync);
      window.removeEventListener(MESSENGER_SYNC_EVENT, onSync);
      window.removeEventListener(QUOTATIONS_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return (
    <button
      type="button"
      onClick={onOpen}
      title="Notifications"
      aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
      className={`relative rounded-lg border border-slate-700 bg-slate-800/90 p-2.5 text-slate-200 transition hover:border-indigo-500/50 hover:bg-slate-800 hover:text-white ${className}`}
    >
      <Bell className="h-5 w-5" />
      {unread > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-950/200 px-1 text-[10px] font-bold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </button>
  );
}
