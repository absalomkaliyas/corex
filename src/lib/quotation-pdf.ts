import {
  QUOTATION_DELIVERABLES,
  QUOTATION_SERVICES,
  computeLineAmount,
  formatRupee,
  type ExecutiveQuotation,
} from "@/lib/executive-quotations";
import {
  renderCompanyPdfIssuerHeader,
  stampCompanySealOnAllPdfPages,
} from "@/lib/company-branding";
import {
  getOrganizationCompanyProfile,
  sanitizeOrgFilePrefix,
} from "@/lib/organization-company-profile";
import type { OrganizationCompanyProfile } from "@/lib/executive-admin";

type JsPDFInstance = InstanceType<Awaited<ReturnType<typeof loadJsPDF>>>;

async function loadJsPDF() {
  const { jsPDF } = await import("jspdf");
  return jsPDF;
}

function addWrappedText(
  doc: JsPDFInstance,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 5,
) {
  const lines = doc.splitTextToSize(text, maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function renderIssuerHeader(
  doc: JsPDFInstance,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
  yStart: number,
): number {
  return renderCompanyPdfIssuerHeader(doc, profile, pageWidth, yStart, {
    documentTitle: "QUOTATION",
    maxIssuerLines: 2,
  });
}

async function buildQuotationPdf(quotation: ExecutiveQuotation): Promise<JsPDFInstance> {
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - margin * 2;
  // Always read live MD company profile (emblem & seal) at PDF generation time.
  const company = getOrganizationCompanyProfile();
  let y = renderIssuerHeader(doc, company, pageWidth, 16);

  const section = (title: string) => {
    if (y > 270) {
      doc.addPage();
      y = 16;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(title, margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
  };

  const field = (label: string, value: string) => {
    y = addWrappedText(doc, `${label}: ${value || "—"}`, margin, y, contentWidth);
    y += 1;
  };

  section("Quotation Details");
  field("Quotation No", quotation.quotationNo);
  field("Date", quotation.date);
  field("Valid Until", quotation.validUntil);
  y += 3;

  section("Client Information");
  field("Client Name", quotation.clientName);
  field("Client Company Name", quotation.companyName);
  field("Contact Person", quotation.contactPerson);
  field("Address", quotation.address);
  field("Phone", quotation.phone);
  field("Email", quotation.email);
  y += 3;

  section("Project Information");
  field("Project Name", quotation.projectName);
  field("Project Duration", quotation.projectDuration);
  field("Prepared By", quotation.preparedBy);
  y += 3;

  section("Services Included");
  const selectedServices = QUOTATION_SERVICES.filter((s) => quotation.services[s]);
  y = addWrappedText(
    doc,
    selectedServices.length ? selectedServices.map((s) => `• ${s}`).join("\n") : "—",
    margin,
    y,
    contentWidth,
  );
  if (quotation.servicesOther) {
    y = addWrappedText(doc, `Additional scope: ${quotation.servicesOther}`, margin, y + 2, contentWidth);
  }
  quotation.scopeOfWorkItems.forEach((item) => {
    if (item.description.trim()) {
      y = addWrappedText(doc, `• ${item.description}`, margin, y + 1, contentWidth);
    }
  });
  y += 4;

  section("Cost Breakdown");
  quotation.lineItems.forEach((item) => {
    y = addWrappedText(
      doc,
      `${item.description || "Item"} | Qty: ${item.quantity} | Unit: ${formatRupee(item.unitPrice)} | Amount: ${formatRupee(computeLineAmount(item))}`,
      margin,
      y,
      contentWidth,
    );
  });
  y += 2;
  field("Subtotal", formatRupee(quotation.subtotal));
  field("Discount", formatRupee(quotation.discount));
  field(`GST (${quotation.gstPercent}%)`, formatRupee(quotation.gstAmount));
  doc.setFont("helvetica", "bold");
  y = addWrappedText(doc, `Grand Total: ${formatRupee(quotation.grandTotal)}`, margin, y, contentWidth);
  doc.setFont("helvetica", "normal");
  y += 4;

  section("Payment Schedule");
  quotation.paymentSchedule.forEach((m) => {
    y = addWrappedText(
      doc,
      `${m.milestone}: ${m.percentage}% — ${formatRupee(m.amount)}`,
      margin,
      y,
      contentWidth,
    );
  });
  y += 4;

  section("Deliverables");
  const selectedDeliverables = QUOTATION_DELIVERABLES.filter((d) => quotation.deliverables[d]);
  y = addWrappedText(
    doc,
    selectedDeliverables.length ? selectedDeliverables.map((d) => `• ${d}`).join("\n") : "—",
    margin,
    y,
    contentWidth,
  );
  y += 4;

  section("Warranty & Support");
  field("Support Period", quotation.supportPeriod);
  field("Support Type", quotation.supportType);
  field("Response Time", quotation.responseTime);
  y += 3;

  section("Terms & Conditions");
  quotation.terms.forEach((term) => {
    y = addWrappedText(doc, `• ${term}`, margin, y, contentWidth);
  });
  y += 4;

  section("Executive Approvals");
  field("CMO Approved", quotation.cmoApproved ? "Yes" : "No");
  field("CEO Approved", quotation.ceoApproved ? "Yes" : "No");
  y += 3;

  if (quotation.notes) {
    section("Notes");
    y = addWrappedText(doc, quotation.notes, margin, y, contentWidth);
  }

  stampCompanySealOnAllPdfPages(doc, company, pageWidth);

  return doc;
}

export async function downloadQuotationPdf(quotation: ExecutiveQuotation) {
  const doc = await buildQuotationPdf(quotation);
  doc.save(`${quotation.quotationNo.replace(/\s+/g, "-")}.pdf`);
}

export async function getQuotationPdfBlob(quotation: ExecutiveQuotation): Promise<Blob> {
  const doc = await buildQuotationPdf(quotation);
  return doc.output("blob");
}

export function getQuotationPdfFilename(quotation: ExecutiveQuotation): string {
  const prefix = sanitizeOrgFilePrefix(getOrganizationCompanyProfile().legalName);
  return `${prefix}-${quotation.quotationNo.replace(/\s+/g, "-")}.pdf`;
}
