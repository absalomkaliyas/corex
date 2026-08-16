import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  formatFinancePeriodLabel,
  loadProfitEntries,
  type FinancePeriodKind,
} from "@/lib/executive-finance";
import {
  loadExecutiveNotifications,
  type NotificationCategory,
} from "@/lib/executive-notifications";
import { loadAllQuotations } from "@/lib/executive-quotations";
import { getAllPipelineRecords, type NewWorkPipelineRecord } from "@/lib/executive-quotation-new-works";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";
import { loadTasks } from "@/lib/executive-tasks";

export const MD_WATCH_SYNC_EVENT = "netzor-md-watch-sync";

const TARGETS_STORAGE_KEY = "netzor-md-leadership-targets-v1-org";

const LEADERSHIP_ROLES: ExecutiveRoleId[] = ["ceo", "cmo", "cto"];

export type LeadershipTargetAssignee = "company" | ExecutiveRoleId;

export type LeadershipTargetStatus = "active" | "completed" | "cancelled";

export const LEADERSHIP_TARGET_PERIODS = ["monthly", "yearly", "annual"] as const;
export type LeadershipTargetPeriod = (typeof LEADERSHIP_TARGET_PERIODS)[number];

export interface CompanyLeadershipTarget {
  id: string;
  title: string;
  description: string;
  targetValue: string;
  deadline: string;
  period: LeadershipTargetPeriod;
  assignee: LeadershipTargetAssignee;
  status: LeadershipTargetStatus;
  createdAt: number;
  updatedAt: number;
}

export type LeadershipActivityCategory =
  | NotificationCategory
  | "finance"
  | "quotation"
  | "pipeline"
  | "project";

export interface LeadershipActivityItem {
  id: string;
  role: ExecutiveRoleId;
  title: string;
  detail: string;
  category: LeadershipActivityCategory;
  timestamp: number;
}

export const ACTIVITY_CATEGORY_LABELS: Record<LeadershipActivityCategory, string> = {
  project: "Project",
  message: "Message",
  approval: "Approval",
  system: "System",
  finance: "Finance",
  quotation: "Quotation",
  pipeline: "Pipeline",
};

export const TARGET_ASSIGNEE_LABELS: Record<LeadershipTargetAssignee, string> = {
  company: "Whole company",
  ceo: "CEO",
  cmo: "CMO",
  cto: "CTO",
};

export const TARGET_PERIOD_LABELS: Record<LeadershipTargetPeriod, string> = {
  monthly: "Monthly",
  yearly: "Yearly",
  annual: "Annual",
};

function toFinancePeriodKind(period: LeadershipTargetPeriod): FinancePeriodKind {
  return period === "annual" ? "financial_year" : period;
}

function normalizeTarget(raw: CompanyLeadershipTarget): CompanyLeadershipTarget {
  return {
    ...raw,
    period: raw.period ?? "monthly",
  };
}

export function broadcastMdWatchSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(MD_WATCH_SYNC_EVENT));
}

function resolveOrgId(orgId?: string | null): string | null {
  return resolveSessionOrgId(orgId);
}

function loadTargets(orgId?: string | null): CompanyLeadershipTarget[] {
  const id = resolveOrgId(orgId);
  if (!id) return [];
  return loadOrgBucket<CompanyLeadershipTarget>(TARGETS_STORAGE_KEY, id)
    .map(normalizeTarget)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function saveTargets(targets: CompanyLeadershipTarget[], orgId?: string | null) {
  const id = resolveOrgId(orgId);
  if (!id) return;
  saveOrgBucket(TARGETS_STORAGE_KEY, id, targets);
}

function nextTargetId(): string {
  return `LT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getLeadershipTargets(orgId?: string | null): CompanyLeadershipTarget[] {
  return loadTargets(orgId);
}

export function getActiveLeadershipTargets(orgId?: string | null): CompanyLeadershipTarget[] {
  return loadTargets(orgId).filter((t) => t.status === "active");
}

export function getLeadershipTargetsByPeriod(
  period: LeadershipTargetPeriod,
  orgId?: string | null,
): CompanyLeadershipTarget[] {
  return loadTargets(orgId).filter((t) => t.period === period);
}

export function getActiveLeadershipTargetCountByPeriod(
  period: LeadershipTargetPeriod,
  orgId?: string | null,
): number {
  return getLeadershipTargetsByPeriod(period, orgId).filter((t) => t.status === "active").length;
}

export function formatLeadershipTargetPeriodContext(
  period: LeadershipTargetPeriod,
  anchor: Date = new Date(),
): string {
  return formatFinancePeriodLabel(toFinancePeriodKind(period), anchor);
}

export interface CompanyTargetChartPoint {
  pointKey: string;
  pointLabel: string;
  progress: number;
  active: number;
  completed: number;
  overdue: number;
}

export interface CompanyTargetChartPanel {
  period: LeadershipTargetPeriod;
  viewLabel: string;
  periodContext: string;
  points: CompanyTargetChartPoint[];
  totals: {
    active: number;
    completed: number;
    total: number;
    overdue: number;
  };
}

export interface CompanyTargetChartPanels {
  panels: CompanyTargetChartPanel[];
}

function shortenTargetLabel(title: string, max = 10): string {
  const trimmed = title.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

function isTargetOverdue(target: CompanyLeadershipTarget, now = Date.now()): boolean {
  if (target.status !== "active" || !target.deadline) return false;
  const deadline = new Date(target.deadline).getTime();
  return !Number.isNaN(deadline) && now > deadline;
}

export function getTargetProgressPercent(target: CompanyLeadershipTarget, now = Date.now()): number {
  if (target.status === "completed") return 100;
  if (target.status === "cancelled") return 0;
  if (!target.deadline) return 55;
  const deadline = new Date(target.deadline).getTime();
  if (Number.isNaN(deadline)) return 55;
  if (now >= deadline) return 20;
  const span = Math.max(deadline - target.createdAt, 1);
  const elapsed = Math.max(now - target.createdAt, 0);
  return Math.min(95, Math.max(12, Math.round((elapsed / span) * 100)));
}

function targetToChartPoint(target: CompanyLeadershipTarget): CompanyTargetChartPoint {
  const progress = getTargetProgressPercent(target);
  const overdue = isTargetOverdue(target) ? Math.max(100 - progress, 10) : 0;
  return {
    pointKey: target.id,
    pointLabel: shortenTargetLabel(target.title),
    progress,
    active: target.status === "active" ? progress : 0,
    completed: target.status === "completed" ? 100 : 0,
    overdue,
  };
}

function buildTargetChartPanel(
  period: LeadershipTargetPeriod,
  orgId?: string | null,
  pointCount = 6,
): CompanyTargetChartPanel {
  const targets = getLeadershipTargetsByPeriod(period, orgId);
  const sorted = [...targets].sort((a, b) => b.updatedAt - a.updatedAt);
  const points = sorted.slice(0, pointCount).map(targetToChartPoint);

  return {
    period,
    viewLabel: TARGET_PERIOD_LABELS[period],
    periodContext: formatLeadershipTargetPeriodContext(period),
    points,
    totals: {
      active: targets.filter((target) => target.status === "active").length,
      completed: targets.filter((target) => target.status === "completed").length,
      total: targets.length,
      overdue: targets.filter((target) => isTargetOverdue(target)).length,
    },
  };
}

export function getCompanyTargetChartPanels(
  orgId?: string | null,
  pointCount = 6,
): CompanyTargetChartPanels {
  return {
    panels: LEADERSHIP_TARGET_PERIODS.map((period) =>
      buildTargetChartPanel(period, orgId, pointCount),
    ),
  };
}

export function createLeadershipTarget(
  input: {
    title: string;
    description?: string;
    targetValue?: string;
    deadline?: string;
    period: LeadershipTargetPeriod;
    assignee: LeadershipTargetAssignee;
  },
  orgId?: string | null,
): CompanyLeadershipTarget | null {
  const title = input.title.trim();
  if (!title) return null;

  const now = Date.now();
  const target: CompanyLeadershipTarget = {
    id: nextTargetId(),
    title,
    description: input.description?.trim() ?? "",
    targetValue: input.targetValue?.trim() ?? "",
    deadline: input.deadline?.trim() ?? "",
    period: input.period,
    assignee: input.assignee,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };

  saveTargets([target, ...loadTargets(orgId)], orgId);
  broadcastMdWatchSync();
  return target;
}

export function updateLeadershipTargetStatus(
  targetId: string,
  status: LeadershipTargetStatus,
  orgId?: string | null,
): CompanyLeadershipTarget | null {
  const targets = loadTargets(orgId);
  const index = targets.findIndex((t) => t.id === targetId);
  if (index < 0) return null;

  const updated: CompanyLeadershipTarget = {
    ...targets[index],
    status,
    updatedAt: Date.now(),
  };
  targets[index] = updated;
  saveTargets(targets, orgId);
  broadcastMdWatchSync();
  return updated;
}

export function deleteLeadershipTarget(targetId: string, orgId?: string | null): boolean {
  const targets = loadTargets(orgId);
  const next = targets.filter((t) => t.id !== targetId);
  if (next.length === targets.length) return false;
  saveTargets(next, orgId);
  broadcastMdWatchSync();
  return true;
}

function pipelineActivityRole(record: NewWorkPipelineRecord): ExecutiveRoleId {
  if (record.cmoClosedAt) return "cmo";
  if (record.ceoPostponeInquiryAt) return "ceo";
  if (record.ctoFinishedPermittedAt || record.ctoStartApprovedAt || record.ctoRejectionReportAt) {
    return "cto";
  }
  return "cto";
}

export function buildLeadershipActivityFeed(limit = 80): LeadershipActivityItem[] {
  const items: LeadershipActivityItem[] = [];

  for (const notification of loadExecutiveNotifications()) {
    if (!LEADERSHIP_ROLES.includes(notification.actorRole)) continue;
    items.push({
      id: `notif-${notification.id}`,
      role: notification.actorRole,
      title: notification.title,
      detail: notification.message,
      category: notification.category,
      timestamp: notification.createdAt,
    });
  }

  for (const task of loadTasks()) {
    items.push({
      id: `task-${task.id}`,
      role: "ceo",
      title: "Project intake",
      detail: `${task.title} · ${task.status.replaceAll("_", " ")}`,
      category: "project",
      timestamp: task.createdAt,
    });

    if (task.ctoApproved) {
      items.push({
        id: `task-cto-${task.id}`,
        role: "cto",
        title: "CTO approved project",
        detail: task.title,
        category: "approval",
        timestamp: task.createdAt + 1,
      });
    }

    if (task.cmoApproved) {
      items.push({
        id: `task-cmo-${task.id}`,
        role: "cmo",
        title: "CMO approved project",
        detail: task.title,
        category: "approval",
        timestamp: task.createdAt + 2,
      });
    }
  }

  for (const quotation of loadAllQuotations()) {
    if (quotation.deleted) continue;

    items.push({
      id: `quote-${quotation.id}`,
      role: "cto",
      title: "Quotation activity",
      detail: `${quotation.quotationNo} · ${quotation.projectName} · ${quotation.status}`,
      category: "quotation",
      timestamp: quotation.updatedAt,
    });

    if (quotation.cmoApprovedAt) {
      items.push({
        id: `quote-cmo-${quotation.id}`,
        role: "cmo",
        title: "CMO approved quotation",
        detail: `${quotation.quotationNo} · ${quotation.projectName}`,
        category: "approval",
        timestamp: quotation.cmoApprovedAt,
      });
    }

    if (quotation.ceoApprovedAt) {
      items.push({
        id: `quote-ceo-${quotation.id}`,
        role: "ceo",
        title: "CEO approved quotation",
        detail: `${quotation.quotationNo} · ${quotation.projectName}`,
        category: "approval",
        timestamp: quotation.ceoApprovedAt,
      });
    }
  }

  for (const entry of loadProfitEntries()) {
    items.push({
      id: `finance-${entry.id}`,
      role: "cmo",
      title: "Finance record",
      detail: `${entry.projectName} · revenue & expenses tracked`,
      category: "finance",
      timestamp: entry.updatedAt,
    });
  }

  for (const record of getAllPipelineRecords()) {
    items.push({
      id: `pipeline-${record.id}`,
      role: pipelineActivityRole(record),
      title: `Delivery pipeline · ${record.stage}`,
      detail: `${record.projectName} · ${record.quotationNo}`,
      category: "pipeline",
      timestamp: record.updatedAt,
    });
  }

  return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
}

export function getLeadershipActivityForRole(
  role: ExecutiveRoleId,
  limit = 15,
): LeadershipActivityItem[] {
  return buildLeadershipActivityFeed(200).filter((item) => item.role === role).slice(0, limit);
}

export function formatLeadershipActivityTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return isToday
    ? `Today, ${time}`
    : `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, ${time}`;
}
