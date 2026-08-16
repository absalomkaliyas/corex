"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Download,
  Pencil,
  Plus,
  Receipt,
  Save,
  Search,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { useExecutiveProfiles } from "@/lib/hooks/use-executive-profiles";
import {
  FINANCE_SYNC_EVENT,
  FINANCE_PERIOD_OPTIONS,
  buildFinancePeriodReport,
  buildFinanceTotalsOverview,
  computeProfit,
  createProfitEntry,
  deleteProfitEntry,
  formatAmountForCurrencyKey,
  formatEntryAmount,
  formatFinanceDate,
  formatProfitMargin,
  getCurrencyLabel,
  getCurrencySymbol,
  getEntryExpenseItems,
  getEntryExpenses,
  getExpenseTypeLabel,
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_RECIPIENT_TYPES,
  EXPENSE_TYPE_SUGGESTIONS,
  formatExpensePaymentMethod,
  formatExpenseRecipientType,
  formatFinancePeriodLabel,
  getFinanceFinancialYearOptions,
  getFinanceFinancialYearRange,
  getFinanceFinancialYearStart,
  FINANCE_FY_START_MONTH,
  getFinanceSummaryForCurrency,
  getFinanceCurrencyLock,
  getLatestProjectProfile,
  getLockedCurrencyLabel,
  getProjectNamesFromFinance,
  groupProfitsByProject,
  hasProfitRecordDetails,
  isFinanceManager,
  isFinanceFolderViewer,
  isFinanceReportViewer,
  splitProfitAndLoss,
  getFinanceSearchResultLabel,
  getFinanceSearchResultSubtitle,
  loadProfitEntries,
  searchFinanceRecords,
  shiftFinancePeriodAnchor,
  updateProfitEntry,
  updateProfitEntryExpenses,
  type FinanceCurrencyKind,
  type ExpenseLineItem,
  type ExpensePaymentMethod,
  type ExpenseRecipientType,
  type FinancePeriodKind,
  type FinancePeriodSummary,
  type FinanceTotalsOverviewItem,
  type FinanceSearchResult,
  type ProfitEntry,
} from "@/lib/executive-finance";
import { loadTasks } from "@/lib/executive-tasks";
import { downloadFinanceReportPdf } from "@/lib/finance-pdf";
import {
  getFinishedWorkProfitOptions,
  getFinishedWorkProfitPrefillByPipelineId,
  getFinishedWorkProfitPrefillByProjectName,
  type FinishedWorkProfitPrefill,
} from "@/lib/executive-finished-work-profit";
import {
  NEW_WORKS_SYNC_EVENT,
  formatPipelineAmount,
} from "@/lib/executive-quotation-new-works";
import {
  canViewEmployeesForFinance,
  loadOtherEmployees,
  OTHER_EMPLOYEES_SYNC_EVENT,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";
import { EmployeeExpenseSnippet } from "@/components/executive/finance/EmployeeExpenseReference";

interface ExecutiveFinanceFolderProps {
  currentRole: ExecutiveRoleId;
  onBack: () => void;
}

type ExpenseLineForm = {
  id: string;
  employeeId: string;
  expenseType: string;
  amount: string;
  paidToName: string;
  recipientType: ExpenseRecipientType | "";
  mobileNo: string;
  bankDetails: string;
  transactionId: string;
  paidAt: string;
  paymentMethod: ExpensePaymentMethod | "";
  activityDetails: string;
};

type ProfitFormState = {
  projectName: string;
  currency: FinanceCurrencyKind;
  customCurrency: string;
  revenue: string;
  customerBankId: string;
  infoNo: string;
  transactionId: string;
  mobileNo: string;
  emailId: string;
  gstNo: string;
  workDetails: string;
  notes: string;
  recordedAt: string;
};

type ExpenseFormState = {
  entryId: string;
  expenseItems: ExpenseLineForm[];
};

type FinanceFolderId = "profit" | "expenses";

function newExpenseLine(): ExpenseLineForm {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    employeeId: "",
    expenseType: "",
    amount: "",
    paidToName: "",
    recipientType: "",
    mobileNo: "",
    bankDetails: "",
    transactionId: "",
    paidAt: new Date().toISOString().slice(0, 10),
    paymentMethod: "",
    activityDetails: "",
  };
}

function expenseItemToForm(item: ExpenseLineItem): ExpenseLineForm {
  return {
    id: item.id,
    employeeId: item.employeeId ?? "",
    expenseType: getExpenseTypeLabel(item),
    amount: String(item.amount),
    paidToName: item.paidToName ?? "",
    recipientType: item.recipientType ?? "",
    mobileNo: item.mobileNo ?? "",
    bankDetails: item.bankDetails ?? "",
    transactionId: item.transactionId ?? "",
    paidAt: item.paidAt
      ? new Date(item.paidAt).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    paymentMethod: item.paymentMethod ?? "",
    activityDetails: item.activityDetails ?? "",
  };
}

function expenseFormToInput(row: ExpenseLineForm) {
  return {
    expenseType: row.expenseType.trim(),
    amount: Number(row.amount) || 0,
    employeeId: row.employeeId || undefined,
    paidToName: row.paidToName,
    recipientType: row.recipientType,
    mobileNo: row.mobileNo,
    bankDetails: row.bankDetails,
    transactionId: row.transactionId,
    paidAt: row.paidAt ? new Date(row.paidAt).getTime() : undefined,
    paymentMethod: row.paymentMethod,
    activityDetails: row.activityDetails,
  };
}

const EMPTY_PROFIT_FORM: ProfitFormState = {
  projectName: "",
  currency: "INR",
  customCurrency: "",
  revenue: "",
  customerBankId: "",
  infoNo: "",
  transactionId: "",
  mobileNo: "",
  emailId: "",
  gstNo: "",
  workDetails: "",
  notes: "",
  recordedAt: new Date().toISOString().slice(0, 10),
};

function profileFieldsFromEntry(entry: ProfitEntry): Pick<
  ProfitFormState,
  "customerBankId" | "infoNo" | "mobileNo" | "emailId" | "gstNo" | "workDetails"
> {
  return {
    customerBankId: entry.customerBankId ?? "",
    infoNo: entry.infoNo ?? "",
    mobileNo: entry.mobileNo ?? "",
    emailId: entry.emailId ?? "",
    gstNo: entry.gstNo ?? "",
    workDetails: entry.workDetails ?? "",
  };
}

function applyFinishedWorkPrefill(
  form: ProfitFormState,
  prefill: FinishedWorkProfitPrefill,
): ProfitFormState {
  return {
    ...form,
    projectName: prefill.projectName,
    revenue: String(prefill.revenue),
    customerBankId: prefill.customerBankId,
    infoNo: prefill.infoNo,
    transactionId: prefill.transactionId,
    mobileNo: prefill.mobileNo,
    emailId: prefill.emailId,
    gstNo: prefill.gstNo,
    workDetails: prefill.workDetails,
    notes: prefill.notes,
    recordedAt: prefill.recordedAt,
  };
}

function profitFormFieldsFromEntry(entry: ProfitEntry, currencyLock: ReturnType<typeof getFinanceCurrencyLock>): ProfitFormState {
  return {
    projectName: entry.projectName,
    currency: currencyLock?.currency ?? entry.currency,
    customCurrency: currencyLock?.customCurrency ?? entry.customCurrency ?? "",
    revenue: String(entry.revenue),
    customerBankId: entry.customerBankId ?? "",
    infoNo: entry.infoNo ?? "",
    transactionId: entry.transactionId ?? "",
    mobileNo: entry.mobileNo ?? "",
    emailId: entry.emailId ?? "",
    gstNo: entry.gstNo ?? "",
    workDetails: entry.workDetails ?? "",
    notes: entry.notes ?? "",
    recordedAt: new Date(entry.recordedAt).toISOString().slice(0, 10),
  };
}

export function ExecutiveFinanceFolder({ currentRole, onBack }: ExecutiveFinanceFolderProps) {
  const isManager = isFinanceManager(currentRole);
  const { profiles } = useExecutiveProfiles();
  const isReportViewer = isFinanceReportViewer(currentRole);
  const [entries, setEntries] = useState<ProfitEntry[]>([]);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [showProfitForm, setShowProfitForm] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [profitForm, setProfitForm] = useState<ProfitFormState>(EMPTY_PROFIT_FORM);
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState | null>(null);
  const [profileAutofilledFrom, setProfileAutofilledFrom] = useState<string | null>(null);
  const [finishedWorkOptions, setFinishedWorkOptions] = useState(() => getFinishedWorkProfitOptions());
  const [activeFolder, setActiveFolder] = useState<FinanceFolderId | null>(null);
  const [periodKind, setPeriodKind] = useState<FinancePeriodKind>("monthly");
  const [periodAnchor, setPeriodAnchor] = useState(() => new Date());
  const [pdfLoading, setPdfLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSearchResultId, setSelectedSearchResultId] = useState<string | null>(null);
  const [currencyLock, setCurrencyLock] = useState(() => getFinanceCurrencyLock());
  const [employees, setEmployees] = useState<OtherEmployeeRecord[]>(() => loadOtherEmployees());
  const showEmployeeDirectory = canViewEmployeesForFinance(currentRole);

  const refresh = useCallback(() => {
    setEntries(loadProfitEntries());
    setCurrencyLock(getFinanceCurrencyLock());
    setFinishedWorkOptions(getFinishedWorkProfitOptions());
    if (showEmployeeDirectory) {
      setEmployees(loadOtherEmployees());
    }
  }, [showEmployeeDirectory]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener(NEW_WORKS_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener(NEW_WORKS_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const activeCurrencyKey = currencyLock?.currencyKey ?? "INR";
  const activeSummary = useMemo(
    () => getFinanceSummaryForCurrency(activeCurrencyKey),
    [entries, activeCurrencyKey, currencyLock],
  );

  const periodReport = useMemo(
    () => buildFinancePeriodReport(entries, activeCurrencyKey, periodKind, periodAnchor),
    [entries, activeCurrencyKey, periodKind, periodAnchor],
  );

  const periodSummary = periodReport?.summary ?? null;

  const totalsOverview = useMemo(
    () => buildFinanceTotalsOverview(entries, activeCurrencyKey, periodAnchor),
    [entries, activeCurrencyKey, periodAnchor],
  );

  const projectGroups = useMemo(() => groupProfitsByProject(entries), [entries]);

  const expenseOverview = useMemo(() => {
    let lineCount = 0;
    let totalExpenses = 0;
    for (const entry of entries) {
      const items = getEntryExpenseItems(entry);
      lineCount += items.length;
      totalExpenses += getEntryExpenses(entry);
    }
    return { lineCount, totalExpenses };
  }, [entries]);

  const allExpenseRows = useMemo(() => {
    const rows: { entry: ProfitEntry; item: ExpenseLineItem }[] = [];
    for (const entry of entries) {
      for (const item of getEntryExpenseItems(entry)) {
        rows.push({ entry, item });
      }
    }
    return rows.sort(
      (a, b) =>
        (b.item.paidAt ?? b.entry.recordedAt) - (a.item.paidAt ?? a.entry.recordedAt),
    );
  }, [entries]);

  const searchResults = useMemo(
    () => searchFinanceRecords(searchQuery, entries),
    [searchQuery, entries],
  );

  const isSearching = isReportViewer && searchQuery.trim().length > 0;
  const showPeriodReporting = isReportViewer && activeFolder !== "expenses";

  const selectedSearchResult = useMemo(
    () => searchResults.find((result) => result.id === selectedSearchResultId) ?? null,
    [searchResults, selectedSearchResultId],
  );

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSelectedSearchResultId(null);
      return;
    }
    if (searchResults.length === 0) {
      setSelectedSearchResultId(null);
      return;
    }
    setSelectedSearchResultId((prev) =>
      prev && searchResults.some((result) => result.id === prev) ? prev : searchResults[0].id,
    );
  }, [searchQuery, searchResults]);

  const projectSuggestions = useMemo(() => {
    const fromFinance = getProjectNamesFromFinance();
    const fromTasks = loadTasks().map((t) => t.title);
    const fromFinished = finishedWorkOptions.map((item) => item.projectName);
    return Array.from(new Set([...fromFinished, ...fromFinance, ...fromTasks])).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [entries, finishedWorkOptions]);

  const payeeSuggestions = useMemo(() => {
    const executiveNames = Object.values(profiles).map((profile) => profile.name);
    const employeeNames = employees.map((employee) => employee.fullName);
    const fromExpenses = entries.flatMap((entry) =>
      getEntryExpenseItems(entry)
        .map((item) => item.paidToName?.trim())
        .filter((name): name is string => Boolean(name)),
    );
    return Array.from(new Set([...employeeNames, ...executiveNames, ...fromExpenses])).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [entries, profiles, employees]);

  const formCurrencySymbol = useMemo(() => {
    if (profitForm.currency === "OTHER") return profitForm.customCurrency.trim().toUpperCase() || "¤";
    return getCurrencySymbol({ currency: profitForm.currency });
  }, [profitForm.currency, profitForm.customCurrency]);

  const expenseTargetEntry = useMemo(
    () => (expenseForm ? entries.find((e) => e.id === expenseForm.entryId) ?? null : null),
    [entries, expenseForm],
  );

  const expenseFormTotal = useMemo(() => {
    if (!expenseForm) return 0;
    return expenseForm.expenseItems.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  }, [expenseForm]);

  if (!isFinanceFolderViewer(currentRole)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0f172a] px-6 text-slate-50">
        <Coins className="h-10 w-10 text-purple-400" />
        <p className="mt-4 max-w-md text-center text-sm text-slate-400">
          Finance & Profit records are available to CEO and CMO only. Your dashboard shows the finance chart summary.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="executive-btn-secondary mt-6 flex items-center gap-2 px-4 py-2 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </button>
      </div>
    );
  }

  const lockProfitFormToCurrency = (projectName = ""): ProfitFormState => {
    if (currencyLock) {
      return {
        ...EMPTY_PROFIT_FORM,
        projectName,
        currency: currencyLock.currency,
        customCurrency: currencyLock.customCurrency ?? "",
        recordedAt: new Date().toISOString().slice(0, 10),
      };
    }
    return {
      ...EMPTY_PROFIT_FORM,
      projectName,
      recordedAt: new Date().toISOString().slice(0, 10),
    };
  };

  const openCreateProfit = (projectName = "") => {
    setActiveFolder("profit");
    setEditingId(null);
    let form = lockProfitFormToCurrency(projectName);

    const finishedPrefill = projectName
      ? getFinishedWorkProfitPrefillByProjectName(projectName)
      : null;
    if (finishedPrefill) {
      form = applyFinishedWorkPrefill(form, finishedPrefill);
      setProfileAutofilledFrom(finishedPrefill.sourceLabel);
    } else {
      const profile = projectName ? getLatestProjectProfile(projectName) : null;
      if (profile) {
        form = { ...form, ...profileFieldsFromEntry(profile) };
        setProfileAutofilledFrom(profile.projectName);
      } else {
        setProfileAutofilledFrom(null);
      }
    }

    setProfitForm(form);
    setShowExpenseForm(false);
    setExpenseForm(null);
    setShowProfitForm(true);
  };

  const openProfitFromFinishedWork = (pipelineId: string) => {
    const prefill = getFinishedWorkProfitPrefillByPipelineId(pipelineId);
    if (!prefill) return;
    setActiveFolder("profit");
    setEditingId(null);
    const form = applyFinishedWorkPrefill(lockProfitFormToCurrency(prefill.projectName), prefill);
    setProfileAutofilledFrom(prefill.sourceLabel);
    setProfitForm(form);
    setShowExpenseForm(false);
    setExpenseForm(null);
    setShowProfitForm(true);
  };

  const openEditProfit = (entry: ProfitEntry) => {
    setActiveFolder("profit");
    setEditingId(entry.id);
    setProfitForm(profitFormFieldsFromEntry(entry, currencyLock));
    setProfileAutofilledFrom(null);
    setShowExpenseForm(false);
    setExpenseForm(null);
    setShowProfitForm(true);
  };

  const handleProjectNameChange = (projectName: string) => {
    setProfitForm((prev) => ({ ...prev, projectName }));
    if (editingId) return;

    const finishedPrefill = getFinishedWorkProfitPrefillByProjectName(projectName);
    if (finishedPrefill) {
      setProfitForm((prev) => applyFinishedWorkPrefill({ ...prev, projectName }, finishedPrefill));
      setProfileAutofilledFrom(finishedPrefill.sourceLabel);
      return;
    }

    const exactMatch = projectSuggestions.some(
      (name) => name.trim().toLowerCase() === projectName.trim().toLowerCase(),
    );
    if (!exactMatch) {
      setProfileAutofilledFrom(null);
      return;
    }

    const profile = getLatestProjectProfile(projectName);
    if (!profile) {
      setProfileAutofilledFrom(null);
      return;
    }

    setProfitForm((prev) => ({
      ...prev,
      projectName,
      ...profileFieldsFromEntry(profile),
    }));
    setProfileAutofilledFrom(profile.projectName);
  };

  const openExpenseForm = (entry: ProfitEntry) => {
    setActiveFolder("expenses");
    const items = getEntryExpenseItems(entry);
    setExpenseForm({
      entryId: entry.id,
      expenseItems: items.length > 0 ? items.map(expenseItemToForm) : [newExpenseLine()],
    });
    setShowProfitForm(false);
    setEditingId(null);
    setShowExpenseForm(true);
    setExpandedProjects((prev) => new Set(prev).add(entry.projectName));
  };

  const openAddExpense = () => {
    if (entries.length === 0) {
      window.alert("Add a profit record in the Profit folder first, then you can add expenses.");
      return;
    }
    setActiveFolder("expenses");
    const latest = [...entries].sort((a, b) => b.recordedAt - a.recordedAt)[0];
    openExpenseForm(latest);
  };

  const openFolder = (folder: FinanceFolderId) => {
    setActiveFolder(folder);
    closeProfitForm();
    closeExpenseForm();
  };

  const handleHeaderBack = () => {
    if (activeFolder) {
      setActiveFolder(null);
      closeProfitForm();
      closeExpenseForm();
      return;
    }
    onBack();
  };

  const switchExpenseTarget = (entryId: string) => {
    const entry = entries.find((e) => e.id === entryId);
    if (!entry) return;
    const items = getEntryExpenseItems(entry);
    setExpenseForm({
      entryId,
      expenseItems: items.length > 0 ? items.map(expenseItemToForm) : [newExpenseLine()],
    });
  };

  const formatExpenseRecordLabel = (entry: ProfitEntry) =>
    `${entry.projectName} · ${formatFinanceDate(entry.recordedAt)} · ${formatEntryAmount(entry.revenue, entry)} revenue`;

  const closeProfitForm = () => {
    setShowProfitForm(false);
    setEditingId(null);
    setProfitForm(EMPTY_PROFIT_FORM);
    setProfileAutofilledFrom(null);
  };

  const closeExpenseForm = () => {
    setShowExpenseForm(false);
    setExpenseForm(null);
  };

  const addExpenseLine = () => {
    setExpenseForm((prev) =>
      prev
        ? { ...prev, expenseItems: [...prev.expenseItems, newExpenseLine()] }
        : prev,
    );
  };

  const updateExpenseLine = (id: string, patch: Partial<ExpenseLineForm>) => {
    setExpenseForm((prev) =>
      prev
        ? {
            ...prev,
            expenseItems: prev.expenseItems.map((row) =>
              row.id === id ? { ...row, ...patch } : row,
            ),
          }
        : prev,
    );
  };

  const updateExpensePayeeName = (rowId: string, name: string) => {
    const trimmed = name.trim();
    const matched = employees.find(
      (employee) => employee.fullName.localeCompare(trimmed, undefined, { sensitivity: "accent" }) === 0,
    );

    if (matched) {
      updateExpenseLine(rowId, {
        paidToName: matched.fullName,
        employeeId: matched.id,
        mobileNo: matched.mobileNo || "",
        recipientType: "staff",
      });
      return;
    }

    updateExpenseLine(rowId, {
      paidToName: name,
      employeeId: "",
    });
  };

  const removeExpenseLine = (id: string) => {
    setExpenseForm((prev) => {
      if (!prev) return prev;
      const next = prev.expenseItems.filter((row) => row.id !== id);
      return {
        ...prev,
        expenseItems: next.length > 0 ? next : [newExpenseLine()],
      };
    });
  };

  const handleProfitSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isManager) return;

    const payload = {
      projectName: profitForm.projectName,
      revenue: Number(profitForm.revenue) || 0,
      currency: profitForm.currency,
      customCurrency: profitForm.currency === "OTHER" ? profitForm.customCurrency : undefined,
      customerBankId: profitForm.customerBankId,
      infoNo: profitForm.infoNo,
      transactionId: profitForm.transactionId,
      mobileNo: profitForm.mobileNo,
      emailId: profitForm.emailId,
      gstNo: profitForm.gstNo,
      workDetails: profitForm.workDetails,
      notes: profitForm.notes,
      recordedAt: new Date(profitForm.recordedAt).getTime(),
    };

    const result = editingId
      ? updateProfitEntry(editingId, payload)
      : createProfitEntry(payload);

    if (!result) {
      window.alert(
        currencyLock
          ? `All profit records must use ${getLockedCurrencyLabel()}.`
          : "Could not save. Check project name, amounts, and currency code.",
      );
      return;
    }
    refresh();
    setExpandedProjects((prev) => new Set(prev).add(result.projectName));
    closeProfitForm();
  };

  const handleExpenseSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isManager || !expenseForm) return;

    const expenseItems = expenseForm.expenseItems
      .filter((row) => row.expenseType.trim())
      .map(expenseFormToInput);

    const result = updateProfitEntryExpenses(expenseForm.entryId, expenseItems);
    if (!result) {
      window.alert("Could not save expenses. Check amounts and try again.");
      return;
    }
    refresh();
    setExpandedProjects((prev) => new Set(prev).add(result.projectName));
    closeExpenseForm();
  };

  const handleDelete = (entry: ProfitEntry) => {
    if (!isManager) return;
    if (!window.confirm(`Delete profit record for "${entry.projectName}" (${formatFinanceDate(entry.recordedAt)})?`)) {
      return;
    }
    deleteProfitEntry(entry.id);
    refresh();
    if (editingId === entry.id) closeProfitForm();
    if (expenseForm?.entryId === entry.id) closeExpenseForm();
  };

  const toggleProject = (name: string) => {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleExportPdf = async () => {
    if (!periodReport) {
      window.alert("No finance data available to export for this period.");
      return;
    }
    setPdfLoading(true);
    try {
      await downloadFinanceReportPdf(periodReport);
    } catch {
      window.alert("Could not generate PDF. Please try again.");
    } finally {
      setPdfLoading(false);
    }
  };

  const periodInputValue =
    periodKind === "daily"
      ? toLocalDateInputValue(periodAnchor)
      : periodKind === "monthly"
        ? `${periodAnchor.getFullYear()}-${String(periodAnchor.getMonth() + 1).padStart(2, "0")}`
        : periodKind === "financial_year"
          ? String(getFinanceFinancialYearStart(periodAnchor))
          : periodKind === "yearly"
            ? String(periodAnchor.getFullYear())
            : "";

  const handlePeriodKindChange = (kind: FinancePeriodKind) => {
    setPeriodKind(kind);
    if (kind === "financial_year") {
      setPeriodAnchor(new Date(getFinanceFinancialYearStart(), FINANCE_FY_START_MONTH, 1));
      return;
    }
    if (kind === "yearly") {
      setPeriodAnchor(new Date(new Date().getFullYear(), 0, 1));
      return;
    }
    if (kind === "monthly") {
      const now = new Date();
      setPeriodAnchor(new Date(now.getFullYear(), now.getMonth(), 1));
      return;
    }
    if (kind === "daily") {
      setPeriodAnchor(new Date());
    }
  };

  const handlePeriodInputChange = (value: string) => {
    if (periodKind === "daily") {
      const [year, month, day] = value.split("-").map(Number);
      if (year && month && day) setPeriodAnchor(new Date(year, month - 1, day));
      return;
    }
    if (periodKind === "monthly") {
      const [year, month] = value.split("-").map(Number);
      if (year && month) setPeriodAnchor(new Date(year, month - 1, 1));
      return;
    }
    if (periodKind === "financial_year") {
      const year = Number(value);
      if (year) setPeriodAnchor(new Date(year, FINANCE_FY_START_MONTH, 1));
      return;
    }
    if (periodKind === "yearly") {
      const year = Number(value);
      if (year) setPeriodAnchor(new Date(year, 0, 1));
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-slate-50">
      <header className="executive-header sticky top-0 z-50 backdrop-blur-md">
        <div className="mx-auto max-w-4xl space-y-3 px-6 py-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleHeaderBack}
              className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="flex items-center gap-2 text-lg font-bold text-slate-100">
                {activeFolder === "profit" ? (
                  <TrendingUp className="h-5 w-5 text-purple-400" />
                ) : activeFolder === "expenses" ? (
                  <Receipt className="h-5 w-5 text-amber-400" />
                ) : (
                  <Coins className="h-5 w-5 text-purple-400" />
                )}
                {activeFolder === "profit"
                  ? "Profit records"
                  : activeFolder === "expenses"
                    ? "Expenses"
                    : "Finance & Profit"}
              </h1>
              <p className="text-xs text-slate-500">
                {activeFolder === "profit"
                  ? "Revenue and profit records by project · add profit here"
                  : activeFolder === "expenses"
                    ? "Costs linked to profit records · add expenses here"
                    : isManager
                      ? currencyLock
                        ? `CMO finance · open a folder · ${getLockedCurrencyLabel()}`
                        : "CMO finance · choose currency on first profit record"
                      : currencyLock
                        ? `View-only · ${getLockedCurrencyLabel()} records`
                        : "View-only · Profit data maintained by CMO"}
              </p>
            </div>
          </div>

          {isReportViewer && (
            <FinanceSearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              results={searchResults}
              selectedId={selectedSearchResultId}
              onSelect={setSelectedSearchResultId}
              variant="header"
            />
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 p-6">
        {currencyLock ? (
          <div className="flex items-center gap-2 rounded-lg border border-purple-500/30 bg-purple-950/25 px-4 py-3">
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
              Locked currency
            </span>
            <span className="rounded border border-purple-500/40 bg-purple-600/20 px-2.5 py-1 text-xs font-bold text-purple-200">
              {getLockedCurrencyLabel()}
            </span>
            <span className="text-[11px] text-slate-500">All transactions use this currency only</span>
          </div>
        ) : (
          isManager && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
              <strong>First record sets your currency.</strong> Choose INR, USD, or another currency below.
              After the first profit entry, all future transactions will use that currency only.
            </div>
          )
        )}

        {showPeriodReporting && (
          <FinancePeriodToolbar
            periodKind={periodKind}
            periodLabel={periodSummary?.periodLabel ?? formatFinancePeriodLabel(periodKind, periodAnchor)}
            periodInputValue={periodInputValue}
            pdfLoading={pdfLoading}
            onPeriodKindChange={handlePeriodKindChange}
            onPeriodInputChange={handlePeriodInputChange}
            onShiftPeriod={(delta) => setPeriodAnchor((prev) => shiftFinancePeriodAnchor(prev, periodKind, delta))}
            onExportPdf={handleExportPdf}
          />
        )}

        {showPeriodReporting && !isSearching && (
          <FinancePeriodTotalsOverview items={totalsOverview} />
        )}

        {showPeriodReporting && !isSearching && (
          <>
            {periodSummary ? (
              <TotalNetProfitBanner summary={periodSummary} />
            ) : activeSummary ? (
              <TotalNetProfitBanner
                summary={{
                  ...activeSummary,
                  periodKind: "all",
                  periodLabel: "All time",
                  revenueEntryCount: activeSummary.entryCount,
                  expenseLineCount: 0,
                }}
              />
            ) : null}

            {periodSummary ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {(() => {
                  const split = splitProfitAndLoss(periodSummary.totalProfit);
                  return (
                    <>
                      <SummaryCard
                        label="Revenue"
                        sublabel={periodSummary.periodLabel}
                        value={formatAmountForCurrencyKey(periodSummary.totalRevenue, periodSummary.currencyKey)}
                        accent="revenue"
                      />
                      <SummaryCard
                        label="Expenses"
                        sublabel={periodSummary.periodLabel}
                        value={formatAmountForCurrencyKey(periodSummary.totalExpenses, periodSummary.currencyKey)}
                        accent="expenses"
                      />
                      <SummaryCard
                        label="Profit"
                        sublabel={periodSummary.periodLabel}
                        value={formatAmountForCurrencyKey(split.profit, periodSummary.currencyKey)}
                        accent="profit"
                      />
                      <SummaryCard
                        label="Loss"
                        sublabel={periodSummary.periodLabel}
                        value={formatAmountForCurrencyKey(split.loss, periodSummary.currencyKey)}
                        accent="loss"
                      />
                      <SummaryCard
                        label="Margin"
                        sublabel={periodSummary.periodLabel}
                        value={formatProfitMargin(periodSummary.profitMargin)}
                      />
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <SummaryCard label="Revenue" value="—" />
                <SummaryCard label="Expenses" value="—" />
                <SummaryCard label="Profit" value="—" />
                <SummaryCard label="Loss" value="—" />
                <SummaryCard label="Margin" value="—" />
              </div>
            )}
          </>
        )}

        {activeFolder === "profit" && isManager && !showProfitForm && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openCreateProfit()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-purple-500"
            >
              <Plus className="h-4 w-4" />
              Add profit
            </button>
          </div>
        )}

        {activeFolder === "expenses" && isManager && !showExpenseForm && entries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openAddExpense}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/50 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-950/70"
            >
              <Receipt className="h-4 w-4" />
              Add expense
            </button>
          </div>
        )}

        {activeFolder === "profit" && isManager && showProfitForm && (
          <form onSubmit={handleProfitSubmit} className="executive-card space-y-4 rounded-2xl border border-purple-500/20 p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-purple-200">
                {editingId ? "Edit profit record" : "Add profit record"}
              </h2>
              <button type="button" onClick={closeProfitForm} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            {profileAutofilledFrom && !editingId && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200">
                Loaded details from <strong>{profileAutofilledFrom}</strong>.
                {profileAutofilledFrom.startsWith("Finished work") ? (
                  <> Revenue, client contact, scope, and quotation info were filled automatically. Add transaction ID if needed.</>
                ) : (
                  <> Update transaction ID and revenue for this new entry.</>
                )}
              </div>
            )}

            {!editingId && finishedWorkOptions.length > 0 && (
              <div className="rounded-xl border border-sky-500/25 bg-sky-950/15 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-sky-300">
                  Finished work — select project
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Tap a completed project to auto-fill profit record fields from the quotation and delivery
                  pipeline.
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {finishedWorkOptions.map((item) => (
                    <button
                      key={item.pipelineId}
                      type="button"
                      onClick={() => openProfitFromFinishedWork(item.pipelineId)}
                      className={`rounded-lg border px-3 py-2.5 text-left transition hover:bg-sky-950/40 ${
                        item.hasProfitRecord
                          ? "border-slate-700 bg-slate-900/50 opacity-80"
                          : "border-sky-500/35 bg-slate-950/60 hover:border-sky-400/50"
                      }`}
                    >
                      <p className="text-sm font-semibold text-white">{item.projectName}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {item.clientName} · {item.quotationNo}
                      </p>
                      <p className="mt-1 text-xs font-medium text-sky-300">
                        {formatPipelineAmount(item.grandTotal)}
                        {item.hasProfitRecord ? " · profit already recorded" : " · tap to load"}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Project name" required>
                <input
                  list="finance-projects"
                  value={profitForm.projectName}
                  onChange={(e) => handleProjectNameChange(e.target.value)}
                  placeholder="e.g. NETZOR Cloud Portal"
                  className={inputClass}
                  required
                />
                <datalist id="finance-projects">
                  {projectSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </Field>
              <Field label="Date of transaction" required>
                <input
                  type="date"
                  value={profitForm.recordedAt}
                  onChange={(e) => setProfitForm({ ...profitForm, recordedAt: e.target.value })}
                  className={inputClass}
                  required
                />
              </Field>
              <Field label="Customer bank ID">
                <input
                  value={profitForm.customerBankId}
                  onChange={(e) => setProfitForm({ ...profitForm, customerBankId: e.target.value })}
                  placeholder="Bank account / IFSC / UPI ID"
                  className={inputClass}
                />
              </Field>
              <Field label="Info no">
                <input
                  value={profitForm.infoNo}
                  onChange={(e) => setProfitForm({ ...profitForm, infoNo: e.target.value })}
                  placeholder="Invoice / reference number"
                  className={inputClass}
                />
              </Field>
              <Field label="Transaction ID">
                <input
                  value={profitForm.transactionId}
                  onChange={(e) => setProfitForm({ ...profitForm, transactionId: e.target.value })}
                  placeholder="UPI / NEFT / payment reference"
                  className={inputClass}
                />
              </Field>
              <Field label="Mobile no">
                <input
                  type="tel"
                  value={profitForm.mobileNo}
                  onChange={(e) => setProfitForm({ ...profitForm, mobileNo: e.target.value })}
                  placeholder="Customer mobile number"
                  className={inputClass}
                />
              </Field>
              <Field label="Mail ID">
                <input
                  type="email"
                  value={profitForm.emailId}
                  onChange={(e) => setProfitForm({ ...profitForm, emailId: e.target.value })}
                  placeholder="customer@email.com"
                  className={inputClass}
                />
              </Field>
              <Field label="GST no">
                <input
                  value={profitForm.gstNo}
                  onChange={(e) => setProfitForm({ ...profitForm, gstNo: e.target.value })}
                  placeholder="GSTIN"
                  className={inputClass}
                />
              </Field>
              {currencyLock ? (
                <Field label="Currency (locked)">
                  <div className="executive-input flex h-[42px] items-center text-sm font-semibold text-sky-400">
                    {getLockedCurrencyLabel()}
                  </div>
                </Field>
              ) : (
                <>
                  <Field label="Currency (first record locks this)" required>
                    <select
                      value={profitForm.currency}
                      onChange={(e) =>
                        setProfitForm({
                          ...profitForm,
                          currency: e.target.value as FinanceCurrencyKind,
                          customCurrency: e.target.value === "OTHER" ? profitForm.customCurrency : "",
                        })
                      }
                      className={inputClass}
                    >
                      <option value="INR">INR — Indian Rupee (₹)</option>
                      <option value="USD">USD — US Dollar ($)</option>
                      <option value="OTHER">Other currency</option>
                    </select>
                  </Field>
                  {profitForm.currency === "OTHER" && (
                    <Field label="Currency code" required>
                      <input
                        value={profitForm.customCurrency}
                        onChange={(e) =>
                          setProfitForm({ ...profitForm, customCurrency: e.target.value.toUpperCase() })
                        }
                        placeholder="e.g. EUR, GBP, AED, OMR"
                        className={inputClass}
                        maxLength={6}
                        required
                      />
                    </Field>
                  )}
                </>
              )}
              <Field label={`Revenue (${formCurrencySymbol})`} required>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={profitForm.revenue}
                  onChange={(e) => setProfitForm({ ...profitForm, revenue: e.target.value })}
                  className={inputClass}
                  required
                />
              </Field>
            </div>

            <Field label="Work details">
              <textarea
                value={profitForm.workDetails}
                onChange={(e) => setProfitForm({ ...profitForm, workDetails: e.target.value })}
                placeholder="Scope of work, deliverables, milestones..."
                className={textareaClass}
                rows={3}
              />
            </Field>

            <Field label="Notes (optional)">
              <input
                value={profitForm.notes}
                onChange={(e) => setProfitForm({ ...profitForm, notes: e.target.value })}
                placeholder="Invoice ref, quarter, client payment..."
                className={inputClass}
              />
            </Field>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-purple-500"
              >
                <Save className="h-4 w-4" />
                {editingId ? "Update" : "Save profit"}
              </button>
              <button
                type="button"
                onClick={closeProfitForm}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {activeFolder === "expenses" && isManager && showExpenseForm && expenseForm && expenseTargetEntry && (
          <form onSubmit={handleExpenseSubmit} className="executive-card space-y-4 rounded-2xl border border-amber-500/20 p-5 shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-amber-200">
                  <Receipt className="h-4 w-4" />
                  Add expenses
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  Link costs to a profit record and add each expense separately
                </p>
              </div>
              <button type="button" onClick={closeExpenseForm} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <Field label="Profit record" required>
              <select
                value={expenseForm.entryId}
                onChange={(e) => switchExpenseTarget(e.target.value)}
                className={inputClass}
              >
                {[...entries]
                  .sort((a, b) => b.recordedAt - a.recordedAt)
                  .map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {formatExpenseRecordLabel(entry)}
                    </option>
                  ))}
              </select>
            </Field>

            <div className="rounded-lg border border-amber-500/15 bg-amber-950/15 px-3 py-2 text-[11px] text-slate-400">
              Revenue for this record:{" "}
              <strong className="text-slate-200">
                {formatEntryAmount(expenseTargetEntry.revenue, expenseTargetEntry)}
              </strong>
            </div>

            <div className="executive-panel-muted space-y-4 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-300">Expense entries</p>
                  <p className="text-[10px] text-slate-500">
                    Type, name, payment mode, and activity details for each expense
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addExpenseLine}
                  className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-950/40 px-2.5 py-1.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-950/60"
                >
                  <Plus className="h-3 w-3" />
                  Add expense
                </button>
              </div>

              <datalist id="expense-types">
                {EXPENSE_TYPE_SUGGESTIONS.map((type) => (
                  <option key={type} value={type} />
                ))}
              </datalist>

              <div className="space-y-4">
                {expenseForm.expenseItems.map((row, index) => (
                  <div
                    key={row.id}
                    className="executive-panel-muted space-y-3 rounded-xl p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                        Expense {index + 1}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeExpenseLine(row.id)}
                        title="Remove expense"
                        className="executive-btn-secondary flex items-center gap-1 px-2 py-1 text-[10px] text-rose-400 hover:border-red-300 hover:bg-red-950/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Type of expense" required>
                        <input
                          list="expense-types"
                          value={row.expenseType}
                          onChange={(e) => updateExpenseLine(row.id, { expenseType: e.target.value })}
                          placeholder="e.g. Hosting, Salary, Marketing"
                          className={inputClass}
                        />
                      </Field>
                      <Field label={`Amount (${getCurrencySymbol(expenseTargetEntry)})`} required>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.amount}
                          onChange={(e) => updateExpenseLine(row.id, { amount: e.target.value })}
                          placeholder="0.00"
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Name">
                        <input
                          value={row.paidToName}
                          onChange={(e) => updateExpensePayeeName(row.id, e.target.value)}
                          placeholder={
                            showEmployeeDirectory && employees.length > 0
                              ? "Type a name or pick from CEO employee list"
                              : "Person or vendor name"
                          }
                          list="finance-payees"
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Payee category">
                        <select
                          value={row.recipientType}
                          onChange={(e) =>
                            updateExpenseLine(row.id, {
                              recipientType: e.target.value as ExpenseRecipientType | "",
                            })
                          }
                          className={inputClass}
                        >
                          <option value="">Select staff / officer / outsider</option>
                          {EXPENSE_RECIPIENT_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {formatExpenseRecipientType(type)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Mobile no">
                        <input
                          type="tel"
                          value={row.mobileNo}
                          onChange={(e) => updateExpenseLine(row.id, { mobileNo: e.target.value })}
                          placeholder="Payee mobile number"
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Bank details">
                        <input
                          value={row.bankDetails}
                          onChange={(e) => updateExpenseLine(row.id, { bankDetails: e.target.value })}
                          placeholder="Account / IFSC / UPI ID"
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Transaction ID">
                        <input
                          value={row.transactionId}
                          onChange={(e) => updateExpenseLine(row.id, { transactionId: e.target.value })}
                          placeholder="Payment reference"
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Date of payment">
                        <input
                          type="date"
                          value={row.paidAt}
                          onChange={(e) => updateExpenseLine(row.id, { paidAt: e.target.value })}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Payment mode">
                        <select
                          value={row.paymentMethod}
                          onChange={(e) =>
                            updateExpenseLine(row.id, {
                              paymentMethod: e.target.value as ExpensePaymentMethod | "",
                            })
                          }
                          className={inputClass}
                        >
                          <option value="">GPay / net banking / cash / other</option>
                          {EXPENSE_PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {formatExpensePaymentMethod(method)}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <Field label="Activity details (hosting, vendor, other)">
                      <textarea
                        value={row.activityDetails}
                        onChange={(e) => updateExpenseLine(row.id, { activityDetails: e.target.value })}
                        placeholder="e.g. AWS hosting renewal, domain purchase, vendor invoice notes..."
                        className={textareaClass}
                        rows={2}
                      />
                    </Field>
                    {row.employeeId && <EmployeeExpenseSnippet employeeId={row.employeeId} />}
                  </div>
                ))}
                <datalist id="finance-payees">
                  {payeeSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <p className="text-xs text-slate-500">
                  Total expenses:{" "}
                  <strong className="text-slate-300">
                    {formatEntryAmount(expenseFormTotal, expenseTargetEntry)}
                  </strong>
                </p>
                <p className="text-xs text-slate-500">
                  Calculated profit:{" "}
                  <strong
                    className={
                      computeProfit(expenseTargetEntry.revenue, expenseFormTotal) >= 0
                        ? "text-emerald-400"
                        : "text-red-400"
                    }
                  >
                    {formatEntryAmount(
                      computeProfit(expenseTargetEntry.revenue, expenseFormTotal),
                      expenseTargetEntry,
                    )}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-amber-950/200"
              >
                <Save className="h-4 w-4" />
                Save expenses
              </button>
              <button
                type="button"
                onClick={closeExpenseForm}
                className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {isSearching ? (
          <div className="space-y-4">
            <FinanceSearchMatchList
              results={searchResults}
              selectedId={selectedSearchResultId}
              onSelect={setSelectedSearchResultId}
            />
            {selectedSearchResult ? (
              <FinanceSearchResultDetail
                result={selectedSearchResult}
                isManager={isManager}
                onEditProfit={openEditProfit}
                onEditExpenses={openExpenseForm}
                onDelete={handleDelete}
              />
            ) : (
              <div className="executive-card rounded-2xl p-12 text-center shadow-lg">
                <Search className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-4 text-sm text-slate-400">No results for &ldquo;{searchQuery.trim()}&rdquo;</p>
              </div>
            )}
          </div>
        ) : activeFolder === null ? (
          <div className="space-y-3">
            <p className="px-1 text-xs text-slate-500">
              Open a folder to manage profit records or expenses separately.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FinanceFolderCard
                title="Profit records"
                description="Revenue, project details, and profit by project"
                countLabel={`${entries.length} record${entries.length !== 1 ? "s" : ""}`}
                metaLabel={
                  activeSummary
                    ? `Revenue ${formatAmountForCurrencyKey(activeSummary.totalRevenue, activeSummary.currencyKey)}`
                    : "No profit recorded yet"
                }
                borderClass="border-purple-500/25 hover:border-purple-500/45"
                hoverClass="hover:bg-purple-950/25"
                titleClass="text-purple-200"
                icon={<TrendingUp className="h-5 w-5 text-purple-400" />}
                onOpen={() => openFolder("profit")}
              />
              <FinanceFolderCard
                title="Expenses"
                description="Costs linked to profit records — hosting, salary, vendors"
                countLabel={`${expenseOverview.lineCount} expense${expenseOverview.lineCount !== 1 ? "s" : ""}`}
                metaLabel={
                  activeSummary
                    ? `Total ${formatAmountForCurrencyKey(expenseOverview.totalExpenses, activeSummary.currencyKey)}`
                    : entries.length > 0
                      ? "No expenses yet"
                      : "Add profit first"
                }
                borderClass="border-amber-500/25 hover:border-amber-500/45"
                hoverClass="hover:bg-amber-950/25"
                titleClass="text-amber-200"
                icon={<Receipt className="h-5 w-5 text-amber-400" />}
                onOpen={() => openFolder("expenses")}
              />
            </div>
          </div>
        ) : activeFolder === "profit" && projectGroups.length === 0 ? (
          <div className="executive-card rounded-2xl p-12 text-center shadow-lg">
            <TrendingUp className="mx-auto h-10 w-10 text-purple-400/60" />
            <p className="mt-4 text-sm text-slate-400">No profit records yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              {isManager
                ? currencyLock
                  ? `Add profit entries in ${getLockedCurrencyLabel()} only.`
                  : "Add your first profit record and choose the currency for all future transactions."
                : "CMO has not recorded any profit yet."}
            </p>
            {isManager && (
              <button
                type="button"
                onClick={() => openCreateProfit()}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-purple-500"
              >
                <Plus className="h-4 w-4" />
                Add profit record
              </button>
            )}
          </div>
        ) : activeFolder === "expenses" && entries.length === 0 ? (
          <div className="executive-card rounded-2xl p-12 text-center shadow-lg">
            <Receipt className="mx-auto h-10 w-10 text-amber-400/60" />
            <p className="mt-4 text-sm text-slate-400">No profit records to link expenses to.</p>
            <p className="mt-1 text-xs text-slate-500">
              Open the Profit records folder and add a profit entry first.
            </p>
            {isManager && (
              <button
                type="button"
                onClick={() => openFolder("profit")}
                className="mt-6 inline-flex items-center gap-2 rounded-lg border border-purple-500/40 bg-purple-950/40 px-4 py-2 text-sm font-semibold text-purple-200 hover:bg-purple-950/60"
              >
                <TrendingUp className="h-4 w-4" />
                Go to Profit records
              </button>
            )}
          </div>
        ) : activeFolder === "expenses" ? (
          <div className="space-y-4">
            {showEmployeeDirectory && employees.length > 0 && (
              <FinanceEmployeesDirectory employees={employees} />
            )}
            {showEmployeeDirectory && employees.length === 0 && isManager && (
              <div className="rounded-lg border border-cyan-500/20 bg-cyan-950/15 px-4 py-3 text-xs text-cyan-200/90">
                No employees in the CEO directory yet. Ask the CEO to add staff under{" "}
                <strong>Employees</strong> — then you can link expenses to them here.
              </div>
            )}
            {allExpenseRows.length === 0 ? (
              <div className="executive-card rounded-2xl p-10 text-center shadow-lg">
                <Receipt className="mx-auto h-10 w-10 text-slate-600" />
                <p className="mt-4 text-sm text-slate-400">No expenses recorded yet.</p>
                {isManager && (
                  <button
                    type="button"
                    onClick={openAddExpense}
                    className="mt-6 inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/50 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-950/70"
                  >
                    <Receipt className="h-4 w-4" />
                    Add expense
                  </button>
                )}
              </div>
            ) : (
              <div className="executive-card overflow-hidden rounded-2xl shadow-lg">
                <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-3">
                  <h2 className="text-sm font-bold text-amber-200">All expenses</h2>
                  <p className="text-xs text-slate-500">
                    {allExpenseRows.length} line{allExpenseRows.length !== 1 ? "s" : ""} across{" "}
                    {projectGroups.length} project{projectGroups.length !== 1 ? "s" : ""}
                  </p>
                </div>
                <ul className="divide-y divide-slate-800">
                  {allExpenseRows.map(({ entry, item }) => (
                    <li key={item.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-white">{entry.projectName}</p>
                            <span className="rounded border border-amber-500/30 bg-amber-950/30 px-2 py-0.5 text-xs font-semibold text-amber-200">
                              {getExpenseTypeLabel(item)}
                            </span>
                            {item.employeeId && (
                              <EmployeeExpenseSnippet employeeId={item.employeeId} compact />
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatFinanceDate(item.paidAt ?? entry.recordedAt)} · linked to profit{" "}
                            {formatFinanceDate(entry.recordedAt)}
                          </p>
                          <ExpenseLineDetails item={item} entry={entry} />
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-orange-300">
                            {formatEntryAmount(item.amount, entry)}
                          </p>
                          {isManager && (
                            <button
                              type="button"
                              onClick={() => openExpenseForm(entry)}
                              className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-950/30 px-2 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-950/50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {projectGroups.map((group) => {
              const open = expandedProjects.has(group.projectName);
              const groupSummary = group.byCurrency[0];
              return (
                <div key={group.projectName} className="executive-card overflow-hidden rounded-2xl shadow-lg">
                  <div className="flex items-center gap-3 border-b border-slate-800 bg-slate-950/60 px-5 py-4">
                    <button
                      type="button"
                      onClick={() => toggleProject(group.projectName)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {open ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate font-bold text-slate-100">{group.projectName}</h2>
                        <p className="text-xs text-slate-500">
                          {group.entries.length} record{group.entries.length !== 1 ? "s" : ""}
                          {groupSummary && (() => {
                            const groupSplit = splitProfitAndLoss(groupSummary.totalProfit);
                            return (
                              <>
                                {" "}
                                · Rev{" "}
                                <span className="text-blue-600">
                                  {formatAmountForCurrencyKey(
                                    groupSummary.totalRevenue,
                                    groupSummary.currencyKey,
                                  )}
                                </span>
                                {" "}
                                · Exp{" "}
                                <span className="text-amber-600">
                                  {formatAmountForCurrencyKey(
                                    groupSummary.totalExpenses,
                                    groupSummary.currencyKey,
                                  )}
                                </span>
                                {" "}
                                · Profit{" "}
                                <span className="text-emerald-400">
                                  {formatAmountForCurrencyKey(
                                    groupSplit.profit,
                                    groupSummary.currencyKey,
                                  )}
                                </span>
                                {" "}
                                · Loss{" "}
                                <span className="text-rose-400">
                                  {formatAmountForCurrencyKey(
                                    groupSplit.loss,
                                    groupSummary.currencyKey,
                                  )}
                                </span>
                              </>
                            );
                          })()}
                        </p>
                      </div>
                    </button>
                    {isManager && (
                      <button
                        type="button"
                        onClick={() => openCreateProfit(group.projectName)}
                        className="flex shrink-0 items-center gap-1 rounded-lg border border-purple-500/30 bg-purple-950/40 px-2.5 py-1.5 text-[10px] font-semibold text-purple-300 hover:bg-purple-950/60"
                      >
                        <Plus className="h-3 w-3" />
                        Profit
                      </button>
                    )}
                  </div>

                  {open && (
                    <ul className="divide-y divide-slate-800">
                      {(() => {
                        const projectProfile = getLatestProjectProfile(group.projectName);
                        return projectProfile && hasProfitRecordDetails(projectProfile) ? (
                          <li className="border-b border-slate-800 bg-slate-950/60 px-5 py-4">
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              Saved project profile (CMO / CEO view)
                            </p>
                            <ProfitRecordDetails entry={projectProfile} />
                          </li>
                        ) : null;
                      })()}
                      {group.entries.map((entry) => {
                        const expenseItems = getEntryExpenseItems(entry);
                        const totalExpenses = getEntryExpenses(entry);
                        const net = computeProfit(entry.revenue, totalExpenses);
                        const { profit, loss } = splitProfitAndLoss(net);
                        return (
                          <li key={entry.id} className="px-5 py-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-semibold text-slate-100">
                                    {formatFinanceDate(entry.recordedAt)}
                                  </p>
                                  <span className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                                    {getCurrencyLabel(entry)}
                                  </span>
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                                  <span className="text-slate-500">
                                    Revenue{" "}
                                    <strong className="text-sky-300">
                                      {formatEntryAmount(entry.revenue, entry)}
                                    </strong>
                                  </span>
                                  <span className="text-slate-500">
                                    Expenses{" "}
                                    <strong className="text-orange-300">
                                      {formatEntryAmount(totalExpenses, entry)}
                                    </strong>
                                  </span>
                                  <span className="text-slate-500">
                                    Profit{" "}
                                    <strong className="text-emerald-400">
                                      {formatEntryAmount(profit, entry)}
                                    </strong>
                                  </span>
                                  <span className="text-slate-500">
                                    Loss{" "}
                                    <strong className="text-rose-400">
                                      {formatEntryAmount(loss, entry)}
                                    </strong>
                                  </span>
                                </div>
                                {totalExpenses > 0 && (
                                  <p className="mt-2 text-xs text-amber-300/80">
                                    {expenseItems.length} expense{expenseItems.length !== 1 ? "s" : ""} in
                                    Expenses folder
                                  </p>
                                )}
                                {hasProfitRecordDetails(entry) && (
                                  <ProfitRecordDetails entry={entry} />
                                )}
                                {entry.notes && (
                                  <p className="mt-2 text-xs text-slate-500">{entry.notes}</p>
                                )}
                              </div>
                              {isManager && (
                                <div className="flex shrink-0 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditProfit(entry)}
                                    title="Edit profit record"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-purple-300"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(entry)}
                                    title="Delete"
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

const inputClass =
  "executive-input";

const textareaClass =
  "executive-input resize-y min-h-[84px]";

function FinanceFolderCard({
  title,
  description,
  countLabel,
  metaLabel,
  borderClass,
  hoverClass,
  titleClass,
  icon,
  onOpen,
}: {
  title: string;
  description: string;
  countLabel: string;
  metaLabel: string;
  borderClass: string;
  hoverClass: string;
  titleClass: string;
  icon: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`executive-card group flex w-full items-center gap-4 rounded-2xl border p-5 text-left shadow-lg transition ${borderClass} ${hoverClass}`}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className={`text-sm font-bold ${titleClass}`}>{title}</h3>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-bold text-slate-300">
            {countLabel}
          </span>
        </div>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
        <p className="mt-1 text-xs font-medium text-slate-400">{metaLabel}</p>
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-slate-300" />
    </button>
  );
}

function toLocalDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function ProfitRecordDetails({ entry }: { entry: ProfitEntry }) {
  const rows: { label: string; value?: string }[] = [
    { label: "Project", value: entry.projectName },
    { label: "Bank ID", value: entry.customerBankId },
    { label: "Info no", value: entry.infoNo },
    { label: "Transaction ID", value: entry.transactionId },
    { label: "Mobile", value: entry.mobileNo },
    { label: "Date", value: formatFinanceDate(entry.recordedAt) },
    { label: "Currency", value: getCurrencyLabel(entry) },
    { label: "Mail ID", value: entry.emailId },
    { label: "GST no", value: entry.gstNo },
    { label: "Revenue", value: formatEntryAmount(entry.revenue, entry) },
    { label: "Expenses", value: formatEntryAmount(getEntryExpenses(entry), entry) },
  ];

  return (
    <div className="executive-panel-muted mt-3 rounded-lg px-3 py-3">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-purple-300">
        Transaction details
      </p>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {rows
          .filter((row) => row.value)
          .map((row) => (
            <div key={row.label}>
              <dt className="text-[10px] text-slate-500">{row.label}</dt>
              <dd className="text-xs text-slate-300">{row.value}</dd>
            </div>
          ))}
      </dl>
      {entry.workDetails && (
        <div className="mt-2 border-t border-slate-800 pt-2">
          <p className="text-[10px] text-slate-500">Work details</p>
          <p className="mt-1 whitespace-pre-wrap text-xs text-slate-300">{entry.workDetails}</p>
        </div>
      )}
    </div>
  );
}

function ExpenseLineDetails({
  item,
  entry,
  highlight = false,
}: {
  item: ExpenseLineItem;
  entry: ProfitEntry;
  highlight?: boolean;
}) {
  const rows: { label: string; value?: string }[] = [
    { label: "Type", value: getExpenseTypeLabel(item) },
    { label: "Amount", value: formatEntryAmount(item.amount, entry) },
    { label: "Name", value: item.paidToName },
    {
      label: "Category",
      value: item.recipientType ? formatExpenseRecipientType(item.recipientType) : undefined,
    },
    { label: "Mobile", value: item.mobileNo },
    { label: "Bank details", value: item.bankDetails },
    { label: "Transaction ID", value: item.transactionId },
    { label: "Payment date", value: item.paidAt ? formatFinanceDate(item.paidAt) : undefined },
    {
      label: "Payment mode",
      value: item.paymentMethod ? formatExpensePaymentMethod(item.paymentMethod) : undefined,
    },
  ];

  return (
    <div
      className={`rounded-lg border px-3 py-3 ${
        highlight
          ? "border-amber-400/40 bg-amber-950/25 ring-1 ring-amber-400/20"
          : "border-amber-500/15 bg-amber-950/10"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-amber-200">{getExpenseTypeLabel(item)}</p>
        <p className="text-xs font-bold text-slate-200">{formatEntryAmount(item.amount, entry)}</p>
      </div>
      {rows.some((row) => row.value && row.label !== "Type" && row.label !== "Amount") && (
        <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {rows
            .filter((row) => row.value && row.label !== "Type" && row.label !== "Amount")
            .map((row) => (
              <div key={row.label}>
                <dt className="text-[10px] text-slate-500">{row.label}</dt>
                <dd className="text-[11px] text-slate-300">{row.value}</dd>
              </div>
            ))}
        </dl>
      )}
      {item.activityDetails && (
        <div className="mt-2 border-t border-slate-800 pt-2">
          <p className="text-[10px] text-slate-500">Activity details</p>
          <p className="mt-1 whitespace-pre-wrap text-[11px] text-slate-300">{item.activityDetails}</p>
        </div>
      )}
      <EmployeeExpenseSnippet employeeId={item.employeeId} />
    </div>
  );
}

function FinanceEmployeesDirectory({ employees }: { employees: OtherEmployeeRecord[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (employee) =>
        employee.fullName.toLowerCase().includes(q) ||
        employee.position.toLowerCase().includes(q) ||
        employee.mobileNo.includes(q) ||
        employee.duties.toLowerCase().includes(q) ||
        employee.assignedWork.toLowerCase().includes(q),
    );
  }, [employees, query]);

  return (
    <div className="executive-card rounded-2xl border border-cyan-500/20 p-4 shadow-lg">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div>
          <p className="text-sm font-bold text-cyan-200">Employees directory</p>
          <p className="text-xs text-slate-500">
            CEO-maintained staff list · pick or type names when adding expenses
          </p>
        </div>
        <span className="rounded-lg border border-cyan-500/30 bg-cyan-950/25 px-2.5 py-1 text-xs font-semibold text-cyan-200">
          {employees.length} on file
        </span>
      </button>
      {open && (
        <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, position, mobile, duties…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {filtered.map((employee) => (
              <li
                key={employee.id}
                className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{employee.fullName}</p>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    {employee.isTemporary ? "Temporary" : "Permanent"}
                  </span>
                </div>
                <p className="text-xs text-cyan-300/90">{employee.position}</p>
                {employee.employmentDuration && (
                  <p className="mt-1 text-[11px] text-slate-500">Duration: {employee.employmentDuration}</p>
                )}
                {employee.mobileNo && (
                  <p className="mt-1 text-[11px] text-slate-400">Mobile: {employee.mobileNo}</p>
                )}
              </li>
            ))}
            {filtered.length === 0 && (
              <p className="py-4 text-center text-xs text-slate-500">No employees match your search.</p>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
        {required && <span className="text-red-400"> *</span>}
      </label>
      {children}
    </div>
  );
}

function FinanceSearchBar({
  value,
  onChange,
  results,
  selectedId,
  onSelect,
  variant = "card",
}: {
  value: string;
  onChange: (value: string) => void;
  results: FinanceSearchResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  variant?: "card" | "header";
}) {
  const isHeader = variant === "header";
  const showDropdown = value.trim().length > 0;

  return (
    <div className={isHeader ? "relative w-full" : "executive-card rounded-2xl p-4 shadow-lg"}>
      {!isHeader && (
        <label className="mb-2 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
          Search finance records · CMO / CEO
        </label>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search transaction ID, customer, company / project, mobile, email, GST..."
          className="executive-input w-full py-2 pl-10 pr-10"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-100"
            title="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          className={`${
            isHeader ? "absolute left-0 right-0 top-full z-50 mt-1" : "mt-2"
          } max-h-64 overflow-y-auto rounded-lg border border-slate-700 bg-slate-950 shadow-xl`}
        >
          {results.length === 0 ? (
            <p className="px-4 py-3 text-xs text-slate-500">No matching revenue or expense records.</p>
          ) : (
            <>
              <p className="border-b border-slate-800 px-4 py-2 text-[10px] font-bold uppercase tracking-wide text-purple-300">
                {results.length} match{results.length !== 1 ? "es" : ""} · click to read
              </p>
              <ul>
                {results.map((result) => {
                  const active = result.id === selectedId;
                  return (
                    <li key={result.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(result.id)}
                        className={`flex w-full flex-col gap-0.5 border-b border-slate-800/80 px-4 py-3 text-left transition last:border-b-0 ${
                          active
                            ? "bg-purple-950/50 text-purple-800"
                            : "text-slate-400 hover:bg-slate-900/70"
                        }`}
                      >
                        <span className="text-xs font-semibold">{getFinanceSearchResultLabel(result)}</span>
                        <span className="text-[10px] text-slate-500">{getFinanceSearchResultSubtitle(result)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function FinanceSearchMatchList({
  results,
  selectedId,
  onSelect,
}: {
  results: FinanceSearchResult[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (results.length === 0) return null;

  return (
    <div className="executive-card rounded-2xl border border-purple-500/20 p-4 shadow-lg">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        Matches · select to read full details
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {results.map((result) => {
          const active = result.id === selectedId;
          return (
            <button
              key={result.id}
              type="button"
              onClick={() => onSelect(result.id)}
              className={`min-w-[200px] shrink-0 rounded-xl border px-3 py-2.5 text-left transition ${
                active
                  ? "border-purple-500/50 bg-purple-950/40 text-purple-800"
                  : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-purple-300"
              }`}
            >
              <p className="truncate text-xs font-semibold">{getFinanceSearchResultLabel(result)}</p>
              <p className="mt-0.5 truncate text-[10px] opacity-80">{getFinanceSearchResultSubtitle(result)}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function FinanceSearchResultDetail({
  result,
  isManager,
  onEditProfit,
  onEditExpenses,
  onDelete,
}: {
  result: FinanceSearchResult;
  isManager: boolean;
  onEditProfit: (entry: ProfitEntry) => void;
  onEditExpenses: (entry: ProfitEntry) => void;
  onDelete: (entry: ProfitEntry) => void;
}) {
  const entry = result.entry;
  const expenseItems = getEntryExpenseItems(entry);
  const totalExpenses = getEntryExpenses(entry);
  const profit = computeProfit(entry.revenue, totalExpenses);

  return (
    <article className="executive-card overflow-hidden rounded-2xl border border-purple-500/20 shadow-lg">
      <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  result.matchKind === "revenue"
                    ? "bg-purple-600/20 text-purple-200"
                    : "bg-amber-600/20 text-amber-200"
                }`}
              >
                {result.matchKind === "revenue" ? "Revenue record" : "Expense record"}
              </span>
              <span className="text-sm font-bold text-slate-100">{entry.projectName}</span>
              <span className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                {getCurrencyLabel(entry)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Matched: {result.matchedFields.join(" · ")}
            </p>
          </div>
          {isManager && (
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => onEditExpenses(entry)}
                className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-950/30 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-950/50"
              >
                <Receipt className="h-3 w-3" />
                Expenses
              </button>
              <button
                type="button"
                onClick={() => onEditProfit(entry)}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-purple-300"
                title="Edit revenue"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(entry)}
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-red-400"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4 px-5 py-4">
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <span className="text-slate-500">
            Revenue <strong className="text-slate-300">{formatEntryAmount(entry.revenue, entry)}</strong>
          </span>
          <span className="text-slate-500">
            Expenses <strong className="text-slate-300">{formatEntryAmount(totalExpenses, entry)}</strong>
          </span>
          <span className="text-slate-500">
            Profit{" "}
            <strong className={profit >= 0 ? "text-emerald-400" : "text-red-400"}>
              {formatEntryAmount(profit, entry)}
            </strong>
          </span>
        </div>

        <ProfitRecordDetails entry={entry} />

        {result.matchKind === "expense" && result.expenseItem && (
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-amber-300">Matched expense</p>
            <ExpenseLineDetails item={result.expenseItem} entry={entry} highlight />
          </div>
        )}

        {expenseItems.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              {result.matchKind === "expense" ? "All expenses on this record" : "Expenses"}
            </p>
            <div className="space-y-2">
              {expenseItems.map((item) => (
                <ExpenseLineDetails
                  key={item.id}
                  item={item}
                  entry={entry}
                  highlight={result.expenseItem?.id === item.id}
                />
              ))}
            </div>
          </div>
        )}

        {entry.notes && (
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-400">Notes:</span> {entry.notes}
          </p>
        )}
      </div>
    </article>
  );
}

function FinancePeriodTotalsOverview({ items }: { items: FinanceTotalsOverviewItem[] }) {
  return (
    <section className="executive-card space-y-3 rounded-2xl p-4 shadow-lg">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Period totals</p>
        <p className="text-xs text-slate-500">Daily · monthly · financial year · annual · all time</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const summary = item.summary;
          const split = splitProfitAndLoss(summary?.totalProfit ?? 0);
          const currencyKey = summary?.currencyKey ?? "INR";
          return (
            <article
              key={item.periodKind}
              className="executive-panel-muted rounded-xl p-4"
            >
              <p className="text-xs font-bold uppercase tracking-wide text-purple-300">{item.shortLabel}</p>
              <p className="mt-0.5 text-[11px] text-slate-500">{item.periodLabel}</p>
              {summary ? (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Revenue</dt>
                    <dd className="font-semibold text-sky-300">
                      {formatAmountForCurrencyKey(summary.totalRevenue, currencyKey)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Expenses</dt>
                    <dd className="font-semibold text-orange-300">
                      {formatAmountForCurrencyKey(summary.totalExpenses, currencyKey)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Profit</dt>
                    <dd className="font-semibold text-emerald-400">
                      {formatAmountForCurrencyKey(split.profit, currencyKey)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Loss</dt>
                    <dd className="font-semibold text-rose-400">
                      {formatAmountForCurrencyKey(split.loss, currencyKey)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
                    <dt className="text-slate-500">Margin</dt>
                    <dd className="font-semibold text-slate-100">{formatProfitMargin(summary.profitMargin)}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No data</p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function TotalNetProfitBanner({ summary }: { summary: FinancePeriodSummary }) {
  const split = splitProfitAndLoss(summary.totalProfit);
  return (
    <div className="executive-card rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-950/40 to-slate-900/80 p-5 shadow-lg">
      <p className="text-[10px] font-bold uppercase tracking-wide text-purple-300">Finance summary</p>
      <p className="mt-1 text-xs text-slate-500">
        {summary.currencyLabel} · {summary.periodLabel}
        {summary.periodKind !== "all" && (
          <span className="ml-1 text-purple-300">
            ({summary.periodKind === "daily"
              ? "Daily"
              : summary.periodKind === "monthly"
                ? "Monthly"
                : summary.periodKind === "financial_year"
                  ? "Financial year"
                  : "Annual"})
          </span>
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Revenue</p>
          <p className="mt-1 text-xl font-bold text-sky-300">
            {formatAmountForCurrencyKey(summary.totalRevenue, summary.currencyKey)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Expenses</p>
          <p className="mt-1 text-xl font-bold text-orange-300">
            {formatAmountForCurrencyKey(summary.totalExpenses, summary.currencyKey)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Profit</p>
          <p className="mt-1 text-xl font-bold text-emerald-400">
            {formatAmountForCurrencyKey(split.profit, summary.currencyKey)}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Loss</p>
          <p className="mt-1 text-xl font-bold text-rose-400">
            {formatAmountForCurrencyKey(split.loss, summary.currencyKey)}
          </p>
        </div>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">
        Margin {formatProfitMargin(summary.profitMargin)}
      </p>
    </div>
  );
}

function FinancePeriodToolbar({
  periodKind,
  periodLabel,
  periodInputValue,
  pdfLoading,
  onPeriodKindChange,
  onPeriodInputChange,
  onShiftPeriod,
  onExportPdf,
}: {
  periodKind: FinancePeriodKind;
  periodLabel: string;
  periodInputValue: string;
  pdfLoading: boolean;
  onPeriodKindChange: (kind: FinancePeriodKind) => void;
  onPeriodInputChange: (value: string) => void;
  onShiftPeriod: (delta: number) => void;
  onExportPdf: () => void;
}) {
  const periodLabels: Record<FinancePeriodKind, string> = {
    daily: "Daily",
    monthly: "Monthly",
    financial_year: "Financial year",
    yearly: "Annual",
    all: "All time",
  };

  return (
    <div className="executive-card space-y-3 rounded-2xl p-4 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Report period · CMO / CEO</p>
          <p className="text-sm font-semibold text-slate-100">{periodLabel}</p>
        </div>
        <button
          type="button"
          onClick={onExportPdf}
          disabled={pdfLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-950/60 disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {pdfLoading ? "Generating..." : "Download PDF"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FINANCE_PERIOD_OPTIONS.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => onPeriodKindChange(kind)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              periodKind === kind
                ? "bg-purple-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-400 hover:border-purple-500/40 hover:text-purple-200"
            }`}
          >
            {periodLabels[kind]}
          </button>
        ))}
      </div>

      {periodKind !== "all" && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShiftPeriod(-1)}
            className="executive-btn-secondary rounded-lg p-2"
            title="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {periodKind === "daily" && (
            <input
              type="date"
              value={periodInputValue}
              onChange={(e) => onPeriodInputChange(e.target.value)}
              className={inputClass}
            />
          )}
          {periodKind === "monthly" && (
            <input
              type="month"
              value={periodInputValue}
              onChange={(e) => onPeriodInputChange(e.target.value)}
              className={inputClass}
            />
          )}
          {periodKind === "financial_year" && (
            <select
              value={periodInputValue}
              onChange={(e) => onPeriodInputChange(e.target.value)}
              className={inputClass}
            >
              {getFinanceFinancialYearOptions().map((year) => {
                const fy = getFinanceFinancialYearRange(year);
                return (
                  <option key={year} value={year}>
                    {fy.label} ({fy.rangeLabel})
                  </option>
                );
              })}
            </select>
          )}
          {periodKind === "yearly" && (
            <input
              type="number"
              min={2000}
              max={2100}
              value={periodInputValue}
              onChange={(e) => onPeriodInputChange(e.target.value)}
              className={`${inputClass} w-28`}
            />
          )}
          <button
            type="button"
            onClick={() => onShiftPeriod(1)}
            className="executive-btn-secondary rounded-lg p-2"
            title="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  sublabel,
  value,
  accent,
}: {
  label: string;
  sublabel?: string;
  value: string;
  accent?: "revenue" | "expenses" | "profit" | "loss";
}) {
  const valueColor =
    accent === "revenue"
      ? "text-sky-300"
      : accent === "expenses"
        ? "text-orange-300"
        : accent === "profit"
          ? "text-emerald-400"
          : accent === "loss"
            ? "text-rose-400"
            : "text-slate-100";

  return (
    <div className="executive-panel-muted rounded-xl p-4">
      <div className="flex items-center gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        {sublabel && (
          <span className="rounded border border-slate-700 bg-slate-900/60 px-1.5 py-0.5 text-[9px] font-bold text-sky-400">
            {sublabel}
          </span>
        )}
      </div>
      <p className={`mt-1 text-lg font-bold ${valueColor}`}>{value}</p>
    </div>
  );
}
