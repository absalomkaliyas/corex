import { formatAmountForCurrencyKey, formatFinanceDate } from "@/lib/executive-finance";
import type { PersonalExpenseReport } from "@/lib/executive-personal-expenses";
import {
  renderCompanyPdfIssuerHeader,
  stampCompanySealOnAllPdfPages,
} from "@/lib/company-branding";
import {
  getOrganizationCompanyProfile,
  sanitizeOrgFilePrefix,
} from "@/lib/organization-company-profile";
type JsPDFInstance = InstanceType<Awaited<ReturnType<typeof loadJsPDF>>>;

async function loadJsPDF() {
  const { jsPDF } = await import("jspdf");
  return jsPDF;
}

async function buildPersonalExpensePdf(report: PersonalExpenseReport): Promise<JsPDFInstance> {
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const company = getOrganizationCompanyProfile();
  let y = 16;
  const ensureSpace = (needed = 12) => {
    if (y > 280 - needed) {
      doc.addPage();
      y = 16;
    }
  };

  y = renderCompanyPdfIssuerHeader(doc, company, pageWidth, y, { maxIssuerLines: 1 });
  doc.text("Expense Report · CMO Changes", pageWidth / 2, y, { align: "center" });
  y += 8;  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(report.reportTitle, pageWidth / 2, y, { align: "center" });
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(report.periodLabel, pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.setFontSize(9);
  doc.text(report.periodRangeLabel, pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.text(`Scope: ${report.scopeLabel}`, pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString("en-IN")}`, pageWidth / 2, y, {
    align: "center",
  });
  y += 10;

  ensureSpace();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Summary", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const currencyKey = report.sections[0]?.changes[0]?.currencyKey ?? "INR";
  const summaryRows = [
    ["CMO changes recorded", String(report.totalChanges)],
    ["Previous total", formatAmountForCurrencyKey(report.totalPreviousAmount, currencyKey)],
    ["Updated total", formatAmountForCurrencyKey(report.totalNewAmount, currencyKey)],
    [
      "Net change",
      formatAmountForCurrencyKey(report.totalNewAmount - report.totalPreviousAmount, currencyKey),
    ],
  ];

  for (const [label, value] of summaryRows) {
    doc.text(label, margin, y);
    doc.text(value, pageWidth - margin, y, { align: "right" });
    y += 5;
  }
  y += 4;

  if (report.sections.length === 0) {
    ensureSpace();
    doc.text("No CMO expense changes recorded for this period and scope.", margin, y);
  }

  for (const section of report.sections) {
    ensureSpace(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`${section.ownerName} (${section.ownerLabel})`, margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      `Subtotal: ${formatAmountForCurrencyKey(section.subtotalPrevious, currencyKey)} → ${formatAmountForCurrencyKey(section.subtotalNew, currencyKey)}`,
      margin,
      y,
    );
    y += 6;

    const headers = ["Date", "Project", "Expense", "Before", "After"];
    const colWidths = [24, 42, 38, 32, 32];
    doc.setFont("helvetica", "bold");
    let x = margin;
    headers.forEach((header, index) => {
      doc.text(header, x, y);
      x += colWidths[index];
    });
    y += 5;
    doc.setFont("helvetica", "normal");

    for (const change of section.changes) {
      ensureSpace(8);
      x = margin;
      const row = [
        formatFinanceDate(change.changedAt),
        change.projectName,
        change.expenseLabel,
        formatAmountForCurrencyKey(change.previousAmount, change.currencyKey),
        formatAmountForCurrencyKey(change.newAmount, change.currencyKey),
      ];
      row.forEach((cell, index) => {
        const lines = doc.splitTextToSize(cell, colWidths[index] - 1);
        doc.text(lines[0] ?? "", x, y);
        x += colWidths[index];
      });
      y += 5;
      if (change.payeeName || change.note) {
        ensureSpace(6);
        const detail = [change.payeeName ? `Payee: ${change.payeeName}` : "", change.note ?? ""]
          .filter(Boolean)
          .join(" · ");
        doc.setFontSize(7);
        doc.text(detail, margin + 2, y);
        doc.setFontSize(8);
        y += 4;
      }
    }
    y += 4;
  }

  ensureSpace();
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.text(`${company.legalName} · Core X Expense Report`, margin, 285);
  stampCompanySealOnAllPdfPages(doc, company, pageWidth);
  return doc;
}

export function getPersonalExpensePdfFilename(report: PersonalExpenseReport): string {
  const scope = report.scope === "all" ? "all-executives" : report.scope;
  const stamp = new Date().toISOString().slice(0, 10);
  const prefix = sanitizeOrgFilePrefix(getOrganizationCompanyProfile().legalName);
  return `${prefix}-Expense-Report-${report.periodKind}-${scope}-${stamp}.pdf`;
}
export async function downloadPersonalExpenseReportPdf(report: PersonalExpenseReport): Promise<void> {
  const doc = await buildPersonalExpensePdf(report);
  doc.save(getPersonalExpensePdfFilename(report));
}
