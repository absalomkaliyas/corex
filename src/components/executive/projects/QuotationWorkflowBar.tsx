"use client";



import { useState } from "react";

import { CheckCircle2, Send, Trash2, XCircle } from "lucide-react";

import type { ExecutiveRoleId } from "@/lib/executive-portal-data";

import {

  approveQuotation,

  canApproveQuotationAs,

  canDeleteQuotation,

  canRejectQuotationAs,

  canShareQuotation,

  deleteQuotation,

  getQuotationStatusColor,

  getQuotationStatusLabel,

  isQuotationApprover,

  isQuotationManager,

  rejectQuotation,

  submitQuotationForApproval,

  type ExecutiveQuotation,

} from "@/lib/executive-quotations";

import { QuotationShareActions } from "@/components/executive/projects/QuotationShareActions";



interface QuotationWorkflowBarProps {

  quotation: ExecutiveQuotation;

  currentRole: ExecutiveRoleId;

  previewMode?: boolean;

  onUpdate: (quotation: ExecutiveQuotation) => void;

  onDeleted?: () => void;

}



export function QuotationWorkflowBar({

  quotation,

  currentRole,

  previewMode = false,

  onUpdate,

  onDeleted,

}: QuotationWorkflowBarProps) {

  const isManager = isQuotationManager(currentRole) && !previewMode;

  const isApprover = isQuotationApprover(currentRole) && !previewMode;

  const canApprove = isApprover && canApproveQuotationAs(currentRole, quotation);

  const canReject = isApprover && canRejectQuotationAs(currentRole, quotation);

  const canDelete = isManager && canDeleteQuotation(currentRole, quotation);

  const canSubmit = isManager && quotation.status === "DRAFT";

  const canShare = isManager && canShareQuotation(quotation);

  const [showRejectForm, setShowRejectForm] = useState(false);

  const [rejectReason, setRejectReason] = useState("");



  const handleSubmit = () => {

    const updated = submitQuotationForApproval(quotation.id);

    if (updated) onUpdate(updated);

  };



  const handleApprove = () => {

    if (currentRole !== "cmo" && currentRole !== "ceo") return;

    const updated = approveQuotation(quotation.id, currentRole);

    if (updated) onUpdate(updated);

  };



  const handleReject = () => {

    if (currentRole !== "cmo" && currentRole !== "ceo") return;

    const updated = rejectQuotation(quotation.id, currentRole, rejectReason);

    if (!updated) return;

    onUpdate(updated);

    setShowRejectForm(false);

    setRejectReason("");

  };



  const handleDelete = () => {

    if (

      !window.confirm(

        `Delete quotation ${quotation.quotationNo} for "${quotation.projectName}"? It will move to the deleted dashboard.`,

      )

    ) {

      return;

    }

    const updated = deleteQuotation(quotation.id);

    if (updated) onDeleted?.();

  };



  const roleLabel = currentRole === "cmo" ? "CMO" : "CEO";



  return (

    <div className="space-y-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4">

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Quotation status</p>

          <span

            className={`mt-1 inline-flex rounded-full border px-2.5 py-1 text-[11px] font-bold ${getQuotationStatusColor(quotation)}`}

          >

            {getQuotationStatusLabel(quotation)}

          </span>

        </div>

        <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase">

          <ApprovalChip label="CMO" approved={quotation.cmoApproved} rejected={quotation.status === "REJECTED" && quotation.rejectedBy === "cmo"} />

          <ApprovalChip label="CEO" approved={quotation.ceoApproved} rejected={quotation.status === "REJECTED" && quotation.rejectedBy === "ceo"} />

        </div>

      </div>



      {quotation.status === "REJECTED" && quotation.rejectReason && (

        <div className="rounded-lg border border-red-500/25 bg-red-950/20 px-3 py-2 text-xs text-red-200">

          <strong>Rejected by {quotation.rejectedBy?.toUpperCase()}:</strong> {quotation.rejectReason}

          {isManager && (

            <p className="mt-1 text-red-300/80">Edit the quotation and submit again for approval.</p>

          )}

        </div>

      )}



      {canSubmit && (

        <button

          type="button"

          onClick={handleSubmit}

          className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950/200"

        >

          <Send className="h-4 w-4" />

          Submit for CMO & CEO approval

        </button>

      )}



      {quotation.status === "PENDING_APPROVAL" && !previewMode && (

        <p className="text-xs text-amber-200/90">

          Waiting for {[!quotation.cmoApproved && "CMO", !quotation.ceoApproved && "CEO"].filter(Boolean).join(" and ")} approval before sharing with the customer.

        </p>

      )}



      {(canApprove || canReject) && (

        <div className="space-y-3 border-t border-slate-800 pt-4">

          <p className="text-xs font-semibold text-slate-400">{roleLabel} decision</p>

          <div className="flex flex-wrap gap-2">

            {canApprove && (

              <button

                type="button"

                onClick={handleApprove}

                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white ${

                  currentRole === "cmo" ? "bg-purple-600 hover:bg-purple-500" : "bg-emerald-600 hover:bg-emerald-950/200"

                }`}

              >

                <CheckCircle2 className="h-4 w-4" />

                Approve

              </button>

            )}

            {canReject && !showRejectForm && (

              <button

                type="button"

                onClick={() => setShowRejectForm(true)}

                className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-2 text-sm font-semibold text-red-300 hover:bg-red-950/50"

              >

                <XCircle className="h-4 w-4" />

                Reject

              </button>

            )}

          </div>

          {canReject && showRejectForm && (

            <div className="space-y-2">

              <textarea

                rows={2}

                placeholder="Reason for rejection (required for CTO revision)..."

                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500 focus:outline-none"

                value={rejectReason}

                onChange={(e) => setRejectReason(e.target.value)}

              />

              <div className="flex gap-2">

                <button

                  type="button"

                  onClick={handleReject}

                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-950/200"

                >

                  Confirm reject

                </button>

                <button

                  type="button"

                  onClick={() => {

                    setShowRejectForm(false);

                    setRejectReason("");

                  }}

                  className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300"

                >

                  Cancel

                </button>

              </div>

            </div>

          )}

        </div>

      )}



      {canShare && (

        <QuotationShareActions quotation={quotation} onShared={onUpdate} />

      )}



      {isManager && quotation.status === "DRAFT" && (

        <p className="text-xs text-slate-500">

          Save your quotation, then submit for CMO and CEO approval. After both approve, you can share the PDF with the customer.

        </p>

      )}



      {canDelete && (

        <div className="border-t border-slate-800 pt-4">

          <button

            type="button"

            onClick={handleDelete}

            className="flex items-center gap-2 rounded-lg border border-red-900/40 bg-red-950/20 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-950/40"

          >

            <Trash2 className="h-4 w-4" />

            Delete quotation (CTO only)

          </button>

        </div>

      )}

    </div>

  );

}



function ApprovalChip({

  label,

  approved,

  rejected = false,

}: {

  label: string;

  approved: boolean;

  rejected?: boolean;

}) {

  if (rejected) {

    return (

      <span className="rounded border border-red-500/30 bg-red-950/200/10 px-2 py-0.5 text-red-400">

        {label} Rejected

      </span>

    );

  }

  return (

    <span

      className={`rounded border px-2 py-0.5 ${

        approved ? "border-emerald-500/30 bg-emerald-950/200/10 text-emerald-400" : "border-slate-600 text-slate-500"

      }`}

    >

      {label} {approved ? "✓" : "Pending"}

    </span>

  );

}


