"use client";

import { useState } from "react";
import { Download, Mail, MessageSquare, Share2 } from "lucide-react";
import {
  buildQuotationShareMessage,
  markQuotationShared,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";
import { getActiveOrganizationCompanyProfile } from "@/lib/organization-company-profile";
import { downloadQuotationPdf, getQuotationPdfBlob, getQuotationPdfFilename } from "@/lib/quotation-pdf";

interface QuotationShareActionsProps {
  quotation: ExecutiveQuotation;
  onShared?: (quotation: ExecutiveQuotation) => void;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

export function QuotationShareActions({ quotation, onShared }: QuotationShareActionsProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const company = getActiveOrganizationCompanyProfile();
  const message = buildQuotationShareMessage(quotation);
  const filename = getQuotationPdfFilename(quotation);

  const showNotice = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleDownloadPdf = async () => {
    await downloadQuotationPdf(quotation);
    const updated = markQuotationShared(quotation.id);
    if (updated) onShared?.(updated);
    showNotice("PDF downloaded. Attach it when sharing via WhatsApp or email.");
  };

  const handleWhatsApp = async () => {
    await downloadQuotationPdf(quotation);
    const updated = markQuotationShared(quotation.id);
    if (updated) onShared?.(updated);
    const phone = normalizePhone(quotation.phone);
    const url = phone
      ? `https://wa.me/${phone.replace(/^\+/, "")}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    showNotice("WhatsApp opened. Attach the downloaded PDF to send to the customer.");
  };

  const handleEmail = async () => {
    await downloadQuotationPdf(quotation);
    const updated = markQuotationShared(quotation.id);
    if (updated) onShared?.(updated);
    const subject = encodeURIComponent(
      `${company.legalName} Quotation — ${quotation.quotationNo} — ${quotation.projectName}`,
    );
    const body = encodeURIComponent(`${message}\n\nPlease attach the downloaded PDF: ${filename}`);
    const mailto = quotation.email
      ? `mailto:${quotation.email}?subject=${subject}&body=${body}`
      : `mailto:?subject=${subject}&body=${body}`;
    window.location.href = mailto;
    showNotice("Email client opened. Attach the downloaded PDF before sending.");
  };

  const handleSms = async () => {
    await downloadQuotationPdf(quotation);
    const updated = markQuotationShared(quotation.id);
    if (updated) onShared?.(updated);
    const phone = normalizePhone(quotation.phone);
    const smsUrl = phone
      ? `sms:${phone}?body=${encodeURIComponent(message)}`
      : `sms:?body=${encodeURIComponent(message)}`;
    window.location.href = smsUrl;
    showNotice("SMS opened. Share the PDF separately if needed.");
  };

  const handleNativeShare = async () => {
    try {
      const blob = await getQuotationPdfBlob(quotation);
      const file = new File([blob], filename, { type: "application/pdf" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${company.legalName} Quotation ${quotation.quotationNo}`,
          text: message,
          files: [file],
        });
        const updated = markQuotationShared(quotation.id);
        if (updated) onShared?.(updated);
        showNotice("Quotation shared successfully.");
        return;
      }
    } catch {
      // fall through to download
    }
    handleDownloadPdf();
  };

  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4">
      <h5 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-300">
        <Share2 className="h-3.5 w-3.5" />
        Share with customer
      </h5>
      <p className="mt-1 text-xs text-slate-400">
        CMO & CEO have approved this quotation. Download PDF and send via WhatsApp, SMS, or email.
      </p>
      {notice && (
        <p className="mt-2 rounded-lg border border-sky-500/20 bg-sky-500/10 px-3 py-2 text-xs text-sky-100">
          {notice}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <ShareButton icon={Download} label="Download PDF" onClick={handleDownloadPdf} tone="emerald" />
        <ShareButton icon={MessageSquare} label="WhatsApp" onClick={handleWhatsApp} tone="green" />
        <ShareButton icon={Mail} label="Email" onClick={handleEmail} tone="sky" />
        <ShareButton icon={MessageSquare} label="SMS" onClick={handleSms} tone="purple" />
        {typeof navigator !== "undefined" && "share" in navigator && (
          <ShareButton icon={Share2} label="Share" onClick={handleNativeShare} tone="slate" />
        )}
      </div>
    </div>
  );
}

function ShareButton({
  icon: Icon,
  label,
  onClick,
  tone,
}: {
  icon: typeof Download;
  label: string;
  onClick: () => void;
  tone: "emerald" | "green" | "sky" | "purple" | "slate";
}) {
  const colors = {
    emerald: "border-emerald-500/40 bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/30",
    green: "border-green-500/40 bg-green-600/20 text-green-200 hover:bg-green-600/30",
    sky: "border-sky-500/40 bg-sky-600/20 text-sky-200 hover:bg-sky-600/30",
    purple: "border-purple-500/40 bg-purple-600/20 text-purple-200 hover:bg-purple-600/30",
    slate: "border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${colors[tone]}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
