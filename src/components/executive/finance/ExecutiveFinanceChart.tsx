"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, Coins, TrendingUp } from "lucide-react";
import type { ExecutiveRoleId } from "@/lib/executive-portal-data";
import {
  FINANCE_SYNC_EVENT,
  formatAmountForCurrencyKey,
  formatProfitMargin,
  getFinanceChartPanels,
  isFinanceManager,
  type FinanceChartPanel,
  type FinanceChartPanels,
  type FinanceChartPoint,
} from "@/lib/executive-finance";

interface ExecutiveFinanceChartProps {
  currentRole: ExecutiveRoleId;
  onOpen?: () => void;
  className?: string;
}

const CHART_COLORS = {
  revenue: "#38bdf8",
  expenses: "#fb923c",
  profit: "#4ade80",
  loss: "#fb7185",
  margin: "#c084fc",
  forecast: "#a78bfa",
} as const;

const CHART_HEIGHT = 76;
const CHART_WIDTH = 400;
const CHART_PAD = { top: 4, right: 8, bottom: 20, left: 8 };

export function ExecutiveFinanceChart({
  currentRole,
  onOpen,
  className = "",
}: ExecutiveFinanceChartProps) {
  const [panelsData, setPanelsData] = useState<FinanceChartPanels>(() => getFinanceChartPanels());
  const isManager = isFinanceManager(currentRole);

  const refresh = useCallback(() => {
    setPanelsData(getFinanceChartPanels());
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(FINANCE_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(FINANCE_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const allTimeTotals = panelsData.panels.find((panel) => panel.view === "all")?.totals ?? null;
  const hasAnyData = panelsData.panels.some((panel) =>
    panel.points.some(
      (point) => point.revenue > 0 || point.expenses > 0 || point.profit > 0 || point.loss > 0,
    ),
  );

  const content = (
    <div className="executive-card overflow-hidden rounded-xl shadow-md">
      <div className="space-y-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-100">
              <Coins className="h-4 w-4 text-sky-400" />
              Finance & Profit
            </h2>
            <span className="rounded border border-slate-800 bg-slate-950/60 px-1.5 py-0.5 text-[9px] font-medium text-slate-400">
              {panelsData.currencyLabel}
            </span>
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-slate-400">
            <LegendDot color={CHART_COLORS.revenue} label="Revenue" />
            <LegendDot color={CHART_COLORS.expenses} label="Expenses" />
            <LegendDot color={CHART_COLORS.profit} label="Profit" />
            <LegendDot color={CHART_COLORS.loss} label="Loss" />
          </div>
        </div>

        {allTimeTotals ? (
          <div className="flex flex-wrap gap-2">
            <MiniStat
              label="Revenue"
              value={formatAmountForCurrencyKey(allTimeTotals.totalRevenue, panelsData.currencyKey)}
              color={CHART_COLORS.revenue}
            />
            <MiniStat
              label="Expenses"
              value={formatAmountForCurrencyKey(allTimeTotals.totalExpenses, panelsData.currencyKey)}
              color={CHART_COLORS.expenses}
            />
            <MiniStat
              label="Profit"
              value={formatAmountForCurrencyKey(allTimeTotals.totalProfit, panelsData.currencyKey)}
              color={CHART_COLORS.profit}
            />
            <MiniStat
              label="Loss"
              value={formatAmountForCurrencyKey(allTimeTotals.totalLoss, panelsData.currencyKey)}
              color={CHART_COLORS.loss}
            />
            <MiniStat
              label="Margin"
              value={formatProfitMargin(allTimeTotals.profitMargin)}
              color={CHART_COLORS.margin}
            />
          </div>
        ) : (
          <p className="text-[10px] text-slate-500">
            {isManager ? "Add records to populate charts" : "CMO finance data"}
          </p>
        )}

        {!hasAnyData ? (
          <div className="flex h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/60 text-center">
            <TrendingUp className="h-5 w-5 text-slate-600" />
            <p className="mt-1 text-[10px] text-slate-500">No data yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {panelsData.panels.map((panel) => (
              <FinanceChartPanelCard
                key={panel.view}
                panel={panel}
                currencyKey={panelsData.currencyKey}
              />
            ))}
          </div>
        )}
      </div>

      {onOpen && (
        <div className="border-t border-slate-800/80 px-3 py-2 sm:px-4">
          <span className="flex items-center justify-end gap-1 text-[10px] font-semibold text-sky-400">
            Open Finance & Profit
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

function FinanceChartPanelCard({
  panel,
  currencyKey,
}: {
  panel: FinanceChartPanel;
  currencyKey: string;
}) {
  const isEmpty = panel.points.every(
    (point) => point.revenue === 0 && point.expenses === 0 && point.profit === 0 && point.loss === 0,
  );

  const maxValue = useMemo(() => {
    let max = 1;
    for (const point of panel.points) {
      max = Math.max(max, point.revenue, point.expenses, point.profit, point.loss);
    }
    return max;
  }, [panel.points]);

  return (
    <div className="executive-panel-muted rounded-lg p-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wide text-sky-400">{panel.viewLabel}</p>
      {panel.totals && (
        <p className="mt-0.5 text-[9px] text-slate-500">
          Rev {formatAmountForCurrencyKey(panel.totals.totalRevenue, currencyKey)} · Exp{" "}
          {formatAmountForCurrencyKey(panel.totals.totalExpenses, currencyKey)} · P/L{" "}
          {formatAmountForCurrencyKey(panel.totals.totalProfit, currencyKey)} /{" "}
          {formatAmountForCurrencyKey(panel.totals.totalLoss, currencyKey)}
        </p>
      )}
      {isEmpty ? (
        <div className="mt-2 flex h-[76px] items-center justify-center text-[10px] text-slate-600">
          No data
        </div>
      ) : (
        <FinanceBarChart points={panel.points} maxValue={maxValue} ariaLabel={`${panel.viewLabel} finance chart`} />
      )}
    </div>
  );
}

function FinanceBarChart({
  points,
  maxValue,
  ariaLabel,
}: {
  points: FinanceChartPoint[];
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
          { height: scale(point.revenue), color: CHART_COLORS.revenue, value: point.revenue },
          { height: scale(point.expenses), color: CHART_COLORS.expenses, value: point.expenses },
          { height: scale(point.profit), color: CHART_COLORS.profit, value: point.profit },
          { height: scale(point.loss), color: CHART_COLORS.loss, value: point.loss },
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
