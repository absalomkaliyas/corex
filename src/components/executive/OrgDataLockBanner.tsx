"use client";

import { Lock } from "lucide-react";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

export function OrgDataLockBanner() {
  const { organization } = useActiveCeoOrganization();
  if (!organization) return null;

  return (
    <div className="flex items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-950/20 px-4 py-2.5 text-xs text-sky-200">
      <Lock className="h-3.5 w-3.5 shrink-0 text-sky-400" />
      <span>
        Data locked to <strong className="text-white">{organization.organizationName}</strong> — bills,
        finance, staff, and company details are isolated from other organizations.
      </span>
    </div>
  );
}
