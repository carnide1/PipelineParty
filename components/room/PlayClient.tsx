"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/contexts/AuthProvider";
import { submitRoomAnswer, timeoutRoomTurn } from "@/lib/rooms";
import type { RoomDoc } from "@/types/room";

function hearts(lives: number, max: number) {
  return Array.from({ length: max }, (_, i) => (i < lives ? "♥" : "♡")).join("");
}

export function PlayClient({
  room,
  onLeave,
}: {
  room: RoomDoc;
  onLeave: () => void;
}) {
  const { uid } = useAuth();
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  const game = room.game;
  const sortedPlayers = useMemo(
    () => [...room.players].sort((a, b) => a.seat - b.seat),
    [room.players],
  );
  const active = sortedPlayers.find((p) => p.seat === game?.activeSeat);
  const me = sortedPlayers.find((p) => p.uid === uid);
  const isMyTurn = !!active && active.uid === uid;

  const secondsLeft = game
    ? Math.max(0, Math.ceil((game.turnDeadlineAt - now) / 1000))
    : 0;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!game || room.status !== "playing") return;
    if (Date.now() < game.turnDeadlineAt) return;

    const handle = window.setTimeout(() => {
      void timeoutRoomTurn({ code: room.code }).catch(() => {
        // Ignore races / permission noise; snapshot will catch up.
      });
    }, 400);

    return () => window.clearTimeout(handle);
  }, [game, game?.turnDeadlineAt, room.code, room.status, now]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!uid || !isMyTurn) return;
    setBusy(true);
    try {
      await submitRoomAnswer({ code: room.code, uid, input: answer });
      setAnswer("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit.";
      const friendly =
        message === "invalid"
          ? "Not on the answer list."
          : message === "used"
            ? "Already used for this question."
            : message === "empty"
              ? "Type an answer first."
              : message;
      toast.error(friendly);
    } finally {
      setBusy(false);
    }
  }

  if (!game) {
    return null;
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-[var(--pp-accent)]">
            Room {room.code}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">Live round</h1>
        </div>
        <div className="rounded-xl bg-white/80 px-3 py-2 text-center border border-black/10">
          <p className="text-xs opacity-60">Timer</p>
          <p className="text-2xl font-semibold tabular-nums">{secondsLeft}s</p>
        </div>
      </div>

      <section className="rounded-2xl border border-black/10 bg-white/85 p-4 shadow-sm">
        <p className="text-sm opacity-70">Question</p>
        <p className="mt-1 text-xl font-semibold">{game.questionText}</p>
        <p className="mt-3 text-sm">
          Turn:{" "}
          <strong>{active?.name ?? "—"}</strong>
          {isMyTurn ? " (you)" : ""}
        </p>
      </section>

      <section className="space-y-2 rounded-2xl border border-black/10 bg-white/85 p-4">
        <p className="text-sm font-medium opacity-70">Players</p>
        <ul className="space-y-2 text-sm">
          {sortedPlayers.map((player) => (
            <li key={player.uid} className="flex items-center justify-between gap-2">
              <span className={player.eliminated ? "opacity-40 line-through" : ""}>
                {player.name}
                {player.uid === uid ? " (you)" : ""}
              </span>
              <span className="tabular-nums text-[var(--pp-accent)]">
                {hearts(player.lives, room.settings.maxLives)}
                <span className="ml-2 opacity-60">
                  streak {player.streak}/{room.settings.streakForLife}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {me ? (
          <div className="pt-2">
            <div className="mb-1 flex justify-between text-xs opacity-70">
              <span>Extra life bar</span>
              <span>
                {me.streak}/{room.settings.streakForLife}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-black/10">
              <div
                className="h-full bg-[var(--pp-accent)] transition-all"
                style={{
                  width: `${Math.min(100, (me.streak / room.settings.streakForLife) * 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-black/10 bg-white/85 p-4">
        <p className="text-sm font-medium opacity-70">Used this question</p>
        <p className="mt-1 text-sm">
          {game.usedAnswers.length > 0
            ? game.usedAnswers.join(", ")
            : "None yet"}
        </p>
      </section>

      {isMyTurn ? (
        <form onSubmit={onSubmit} className="space-y-3">
          <TextInput
            label="Your answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type a valid answer"
            autoFocus
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Checking…" : "Submit answer"}
          </Button>
        </form>
      ) : (
        <p className="text-sm opacity-70">
          Waiting for {active?.name ?? "the next player"}…
        </p>
      )}

      <Button type="button" variant="ghost" onClick={onLeave}>
        Leave
      </Button>
    </main>
  );
}
