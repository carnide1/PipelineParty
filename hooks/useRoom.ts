"use client";

import { useEffect, useState } from "react";
import { subscribeRoom } from "@/lib/rooms";
import { normalizeRoomCode } from "@/lib/roomCode";
import type { RoomDoc } from "@/types/room";

export function useRoom(code: string | undefined) {
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setRoom(null);
      setLoading(false);
      setError("Missing room code.");
      return;
    }

    setLoading(true);
    setError(null);

    const unsub = subscribeRoom(
      normalizeRoomCode(code),
      (next) => {
        setRoom(next);
        setLoading(false);
        if (!next) setError("Room not found.");
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [code]);

  return { room, loading, error };
}
