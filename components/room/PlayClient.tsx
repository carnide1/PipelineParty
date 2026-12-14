"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { useAuth } from "@/contexts/AuthProvider";
import {
  submitRoomAnswer,
  timeoutRoomTurn,
  updateRoomDraft,
} from "@/lib/rooms";
import type { RoomDoc } from "@/types/room";

function hearts(lives: number, max: number) {
  return Array.from({ length: max }, (_, i) => (i < lives ? "♥" : "♡")).join(
    " ",
  );
}

function StreakBar({
  streak,
  need,
}: {
  streak: number;
  need: number;
}) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: need }, (_, i) => (
        <div
          key={i}
          className={`h-2 flex-1 rounded-full ${
            i < streak ? "bg-[var(--pp-accent)]" : "bg-black/10"
          }`}
        />
      ))}
    </div>
  );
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
  const [now, setNow] = useState(0);
  const draftTimer = useRef<number | null>(null);
  const lastPublishedDraft = useRef("");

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

  // Fresh input box whenever the active seat / turn clock changes.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      setAnswer("");
      lastPublishedDraft.current = "";
    }, 0);
    return () => window.clearTimeout(handle);
  }, [game?.activeSeat, game?.turnStartedAt]);

  useEffect(() => {
    let id = 0;
    const tick = () => setNow(Date.now());
    // Avoid sync setState-in-effect lint by scheduling the first tick.
    const boot = window.setTimeout(() => {
      tick();
      id = window.setInterval(tick, 250);
    }, 0);
    return () => {
      window.clearTimeout(boot);
      window.clearInterval(id);
    };
  }, []);

  function publishDraft(value: string) {
    if (!uid || !isMyTurn) return;
    if (draftTimer.current) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      if (value === lastPublishedDraft.current) return;
      void updateRoomDraft({ code: room.code, uid, draft: value })
        .then(() => {
          lastPublishedDraft.current = value;
        })
        .catch((err) => {
          console.warn("[PipelineParty] updateRoomDraft failed", err);
        });
    }, 80);
  }

  // Schedule exactly once per turn deadline. Do NOT depend on `now` — the
  // 250ms tick was clearing this timeout before it could fire.
  useEffect(() => {
    if (!game || room.status !== "playing") return;

    const graceMs = isMyTurn ? 350 : 1200;
    const delayMs = Math.max(0, game.turnDeadlineAt - Date.now()) + graceMs;
    let cancelled = false;

    const handle = window.setTimeout(() => {
      if (cancelled) return;
      void timeoutRoomTurn({ code: room.code }).catch((err) => {
        console.warn("[PipelineParty] timeoutRoomTurn failed", err);
      });
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [
    game?.turnDeadlineAt,
    game?.activeSeat,
    room.code,
    room.status,
    isMyTurn,
  ]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!uid || !isMyTurn) return;
    setBusy(true);
    try {
      const result = await submitRoomAnswer({
        code: room.code,
        uid,
        input: answer,
      });
      if (result.accepted) {
        setAnswer("");
        if (result.gainedLife) {
          toast.success("Extra life earned!");
        }
        return;
      }

      const friendly =
        result.reason === "invalid"
          ? "Not on the list — keep trying."
          : result.reason === "used"
            ? "Already used — try another."
            : result.reason === "empty"
              ? "Type an answer first."
              : "Could not submit.";
      toast.error(friendly);
      // Keep the typed text so they can edit and resubmit on the same turn.
      // Engine cleared draftAnswer — republish so spectators still see it.
      if (result.reason === "invalid" || result.reason === "used") {
        lastPublishedDraft.current = "";
        publishDraft(answer);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit.");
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
        <div
          className={`rounded-xl border px-3 py-2 text-center ${
            secondsLeft <= 5
              ? "border-red-300 bg-red-50"
              : "border-black/10 bg-white/80"
          }`}
        >
          <p className="text-xs opacity-60">Timer</p>
          <p className="text-2xl font-semibold tabular-nums">{secondsLeft}s</p>
        </div>
      </div>

      <section className="rounded-2xl border border-black/10 bg-white/85 p-4 shadow-sm">
        <p className="text-sm opacity-70">Question</p>
        <p className="mt-1 text-xl font-semibold">{game.questionText}</p>
        <p className="mt-3 text-sm">
          Turn: <strong>{active?.name ?? "—"}</strong>
          {isMyTurn ? " (you)" : ""}
        </p>
        <p className="mt-1 text-xs opacity-60">
          {game.acceptedThisQuestion}/{room.settings.answersPerQuestion} answers
          this prompt
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-black/10 bg-white/85 p-4">
        <p className="text-sm font-medium opacity-70">Players</p>
        <ul className="space-y-3 text-sm">
          {sortedPlayers.map((player) => {
            const isActive = player.seat === game.activeSeat;
            return (
              <li
                key={player.uid}
                className={`rounded-xl px-3 py-2 ${
                  isActive ? "bg-[var(--pp-accent-soft)]" : "bg-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={
                      player.eliminated ? "opacity-40 line-through" : ""
                    }
                  >
                    {player.name}
                    {player.uid === uid ? " (you)" : ""}
                    {isActive ? " · answering" : ""}
                  </span>
                  <span className="tabular-nums text-[var(--pp-accent)]">
                    {hearts(player.lives, room.settings.maxLives)}
                  </span>
                </div>
                {!player.eliminated ? (
                  <div className="mt-2">
                    <div className="mb-1 flex justify-between text-[11px] opacity-60">
                      <span>Extra life</span>
                      <span>
                        {player.streak}/{room.settings.streakForLife}
                      </span>
                    </div>
                    <StreakBar
                      streak={player.streak}
                      need={room.settings.streakForLife}
                    />
                  </div>
                ) : null}
                {isActive && !isMyTurn ? (
                  <p className="mt-2 truncate font-mono text-xs">
                    <span className="opacity-50">Typing: </span>
                    {(game.draftAnswer ?? "").length > 0
                      ? game.draftAnswer
                      : "…"}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        {me && !me.eliminated ? (
          <p className="text-xs opacity-60">
            Land {room.settings.streakForLife} correct answers in a row for an
            extra heart (max {room.settings.maxLives}).
          </p>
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
            onChange={(e) => {
              const value = e.target.value;
              setAnswer(value);
              publishDraft(value);
            }}
            placeholder="Type a valid answer"
            autoFocus
          />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Checking…" : "Submit answer"}
          </Button>
        </form>
      ) : (
        <section className="space-y-2 rounded-2xl border border-black/10 bg-white/85 p-4">
          <p className="text-sm opacity-70">
            Waiting for {active?.name ?? "the next player"}…
          </p>
          <p className="text-sm">
            <span className="opacity-60">Live input: </span>
            <span className="font-mono">
              {(game.draftAnswer ?? "").length > 0
                ? game.draftAnswer
                : "…"}
            </span>
          </p>
        </section>
      )}

      <Button type="button" variant="ghost" onClick={onLeave}>
        Leave
      </Button>
    </main>
  );
}
