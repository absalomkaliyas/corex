"use client";

import { useCallback, useEffect, useState } from "react";
import { BOARD_ROSTER_SYNC_EVENT } from "@/lib/executive-board-roster";
import {
  EXECUTIVE_PROFILES_SYNC_EVENT,
  getExecutiveProfiles,
  getLeadershipTeam,
  type ExecutiveProfile,
} from "@/lib/executive-profiles";
import type { PortalLeader } from "@/lib/executive-portal-data";
import { ORG_SCOPE_SYNC_EVENT } from "@/lib/executive-org-scope";
import { ADMIN_SYNC_EVENT } from "@/lib/executive-admin";

export function useExecutiveProfiles(): {
  profiles: Record<"ceo" | "cmo" | "cto", ExecutiveProfile>;
  leadership: PortalLeader[];
} {
  const [profiles, setProfiles] = useState(getExecutiveProfiles);
  const [leadership, setLeadership] = useState(getLeadershipTeam);

  const refresh = useCallback(() => {
    setProfiles(getExecutiveProfiles());
    setLeadership(getLeadershipTeam());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(EXECUTIVE_PROFILES_SYNC_EVENT, onSync);
    window.addEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
    window.addEventListener(ORG_SCOPE_SYNC_EVENT, onSync);
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(EXECUTIVE_PROFILES_SYNC_EVENT, onSync);
      window.removeEventListener(BOARD_ROSTER_SYNC_EVENT, onSync);
      window.removeEventListener(ORG_SCOPE_SYNC_EVENT, onSync);
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return { profiles, leadership };
}
