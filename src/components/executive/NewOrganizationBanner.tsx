"use client";

import { Sparkles } from "lucide-react";
import { isOrganizationWorkspaceInitialized } from "@/lib/executive-org-init";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

export function NewOrganizationBanner() {
  const { orgId, organization } = useActiveCeoOrganization();
  if (!orgId || !organization) return null;
  if (!isOrganizationWorkspaceInitialized(orgId)) return null;

  return (
    <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-100">
      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
      <span>
        <strong className="text-white">{organization.organizationName}</strong> is a new company
        workspace — finance, staff, projects, and messages start empty. Nothing is shared from other
        companies.
      </span>
    </div>
  );
}
