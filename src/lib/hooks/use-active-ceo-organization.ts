"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ADMIN_SYNC_EVENT,
  getActiveCeoOrgId,
  getActiveCeoOrganization,
  type CeoOrganization,
} from "@/lib/executive-admin";
import { OTHER_EMPLOYEES_SYNC_EVENT } from "@/lib/executive-other-employees";
import { ORG_SCOPE_SYNC_EVENT } from "@/lib/executive-org-scope";

export function useActiveCeoOrganization() {
  const [orgId, setOrgId] = useState<string | null>(() => getActiveCeoOrgId());
  const [organization, setOrganization] = useState<CeoOrganization | null>(() =>
    getActiveCeoOrganization(),
  );

  const refresh = useCallback(() => {
    const id = getActiveCeoOrgId();
    setOrgId(id);
    setOrganization(getActiveCeoOrganization());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener(ORG_SCOPE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener(ORG_SCOPE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  return { orgId, organization, refresh };
}
