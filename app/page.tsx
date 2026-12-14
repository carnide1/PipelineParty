"use client";

import { useAuth } from "@/contexts/AuthProvider";

export default function HomePage() {
  const { uid } = useAuth();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6 p-6">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--pp-accent)]">
          PipelineParty
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Study party rooms
        </h1>
        <p className="text-base opacity-75">
          Create a room, share the code, and take turns answering course
          questions. Create / join UI comes next.
        </p>
      </div>

      <div className="rounded-xl border border-black/10 bg-white/70 p-4 text-sm">
        <p className="font-medium">Session ready</p>
        <p className="mt-1 break-all font-mono text-xs opacity-70">
          {uid ?? "—"}
        </p>
      </div>
    </main>
  );
}
