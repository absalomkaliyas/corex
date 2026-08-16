import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
import { buildQuotationIssuerLines, getActiveOrganizationCompanyProfile } from "@/lib/organization-company-profile";

export const MAX_BRAND_IMAGE_BYTES = 900_000;

export type BrandImageKind = "emblem" | "seal";

/** Active session company profile — same emblem & seal for MD, CEO, CMO, CTO. */
export function getSessionCompanyBranding(): OrganizationCompanyProfile {
  return getActiveOrganizationCompanyProfile();
}

export function readBrandImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    return Promise.reject(new Error("Please choose a PNG, JPG, or WebP image."));
  }
  if (file.size > MAX_BRAND_IMAGE_BYTES) {
    return Promise.reject(new Error("Image must be under 900 KB."));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read image."));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

export function getCompanyEmblemSrc(profile: OrganizationCompanyProfile): string | null {
  const value = profile.emblemDataUrl?.trim();
  return value || null;
}

export function getCompanySealSrc(profile: OrganizationCompanyProfile): string | null {
  const value = profile.sealDataUrl?.trim();
  return value || null;
}

/** MD-uploaded emblem only — no Netzor fallback. */
export function getCompanyEmblemDisplaySrc(profile: OrganizationCompanyProfile): string | null {
  return getCompanyEmblemSrc(profile);
}

export function imageFormatFromDataUrl(dataUrl: string): "PNG" | "JPEG" | "WEBP" {
  if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg")) {
    return "JPEG";
  }
  if (dataUrl.startsWith("data:image/webp")) {
    return "WEBP";
  }
  return "PNG";
}

export type CompanyPdfDoc = {
  addImage: (
    imageData: string,
    format: string,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => void;
  setFont: (font: string, style?: string) => void;
  setFontSize: (size: number) => void;
  text: (text: string, x: number, y: number, options?: { align?: "center" | "left" | "right" }) => void;
  getNumberOfPages: () => number;
  setPage: (page: number) => void;
  internal: { pageSize: { getWidth: () => number; getHeight: () => number } };
};

export function addEmblemToPdfHeader(
  doc: CompanyPdfDoc,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
  yStart: number,
): number {
  const emblem = getCompanyEmblemSrc(profile);
  if (!emblem) return yStart;

  try {
    const format = imageFormatFromDataUrl(emblem);
    const width = 22;
    const height = 22;
    doc.addImage(emblem, format, pageWidth / 2 - width / 2, yStart, width, height);
    return yStart + height + 4;
  } catch {
    return yStart;
  }
}

export function addSealToPdfFooter(
  doc: CompanyPdfDoc,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
): void {
  const seal = getCompanySealSrc(profile);
  if (!seal) return;

  try {
    const format = imageFormatFromDataUrl(seal);
    const pageHeight = doc.internal.pageSize.getHeight();
    const width = 28;
    const height = 28;
    doc.addImage(seal, format, pageWidth - 14 - width, pageHeight - 14 - height, width, height);
  } catch {
    // skip invalid image data
  }
}

/** Emblem, legal name, tagline, and contact lines — used on all executive PDFs. */
export function renderCompanyPdfIssuerHeader(
  doc: CompanyPdfDoc,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
  yStart: number,
  options?: { documentTitle?: string; maxIssuerLines?: number },
): number {
  let y = yStart;
  y = addEmblemToPdfHeader(doc, profile, pageWidth, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(profile.legalName, pageWidth / 2, y, { align: "center" });
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (profile.tagline.trim()) {
    doc.text(profile.tagline, pageWidth / 2, y, { align: "center" });
    y += 5;
  }
  const issuerLines = buildQuotationIssuerLines(profile);
  const lineCount = options?.maxIssuerLines ?? 2;
  for (const line of issuerLines.slice(0, lineCount)) {
    doc.text(line, pageWidth / 2, y, { align: "center" });
    y += 4;
  }
  if (options?.documentTitle) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(options.documentTitle, pageWidth / 2, y, { align: "center" });
    y += 10;
  }
  return y;
}

/** Stamp company seal on every page (quotations, finance bills, expense reports). */
export function stampCompanySealOnAllPdfPages(
  doc: CompanyPdfDoc,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
): void {
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page);
    addSealToPdfFooter(doc, profile, pageWidth);
  }
}
