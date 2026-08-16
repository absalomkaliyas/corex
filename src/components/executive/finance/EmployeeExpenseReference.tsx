"use client";

import { useMemo } from "react";
import { UserRound } from "lucide-react";
import {
  formatEmployeeWorkerType,
  getOtherEmployeeById,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";

export function EmployeeExpenseSnippet({
  employeeId,
  compact = false,
}: {
  employeeId?: string;
  compact?: boolean;
}) {
  const employee = useMemo(
    () => (employeeId ? getOtherEmployeeById(employeeId) : null),
    [employeeId],
  );

  if (!employee) return null;

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-950/25 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
        <UserRound className="h-3 w-3" />
        {employee.fullName}
      </span>
    );
  }

  return <EmployeeDetailCard employee={employee} />;
}

export function EmployeeDetailCard({ employee }: { employee: OtherEmployeeRecord }) {
  return (
    <div className="mt-3 rounded-lg border border-cyan-500/25 bg-cyan-950/15 px-3 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
            <UserRound className="h-3.5 w-3.5" />
            Employee on file
          </p>
          <p className="mt-1 text-sm font-semibold text-white">{employee.fullName}</p>
          <p className="text-xs text-cyan-300/90">{employee.position}</p>
        </div>
        <span
          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
            employee.isTemporary
              ? "border border-amber-500/35 bg-amber-950/30 text-amber-300"
              : "border border-emerald-500/35 bg-emerald-950/30 text-emerald-300"
          }`}
        >
          {employee.isTemporary ? "Temporary" : "Permanent"}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Detail label="Worker type" value={formatEmployeeWorkerType(employee.isTemporary)} />
        {employee.employmentDuration && (
          <Detail label="Duration" value={employee.employmentDuration} />
        )}
        {employee.mobileNo && <Detail label="Mobile" value={employee.mobileNo} />}
        {employee.email && <Detail label="Email" value={employee.email} />}
        {employee.duties && <Detail label="Duties" value={employee.duties} className="sm:col-span-2" />}
        {employee.assignedWork && (
          <Detail label="Assigned work" value={employee.assignedWork} className="sm:col-span-2" />
        )}
      </dl>
    </div>
  );
}

function Detail({
  label,
  value,
  className = "",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap text-[11px] text-slate-300">{value}</dd>
    </div>
  );
}
