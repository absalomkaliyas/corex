"use client";

import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
import { CompanyBrandingFields } from "@/components/executive/admin/CompanyBrandingFields";

const inputClass = "executive-input w-full";

interface OrganizationCompanyProfileFieldsProps {
  profile: OrganizationCompanyProfile;
  onChange: (patch: Partial<OrganizationCompanyProfile>) => void;
  idPrefix?: string;
}

export function OrganizationCompanyProfileFields({
  profile,
  onChange,
  idPrefix = "org-profile",
}: OrganizationCompanyProfileFieldsProps) {
  return (
    <div className="space-y-4">
      <CompanyBrandingFields profile={profile} onChange={onChange} />
      <div className="space-y-4 rounded-xl border border-amber-500/20 bg-amber-950/10 p-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-amber-300">Company details (auto on bills & PDFs)</p>
        <p className="mt-1 text-[11px] text-slate-500">
          Bills, finance PDFs, quotations, and payment documents use this organization&apos;s company
          name, emblem, and seal — shared by MD, CEO, CMO, and CTO when signed in.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">
            Legal name on bills, PDFs & payments *
          </span>
          <input
            id={`${idPrefix}-legalName`}
            value={profile.legalName}
            onChange={(e) => onChange({ legalName: e.target.value })}
            className={inputClass}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Industry</span>
          <input
            value={profile.industry ?? ""}
            onChange={(e) => onChange({ industry: e.target.value })}
            className={inputClass}
            placeholder="e.g. ERP / SaaS"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">City</span>
          <input
            value={profile.city ?? ""}
            onChange={(e) => onChange({ city: e.target.value })}
            className={inputClass}
            placeholder="e.g. Bengaluru"
          />
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Registration / CIN</span>
          <input
            value={profile.registrationNumber ?? ""}
            onChange={(e) => onChange({ registrationNumber: e.target.value })}
            className={inputClass}
            placeholder="e.g. U72900KA2022PTC654321"
          />
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Tagline / services line</span>
          <input
            value={profile.tagline}
            onChange={(e) => onChange({ tagline: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Address</span>
          <textarea
            value={profile.address}
            onChange={(e) => onChange({ address: e.target.value })}
            className={`${inputClass} min-h-[72px] resize-y`}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Phone</span>
          <input
            value={profile.phone}
            onChange={(e) => onChange({ phone: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Email</span>
          <input
            type="email"
            value={profile.email}
            onChange={(e) => onChange({ email: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Website</span>
          <input
            value={profile.website}
            onChange={(e) => onChange({ website: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">GST number</span>
          <input
            value={profile.gstNumber}
            onChange={(e) => onChange({ gstNumber: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">PAN</span>
          <input
            value={profile.panNumber}
            onChange={(e) => onChange({ panNumber: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Bank name</span>
          <input
            value={profile.bankName}
            onChange={(e) => onChange({ bankName: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">Bank account</span>
          <input
            value={profile.bankAccount}
            onChange={(e) => onChange({ bankAccount: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-400">IFSC code</span>
          <input
            value={profile.ifscCode}
            onChange={(e) => onChange({ ifscCode: e.target.value })}
            className={inputClass}
          />
        </label>
      </div>
      </div>
    </div>
  );
}
