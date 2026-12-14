"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { LobbyClient } from "@/components/room/LobbyClient";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/contexts/AuthProvider";
import { useDisplayName } from "@/hooks/useDisplayName";
import { useRoom } from "@/hooks/useRoom";
import { joinRoom } from "@/lib/rooms";

export function RoomGate({ code }: { code: string }) {
  const { uid } = useAuth();
  const { room, loading, error } = useRoom(code);
  const { name, setName, valid } = useDisplayName();
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const alreadyIn =
    !!uid && !!room?.players.some((player) => player.uid === uid);

  useEffect(() => {
    setJoinError(null);
  }, [code, name]);

  async function onJoin() {
    if (!uid) return;
    if (!valid) {
      toast.error("Enter a name (2–16 characters).");
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      await joinRoom({ code, uid, name });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not join.";
      setJoinError(message);
      toast.error(message);
    } finally {
      setJoining(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-2 p-6">
        <p className="text-lg font-medium">Loading room…</p>
      </main>
    );
  }

  if (!room) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-3 p-6">
        <h1 className="text-2xl font-semibold">Room not found</h1>
        <p className="text-sm opacity-70">{error ?? "Check the code and try again."}</p>
      </main>
    );
  }

  if (!alreadyIn) {
    if (room.status !== "lobby") {
      return (
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-3 p-6">
          <h1 className="text-2xl font-semibold">Game in progress</h1>
          <p className="text-sm opacity-70">
            Room {room.code} already started. Ask the host for a rematch lobby.
          </p>
        </main>
      );
    }

    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-6 p-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">Join {room.code}</h1>
          <p className="text-sm opacity-70">
            {room.players.length}/{room.settings.maxPlayers} in lobby
          </p>
        </div>
        <TextInput
          label="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={16}
          placeholder="e.g. Jordan"
        />
        {joinError ? <p className="text-sm text-red-700">{joinError}</p> : null}
        <Button type="button" onClick={onJoin} disabled={joining}>
          {joining ? "Joining…" : "Join lobby"}
        </Button>
      </main>
    );
  }

  return <LobbyClient room={room} />;
}
