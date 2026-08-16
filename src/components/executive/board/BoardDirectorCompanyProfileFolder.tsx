"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Building2, Save } from "lucide-react";
import { OrganizationCompanyProfileFields } from "@/components/executive/admin/OrganizationCompanyProfileFields";
import {
  ADMIN_SYNC_EVENT,
  updateOrganizationCompanyProfile,
  type OrganizationCompanyProfile,
} from "@/lib/executive-admin";
import { resolveOrganizationCompanyProfile } from "@/lib/organization-company-profile";
import { useActiveCeoOrganization } from "@/lib/hooks/use-active-ceo-organization";

interface BoardDirectorCompanyProfileFolderProps {
  onBack: () => void;
}

export function BoardDirectorCompanyProfileFolder({ onBack }: BoardDirectorCompanyProfileFolderProps) {
  const { orgId, organization, refresh } = useActiveCeoOrganization();
  const [profile, setProfile] = useState<OrganizationCompanyProfile>(() =>
    resolveOrganizationCompanyProfile(organization),
  );
  const [message, setMessage] = useState<string | null>(null);

  const syncProfile = useCallback(() => {
    setProfile(resolveOrganizationCompanyProfile(organization));
  }, [organization]);

  useEffect(() => {
    syncProfile();
    const onSync = () => {
      refresh();
      syncProfile();
    };
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh, syncProfile]);

  useEffect(() => {
    setProfile(resolveOrganizationCompanyProfile(organization));
  }, [organization]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    const result = updateOrganizationCompanyProfile(orgId, profile);
    if (!result) {
      setMessage("Could not save company details.");
      return;
    }
    setMessage(
      "Company emblem, seal, and details saved. Bills, quotations, and PDFs will use this organization automatically.",
    );
    refresh();
    window.setTimeout(() => setMessage(null), 4500);
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-50">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div>
            <h1 className="flex items-center gap-2 text-lg font-bold text-white">
              <Building2 className="h-5 w-5 text-amber-400" />
              Company details
            </h1>
            <p className="text-xs text-slate-500">
              {organization?.organizationName} · emblem, seal, legal & billing information
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 p-6">
        <p className="rounded-xl border border-amber-500/20 bg-amber-950/20 px-4 py-3 text-sm text-slate-300">
          Set your company&apos;s emblem, official seal, and full business details here.{" "}
          <strong className="text-white">MD, CEO, CMO, and CTO</strong> all use these on quotations,
          finance PDFs, bills, and reports for{" "}
          <strong className="text-white">{organization?.organizationName}</strong> only.
        </p>

        <form
          onSubmit={handleSubmit}
          className="executive-card space-y-4 rounded-2xl border border-slate-800 p-6"
        >
          {message && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-sm text-emerald-200">
              {message}
            </p>
          )}
          <OrganizationCompanyProfileFields
            profile={profile}
            onChange={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
            idPrefix="md-co"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500"
          >
            <Save className="h-4 w-4" />
            Save company details
          </button>
        </form>
      </main>
    </div>
  );
}
