import type {
  CeoOrganization,
  OrganizationCompanyProfile,
} from "@/lib/executive-admin";
import {
  DEFAULT_COMPANY_TAGLINE,
  getActiveCeoOrgId,
  getActiveCeoOrganization,
  getCeoOrganizationById,
  getVisibleCeoOrganizationById,
} from "@/lib/executive-admin";
import { resolveSessionOrgId } from "@/lib/executive-org-scope";

export { DEFAULT_COMPANY_TAGLINE };

export function defaultOrganizationCompanyProfile(
  organizationName: string,
): OrganizationCompanyProfile {
  return {
    legalName: organizationName.trim(),
    tagline: DEFAULT_COMPANY_TAGLINE,
    industry: "",
    city: "",
    registrationNumber: "",
    address: "",
    phone: "",
    email: "",
    website: "",
    gstNumber: "",
    panNumber: "",
    bankName: "",
    bankAccount: "",
    ifscCode: "",
    emblemDataUrl: "",
    sealDataUrl: "",
  };
}

export function resolveOrganizationCompanyProfile(
  org: CeoOrganization | null | undefined,
): OrganizationCompanyProfile {
  if (!org) {
    return defaultOrganizationCompanyProfile("Organization");
  }
  const base = defaultOrganizationCompanyProfile(org.organizationName);
  const stored: Partial<OrganizationCompanyProfile> = org.companyProfile ?? {};
  return {
    ...base,
    ...stored,
    legalName: stored.legalName?.trim() || org.organizationName,
  };
}

/** Admin / internal — read any org profile by id (no session lock). */
export function getOrganizationCompanyProfileForOrg(orgId: string): OrganizationCompanyProfile {
  const org = getCeoOrganizationById(orgId);
  return resolveOrganizationCompanyProfile(org);
}

/**
 * Locked read: only returns real company details when orgId matches the active session.
 * Prevents one signed-in company from reading another company's profile.
 */
export function getOrganizationCompanyProfile(orgId?: string | null): OrganizationCompanyProfile {
  const sessionOrgId = resolveSessionOrgId();
  const requestedId = orgId?.trim() || sessionOrgId;
  if (!sessionOrgId || !requestedId || requestedId !== sessionOrgId) {
    return defaultOrganizationCompanyProfile("Organization");
  }
  const org = getVisibleCeoOrganizationById(sessionOrgId);
  return resolveOrganizationCompanyProfile(org);
}

export function getActiveOrganizationCompanyProfile(): OrganizationCompanyProfile {
  const org = getActiveCeoOrganization();
  if (!org || getActiveCeoOrgId() !== org.id) {
    return defaultOrganizationCompanyProfile("Organization");
  }
  return resolveOrganizationCompanyProfile(org);
}

export function sanitizeOrgFilePrefix(legalName: string): string {
  const cleaned = legalName
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "Organization";
}

export function formatCompanyContactLine(profile: OrganizationCompanyProfile): string {
  const parts = [profile.phone, profile.email, profile.website].map((value) => value.trim()).filter(Boolean);
  return parts.join(" · ");
}

export function formatCompanyPaymentLine(profile: OrganizationCompanyProfile): string {
  const parts: string[] = [];
  if (profile.bankName.trim()) parts.push(profile.bankName.trim());
  if (profile.bankAccount.trim()) parts.push(`A/C ${profile.bankAccount.trim()}`);
  if (profile.ifscCode.trim()) parts.push(`IFSC ${profile.ifscCode.trim()}`);
  return parts.join(" · ");
}

export function buildQuotationIssuerLines(profile: OrganizationCompanyProfile): string[] {
  const lines: string[] = [];
  if (profile.address.trim()) lines.push(profile.address.trim());
  const contact = formatCompanyContactLine(profile);
  if (contact) lines.push(contact);
  if (profile.gstNumber.trim()) lines.push(`GST: ${profile.gstNumber.trim()}`);
  if (profile.panNumber.trim()) lines.push(`PAN: ${profile.panNumber.trim()}`);
  const payment = formatCompanyPaymentLine(profile);
  if (payment) lines.push(`Payments: ${payment}`);
  return lines;
}
