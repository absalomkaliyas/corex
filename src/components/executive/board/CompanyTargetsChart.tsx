"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Target, TrendingUp } from "lucide-react";
import {
  getCompanyTargetChartPanels,
  MD_WATCH_SYNC_EVENT,
  type CompanyTargetChartPanel,
  type CompanyTargetChartPanels,
  type CompanyTargetChartPoint,
  type LeadershipTargetPeriod,
} from "@/lib/executive-md-watch";

interface CompanyTargetsChartProps {
  orgId?: string | null;
  onOpen?: () => void;
  className?: string;
  highlightPeriod?: LeadershipTargetPeriod;
}

const CHART_COLORS = {
  progress: "#fbbf24",
  active: "#38bdf8",
  completed: "#4ade80",
  overdue: "#fb7185",
} as const;

const CHART_HEIGHT = 76;
const CHART_WIDTH = 400;
const CHART_PAD = { top: 4, right: 8, bottom: 20, left: 8 };

export function CompanyTargetsChart({
  orgId,
  onOpen,
  className = "",
  highlightPeriod,
}: CompanyTargetsChartProps) {
  const [panelsData, setPanelsData] = useState<CompanyTargetChartPanels>(() =>
    getCompanyTargetChartPanels(orgId),
  );

  const refresh = useCallback(() => {
    setPanelsData(getCompanyTargetChartPanels(orgId));
  }, [orgId]);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(MD_WATCH_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(MD_WATCH_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const summaryTotals = useMemo(() => {
    return panelsData.panels.reduce(
      (acc, panel) => ({
        active: acc.active + panel.totals.active,
        completed: acc.completed + panel.totals.completed,
        total: acc.total + panel.totals.total,
        overdue: acc.overdue + panel.totals.overdue,
      }),
      { active: 0, completed: 0, total: 0, overdue: 0 },
    );
  }, [panelsData.panels]);

  const hasAnyData = panelsData.panels.some((panel) => panel.totals.total > 0);

  const content = (
    <div className="executive-card overflow-hidden rounded-xl border border-amber-500/15 shadow-md">
      <div className="space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
              <Target className="h-4 w-4 text-amber-400" />
              Company targets
            </h2>
            <span className="rounded border border-amber-500/25 bg-amber-950/30 px-1.5 py-0.5 text-[9px] font-medium text-amber-300/90">
              MD watch
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
            <LegendDot color={CHART_COLORS.progress} label="Progress" />
            <LegendDot color={CHART_COLORS.active} label="Active" />
            <LegendDot color={CHART_COLORS.completed} label="Done" />
            <LegendDot color={CHART_COLORS.overdue} label="Overdue" />
          </div>
        </div>

        {hasAnyData ? (
          <div className="flex flex-wrap gap-2">
            <MiniStat label="Active" value={String(summaryTotals.active)} color={CHART_COLORS.active} />
            <MiniStat
              label="Completed"
              value={String(summaryTotals.completed)}
              color={CHART_COLORS.completed}
            />
            <MiniStat label="Total" value={String(summaryTotals.total)} color={CHART_COLORS.progress} />
            <MiniStat label="Overdue" value={String(summaryTotals.overdue)} color={CHART_COLORS.overdue} />
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">
            Set monthly, yearly, or annual targets in Leadership watch to populate this graph.
          </p>
        )}

        {!hasAnyData ? (
          <div className="flex h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-amber-500/20 bg-slate-950/60 text-center">
            <TrendingUp className="h-5 w-5 text-amber-600/70" />
            <p className="mt-1 text-[10px] text-slate-500">No company targets yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {panelsData.panels.map((panel) => (
              <TargetChartPanelCard
                key={panel.period}
                panel={panel}
                highlighted={highlightPeriod === panel.period}
              />
            ))}
          </div>
        )}
      </div>

      {onOpen && (
        <div className="border-t border-slate-800/80 px-3 py-2 sm:px-4">
          <span className="flex items-center justify-end gap-1 text-[10px] font-semibold text-amber-400">
            Open Leadership watch · targets
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        </div>
      )}
    </div>
  );

  if (onOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={`block w-full text-left transition hover:opacity-95 ${className}`}
      >
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}

function TargetChartPanelCard({
  panel,
  highlighted = false,
}: {
  panel: CompanyTargetChartPanel;
  highlighted?: boolean;
}) {
  const isEmpty = panel.points.length === 0;

  const maxValue = useMemo(() => {
    let max = 1;
    for (const point of panel.points) {
      max = Math.max(max, point.progress, point.active, point.completed, point.overdue);
    }
    return max;
  }, [panel.points]);

  return (
    <div
      className={`executive-panel-muted rounded-lg p-2.5 ${
        highlighted ? "ring-1 ring-amber-500/40" : ""
      }`}
    >
      <p className="text-[10px] font-bold uppercase tracking-wide text-amber-400">{panel.viewLabel}</p>
      <p className="mt-0.5 text-[9px] text-slate-500">{panel.periodContext}</p>
      {panel.totals.total > 0 && (
        <p className="mt-0.5 text-[9px] text-slate-500">
          Active {panel.totals.active} · Done {panel.totals.completed} · Overdue {panel.totals.overdue}
        </p>
      )}
      {isEmpty ? (
        <div className="mt-2 flex h-[76px] items-center justify-center text-[10px] text-slate-600">
          No {panel.viewLabel.toLowerCase()} targets
        </div>
      ) : (
        <TargetBarChart
          points={panel.points}
          maxValue={maxValue}
          ariaLabel={`${panel.viewLabel} company targets chart`}
        />
      )}
    </div>
  );
}

function TargetBarChart({
  points,
  maxValue,
  ariaLabel,
}: {
  points: CompanyTargetChartPoint[];
  maxValue: number;
  ariaLabel: string;
}) {
  const plotHeight = CHART_HEIGHT - CHART_PAD.top - CHART_PAD.bottom;
  const plotWidth = CHART_WIDTH - CHART_PAD.left - CHART_PAD.right;
  const groupWidth = plotWidth / Math.max(points.length, 1);
  const barWidth = Math.min(6, groupWidth / 5.5);
  const barGap = 1.5;
  const scale = (value: number) => (value / maxValue) * plotHeight;
  const barX = (groupX: number, index: number) =>
    groupX - barWidth * 1.5 - barGap * 1.5 + index * (barWidth + barGap);

  return (
    <svg
      viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      className="mt-2 h-[76px] w-full"
      role="img"
      aria-label={ariaLabel}
    >
      <line
        x1={CHART_PAD.left}
        y1={CHART_PAD.top + plotHeight}
        x2={CHART_WIDTH - CHART_PAD.right}
        y2={CHART_PAD.top + plotHeight}
        stroke="rgb(71 85 105)"
        strokeWidth={1}
      />
      {points.map((point, index) => {
        const groupX = CHART_PAD.left + index * groupWidth + groupWidth / 2;
        const baseY = CHART_PAD.top + plotHeight;
        const bars = [
          { height: scale(point.progress), color: CHART_COLORS.progress, value: point.progress },
          { height: scale(point.active), color: CHART_COLORS.active, value: point.active },
          { height: scale(point.completed), color: CHART_COLORS.completed, value: point.completed },
          { height: scale(point.overdue), color: CHART_COLORS.overdue, value: point.overdue },
        ];

        return (
          <g key={point.pointKey}>
            {bars.map((bar, barIndex) => (
              <rect
                key={barIndex}
                x={barX(groupX, barIndex)}
                y={baseY - bar.height}
                width={barWidth}
                height={Math.max(bar.height, bar.value > 0 ? 2 : 0)}
                rx={1.5}
                fill={bar.color}
              />
            ))}
            <text
              x={groupX}
              y={CHART_HEIGHT - 5}
              textAnchor="middle"
              fill="rgb(100 116 139)"
              fontSize={8}
            >
              {point.pointLabel}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function MiniStat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-md executive-panel-muted px-2 py-1">
      <p className="flex items-center gap-1 text-[9px] font-medium text-slate-500">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </p>
      <p className="text-[11px] font-bold text-slate-100">{value}</p>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
