"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthProvider";

export function AuthBoot({ children }: { children: ReactNode }) {
  const { ready, error, authTimedOut, uid, retryAuth } = useAuth();

  if (!ready) {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg font-medium tracking-wide">Connecting…</p>
        <p className="text-sm opacity-70">Starting your player session</p>
      </div>
    );
  }

  if (error || authTimedOut || !uid) {
    return (
      <div className="flex min-h-full flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-medium">Could not connect</p>
        <p className="max-w-md text-sm opacity-80">
          {error ??
            (authTimedOut
              ? "Firebase Auth took too long to respond."
              : "No player session yet.")}
        </p>
        <button
          type="button"
          onClick={retryAuth}
          className="rounded-lg bg-[var(--pp-accent)] px-4 py-2 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  return children;
}
