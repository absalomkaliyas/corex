"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Clock3,
  KeyRound,
  Plus,
  Radio,
  Send,
  UserRound,
  X,
} from "lucide-react";
import {
  ADMIN_SYNC_EVENT,
  findActiveOrganizationByName,
  loadActiveCeoOrganizations,
  type CeoOrganization,
} from "@/lib/executive-admin";
import {
  getStaffJoinStatus,
  isStaffSessionApproved,
  loadStaffWithPortalAccess,
  OTHER_EMPLOYEES_SYNC_EVENT,
  prepareStaffSignInAttempt,
  signInStaffPortal,
  STAFF_JOIN_APPROVER_LABEL,
  STAFF_JOIN_APPROVER_LABEL_SHORT,
  submitStaffJoinRequest,
  verifyStaffAccessPin,
  type OtherEmployeeRecord,
} from "@/lib/executive-other-employees";

const STAFF_DUTIES = [
  "Step 1: Sign in with organization and Access PIN from the CEO",
  `Step 2: Send a join request to ${STAFF_JOIN_APPROVER_LABEL_SHORT}`,
  "Step 3: Wait until MD, CEO, CMO, or CTO approves — every sign-in",
  "Step 4: Enter your staff workspace after approval",
];

type StaffSignInStep = "pin" | "request" | "waiting" | "ready";

const PIN_ERRORS: Record<string, string> = {
  organization: "Organization not found. Type the exact name from Netzor admin.",
  invalid_pin: "Access PIN does not match. Use the PIN the CEO gave you.",
  portal_closed: "Your workspace is not open yet. Ask the CEO to enable your staff portal.",
  stopped: "Your staff access has been stopped by the CEO. Contact your CEO to start again.",
};

const SIGN_IN_ERRORS: Record<string, string> = {
  ...PIN_ERRORS,
  request_required: `Send a join request to ${STAFF_JOIN_APPROVER_LABEL_SHORT} before you can enter.`,
  pending_approval: `Your request is live with ${STAFF_JOIN_APPROVER_LABEL}. Wait until one of them approves you.`,
};

interface StaffPortalLoginSectionProps {
  onEnter: (staff: OtherEmployeeRecord) => void;
}

export function StaffPortalLoginSection({ onEnter }: StaffPortalLoginSectionProps) {
  const [organizations, setOrganizations] = useState<CeoOrganization[]>([]);
  const [portalCount, setPortalCount] = useState(() => loadStaffWithPortalAccess().length);
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState<StaffSignInStep>("pin");
  const [organizationName, setOrganizationName] = useState("");
  const [pin, setPin] = useState("");
  const [identifiedStaff, setIdentifiedStaff] = useState<OtherEmployeeRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const matchedOrg = useMemo(
    () => findActiveOrganizationByName(organizationName),
    [organizationName],
  );

  const refresh = useCallback(() => {
    setOrganizations(loadActiveCeoOrganizations());
    setPortalCount(loadStaffWithPortalAccess().length);
  }, []);

  useEffect(() => {
    refresh();
    const onSync = () => refresh();
    window.addEventListener(ADMIN_SYNC_EVENT, onSync);
    window.addEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener(ADMIN_SYNC_EVENT, onSync);
      window.removeEventListener(OTHER_EMPLOYEES_SYNC_EVENT, onSync);
      window.removeEventListener("storage", onSync);
    };
  }, [refresh]);

  const resetForm = () => {
    setStep("pin");
    setOrganizationName("");
    setPin("");
    setIdentifiedStaff(null);
    setError(null);
    setStatus(null);
    setSubmitting(false);
  };

  const openModal = () => {
    setShowModal(true);
    resetForm();
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const tryEnterWorkspace = () => {
    const result = signInStaffPortal(organizationName, pin);
    if (!result.success) {
      setError(SIGN_IN_ERRORS[result.error]);
      if (result.error === "pending_approval") setStep("waiting");
      if (result.error === "request_required") setStep("request");
      return;
    }
    closeModal();
    onEnter(result.staff);
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);

    const verified = prepareStaffSignInAttempt(organizationName, pin);
    if (!verified.success) {
      setError(PIN_ERRORS[verified.error]);
      return;
    }

    setIdentifiedStaff(verified.staff);
    setStep("request");
  };

  const handleJoinRequest = () => {
    setError(null);
    setStatus(null);
    setSubmitting(true);

    const result = submitStaffJoinRequest(organizationName, pin);
    setSubmitting(false);

    if (!result.success) {
      setError(SIGN_IN_ERRORS[result.error] ?? PIN_ERRORS[result.error]);
      return;
    }

    setIdentifiedStaff(result.staff);
    setStep("waiting");
    setStatus(
      result.alreadyPending
        ? `Your join request is already live in Live staff join requests for ${STAFF_JOIN_APPROVER_LABEL}.`
        : `Join request sent to Live staff join requests. ${STAFF_JOIN_APPROVER_LABEL_SHORT} can approve you from their dashboard.`,
    );
  };

  const handleCheckApproval = () => {
    setError(null);
    setStatus(null);

    const verified = verifyStaffAccessPin(organizationName, pin);
    if (!verified.success) {
      setError(PIN_ERRORS[verified.error]);
      return;
    }

    setIdentifiedStaff(verified.staff);
    if (isStaffSessionApproved(verified.staff)) {
      tryEnterWorkspace();
      return;
    }

    const joinStatus = getStaffJoinStatus(verified.staff);
    if (joinStatus === "request_pending") {
      setStep("waiting");
      setStatus(`Still waiting for ${STAFF_JOIN_APPROVER_LABEL_SHORT} to approve your request.`);
      return;
    }

    setStep("request");
    setStatus(`Send a join request — required every time you sign in.`);
  };

  return (
    <>
      <div className="group relative flex min-w-[17.5rem] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/40 backdrop-blur-sm transition-all duration-300 hover:bg-slate-900/70 lg:min-w-0">
        <div className="absolute top-0 left-0 h-1 w-full origin-left scale-x-0 bg-gradient-to-r from-indigo-500 to-violet-400 transition-transform duration-300 group-hover:scale-x-100" />
        <div className="p-5 xl:p-6">
          <div className="flex items-start justify-between gap-2">
            <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-indigo-400">
              <UserRound className="h-7 w-7" />
            </div>
            <span className="rounded border border-indigo-500/20 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold tracking-widest text-indigo-400 uppercase">
              Staff
            </span>
          </div>
          <div className="mt-6">
            <h2 className="text-xl font-bold text-white transition-colors group-hover:text-indigo-400">
              Staff workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">PIN · request · approval · enter — every sign-in</p>
          </div>
          <div className="mt-8 space-y-4">
            <h3 className="border-b border-slate-800 pb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              How to join
            </h3>
            <ul className="space-y-3 text-sm text-slate-300">
              {STAFF_DUTIES.map((duty) => (
                <li key={duty} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                  <span>{duty}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-1 pt-1 text-xs text-slate-500">
              <Plus className="h-3 w-3" />
              {portalCount > 0
                ? `${portalCount} workspace${portalCount !== 1 ? "s" : ""} open`
                : "CEO opens workspaces in Employees"}
            </div>
          </div>
        </div>
        <div className="border-t border-slate-900 bg-slate-950/40 p-5 xl:p-6">
          <button
            type="button"
            onClick={openModal}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white transition-all duration-200 hover:bg-indigo-500 group-hover:shadow-lg"
          >
            Sign In as Staff
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">Sign in as Staff</h3>
                <p className="mt-1 text-xs text-slate-400">
                  {step === "pin" && "Step 1 · Organization and Access PIN from CEO"}
                  {step === "request" && `Step 2 · Send join request to ${STAFF_JOIN_APPROVER_LABEL_SHORT}`}
                  {step === "waiting" && "Waiting for executive approval"}
                  {step === "ready" && "Approved · entering workspace"}
                </p>
              </div>
              <button type="button" onClick={closeModal} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {step === "pin" && (
              <form onSubmit={handlePinSubmit} className="mt-5 space-y-4">
                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <Building2 className="h-3.5 w-3.5" />
                    Organization
                  </span>
                  <input
                    type="text"
                    list="staff-org-suggestions"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="executive-input w-full"
                    placeholder="Type your organization name…"
                    autoComplete="organization"
                    autoFocus
                    required
                  />
                  <datalist id="staff-org-suggestions">
                    {organizations.map((org) => (
                      <option key={org.id} value={org.organizationName} />
                    ))}
                  </datalist>
                </label>

                <label className="block">
                  <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                    <KeyRound className="h-3.5 w-3.5" />
                    Access PIN
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    className="executive-input w-full"
                    placeholder="PIN from CEO"
                    required
                  />
                </label>

                {matchedOrg && (
                  <p className="text-[11px] text-emerald-400/90">Organization matched: {matchedOrg.organizationName}</p>
                )}

                {error && <p className="text-xs text-rose-400">{error}</p>}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-500"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {step !== "pin" && identifiedStaff && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-indigo-500/25 bg-indigo-950/20 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-indigo-300">Your record</p>
                  <p className="mt-2 text-sm font-semibold text-white">{identifiedStaff.fullName}</p>
                  <p className="mt-1 text-xs text-slate-400">{identifiedStaff.position}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {matchedOrg?.organizationName ?? organizationName}
                  </p>
                </div>

                {step === "request" && (
                  <>
                    <p className="text-sm text-slate-300">
                      Your Access PIN is valid. Send a join request — it goes live to{" "}
                      <span className="font-semibold text-white">Live staff join requests</span> on the{" "}
                      {STAFF_JOIN_APPROVER_LABEL} dashboards. You can enter only after one of them approves.
                    </p>
                    {error && <p className="text-xs text-rose-400">{error}</p>}
                    {status && <p className="text-xs text-amber-300">{status}</p>}
                    <button
                      type="button"
                      onClick={handleJoinRequest}
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {submitting ? "Sending…" : "Send join request"}
                    </button>
                  </>
                )}

                {step === "waiting" && (
                  <>
                    <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
                      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-300">
                        <Radio className="h-3.5 w-3.5 animate-pulse" />
                        Request live
                      </p>
                      <p className="mt-2 text-sm text-slate-300">
                        {STAFF_JOIN_APPROVER_LABEL_SHORT} will see this under{" "}
                        <span className="font-semibold text-white">Live staff join requests</span> on their
                        dashboard. Sign-in works only after approval — repeat this flow every time you log in.
                      </p>
                    </div>
                    {error && <p className="text-xs text-rose-400">{error}</p>}
                    {status && <p className="text-xs text-amber-300">{status}</p>}
                    <button
                      type="button"
                      onClick={handleCheckApproval}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/30 px-4 py-3 font-medium text-indigo-200 hover:bg-indigo-950/50"
                    >
                      <Clock3 className="h-4 w-4" />
                      Check approval status
                    </button>
                  </>
                )}

                {step === "ready" && (
                  <p className="text-sm text-emerald-300">Approved. Opening your workspace…</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
