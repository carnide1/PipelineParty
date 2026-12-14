"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { EndClient } from "@/components/room/EndClient";
import { PlayClient } from "@/components/room/PlayClient";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthProvider";
import { loadPack } from "@/lib/loadPack";
import { leaveRoom, rematchRoom, startRoomGame } from "@/lib/rooms";
import type { RoomDoc } from "@/types/room";

export function LobbyClient({ room }: { room: RoomDoc }) {
  const { uid } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState<"start" | "rematch" | "leave" | null>(null);

  const isHost = uid === room.hostUid;
  const canStart =
    isHost &&
    room.status === "lobby" &&
    room.players.length >= room.settings.minPlayers;

  const sortedPlayers = useMemo(
    () => [...room.players].sort((a, b) => a.seat - b.seat),
    [room.players],
  );

  // Prefer the live origin so copied links always match the current host.
  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : (process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      toast.success("Code copied");
    } catch {
      toast.error("Could not copy");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${appUrl}/room/${room.code}`);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy");
    }
  }

  async function onStart() {
    if (!uid) return;
    setBusy("start");
    try {
      await startRoomGame({ code: room.code, hostUid: uid });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start.");
    } finally {
      setBusy(null);
    }
  }

  async function onRematch() {
    if (!uid) return;
    setBusy("rematch");
    try {
      await rematchRoom({ code: room.code, hostUid: uid });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not rematch.");
    } finally {
      setBusy(null);
    }
  }

  async function onLeave() {
    if (!uid) return;
    setBusy("leave");
    try {
      await leaveRoom({ code: room.code, uid });
      router.push("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not leave.");
      setBusy(null);
    }
  }

  if (room.status === "ended") {
    return (
      <EndClient
        room={room}
        isHost={isHost}
        busy={busy !== null}
        rematchBusy={busy === "rematch"}
        onRematch={() => void onRematch()}
        onLeave={() => void onLeave()}
      />
    );
  }

  if (room.status === "playing") {
    return <PlayClient room={room} onLeave={() => void onLeave()} />;
  }

  const packTitle = (() => {
    try {
      return loadPack(room.packId).title;
    } catch {
      return room.packId;
    }
  })();

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-6">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--pp-accent)]">
          Lobby
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Room {room.code}</h1>
        <p className="text-sm opacity-70">
          {room.players.length}/{room.settings.maxPlayers} players · need{" "}
          {room.settings.minPlayers} to start
        </p>
        <p className="text-sm opacity-70">Pack: {packTitle}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={copyCode}>
          Copy code
        </Button>
        <Button type="button" variant="secondary" onClick={copyLink}>
          Copy link
        </Button>
      </div>

      <ul className="space-y-2 rounded-2xl border border-black/10 bg-white/80 p-4">
        {sortedPlayers.map((player) => (
          <li
            key={player.uid}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="font-medium">{player.name}</span>
            <span className="opacity-60">
              {player.uid === room.hostUid ? "Host" : `Seat ${player.seat + 1}`}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        {isHost ? (
          <Button
            type="button"
            onClick={onStart}
            disabled={!canStart || busy !== null}
          >
            {busy === "start" ? "Starting…" : "Start game"}
          </Button>
        ) : (
          <p className="text-sm opacity-70">Waiting for the host to start…</p>
        )}
        <Button
          type="button"
          variant="ghost"
          onClick={onLeave}
          disabled={busy !== null}
        >
          {busy === "leave" ? "Leaving…" : "Leave"}
        </Button>
      </div>
    </main>
  );
}
