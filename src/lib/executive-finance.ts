import { pushNotification } from "@/lib/executive-notifications";
import { getExecutiveProfile } from "@/lib/executive-profiles";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { loadOrgBucket, loadOrgValue, resolveSessionOrgId, saveOrgBucket, saveOrgValue } from "@/lib/executive-org-scope";
import { formatRupee } from "@/lib/executive-quotations";

export const FINANCE_CURRENCY_OPTIONS = ["INR", "USD", "OTHER"] as const;
export type FinanceCurrencyKind = (typeof FINANCE_CURRENCY_OPTIONS)[number];

export const EXPENSE_RECIPIENT_TYPES = ["staff", "officer", "outsider", "other"] as const;
export type ExpenseRecipientType = (typeof EXPENSE_RECIPIENT_TYPES)[number];

export const EXPENSE_PAYMENT_METHODS = ["gpay", "netbanking", "cash", "other"] as const;
export type ExpensePaymentMethod = (typeof EXPENSE_PAYMENT_METHODS)[number];

export const EXPENSE_TYPE_SUGGESTIONS = [
  "Hosting",
  "Salary",
  "Marketing",
  "Equipment",
  "Travel",
  "Software",
  "Utilities",
  "Vendor",
  "Other",
] as const;

export interface ExpenseLineItem {
  id: string;
  expenseType: string;
  amount: number;
  paidToName?: string;
  recipientType?: ExpenseRecipientType;
  mobileNo?: string;
  bankDetails?: string;
  transactionId?: string;
  paidAt?: number;
  paymentMethod?: ExpensePaymentMethod;
  activityDetails?: string;
  /** Links to CEO employee directory — helps CMO trace payee expenses */
  employeeId?: string;
  /** @deprecated Use expenseType */
  label?: string;
}

export type ExpenseLineInput = {
  expenseType: string;
  amount: number;
  paidToName?: string;
  recipientType?: ExpenseRecipientType | "";
  mobileNo?: string;
  bankDetails?: string;
  transactionId?: string;
  paidAt?: number;
  paymentMethod?: ExpensePaymentMethod | "";
  activityDetails?: string;
  employeeId?: string;
};

export interface ProfitCustomerDetails {
  customerBankId?: string;
  infoNo?: string;
  transactionId?: string;
  mobileNo?: string;
  emailId?: string;
  gstNo?: string;
  workDetails?: string;
}

export interface ProfitEntry {
  id: string;
  projectName: string;
  revenue: number;
  expenses: number;
  expenseItems: ExpenseLineItem[];
  currency: FinanceCurrencyKind;
  customCurrency?: string;
  customerBankId?: string;
  infoNo?: string;
  transactionId?: string;
  mobileNo?: string;
  emailId?: string;
  gstNo?: string;
  workDetails?: string;
  notes?: string;
  recordedAt: number;
  createdAt: number;
  updatedAt: number;
}

export type ProfitRecordInput = {
  projectName: string;
  revenue: number;
  currency: FinanceCurrencyKind;
  customCurrency?: string;
  customerBankId?: string;
  infoNo?: string;
  transactionId?: string;
  mobileNo?: string;
  emailId?: string;
  gstNo?: string;
  workDetails?: string;
  notes?: string;
  recordedAt?: number;
};

export interface CurrencyFinanceSummary {
  currencyKey: string;
  currencyLabel: string;
  totalRevenue: number;
  totalExpenses: number;
  totalProfit: number;
  profitMargin: number;
  entryCount: number;
}

export const FINANCE_PERIOD_OPTIONS = ["daily", "monthly", "financial_year", "yearly", "all"] as const;
export type FinancePeriodKind = (typeof FINANCE_PERIOD_OPTIONS)[number];

/** Financial year starts in April (month index 3). */
export const FINANCE_FY_START_MONTH = 3;

export interface FinanceTotalsOverviewItem {
  periodKind: FinancePeriodKind;
  periodLabel: string;
  shortLabel: string;
  summary: FinancePeriodSummary | null;
}

export interface FinancePeriodSummary extends CurrencyFinanceSummary {
  periodKind: FinancePeriodKind;
  periodLabel: string;
  revenueEntryCount: number;
  expenseLineCount: number;
}

export interface FinancePeriodRevenueRow {
  date: number;
  projectName: string;
  amount: number;
  transactionId?: string;
}

export interface FinancePeriodExpenseRow {
  date: number;
  projectName: string;
  expenseType: string;
  amount: number;
  paidToName?: string;
  paymentMethod?: ExpensePaymentMethod;
}

export interface FinancePeriodReport {
  summary: FinancePeriodSummary;
  revenueRows: FinancePeriodRevenueRow[];
  expenseRows: FinancePeriodExpenseRow[];
}

export interface FinanceChartPoint {
  pointKey: string;
  pointLabel: string;
  revenue: number;
  expenses: number;
  profit: number;
  loss: number;
}

/** @deprecated Use FinanceChartPoint */
export type FinanceMonthlyChartPoint = FinanceChartPoint;

export type FinanceChartView = "monthly" | "yearly" | "all";

export interface FinanceChartDataset {
  view: FinanceChartView;
  viewLabel: string;
  currencyKey: string;
  currencyLabel: string;
  pointCount: number;
  points: FinanceChartPoint[];
  totals: {
    totalRevenue: number;
    totalExpenses: number;
    totalProfit: number;
    totalLoss: number;
    netProfit: number;
    profitMargin: number;
  } | null;
}

export interface ProfitProjectGroup {
  projectName: string;
  entries: ProfitEntry[];
  byCurrency: CurrencyFinanceSummary[];
}

/** @deprecated Use getFinanceSummariesByCurrency — kept for single-currency fallback */
export interface FinanceSummary {
  totalRevenue: number;
  totalExpenses: number;
  totalProfit: number;
  profitMargin: number;
  entryCount: number;
  projectCount: number;
}

const STORAGE_KEY = "netzor-executive-finance-v3-org";
const SETTINGS_KEY = "netzor-executive-finance-settings-v2-org";
export const FINANCE_SYNC_EVENT = "netzor-finance-sync";

export interface FinanceCurrencyLock {
  currency: FinanceCurrencyKind;
  customCurrency?: string;
  currencyKey: string;
  lockedAt: number;
}

interface FinanceSettings {
  currencyLock?: FinanceCurrencyLock;
}

function entryToLock(entry: ProfitEntry): FinanceCurrencyLock {
  return {
    currency: entry.currency,
    customCurrency: entry.customCurrency,
    currencyKey: getCurrencyKey(entry),
    lockedAt: Date.now(),
  };
}

function lockFromInput(input: {
  currency: FinanceCurrencyKind;
  customCurrency?: string;
}): FinanceCurrencyLock {
  const customCurrency =
    input.currency === "OTHER" ? input.customCurrency?.trim().toUpperCase() : undefined;
  return {
    currency: input.currency,
    customCurrency,
    currencyKey: getCurrencyKey({ currency: input.currency, customCurrency }),
    lockedAt: Date.now(),
  };
}

function loadSettings(): FinanceSettings {
  const orgId = resolveSessionOrgId();
  if (!orgId) return {};
  return loadOrgValue<FinanceSettings>(SETTINGS_KEY, orgId, {});
}

function saveSettings(settings: FinanceSettings) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgValue(SETTINGS_KEY, orgId, settings);
}

function ensureCurrencyLockFromExistingEntries(): FinanceCurrencyLock | null {
  const existing = loadSettings().currencyLock;
  if (existing) return existing;

  const entries = loadAll().sort((a, b) => a.createdAt - b.createdAt);
  if (entries.length === 0) return null;

  const lock = entryToLock(entries[0]);
  saveSettings({ currencyLock: lock });
  return lock;
}

export function getFinanceCurrencyLock(): FinanceCurrencyLock | null {
  return loadSettings().currencyLock ?? ensureCurrencyLockFromExistingEntries();
}

export function isFinanceCurrencyLocked(): boolean {
  return getFinanceCurrencyLock() !== null;
}

export function getLockedCurrencyLabel(): string | null {
  const lock = getFinanceCurrencyLock();
  if (!lock) return null;
  return getCurrencyLabel(lock);
}

function applyCurrencyLock<T extends { currency: FinanceCurrencyKind; customCurrency?: string }>(
  input: T,
): T | null {
  const lock = getFinanceCurrencyLock();
  if (!lock) return input;

  const inputKey = getCurrencyKey({
    currency: input.currency,
    customCurrency: input.customCurrency,
  });
  if (inputKey !== lock.currencyKey) return null;

  return {
    ...input,
    currency: lock.currency,
    customCurrency: lock.customCurrency,
  };
}

function setFinanceCurrencyLock(input: {
  currency: FinanceCurrencyKind;
  customCurrency?: string;
}): FinanceCurrencyLock {
  const lock = lockFromInput(input);
  saveSettings({ currencyLock: lock });
  return lock;
}

export function isFinanceManager(role: ExecutiveRoleId): boolean {
  return role === "cmo";
}

export function isFinanceReportViewer(role: ExecutiveRoleId): boolean {
  return role === "cmo" || role === "ceo";
}

export function isFinanceFolderViewer(role: ExecutiveRoleId): boolean {
  return role === "cmo" || role === "ceo";
}

export function computeProfit(revenue: number, expenses: number): number {
  return revenue - expenses;
}

export function splitProfitAndLoss(netAmount: number): { profit: number; loss: number } {
  if (netAmount >= 0) return { profit: netAmount, loss: 0 };
  return { profit: 0, loss: -netAmount };
}

export function computeProfitMargin(revenue: number, profit: number): number {
  if (revenue <= 0) return 0;
  return (profit / revenue) * 100;
}

export function sumExpenseItems(items: ExpenseLineItem[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0);
}

export function getExpenseTypeLabel(item: Pick<ExpenseLineItem, "expenseType" | "label">): string {
  return item.expenseType?.trim() || item.label?.trim() || "Expense";
}

export function formatExpenseRecipientType(type?: ExpenseRecipientType): string {
  if (type === "staff") return "Staff";
  if (type === "officer") return "Officer";
  if (type === "outsider") return "Outsider";
  if (type === "other") return "Other";
  return "";
}

export function formatExpensePaymentMethod(method?: ExpensePaymentMethod): string {
  if (method === "gpay") return "GPay / UPI";
  if (method === "netbanking") return "Net banking";
  if (method === "cash") return "Liquid / cash";
  if (method === "other") return "Other";
  return "";
}

export function hasExpenseLineDetails(item: ExpenseLineItem): boolean {
  return Boolean(
    item.paidToName?.trim() ||
      item.recipientType ||
      item.mobileNo?.trim() ||
      item.bankDetails?.trim() ||
      item.transactionId?.trim() ||
      item.paidAt ||
      item.paymentMethod ||
      item.activityDetails?.trim() ||
      item.employeeId,
  );
}

function normalizeExpenseItem(
  item: ExpenseLineItem & { label?: string; expenseType?: string },
): ExpenseLineItem {
  const expenseType = trimOptional(item.expenseType) ?? trimOptional(item.label) ?? "Expense";
  const recipientType = EXPENSE_RECIPIENT_TYPES.includes(item.recipientType as ExpenseRecipientType)
    ? item.recipientType
    : undefined;
  const paymentMethod = EXPENSE_PAYMENT_METHODS.includes(item.paymentMethod as ExpensePaymentMethod)
    ? item.paymentMethod
    : undefined;

  return {
    id: item.id,
    expenseType,
    amount: item.amount,
    paidToName: trimOptional(item.paidToName),
    recipientType,
    mobileNo: trimOptional(item.mobileNo),
    bankDetails: trimOptional(item.bankDetails),
    transactionId: trimOptional(item.transactionId),
    paidAt: item.paidAt,
    paymentMethod,
    activityDetails: trimOptional(item.activityDetails),
    employeeId: trimOptional(item.employeeId),
  };
}

export function sanitizeExpenseItems(items: ExpenseLineInput[]): ExpenseLineItem[] {
  const now = Date.now();
  return items
    .map((item, index) =>
      normalizeExpenseItem({
        id: `EX-${now}-${index}`,
        expenseType: item.expenseType.trim(),
        amount: item.amount,
        paidToName: item.paidToName,
        recipientType: item.recipientType || undefined,
        mobileNo: item.mobileNo,
        bankDetails: item.bankDetails,
        transactionId: item.transactionId,
        paidAt: item.paidAt,
        paymentMethod: item.paymentMethod || undefined,
        activityDetails: item.activityDetails,
        employeeId: item.employeeId,
      }),
    )
    .filter((item) => item.expenseType && item.amount >= 0);
}

export function getEntryExpenseItems(entry: ProfitEntry): ExpenseLineItem[] {
  if (entry.expenseItems?.length) {
    return entry.expenseItems.map((item) => normalizeExpenseItem(item));
  }
  if (entry.expenses > 0) {
    return [
      normalizeExpenseItem({
        id: "legacy",
        expenseType: "General expenses",
        amount: entry.expenses,
      }),
    ];
  }
  return [];
}

export function getEntryExpenses(entry: ProfitEntry): number {
  const items = getEntryExpenseItems(entry);
  return items.length > 0 ? sumExpenseItems(items) : entry.expenses;
}

function trimOptional(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

function pickCustomerDetails(entry: ProfitEntry): ProfitCustomerDetails {
  return {
    customerBankId: entry.customerBankId,
    infoNo: entry.infoNo,
    transactionId: entry.transactionId,
    mobileNo: entry.mobileNo,
    emailId: entry.emailId,
    gstNo: entry.gstNo,
    workDetails: entry.workDetails,
  };
}

function normalizeCustomerInput(input: ProfitRecordInput): ProfitCustomerDetails {
  return {
    customerBankId: trimOptional(input.customerBankId),
    infoNo: trimOptional(input.infoNo),
    transactionId: trimOptional(input.transactionId),
    mobileNo: trimOptional(input.mobileNo),
    emailId: trimOptional(input.emailId),
    gstNo: trimOptional(input.gstNo),
    workDetails: trimOptional(input.workDetails),
  };
}

export function getLatestProjectProfile(projectName: string): ProfitEntry | null {
  const key = projectName.trim().toLowerCase();
  if (!key) return null;
  const match = loadAll()
    .filter((entry) => entry.projectName.trim().toLowerCase() === key)
    .sort((a, b) => b.recordedAt - a.recordedAt)[0];
  return match ?? null;
}

export function hasProfitRecordDetails(entry: ProfitEntry): boolean {
  const details = pickCustomerDetails(entry);
  return Object.values(details).some((value) => Boolean(value?.trim()));
}

function normalizeEntry(
  entry: ProfitEntry & { currency?: FinanceCurrencyKind; expenseItems?: ExpenseLineItem[] },
): ProfitEntry {
  const expenseItems =
    entry.expenseItems && entry.expenseItems.length > 0
      ? entry.expenseItems.map((item) =>
          normalizeExpenseItem({
            ...item,
            id: item.id,
            label: item.label,
            expenseType: item.expenseType,
            amount: item.amount,
          }),
        )
      : entry.expenses > 0
        ? [
            normalizeExpenseItem({
              id: `legacy-${entry.id}`,
              expenseType: "General expenses",
              amount: entry.expenses,
            }),
          ]
        : [];

  return {
    ...entry,
    currency: entry.currency ?? "INR",
    customCurrency: entry.customCurrency?.trim() || undefined,
    customerBankId: trimOptional(entry.customerBankId),
    infoNo: trimOptional(entry.infoNo),
    transactionId: trimOptional(entry.transactionId),
    mobileNo: trimOptional(entry.mobileNo),
    emailId: trimOptional(entry.emailId),
    gstNo: trimOptional(entry.gstNo),
    workDetails: trimOptional(entry.workDetails),
    notes: trimOptional(entry.notes),
    expenseItems,
    expenses: sumExpenseItems(expenseItems),
  };
}

function loadAll(): ProfitEntry[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<ProfitEntry>(STORAGE_KEY, orgId, normalizeEntry);
}

function saveAll(entries: ProfitEntry[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, entries);
}

export function broadcastFinanceSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(FINANCE_SYNC_EVENT));
}

export function getCurrencyKey(entry: Pick<ProfitEntry, "currency" | "customCurrency">): string {
  if (entry.currency === "INR") return "INR";
  if (entry.currency === "USD") return "USD";
  return entry.customCurrency?.trim().toUpperCase() || "OTHER";
}

export function getCurrencyLabel(entry: Pick<ProfitEntry, "currency" | "customCurrency">): string {
  if (entry.currency === "INR") return "INR (₹)";
  if (entry.currency === "USD") return "USD ($)";
  const code = entry.customCurrency?.trim().toUpperCase();
  return code ? `${code}` : "Other currency";
}

export function getCurrencySymbol(entry: Pick<ProfitEntry, "currency" | "customCurrency">): string {
  if (entry.currency === "INR") return "₹";
  if (entry.currency === "USD") return "$";
  return entry.customCurrency?.trim().toUpperCase() || "¤";
}

export function formatFinanceAmount(
  amount: number,
  currency: FinanceCurrencyKind,
  customCurrency?: string,
): string {
  if (currency === "INR") return formatRupee(amount);
  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  const code = customCurrency?.trim().toUpperCase() || "OTHER";
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${code} ${formatted}`;
}

export function formatEntryAmount(amount: number, entry: ProfitEntry): string {
  return formatFinanceAmount(amount, entry.currency, entry.customCurrency);
}

function buildCurrencySummary(
  entries: ProfitEntry[],
  currencyKey: string,
  sample: ProfitEntry,
): CurrencyFinanceSummary {
  const totalRevenue = entries.reduce((sum, e) => sum + e.revenue, 0);
  const totalExpenses = entries.reduce((sum, e) => sum + getEntryExpenses(e), 0);
  const totalProfit = computeProfit(totalRevenue, totalExpenses);
  return {
    currencyKey,
    currencyLabel: getCurrencyLabel(sample),
    totalRevenue,
    totalExpenses,
    totalProfit,
    profitMargin: computeProfitMargin(totalRevenue, totalProfit),
    entryCount: entries.length,
  };
}

export function getFinanceSummariesByCurrency(): CurrencyFinanceSummary[] {
  const entries = loadProfitEntries();
  const map = new Map<string, ProfitEntry[]>();
  for (const entry of entries) {
    const key = getCurrencyKey(entry);
    const list = map.get(key) ?? [];
    list.push(entry);
    map.set(key, list);
  }
  const summaries = Array.from(map.entries()).map(([currencyKey, items]) =>
    buildCurrencySummary(items, currencyKey, items[0]),
  );

  const lock = getFinanceCurrencyLock();
  if (lock) {
    return summaries.filter((s) => s.currencyKey === lock.currencyKey);
  }
  return summaries.sort((a, b) => a.currencyLabel.localeCompare(b.currencyLabel));
}

export function getFinanceSummaryForCurrency(currencyKey: string): CurrencyFinanceSummary | null {
  const entries = loadProfitEntries().filter((e) => getCurrencyKey(e) === currencyKey);
  if (entries.length === 0) return null;
  return buildCurrencySummary(entries, currencyKey, entries[0]);
}

export function getExpenseItemDate(entry: ProfitEntry, item: ExpenseLineItem): number {
  return item.paidAt ?? entry.recordedAt;
}

export function getFinanceFinancialYearStart(now = new Date()): number {
  const year = now.getFullYear();
  return now.getMonth() >= FINANCE_FY_START_MONTH ? year : year - 1;
}

export function getFinanceFinancialYearRange(fyStartYear: number): {
  start: number;
  end: number;
  label: string;
  rangeLabel: string;
} {
  const start = new Date(fyStartYear, FINANCE_FY_START_MONTH, 1, 0, 0, 0, 0).getTime();
  const end = new Date(fyStartYear + 1, FINANCE_FY_START_MONTH, 0, 23, 59, 59, 999).getTime();
  const endYearShort = String(fyStartYear + 1).slice(-2);
  return {
    start,
    end,
    label: `FY ${fyStartYear}-${endYearShort}`,
    rangeLabel: `Apr ${fyStartYear} – Mar ${fyStartYear + 1}`,
  };
}

export function getFinanceFinancialYearOptions(count = 6): number[] {
  const current = getFinanceFinancialYearStart();
  return Array.from({ length: count }, (_, index) => current - index);
}

export function getPeriodRange(
  period: FinancePeriodKind,
  anchor: Date,
): { start: number; end: number } | null {
  if (period === "all") return null;

  if (period === "daily") {
    const start = new Date(anchor);
    start.setHours(0, 0, 0, 0);
    const end = new Date(anchor);
    end.setHours(23, 59, 59, 999);
    return { start: start.getTime(), end: end.getTime() };
  }

  if (period === "monthly") {
    const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start: start.getTime(), end: end.getTime() };
  }

  if (period === "financial_year") {
    const fyStart =
      anchor.getMonth() >= FINANCE_FY_START_MONTH ? anchor.getFullYear() : anchor.getFullYear() - 1;
    const fy = getFinanceFinancialYearRange(fyStart);
    return { start: fy.start, end: fy.end };
  }

  const start = new Date(anchor.getFullYear(), 0, 1, 0, 0, 0, 0);
  const end = new Date(anchor.getFullYear(), 11, 31, 23, 59, 59, 999);
  return { start: start.getTime(), end: end.getTime() };
}

export function isTimestampInPeriod(
  timestamp: number,
  period: FinancePeriodKind,
  anchor: Date,
): boolean {
  const range = getPeriodRange(period, anchor);
  if (!range) return true;
  return timestamp >= range.start && timestamp <= range.end;
}

export function formatFinancePeriodLabel(period: FinancePeriodKind, anchor: Date): string {
  if (period === "all") return "All time";
  if (period === "daily") {
    return anchor.toLocaleDateString("en-US", {
      weekday: "short",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }
  if (period === "monthly") {
    return anchor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  if (period === "financial_year") {
    const fyStart =
      anchor.getMonth() >= FINANCE_FY_START_MONTH ? anchor.getFullYear() : anchor.getFullYear() - 1;
    return getFinanceFinancialYearRange(fyStart).rangeLabel;
  }
  return `Annual ${anchor.getFullYear()}`;
}

export function shiftFinancePeriodAnchor(
  anchor: Date,
  period: FinancePeriodKind,
  delta: number,
): Date {
  const next = new Date(anchor);
  if (period === "daily") next.setDate(next.getDate() + delta);
  else if (period === "monthly") next.setMonth(next.getMonth() + delta);
  else if (period === "financial_year") {
    const fyStart =
      anchor.getMonth() >= FINANCE_FY_START_MONTH ? anchor.getFullYear() : anchor.getFullYear() - 1;
    return new Date(fyStart + delta, FINANCE_FY_START_MONTH, 1);
  }
  else if (period === "yearly") next.setFullYear(next.getFullYear() + delta);
  return next;
}

export function buildFinancePeriodReport(
  entries: ProfitEntry[],
  currencyKey: string,
  period: FinancePeriodKind,
  anchor: Date,
): FinancePeriodReport | null {
  const filteredEntries = entries.filter((entry) => getCurrencyKey(entry) === currencyKey);
  if (filteredEntries.length === 0 && period === "all") return null;

  const sample = filteredEntries[0] ?? entries.find((entry) => getCurrencyKey(entry) === currencyKey);
  if (!sample && period !== "all") {
    return {
      summary: {
        currencyKey,
        currencyLabel: currencyKey === "INR" ? "INR (₹)" : currencyKey === "USD" ? "USD ($)" : currencyKey,
        totalRevenue: 0,
        totalExpenses: 0,
        totalProfit: 0,
        profitMargin: 0,
        entryCount: 0,
        periodKind: period,
        periodLabel: formatFinancePeriodLabel(period, anchor),
        revenueEntryCount: 0,
        expenseLineCount: 0,
      },
      revenueRows: [],
      expenseRows: [],
    };
  }

  const revenueRows: FinancePeriodRevenueRow[] = [];
  const expenseRows: FinancePeriodExpenseRow[] = [];
  let totalRevenue = 0;
  let totalExpenses = 0;

  for (const entry of filteredEntries) {
    if (isTimestampInPeriod(entry.recordedAt, period, anchor)) {
      totalRevenue += entry.revenue;
      revenueRows.push({
        date: entry.recordedAt,
        projectName: entry.projectName,
        amount: entry.revenue,
        transactionId: entry.transactionId,
      });
    }

    for (const item of getEntryExpenseItems(entry)) {
      const expenseDate = getExpenseItemDate(entry, item);
      if (!isTimestampInPeriod(expenseDate, period, anchor)) continue;
      totalExpenses += item.amount;
      expenseRows.push({
        date: expenseDate,
        projectName: entry.projectName,
        expenseType: getExpenseTypeLabel(item),
        amount: item.amount,
        paidToName: item.paidToName,
        paymentMethod: item.paymentMethod,
      });
    }
  }

  const totalProfit = computeProfit(totalRevenue, totalExpenses);
  const labelSample = sample ?? ({
    currency: currencyKey === "INR" ? "INR" : currencyKey === "USD" ? "USD" : "OTHER",
    customCurrency: currencyKey !== "INR" && currencyKey !== "USD" ? currencyKey : undefined,
  } as ProfitEntry);

  revenueRows.sort((a, b) => b.date - a.date);
  expenseRows.sort((a, b) => b.date - a.date);

  return {
    summary: {
      currencyKey,
      currencyLabel: getCurrencyLabel(labelSample),
      totalRevenue,
      totalExpenses,
      totalProfit,
      profitMargin: computeProfitMargin(totalRevenue, totalProfit),
      entryCount: revenueRows.length + expenseRows.length,
      periodKind: period,
      periodLabel: formatFinancePeriodLabel(period, anchor),
      revenueEntryCount: revenueRows.length,
      expenseLineCount: expenseRows.length,
    },
    revenueRows,
    expenseRows,
  };
}

export function getFinanceSummaryForPeriod(
  entries: ProfitEntry[],
  currencyKey: string,
  period: FinancePeriodKind,
  anchor: Date,
): FinancePeriodSummary | null {
  if (period === "all") {
    const summary = getFinanceSummaryForCurrency(currencyKey);
    if (!summary) return null;
    return {
      ...summary,
      periodKind: "all",
      periodLabel: formatFinancePeriodLabel("all", anchor),
      revenueEntryCount: entries.filter((entry) => getCurrencyKey(entry) === currencyKey).length,
      expenseLineCount: entries
        .filter((entry) => getCurrencyKey(entry) === currencyKey)
        .reduce((sum, entry) => sum + getEntryExpenseItems(entry).length, 0),
    };
  }

  return buildFinancePeriodReport(entries, currencyKey, period, anchor)?.summary ?? null;
}

export function buildFinanceTotalsOverview(
  entries: ProfitEntry[],
  currencyKey: string,
  anchor: Date,
): FinanceTotalsOverviewItem[] {
  const kinds: { kind: FinancePeriodKind; shortLabel: string }[] = [
    { kind: "daily", shortLabel: "Daily" },
    { kind: "monthly", shortLabel: "Monthly" },
    { kind: "financial_year", shortLabel: "Financial year" },
    { kind: "yearly", shortLabel: "Annual" },
    { kind: "all", shortLabel: "All time" },
  ];

  return kinds.map(({ kind, shortLabel }) => {
    const summary = getFinanceSummaryForPeriod(entries, currencyKey, kind, anchor);
    return {
      periodKind: kind,
      periodLabel: summary?.periodLabel ?? formatFinancePeriodLabel(kind, anchor),
      shortLabel,
      summary,
    };
  });
}

export function getFinanceChartDataset(
  view: FinanceChartView = "monthly",
  pointCount = 6,
): FinanceChartDataset {
  const entries = loadProfitEntries();
  const lock = getFinanceCurrencyLock();
  let currencyKey = lock?.currencyKey ?? "INR";
  let currencyLabel = lock ? getCurrencyLabel(lock) : "INR (₹)";

  if (!lock && entries.length > 0) {
    currencyKey = getCurrencyKey(entries[0]);
    currencyLabel = getCurrencyLabel(entries[0]);
  }

  const points: FinanceChartPoint[] = [];
  const now = new Date();

  if (view === "monthly") {
    for (let index = pointCount - 1; index >= 0; index -= 1) {
      const anchor = new Date(now.getFullYear(), now.getMonth() - index, 1);
      const report = buildFinancePeriodReport(entries, currencyKey, "monthly", anchor);
      const net = report?.summary.totalProfit ?? 0;
      const split = splitProfitAndLoss(net);
      points.push({
        pointKey: `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, "0")}`,
        pointLabel: anchor.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
        revenue: report?.summary.totalRevenue ?? 0,
        expenses: report?.summary.totalExpenses ?? 0,
        profit: split.profit,
        loss: split.loss,
      });
    }
  } else if (view === "yearly") {
    const yearCount = Math.min(pointCount, 5);
    for (let index = yearCount - 1; index >= 0; index -= 1) {
      const year = now.getFullYear() - index;
      const anchor = new Date(year, 0, 1);
      const report = buildFinancePeriodReport(entries, currencyKey, "yearly", anchor);
      const net = report?.summary.totalProfit ?? 0;
      const split = splitProfitAndLoss(net);
      points.push({
        pointKey: String(year),
        pointLabel: String(year),
        revenue: report?.summary.totalRevenue ?? 0,
        expenses: report?.summary.totalExpenses ?? 0,
        profit: split.profit,
        loss: split.loss,
      });
    }
  } else {
    const allTime = getFinanceSummaryForCurrency(currencyKey);
    if (allTime) {
      const split = splitProfitAndLoss(allTime.totalProfit);
      points.push({
        pointKey: "all",
        pointLabel: "All",
        revenue: allTime.totalRevenue,
        expenses: allTime.totalExpenses,
        profit: split.profit,
        loss: split.loss,
      });
    }
  }

  const totalRevenue = points.reduce((sum, point) => sum + point.revenue, 0);
  const totalExpenses = points.reduce((sum, point) => sum + point.expenses, 0);
  const netProfit = totalRevenue - totalExpenses;
  const split = splitProfitAndLoss(netProfit);

  const viewLabel =
    view === "monthly" ? "Monthly" : view === "yearly" ? "Annual" : "All time";

  return {
    view,
    viewLabel,
    currencyKey,
    currencyLabel,
    pointCount: points.length,
    points,
    totals:
      points.length > 0
        ? {
            totalRevenue,
            totalExpenses,
            totalProfit: split.profit,
            totalLoss: split.loss,
            netProfit,
            profitMargin: computeProfitMargin(totalRevenue, netProfit),
          }
        : null,
  };
}

export interface FinanceChartPanel {
  view: FinanceChartView;
  viewLabel: string;
  points: FinanceChartPoint[];
  totals: FinanceChartDataset["totals"];
}

export interface FinanceChartPanels {
  currencyKey: string;
  currencyLabel: string;
  panels: FinanceChartPanel[];
}

export function getFinanceChartPanels(pointCount = 6): FinanceChartPanels {
  const monthly = getFinanceChartDataset("monthly", pointCount);
  const yearly = getFinanceChartDataset("yearly", pointCount);
  const all = getFinanceChartDataset("all", pointCount);

  return {
    currencyKey: monthly.currencyKey,
    currencyLabel: monthly.currencyLabel,
    panels: [
      {
        view: "monthly",
        viewLabel: monthly.viewLabel,
        points: monthly.points,
        totals: monthly.totals,
      },
      {
        view: "yearly",
        viewLabel: yearly.viewLabel,
        points: yearly.points,
        totals: yearly.totals,
      },
      {
        view: "all",
        viewLabel: all.viewLabel,
        points: all.points,
        totals: all.totals,
      },
    ],
  };
}

export function loadProfitEntries(): ProfitEntry[] {
  const lock = getFinanceCurrencyLock();
  const all = loadAll().sort((a, b) => b.recordedAt - a.recordedAt);
  if (!lock) return all;
  return all.filter((e) => getCurrencyKey(e) === lock.currencyKey);
}

export function groupProfitsByProject(entries: ProfitEntry[]): ProfitProjectGroup[] {
  const map = new Map<string, ProfitEntry[]>();
  for (const entry of entries) {
    const key = entry.projectName.trim() || "General";
    const list = map.get(key) ?? [];
    list.push(entry);
    map.set(key, list);
  }
  return Array.from(map.entries())
    .map(([projectName, projectEntries]) => {
      const sorted = projectEntries.sort((a, b) => b.recordedAt - a.recordedAt);
      const currencyMap = new Map<string, ProfitEntry[]>();
      for (const entry of sorted) {
        const key = getCurrencyKey(entry);
        const list = currencyMap.get(key) ?? [];
        list.push(entry);
        currencyMap.set(key, list);
      }
      const byCurrency = Array.from(currencyMap.entries()).map(([currencyKey, items]) =>
        buildCurrencySummary(items, currencyKey, items[0]),
      );
      return { projectName, entries: sorted, byCurrency };
    })
    .sort((a, b) => a.projectName.localeCompare(b.projectName));
}

/** Legacy aggregate — only meaningful when all entries share one currency */
export function getFinanceSummary(): FinanceSummary {
  const entries = loadProfitEntries();
  const totalRevenue = entries.reduce((sum, e) => sum + e.revenue, 0);
  const totalExpenses = entries.reduce((sum, e) => sum + getEntryExpenses(e), 0);
  const totalProfit = computeProfit(totalRevenue, totalExpenses);
  const projects = new Set(entries.map((e) => e.projectName.trim() || "General"));
  return {
    totalRevenue,
    totalExpenses,
    totalProfit,
    profitMargin: computeProfitMargin(totalRevenue, totalProfit),
    entryCount: entries.length,
    projectCount: projects.size,
  };
}

export function getProjectNamesFromFinance(): string[] {
  const names = new Set<string>();
  for (const entry of loadProfitEntries()) {
    names.add(entry.projectName.trim() || "General");
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export function getUsedCurrencyKeys(): string[] {
  const lock = getFinanceCurrencyLock();
  if (lock) return [lock.currencyKey];
  const keys = new Set<string>();
  for (const entry of loadAll()) {
    keys.add(getCurrencyKey(entry));
  }
  return Array.from(keys).sort((a, b) => a.localeCompare(b));
}

export function createProfitEntry(input: ProfitRecordInput): ProfitEntry | null {
  const projectName = input.projectName.trim();
  if (!projectName) return null;
  if (input.revenue < 0) return null;
  if (input.currency === "OTHER" && !input.customCurrency?.trim() && !getFinanceCurrencyLock()) return null;

  const expenseItems: ExpenseLineItem[] = [];
  const expenses = 0;
  const customer = normalizeCustomerInput(input);

  const lockedCurrency = applyCurrencyLock({
    currency: input.currency,
    customCurrency: input.customCurrency,
  });
  if (!lockedCurrency) return null;

  const isFirstEntry = loadAll().length === 0;
  if (isFirstEntry && !getFinanceCurrencyLock()) {
    setFinanceCurrencyLock(lockedCurrency);
  }

  const now = Date.now();
  const entry: ProfitEntry = {
    id: `PF-${now}`,
    projectName,
    revenue: input.revenue,
    expenses,
    expenseItems,
    currency: lockedCurrency.currency,
    customCurrency:
      lockedCurrency.currency === "OTHER"
        ? lockedCurrency.customCurrency?.trim().toUpperCase()
        : undefined,
    ...customer,
    notes: trimOptional(input.notes),
    recordedAt: input.recordedAt ?? now,
    createdAt: now,
    updatedAt: now,
  };

  saveAll([entry, ...loadAll()]);
  broadcastFinanceSync();

  const profit = computeProfit(entry.revenue, entry.expenses);
  pushNotification({
    title: "Profit recorded",
    message: `CMO added profit for "${projectName}": ${formatEntryAmount(profit, entry)} (${formatEntryAmount(entry.revenue, entry)} revenue).`,
    category: "project",
    actorRole: "cmo",
    targetRoles: ["ceo"],
  });

  return entry;
}

export function updateProfitEntry(id: string, input: ProfitRecordInput): ProfitEntry | null {
  const projectName = input.projectName.trim();
  if (!projectName) return null;
  if (input.revenue < 0) return null;
  if (input.currency === "OTHER" && !input.customCurrency?.trim() && !getFinanceCurrencyLock()) return null;

  const lockedCurrency = applyCurrencyLock({
    currency: input.currency,
    customCurrency: input.customCurrency,
  });
  if (!lockedCurrency) return null;

  const customer = normalizeCustomerInput(input);

  const all = loadAll();
  const index = all.findIndex((e) => e.id === id);
  if (index === -1) return null;

  const existing = all[index];
  const expenseItems = getEntryExpenseItems(existing);
  const expenses = getEntryExpenses(existing);

  const updated: ProfitEntry = {
    ...existing,
    projectName,
    revenue: input.revenue,
    expenses,
    expenseItems,
    currency: lockedCurrency.currency,
    customCurrency:
      lockedCurrency.currency === "OTHER"
        ? lockedCurrency.customCurrency?.trim().toUpperCase()
        : undefined,
    ...customer,
    notes: trimOptional(input.notes),
    recordedAt: input.recordedAt ?? all[index].recordedAt,
    updatedAt: Date.now(),
  };
  all[index] = updated;
  saveAll(all);
  broadcastFinanceSync();
  return updated;
}

export function updateProfitEntryExpenses(id: string, items: ExpenseLineInput[]): ProfitEntry | null {
  const all = loadAll();
  const index = all.findIndex((e) => e.id === id);
  if (index === -1) return null;

  const expenseItems = sanitizeExpenseItems(items);
  const expenses = sumExpenseItems(expenseItems);
  if (expenses < 0) return null;

  const updated: ProfitEntry = {
    ...all[index],
    expenseItems,
    expenses,
    updatedAt: Date.now(),
  };
  all[index] = updated;
  saveAll(all);
  broadcastFinanceSync();
  return updated;
}

export function expenseItemToInput(item: ExpenseLineItem): ExpenseLineInput {
  return {
    expenseType: item.expenseType,
    amount: item.amount,
    paidToName: item.paidToName,
    recipientType: item.recipientType ?? "",
    mobileNo: item.mobileNo,
    bankDetails: item.bankDetails,
    transactionId: item.transactionId,
    paidAt: item.paidAt,
    paymentMethod: item.paymentMethod ?? "",
    activityDetails: item.activityDetails,
    employeeId: item.employeeId,
  };
}

export function updateProfitEntryExpenseLine(
  profitEntryId: string,
  expenseItemId: string,
  input: ExpenseLineInput,
): ProfitEntry | null {
  const all = loadAll();
  const index = all.findIndex((e) => e.id === profitEntryId);
  if (index === -1) return null;

  const entry = all[index];
  const items = getEntryExpenseItems(entry);
  const itemIndex = items.findIndex((item) => item.id === expenseItemId);
  if (itemIndex === -1) return null;

  const updatedItem = normalizeExpenseItem({
    id: expenseItemId,
    expenseType: input.expenseType,
    amount: input.amount,
    paidToName: input.paidToName,
    recipientType: input.recipientType || undefined,
    mobileNo: input.mobileNo,
    bankDetails: input.bankDetails,
    transactionId: input.transactionId,
    paidAt: input.paidAt,
    paymentMethod: input.paymentMethod || undefined,
    activityDetails: input.activityDetails,
    employeeId: input.employeeId,
  });

  if (!updatedItem.expenseType || updatedItem.amount < 0) return null;

  const nextItems = [...items];
  nextItems[itemIndex] = updatedItem;
  const expenses = sumExpenseItems(nextItems);

  const updated: ProfitEntry = {
    ...entry,
    expenseItems: nextItems,
    expenses,
    updatedAt: Date.now(),
  };
  all[index] = updated;
  saveAll(all);
  broadcastFinanceSync();
  return updated;
}

export function deleteProfitEntry(id: string): boolean {
  const all = loadAll();
  const next = all.filter((e) => e.id !== id);
  if (next.length === all.length) return false;
  saveAll(next);
  broadcastFinanceSync();
  return true;
}

export type FinanceSearchMatchKind = "revenue" | "expense";

export interface FinanceSearchResult {
  id: string;
  matchKind: FinanceSearchMatchKind;
  entry: ProfitEntry;
  expenseItem?: ExpenseLineItem;
  matchedFields: string[];
}

function searchFieldMatches(value: string | undefined, query: string): boolean {
  return Boolean(value?.toLowerCase().includes(query));
}

function collectRevenueMatches(entry: ProfitEntry, query: string): string[] {
  const matched: string[] = [];
  if (searchFieldMatches(entry.projectName, query)) matched.push("Company / project");
  if (searchFieldMatches(entry.transactionId, query)) matched.push("Transaction ID");
  if (searchFieldMatches(entry.mobileNo, query)) matched.push("Customer mobile");
  if (searchFieldMatches(entry.emailId, query)) matched.push("Mail ID");
  if (searchFieldMatches(entry.customerBankId, query)) matched.push("Bank ID");
  if (searchFieldMatches(entry.infoNo, query)) matched.push("Info no");
  if (searchFieldMatches(entry.gstNo, query)) matched.push("GST no");
  if (searchFieldMatches(entry.workDetails, query)) matched.push("Work details");
  if (searchFieldMatches(entry.notes, query)) matched.push("Notes");
  return matched;
}

function collectExpenseMatches(
  entry: ProfitEntry,
  item: ExpenseLineItem,
  query: string,
): string[] {
  const matched: string[] = [];
  if (searchFieldMatches(entry.projectName, query)) matched.push("Company / project");
  if (searchFieldMatches(item.paidToName, query)) matched.push("Payee name");
  if (searchFieldMatches(item.transactionId, query)) matched.push("Transaction ID");
  if (searchFieldMatches(item.mobileNo, query)) matched.push("Mobile no");
  if (searchFieldMatches(item.bankDetails, query)) matched.push("Bank details");
  if (searchFieldMatches(getExpenseTypeLabel(item), query)) matched.push("Expense type");
  if (searchFieldMatches(item.activityDetails, query)) matched.push("Activity details");
  return matched;
}

export function searchFinanceRecords(
  query: string,
  entries: ProfitEntry[] = loadProfitEntries(),
): FinanceSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const results: FinanceSearchResult[] = [];

  for (const entry of entries) {
    const revenueMatches = collectRevenueMatches(entry, normalized);
    if (revenueMatches.length > 0) {
      results.push({
        id: `${entry.id}-revenue`,
        matchKind: "revenue",
        entry,
        matchedFields: revenueMatches,
      });
    }

    for (const item of getEntryExpenseItems(entry)) {
      const expenseMatches = collectExpenseMatches(entry, item, normalized);
      if (expenseMatches.length === 0) continue;
      results.push({
        id: `${entry.id}-${item.id}`,
        matchKind: "expense",
        entry,
        expenseItem: item,
        matchedFields: expenseMatches,
      });
    }
  }

  return results.sort((a, b) => {
    const aDate =
      a.matchKind === "expense" && a.expenseItem
        ? getExpenseItemDate(a.entry, a.expenseItem)
        : a.entry.recordedAt;
    const bDate =
      b.matchKind === "expense" && b.expenseItem
        ? getExpenseItemDate(b.entry, b.expenseItem)
        : b.entry.recordedAt;
    return bDate - aDate;
  });
}

export function getFinanceSearchResultLabel(result: FinanceSearchResult): string {
  const entry = result.entry;
  if (result.matchKind === "expense" && result.expenseItem) {
    return `${entry.projectName} · ${getExpenseTypeLabel(result.expenseItem)} · ${formatEntryAmount(result.expenseItem.amount, entry)}`;
  }
  return `${entry.projectName} · Revenue · ${formatEntryAmount(entry.revenue, entry)}`;
}

export function getFinanceSearchResultSubtitle(result: FinanceSearchResult): string {
  const parts = [
    result.matchKind === "revenue" ? "Revenue" : "Expense",
    formatFinanceDate(
      result.matchKind === "expense" && result.expenseItem
        ? getExpenseItemDate(result.entry, result.expenseItem)
        : result.entry.recordedAt,
    ),
    result.matchedFields.slice(0, 2).join(" · "),
  ];
  return parts.filter(Boolean).join(" · ");
}

export function formatFinanceDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatAmountForCurrencyKey(amount: number, currencyKey: string): string {
  if (currencyKey === "INR") return formatFinanceAmount(amount, "INR");
  if (currencyKey === "USD") return formatFinanceAmount(amount, "USD");
  return formatFinanceAmount(amount, "OTHER", currencyKey);
}

export function formatProfitMargin(margin: number): string {
  return `${margin.toFixed(1)}%`;
}

export interface PersonalExpenseRecord {
  id: string;
  expenseItem: ExpenseLineItem;
  profitEntryId: string;
  projectName: string;
  currencyKey: string;
  currencyLabel: string;
  recordedAt: number;
  paymentDate: number;
}

function normalizePayeeName(name: string): string {
  return name.trim().toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ");
}

export function matchPayeeToExecutiveRole(paidToName?: string): ExecutiveRoleId | null {
  if (!paidToName?.trim()) return null;
  const payee = normalizePayeeName(paidToName);

  for (const role of ["ceo", "cmo", "cto"] as const) {
    const profile = getExecutiveProfile(role);
    const fullName = normalizePayeeName(profile.name);
    const label = normalizePayeeName(profile.label);
    const firstName = fullName.split(" ")[0] ?? "";

    if (payee === fullName || payee === label) return role;
    if (firstName.length >= 3 && payee === firstName) return role;

    const minPartialLength = 4;
    if (
      payee.length >= minPartialLength &&
      fullName.length >= minPartialLength &&
      (fullName.includes(payee) || payee.includes(fullName))
    ) {
      return role;
    }
  }

  return null;
}

export function buildPersonalExpenseRecordId(profitEntryId: string, expenseItemId: string): string {
  return `${profitEntryId}:${expenseItemId}`;
}

export function getPersonalExpensesForRole(role: ExecutiveRoleId): PersonalExpenseRecord[] {
  const entries = loadProfitEntries();
  const records: PersonalExpenseRecord[] = [];

  for (const entry of entries) {
    const currencyKey = getCurrencyKey(entry);
    const currencyLabel = getCurrencyLabel(entry);
    for (const item of getEntryExpenseItems(entry)) {
      if (matchPayeeToExecutiveRole(item.paidToName) !== role) continue;
      records.push({
        id: buildPersonalExpenseRecordId(entry.id, item.id),
        expenseItem: item,
        profitEntryId: entry.id,
        projectName: entry.projectName,
        currencyKey,
        currencyLabel,
        recordedAt: entry.recordedAt,
        paymentDate: getExpenseItemDate(entry, item),
      });
    }
  }

  return records.sort((a, b) => b.paymentDate - a.paymentDate);
}

export function sumPersonalExpenses(records: PersonalExpenseRecord[]): number {
  return records.reduce((sum, record) => sum + record.expenseItem.amount, 0);
}

export function findPersonalExpenseRecord(recordId: string): PersonalExpenseRecord | null {
  for (const role of ["ceo", "cmo", "cto"] as const) {
    const found = getPersonalExpensesForRole(role).find((record) => record.id === recordId);
    if (found) return found;
  }
  return null;
}
