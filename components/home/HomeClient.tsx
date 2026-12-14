"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/contexts/AuthProvider";
import { useDisplayName } from "@/hooks/useDisplayName";
import { DEFAULT_PACK_ID, listPacks } from "@/lib/loadPack";
import { createRoom, joinRoom } from "@/lib/rooms";
import { normalizeRoomCode } from "@/lib/roomCode";

const packs = listPacks();

export function HomeClient() {
  const router = useRouter();
  const { uid } = useAuth();
  const { name, setName, valid } = useDisplayName();
  const [joinCode, setJoinCode] = useState("");
  const [packId, setPackId] = useState(DEFAULT_PACK_ID);
  const [busy, setBusy] = useState<"create" | "join" | null>(null);

  async function onCreate() {
    if (!uid) return;
    if (!valid) {
      toast.error("Enter a name (2–16 characters).");
      return;
    }
    setBusy("create");
    try {
      const room = await createRoom({
        hostUid: uid,
        hostName: name,
        packId,
      });
      router.push(`/room/${room.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create room.");
    } finally {
      setBusy(null);
    }
  }

  async function onJoin() {
    if (!uid) return;
    if (!valid) {
      toast.error("Enter a name (2–16 characters).");
      return;
    }
    const code = normalizeRoomCode(joinCode);
    if (!code) {
      toast.error("Enter a room code.");
      return;
    }
    setBusy("join");
    try {
      const room = await joinRoom({ code, uid, name });
      router.push(`/room/${room.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not join room.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 p-6">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--pp-accent)]">
          PipelineParty
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Study party rooms
        </h1>
        <p className="text-base opacity-75">
          Pick a name, create a room, and share the code — or join one that is
          already open.
        </p>
      </div>

      <TextInput
        label="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Jordan"
        maxLength={16}
        autoComplete="nickname"
      />

      <section className="space-y-3 rounded-2xl border border-black/10 bg-white/80 p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Host</h2>
        <p className="text-sm opacity-70">
          Start a private lobby and share the 4-letter code.
        </p>
        <label className="flex w-full flex-col gap-1.5 text-sm">
          <span className="font-medium opacity-80">Question pack</span>
          <select
            className="rounded-xl border border-black/10 bg-white px-3 py-2.5 outline-none ring-[var(--pp-accent)] focus:ring-2"
            value={packId}
            onChange={(e) => setPackId(e.target.value)}
          >
            {packs.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.title}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="button"
          onClick={onCreate}
          disabled={busy !== null}
          className="w-full"
        >
          {busy === "create" ? "Creating…" : "Create room"}
        </Button>
      </section>

      <section className="space-y-3 rounded-2xl border border-black/10 bg-white/80 p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Join</h2>
        <TextInput
          label="Room code"
          value={joinCode}
          onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
          placeholder="ABCD"
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect="off"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={onJoin}
          disabled={busy !== null}
          className="w-full"
        >
          {busy === "join" ? "Joining…" : "Join room"}
        </Button>
      </section>
    </main>
  );
}
