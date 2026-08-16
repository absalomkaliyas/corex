"use client";

import { FormEvent, useEffect, useState } from "react";
import { KeyRound, Shield } from "lucide-react";
import { ADMIN_NAME, authenticateAdmin, DEFAULT_ADMIN_PIN, getAdminPin } from "@/lib/executive-admin";

interface AdminLoginBarProps {
  onAuthenticated: () => void;
}

export function AdminLoginBar({ onAuthenticated }: AdminLoginBarProps) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [currentAdminPin, setCurrentAdminPin] = useState(DEFAULT_ADMIN_PIN);

  useEffect(() => {
    setCurrentAdminPin(getAdminPin());
  }, [open]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const expectedPin = getAdminPin();
    setCurrentAdminPin(expectedPin);
    if (!authenticateAdmin(pin)) {
      setError(`Invalid admin PIN. Use: ${expectedPin}`);
      return;
    }
    setError(null);
    onAuthenticated();
  };

  return (
    <div className="w-full border-t border-slate-800/80 pt-8">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mx-auto flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/60 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-amber-500/40 hover:bg-amber-950/20 hover:text-amber-200"
        >
          <Shield className="h-4 w-4 text-amber-400" />
          {ADMIN_NAME} Admin login
        </button>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-md rounded-2xl border border-amber-500/25 bg-slate-900/60 p-5"
        >
          <h3 className="flex items-center justify-center gap-2 text-sm font-bold text-amber-200">
            <Shield className="h-4 w-4" />
            {ADMIN_NAME} system admin
          </h3>
          <p className="mt-1 text-center text-xs text-slate-500">
            Manage board directors, organizations, and employee limits per director.
          </p>
          <label className="mt-4 block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <KeyRound className="h-3.5 w-3.5" />
              Admin PIN
            </span>
            <p className="mb-2 rounded-lg border border-amber-500/25 bg-amber-950/20 px-3 py-2 text-center text-sm font-semibold tracking-wide text-amber-200">
              {currentAdminPin}
            </p>
            <input
              type="text"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="executive-input w-full"
              placeholder={`Enter: ${currentAdminPin}`}
              autoComplete="off"
              autoFocus
            />
          </label>
          {error && <p className="mt-2 text-center text-xs text-rose-400">{error}</p>}
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white hover:bg-amber-500"
            >
              Enter admin
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setPin("");
                setError(null);
              }}
              className="rounded-lg border border-slate-700 px-4 py-2.5 text-sm text-slate-400"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
