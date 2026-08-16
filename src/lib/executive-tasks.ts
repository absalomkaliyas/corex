import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import { loadOrgBucket, resolveSessionOrgId, saveOrgBucket } from "@/lib/executive-org-scope";
import { pushNotification } from "@/lib/executive-notifications";

export const TASK_CATEGORIES = [
  "Service Catalog",
  "Cybersecurity",
  "Marketing",
  "Infrastructure",
  "Finance",
  "HR",
  "Development",
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export type WorkflowStatus =
  | "PENDING_CTO"
  | "PENDING_CMO"
  | "READY_FOR_CEO"
  | "AUTHORIZED"
  | "REJECTED";

export type RejectionRequestStatus = "PENDING_CEO" | "APPROVED" | "DENIED";

export interface ExecutiveTask {
  id: string;
  title: string;
  category: TaskCategory;
  status: WorkflowStatus;
  ctoApproved: boolean;
  cmoApproved: boolean;
  startDate: string;
  endDate: string;
  description: string;
  quotation: string;
  contactEmail: string;
  contactMobile: string;
  place: string;
  country: string;
  address: string;
  createdAt: number;
  stopReason?: string;
  stopRequestedBy?: "cto" | "cmo";
  stoppedAt?: number;
  ceoStopNote?: string;
}

export interface RejectionRequest {
  id: string;
  taskId: string;
  taskTitle: string;
  requestedBy: "cto" | "cmo";
  reason: string;
  status: RejectionRequestStatus;
  createdAt: number;
  resolvedAt?: number;
  ceoStopNote?: string;
}

export interface NewTaskInput {
  title: string;
  category: TaskCategory;
  startDate: string;
  endDate: string;
  quotation: string;
  description: string;
  contactEmail: string;
  contactMobile: string;
  place: string;
  country: string;
  address: string;
}

const STORAGE_KEY = "netzor-executive-tasks-v5-org";
const REJECTION_STORAGE_KEY = "netzor-executive-rejection-requests-v2-org";

const SEED_TASKS: ExecutiveTask[] = [
  {
    id: "T-001",
    title: "Enterprise ERP Development Phase 1",
    category: "Development",
    status: "PENDING_CTO",
    ctoApproved: false,
    cmoApproved: false,
    startDate: "2026-07-21",
    endDate: "2027-01-20",
    description: "System Architecture and Cloud Infrastructure setup.",
    quotation: "01-Jul-2026 to 15-Jul-2026",
    contactEmail: "projects@netzor.in",
    contactMobile: "+91 98765 43210",
    place: "Hyderabad",
    country: "India",
    address: "HITEC City, Madhapur, Telangana 500081",
    createdAt: Date.now() - 86_400_000,
  },
];

export const TASKS_SYNC_EVENT = "netzor-tasks-sync";

export function broadcastTasksSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(TASKS_SYNC_EVENT));
}

function computeStatus(ctoApproved: boolean, cmoApproved: boolean, current: WorkflowStatus): WorkflowStatus {
  if (current === "AUTHORIZED" || current === "REJECTED") return current;
  if (ctoApproved && cmoApproved) return "READY_FOR_CEO";
  if (ctoApproved) return "PENDING_CMO";
  if (cmoApproved) return "PENDING_CTO";
  return "PENDING_CTO";
}

export function loadTasks(): ExecutiveTask[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<ExecutiveTask>(STORAGE_KEY, orgId, normalizeTask).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}

function normalizeTask(task: ExecutiveTask): ExecutiveTask {
  return {
    ...task,
    contactEmail: task.contactEmail ?? "",
    contactMobile: task.contactMobile ?? "",
    place: task.place ?? "",
    country: task.country ?? "",
    address: task.address ?? "",
    stopReason: task.stopReason ?? "",
    stopRequestedBy: task.stopRequestedBy,
    ceoStopNote: task.ceoStopNote ?? "",
  };
}

function saveTasks(tasks: ExecutiveTask[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(STORAGE_KEY, orgId, tasks);
}

function nextTaskId(tasks: ExecutiveTask[]): string {
  const nums = tasks
    .map((t) => parseInt(t.id.replace("T-", ""), 10))
    .filter((n) => !Number.isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return `T-${next.toString().padStart(3, "0")}`;
}

export function addTask(input: NewTaskInput): ExecutiveTask {
  const tasks = loadTasks();
  const task: ExecutiveTask = {
    id: nextTaskId(tasks),
    title: input.title,
    category: input.category,
    status: "PENDING_CTO",
    ctoApproved: false,
    cmoApproved: false,
    startDate: input.startDate,
    endDate: input.endDate,
    description: input.description,
    quotation: input.quotation,
    contactEmail: input.contactEmail.trim(),
    contactMobile: input.contactMobile.trim(),
    place: input.place.trim(),
    country: input.country.trim(),
    address: input.address.trim(),
    createdAt: Date.now(),
  };
  saveTasks([task, ...tasks]);
  pushNotification({
    title: "New project delegated",
    message: `CEO delegated "${task.title}" for CTO and CMO approval.`,
    category: "project",
    actorRole: "ceo",
    targetRoles: ["cto", "cmo"],
  });
  return task;
}

export function approveTask(taskId: string, role: "cto" | "cmo"): ExecutiveTask | null {
  const tasks = loadTasks();
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index === -1) return null;

  const task = { ...tasks[index] };
  if (role === "cto") task.ctoApproved = true;
  if (role === "cmo") task.cmoApproved = true;
  task.status = computeStatus(task.ctoApproved, task.cmoApproved, task.status);

  tasks[index] = task;
  saveTasks(tasks);

  const roleLabel = role === "cto" ? "CTO" : "CMO";
  if (task.status === "READY_FOR_CEO") {
    pushNotification({
      title: "Project ready for authorization",
      message: `${roleLabel} approved "${task.title}". Awaiting CEO final authorization.`,
      category: "approval",
      actorRole: role,
      targetRoles: ["ceo"],
    });
  } else {
    const pendingRole = role === "cto" ? "cmo" : "cto";
    const pendingLabel = pendingRole === "cmo" ? "CMO" : "CTO";
    pushNotification({
      title: "Project approval update",
      message: `${roleLabel} approved "${task.title}". Pending ${pendingLabel} approval.`,
      category: "approval",
      actorRole: role,
      targetRoles: [pendingRole],
    });
  }

  return task;
}

export function authorizeTask(taskId: string): ExecutiveTask | null {
  const tasks = loadTasks();
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index === -1) return null;
  if (tasks[index].status === "REJECTED") return null;

  tasks[index] = { ...tasks[index], status: "AUTHORIZED" };
  saveTasks(tasks);
  pushNotification({
    title: "Project authorized",
    message: `CEO authorized "${tasks[index].title}". The project is now active.`,
    category: "approval",
    actorRole: "ceo",
    targetRoles: ["cto", "cmo"],
  });
  return tasks[index];
}

export function stopProject(
  taskId: string,
  input: {
    reason: string;
    requestedBy: "cto" | "cmo";
    ceoStopNote?: string;
  },
): ExecutiveTask | null {
  const tasks = loadTasks();
  const index = tasks.findIndex((t) => t.id === taskId);
  if (index === -1) return null;

  tasks[index] = {
    ...tasks[index],
    status: "REJECTED",
    stopReason: input.reason.trim(),
    stopRequestedBy: input.requestedBy,
    stoppedAt: Date.now(),
    ceoStopNote: input.ceoStopNote?.trim() ?? "",
  };
  saveTasks(tasks);
  return tasks[index];
}

/** @deprecated Use stopProject */
export function rejectTask(taskId: string): ExecutiveTask | null {
  return stopProject(taskId, { reason: "Rejected by CEO", requestedBy: "cto" });
}

function saveRejectionRequests(requests: RejectionRequest[]) {
  const orgId = resolveSessionOrgId();
  if (!orgId) return;
  saveOrgBucket(REJECTION_STORAGE_KEY, orgId, requests);
}

export function loadRejectionRequests(): RejectionRequest[] {
  const orgId = resolveSessionOrgId();
  if (!orgId) return [];
  return loadOrgBucket<RejectionRequest>(REJECTION_STORAGE_KEY, orgId).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
}

function nextRejectionRequestId(requests: RejectionRequest[]): string {
  const nums = requests
    .map((r) => parseInt(r.id.replace("RR-", ""), 10))
    .filter((n) => !Number.isNaN(n));
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return `RR-${next.toString().padStart(3, "0")}`;
}

export function getPendingRejectionRequests(): RejectionRequest[] {
  return loadRejectionRequests().filter((request) => request.status === "PENDING_CEO");
}

export function getRejectionRequestsForTask(taskId: string): RejectionRequest[] {
  return loadRejectionRequests().filter((request) => request.taskId === taskId);
}

export function hasPendingRejectionRequest(taskId: string, role: "cto" | "cmo"): boolean {
  return loadRejectionRequests().some(
    (request) =>
      request.taskId === taskId &&
      request.requestedBy === role &&
      request.status === "PENDING_CEO",
  );
}

export function canRequestRejection(role: ExecutiveRoleId, task: ExecutiveTask): boolean {
  if (task.status === "REJECTED") return false;
  if (role === "cto") return task.ctoApproved && !hasPendingRejectionRequest(task.id, "cto");
  if (role === "cmo") return task.cmoApproved && !hasPendingRejectionRequest(task.id, "cmo");
  return false;
}

export function submitRejectionRequest(
  taskId: string,
  role: "cto" | "cmo",
  reason: string,
): RejectionRequest | null {
  const tasks = loadTasks();
  const task = tasks.find((t) => t.id === taskId);
  if (!task || !canRequestRejection(role, task)) return null;

  const requests = loadRejectionRequests();
  const request: RejectionRequest = {
    id: nextRejectionRequestId(requests),
    taskId: task.id,
    taskTitle: task.title,
    requestedBy: role,
    reason: reason.trim(),
    status: "PENDING_CEO",
    createdAt: Date.now(),
  };
  saveRejectionRequests([request, ...requests]);
  pushNotification({
    title: "Stop project requested",
    message: `${role.toUpperCase()} requested to stop "${task.title}": ${reason.trim()}`,
    category: "project",
    actorRole: role,
    targetRoles: ["ceo"],
  });
  return request;
}

export function resolveRejectionRequest(
  requestId: string,
  action: "approve" | "deny",
  ceoStopNote?: string,
): { request: RejectionRequest; task: ExecutiveTask | null } | null {
  const requests = loadRejectionRequests();
  const index = requests.findIndex((request) => request.id === requestId);
  if (index === -1 || requests[index].status !== "PENDING_CEO") return null;

  const request = {
    ...requests[index],
    status: action === "approve" ? ("APPROVED" as const) : ("DENIED" as const),
    resolvedAt: Date.now(),
    ceoStopNote: ceoStopNote?.trim() ?? "",
  };
  requests[index] = request;
  saveRejectionRequests(requests);

  const task =
    action === "approve"
      ? stopProject(request.taskId, {
          reason: request.reason,
          requestedBy: request.requestedBy,
          ceoStopNote: request.ceoStopNote,
        })
      : null;

  if (action === "approve") {
    pushNotification({
      title: "Stop request approved",
      message: `CEO approved stopping "${request.taskTitle}".`,
      category: "project",
      actorRole: "ceo",
      targetRoles: "all",
    });
  } else {
    pushNotification({
      title: "Stop request denied",
      message: `CEO denied the stop request for "${request.taskTitle}".`,
      category: "project",
      actorRole: "ceo",
      targetRoles: [request.requestedBy],
    });
  }

  return { request, task };
}

export function getTaskStats(tasks: ExecutiveTask[]) {
  return {
    total: tasks.length,
    pending: tasks.filter((t) => t.status !== "AUTHORIZED").length,
    active: tasks.filter((t) => t.status === "AUTHORIZED").length,
  };
}

export const STATUS_LABELS: Record<WorkflowStatus, string> = {
  PENDING_CTO: "Pending CTO",
  PENDING_CMO: "Pending CMO",
  READY_FOR_CEO: "Ready for CEO",
  AUTHORIZED: "Authorized",
  REJECTED: "Project Stopped",
};

export const STATUS_COLORS: Record<WorkflowStatus, string> = {
  PENDING_CTO: "bg-yellow-400/10 text-yellow-400 border-yellow-400/20",
  PENDING_CMO: "bg-orange-400/10 text-orange-400 border-orange-400/20",
  READY_FOR_CEO: "bg-sky-400/10 text-sky-400 border-sky-400/20",
  AUTHORIZED: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  REJECTED: "bg-red-400/10 text-red-400 border-red-400/20",
};

export function canApproveAs(role: ExecutiveRoleId, task: ExecutiveTask): boolean {
  if (task.status === "AUTHORIZED" || task.status === "REJECTED") return false;
  if (role === "cto") return !task.ctoApproved;
  if (role === "cmo") return !task.cmoApproved;
  return false;
}

export function canAuthorizeAs(role: ExecutiveRoleId, task: ExecutiveTask): boolean {
  return role === "ceo" && task.status === "READY_FOR_CEO";
}

export function getTasksAwaitingRoleApproval(tasks: ExecutiveTask[], role: ExecutiveRoleId): ExecutiveTask[] {
  return tasks.filter((task) => canApproveAs(role, task));
}

export function countTasksAwaitingRoleApproval(tasks: ExecutiveTask[], role: ExecutiveRoleId): number {
  return getTasksAwaitingRoleApproval(tasks, role).length;
}

export function sortTasksForRole(tasks: ExecutiveTask[], role: ExecutiveRoleId): ExecutiveTask[] {
  return [...tasks].sort((a, b) => {
    const aNeedsApproval = canApproveAs(role, a) ? 1 : 0;
    const bNeedsApproval = canApproveAs(role, b) ? 1 : 0;
    if (aNeedsApproval !== bNeedsApproval) return bNeedsApproval - aNeedsApproval;
    return b.createdAt - a.createdAt;
  });
}

export function isDualApproved(task: ExecutiveTask): boolean {
  return task.ctoApproved && task.cmoApproved && task.status !== "REJECTED";
}

/** Projects visible to all executives after both CTO and CMO approve. */
export function getDualApprovedProjects(tasks: ExecutiveTask[]): ExecutiveTask[] {
  return tasks
    .filter((task) => isDualApproved(task))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function getDualApprovedProjectCount(tasks: ExecutiveTask[]): number {
  return getDualApprovedProjects(tasks).length;
}

/** Projects stopped by CEO after an executive rejection request. */
export function getStoppedProjects(tasks: ExecutiveTask[]): ExecutiveTask[] {
  return tasks
    .filter((task) => task.status === "REJECTED" && task.stopReason)
    .sort((a, b) => (b.stoppedAt ?? 0) - (a.stoppedAt ?? 0));
}

export function getApprovedRejectionForTask(taskId: string): RejectionRequest | undefined {
  return loadRejectionRequests().find(
    (request) => request.taskId === taskId && request.status === "APPROVED",
  );
}
