"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import type { RoomDoc } from "@/types/room";

function hearts(lives: number, max: number) {
  return Array.from({ length: max }, (_, i) => (i < lives ? "♥" : "♡")).join(
    " ",
  );
}

export function EndClient({
  room,
  isHost,
  busy,
  rematchBusy = false,
  onRematch,
  onLeave,
}: {
  room: RoomDoc;
  isHost: boolean;
  busy: boolean;
  rematchBusy?: boolean;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const winner = room.players.find((p) => p.uid === room.game?.winnerUid);
  const standings = useMemo(
    () =>
      [...room.players].sort((a, b) => {
        if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
        return b.lives - a.lives;
      }),
    [room.players],
  );

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-6 p-6">
      <div className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--pp-accent)]">
          Room {room.code}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Game over</h1>
        <p className="text-lg">
          {winner ? (
            <>
              Winner: <strong>{winner.name}</strong>
            </>
          ) : (
            "No winner this round."
          )}
        </p>
        {room.endReason ? (
          <p className="text-sm opacity-70">{room.endReason}</p>
        ) : null}
      </div>

      <section className="rounded-2xl border border-black/10 bg-white/85 p-4">
        <p className="mb-3 text-sm font-medium opacity-70">Final standings</p>
        <ul className="space-y-2 text-sm">
          {standings.map((player, index) => (
            <li
              key={player.uid}
              className="flex items-center justify-between gap-3"
            >
              <span>
                <span className="mr-2 opacity-50">{index + 1}.</span>
                {player.name}
                {player.uid === room.game?.winnerUid ? " 🏆" : ""}
              </span>
              <span className="tabular-nums text-[var(--pp-accent)]">
                {player.eliminated
                  ? "out"
                  : hearts(player.lives, room.settings.maxLives)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        {isHost ? (
          <Button type="button" onClick={onRematch} disabled={busy}>
            {rematchBusy ? "Resetting…" : "Back to lobby"}
          </Button>
        ) : (
          <p className="text-sm opacity-70">
            Waiting for the host to send everyone back to the lobby…
          </p>
        )}
        <Button
          type="button"
          variant="secondary"
          onClick={onLeave}
          disabled={busy}
        >
          Leave
        </Button>
      </div>
    </main>
  );
}
