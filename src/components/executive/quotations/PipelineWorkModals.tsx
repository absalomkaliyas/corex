"use client";

import { ChevronLeft, X } from "lucide-react";
import {
  formatPipelineAmount,
  getPipelineStageLabel,
  type NewWorkPipelineRecord,
} from "@/lib/executive-quotation-new-works";
import { PipelineWorkDetailPanel } from "@/components/executive/quotations/PipelineWorkDetailPanel";

interface PipelineWorkListModalProps {
  title: string;
  items: NewWorkPipelineRecord[];
  onSelect: (record: NewWorkPipelineRecord) => void;
  onClose: () => void;
}

export function PipelineWorkListModal({
  title,
  items,
  onSelect,
  onClose,
}: PipelineWorkListModalProps) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ul className="divide-y divide-slate-800 overflow-y-auto">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex w-full flex-col gap-1 px-5 py-4 text-left transition hover:bg-slate-800/80"
              >
                <span className="font-semibold text-white">{item.projectName}</span>
                <span className="text-[11px] text-slate-500">
                  {item.quotationNo} · {item.clientName} · {formatPipelineAmount(item.grandTotal)}
                </span>
                <span className="text-[10px] font-medium text-sky-400">
                  View full details & quotation PDF →
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface PipelineWorkDetailModalProps {
  record: NewWorkPipelineRecord;
  onBack?: () => void;
  onClose: () => void;
}

export function PipelineWorkDetailModal({ record, onBack, onClose }: PipelineWorkDetailModalProps) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-700 px-5 py-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              aria-label="Back to list"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-bold text-white">{record.projectName}</h3>
            <p className="text-xs text-slate-500">
              {getPipelineStageLabel(record.stage)} · {record.quotationNo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">
          <PipelineWorkDetailPanel record={record} />
        </div>
      </div>
    </div>
  );
}
