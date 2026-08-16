"use client";

import { useRef, useState } from "react";
import { ImagePlus, Stamp, Trash2 } from "lucide-react";
import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
import {
  getCompanyEmblemSrc,
  getCompanySealSrc,
  readBrandImageFile,
  type BrandImageKind,
} from "@/lib/company-branding";

const inputClass = "executive-input w-full";

interface CompanyBrandingFieldsProps {
  profile: OrganizationCompanyProfile;
  onChange: (patch: Partial<OrganizationCompanyProfile>) => void;
}

export function CompanyBrandingFields({ profile, onChange }: CompanyBrandingFieldsProps) {
  const emblemInputRef = useRef<HTMLInputElement>(null);
  const sealInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePick = async (kind: BrandImageKind, file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await readBrandImageFile(file);
      if (kind === "emblem") {
        onChange({ emblemDataUrl: dataUrl });
      } else {
        onChange({ sealDataUrl: dataUrl });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    }
  };

  const emblemSrc = getCompanyEmblemSrc(profile);
  const sealSrc = getCompanySealSrc(profile);

  return (
    <div className="space-y-4 rounded-xl border border-indigo-500/20 bg-indigo-950/15 p-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-indigo-300">
          Company emblem & seal
        </p>
        <p className="mt-1 text-[11px] text-slate-500">
          MD uploads emblem & seal once in Company details. MD, CEO, CMO, and CTO automatically use
          them on quotations, finance PDFs, bills, and all reports for this organization.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-950/25 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <BrandUploadCard
          title="Company emblem"
          hint="Logo or emblem shown at the top of PDFs"
          icon={ImagePlus}
          imageSrc={emblemSrc}
          onPick={() => emblemInputRef.current?.click()}
          onRemove={() => onChange({ emblemDataUrl: "" })}
        />
        <BrandUploadCard
          title="Company seal"
          hint="Official seal — shown on document footer"
          icon={Stamp}
          imageSrc={sealSrc}
          onPick={() => sealInputRef.current?.click()}
          onRemove={() => onChange({ sealDataUrl: "" })}
        />
      </div>

      <input
        ref={emblemInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handlePick("emblem", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={sealInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={(e) => {
          void handlePick("seal", e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function BrandUploadCard({
  title,
  hint,
  icon: Icon,
  imageSrc,
  onPick,
  onRemove,
}: {
  title: string;
  hint: string;
  icon: typeof ImagePlus;
  imageSrc: string | null;
  onPick: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-950/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
            <Icon className="h-4 w-4 text-indigo-400" />
            {title}
          </p>
          <p className="mt-1 text-[10px] text-slate-500">{hint}</p>
        </div>
        {imageSrc && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded border border-slate-600 p-1.5 text-slate-400 hover:text-rose-300"
            title="Remove image"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-3 flex min-h-[7rem] items-center justify-center rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-3">
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc} alt={title} className="max-h-24 max-w-full object-contain" />
        ) : (
          <p className="text-center text-xs text-slate-500">No image uploaded</p>
        )}
      </div>

      <button
        type="button"
        onClick={onPick}
        className={`mt-3 ${inputClass} cursor-pointer border-dashed text-center text-xs font-semibold text-indigo-300 hover:border-indigo-500/50`}
      >
        {imageSrc ? "Replace image" : "Upload image"}
      </button>
    </div>
  );
}
