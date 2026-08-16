import {
  formatAmountForCurrencyKey,
  formatFinanceDate,
  formatProfitMargin,
  type FinancePeriodKind,
  type FinancePeriodReport,
} from "@/lib/executive-finance";
import type { OrganizationCompanyProfile } from "@/lib/executive-admin";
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

function periodKindLabel(period: FinancePeriodKind): string {
  if (period === "daily") return "Daily";
  if (period === "monthly") return "Monthly";
  if (period === "financial_year") return "Financial Year";
  if (period === "yearly") return "Annual";
  return "All time";
}

function writeCompanyPdfHeader(
  doc: JsPDFInstance,
  profile: OrganizationCompanyProfile,
  pageWidth: number,
  yStart: number,
  subtitle: string,
): number {
  const y = renderCompanyPdfIssuerHeader(doc, profile, pageWidth, yStart, { maxIssuerLines: 2 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(subtitle, pageWidth / 2, y, { align: "center" });
  return y + 8;
}

async function buildFinancePdf(report: FinancePeriodReport): Promise<JsPDFInstance> {
  const jsPDF = await loadJsPDF();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;
  const { summary } = report;
  const currencyKey = summary.currencyKey;
  const company = getOrganizationCompanyProfile();

  const ensureSpace = (needed = 12) => {
    if (y > 280 - needed) {
      doc.addPage();
      y = 16;
    }
  };

  y = writeCompanyPdfHeader(doc, company, pageWidth, y, "Finance & Profit Report");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(`${periodKindLabel(summary.periodKind)} Report`, pageWidth / 2, y, { align: "center" });
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(summary.periodLabel, pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.setFontSize(9);
  doc.text(`Currency: ${summary.currencyLabel}`, pageWidth / 2, y, { align: "center" });
  y += 5;
  doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, pageWidth / 2, y, { align: "center" });
  y += 10;

  ensureSpace();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Summary", margin, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  const summaryRows = [
    ["Net profit", formatAmountForCurrencyKey(summary.totalProfit, currencyKey)],
    ["Revenue", formatAmountForCurrencyKey(summary.totalRevenue, currencyKey)],
    ["Expenses", formatAmountForCurrencyKey(summary.totalExpenses, currencyKey)],
    ["Margin", formatProfitMargin(summary.profitMargin)],
    ["Revenue records", String(summary.revenueEntryCount)],
    ["Expense lines", String(summary.expenseLineCount)],
  ];

  for (const [label, value] of summaryRows) {
    doc.text(label, margin, y);
    doc.text(value, pageWidth - margin, y, { align: "right" });
    y += 5;
  }
  y += 4;

  const writeTableSection = (
    title: string,
    headers: string[],
    rows: string[][],
    colWidths: number[],
  ) => {
    ensureSpace(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(title, margin, y);
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    let x = margin;
    headers.forEach((header, index) => {
      doc.text(header, x, y);
      x += colWidths[index];
    });
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);

    if (rows.length === 0) {
      doc.text("No records in this period.", margin, y);
      y += 8;
      return;
    }

    for (const row of rows) {
      ensureSpace(8);
      x = margin;
      row.forEach((cell, index) => {
        const width = colWidths[index] - 1;
        const lines = doc.splitTextToSize(cell, width);
        doc.text(lines[0] ?? "", x, y);
        x += colWidths[index];
      });
      y += 5;
    }
    y += 4;
  };

  writeTableSection(
    "Revenue",
    ["Date", "Project", "Amount", "Txn ID"],
    report.revenueRows.map((row) => [
      formatFinanceDate(row.date),
      row.projectName,
      formatAmountForCurrencyKey(row.amount, currencyKey),
      row.transactionId ?? "—",
    ]),
    [28, 52, 32, 58],
  );

  writeTableSection(
    "Expenses",
    ["Date", "Project", "Type", "Payee", "Amount"],
    report.expenseRows.map((row) => [
      formatFinanceDate(row.date),
      row.projectName,
      row.expenseType,
      row.paidToName ?? "—",
      formatAmountForCurrencyKey(row.amount, currencyKey),
    ]),
    [24, 40, 34, 38, 34],
  );

  ensureSpace();
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.text(`${company.legalName} · Core X Finance Report`, margin, 285);

  stampCompanySealOnAllPdfPages(doc, company, pageWidth);

  return doc;
}

export function getFinancePdfFilename(report: FinancePeriodReport): string {
  const kind = report.summary.periodKind;
  const stamp = new Date().toISOString().slice(0, 10);
  const prefix = sanitizeOrgFilePrefix(getOrganizationCompanyProfile().legalName);
  return `${prefix}-Finance-${kind}-${stamp}.pdf`;
}

export async function downloadFinanceReportPdf(report: FinancePeriodReport): Promise<void> {
  const doc = await buildFinancePdf(report);
  doc.save(getFinancePdfFilename(report));
}

export async function getFinanceReportPdfBlob(report: FinancePeriodReport): Promise<Blob> {
  const doc = await buildFinancePdf(report);
  return doc.output("blob");
}
