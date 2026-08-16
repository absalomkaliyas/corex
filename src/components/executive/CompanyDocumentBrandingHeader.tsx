"use client";

import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
import {
  getCompanyEmblemSrc,
  getCompanySealSrc,
} from "@/lib/company-branding";
import { formatCompanyContactLine } from "@/lib/organization-company-profile";

interface CompanyDocumentBrandingHeaderProps {
  profile: OrganizationCompanyProfile;
  documentTitle?: string;
  variant?: "light" | "dark";
  className?: string;
}

export function CompanyDocumentBrandingHeader({
  profile,
  documentTitle,
  variant = "light",
  className = "",
}: CompanyDocumentBrandingHeaderProps) {
  const emblemSrc = getCompanyEmblemSrc(profile);
  const sealSrc = getCompanySealSrc(profile);
  const contact = formatCompanyContactLine(profile);

  const isLight = variant === "light";

  return (
    <div
      className={`relative text-center ${isLight ? "text-slate-800" : "text-slate-100"} ${className}`}
    >
      {emblemSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={emblemSrc}
          alt={`${profile.legalName} emblem`}
          className="mx-auto h-20 w-auto max-w-full object-contain"
        />
      ) : (
        <div
          className={`mx-auto flex h-20 max-w-xs items-center justify-center rounded-lg border border-dashed px-4 ${
            isLight ? "border-slate-300 bg-slate-50 text-slate-500" : "border-slate-600 bg-slate-900/50 text-slate-400"
          }`}
        >
          <p className="text-xs leading-snug">
            Company emblem — upload in MD Company details
          </p>
        </div>
      )}
      <p className={`mt-2 text-sm font-semibold ${isLight ? "text-slate-700" : "text-white"}`}>
        {profile.legalName}
      </p>
      {profile.tagline.trim() && (
        <p className={`text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>
          {profile.tagline}
        </p>
      )}
      {contact && (
        <p className={`mt-1 text-[10px] ${isLight ? "text-slate-500" : "text-slate-500"}`}>
          {contact}
        </p>
      )}
      {documentTitle && (
        <h2
          className={`mt-4 text-2xl font-black tracking-[0.2em] ${isLight ? "text-slate-800" : "text-white"}`}
        >
          {documentTitle}
        </h2>
      )}
      {sealSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sealSrc}
          alt="Company seal"
          className="absolute right-0 bottom-0 h-16 w-16 object-contain opacity-90 sm:right-2"
        />
      ) : null}
    </div>
  );
}
