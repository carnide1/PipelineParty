"use client";

import { useEffect, useState } from "react";
import { subscribeRoom } from "@/lib/rooms";
import { normalizeRoomCode } from "@/lib/roomCode";
import type { RoomDoc } from "@/types/room";

export function useRoom(code: string | undefined) {
  const normalized = code ? normalizeRoomCode(code) : "";
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [loading, setLoading] = useState(() => Boolean(normalized));
  const [error, setError] = useState<string | null>(() =>
    normalized ? null : "Missing room code.",
  );

  useEffect(() => {
    if (!normalized) {
      return;
    }

    const unsub = subscribeRoom(
      normalized,
      (next) => {
        setRoom(next);
        setLoading(false);
        setError(next ? null : "Room not found.");
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [normalized]);

  return { room, loading, error };
}
