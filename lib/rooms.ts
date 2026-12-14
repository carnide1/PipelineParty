import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import {
  archiveCurrentQuestion,
  createLobbyPlayer,
  pickSuccessorHost,
  resetToLobby,
  startGame as engineStartGame,
  submitAnswer as engineSubmitAnswer,
  timeoutTurn as engineTimeoutTurn,
  type EngineRoom,
} from "@/lib/gameEngine";
import { getFirebaseDb } from "@/lib/firebase";
import { loadPack, DEFAULT_PACK_ID } from "@/lib/loadPack";
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
} from "@/lib/roomCode";
import { DEFAULT_SETTINGS } from "@/types/game";
import type { RoomDoc } from "@/types/room";

function roomRef(code: string) {
  return doc(getFirebaseDb(), "rooms", code);
}

function toEngineRoom(room: RoomDoc): EngineRoom {
  return {
    status: room.status,
    settings: room.settings,
    players: room.players,
    game: room.game,
  };
}

function withPlayerUids(room: Omit<RoomDoc, "playerUids">): RoomDoc {
  return {
    ...room,
    playerUids: room.players.map((p) => p.uid),
  };
}

export async function createRoom(args: {
  hostUid: string;
  hostName: string;
  packId?: string;
}): Promise<RoomDoc> {
  const db = getFirebaseDb();
  const packId = args.packId ?? DEFAULT_PACK_ID;
  // Ensure pack exists before creating.
  loadPack(packId);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateRoomCode(4);
    const ref = doc(db, "rooms", code);
    const now = Date.now();
    const host = createLobbyPlayer({
      uid: args.hostUid,
      name: args.hostName,
      seat: 0,
    });

    const room = withPlayerUids({
      code,
      hostUid: args.hostUid,
      status: "lobby",
      createdAt: now,
      updatedAt: now,
      packId,
      settings: { ...DEFAULT_SETTINGS },
      players: [host],
      game: null,
      endReason: null,
    });

    try {
      await setDoc(ref, room);
      return room;
    } catch {
      // Collision or rules rejection — retry with a new code.
    }
  }

  throw new Error("Could not create a room. Try again.");
}

export async function joinRoom(args: {
  code: string;
  uid: string;
  name: string;
}): Promise<RoomDoc> {
  const code = normalizeRoomCode(args.code);
  if (!isValidRoomCode(code)) {
    throw new Error("Enter a valid room code.");
  }

  const ref = roomRef(code);

  return runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error("Room not found.");
    }

    const room = snap.data() as RoomDoc;

    if (room.status !== "lobby") {
      throw new Error("That game already started.");
    }

    const existing = room.players.find((p) => p.uid === args.uid);
    if (existing) {
      const players = room.players.map((p) =>
        p.uid === args.uid
          ? { ...p, name: args.name, connected: true }
          : p,
      );
      const next = withPlayerUids({
        ...room,
        players,
        updatedAt: Date.now(),
      });
      tx.set(ref, next);
      return next;
    }

    if (room.players.length >= room.settings.maxPlayers) {
      throw new Error("Room is full.");
    }

    const nameTaken = room.players.some(
      (p) => p.name.toLowerCase() === args.name.toLowerCase(),
    );
    if (nameTaken) {
      throw new Error("That name is already taken in this room.");
    }

    const seat =
      room.players.reduce((max, p) => Math.max(max, p.seat), -1) + 1;
    const player = createLobbyPlayer({
      uid: args.uid,
      name: args.name,
      seat,
    });

    const next = withPlayerUids({
      ...room,
      players: [...room.players, player],
      updatedAt: Date.now(),
    });
    tx.set(ref, next);
    return next;
  });
}

export async function leaveRoom(args: {
  code: string;
  uid: string;
}): Promise<void> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);

  await runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;

    const room = snap.data() as RoomDoc;
    const leaversName =
      room.players.find((p) => p.uid === args.uid)?.name ?? "A player";
    const players = room.players.filter((p) => p.uid !== args.uid);

    if (players.length === 0) {
      tx.delete(ref);
      return;
    }

    // Lobby / ended / playing: if the host leaves, hand off so others can
    // start, rematch, or keep the room alive.
    const hostUid =
      room.hostUid === args.uid ? pickSuccessorHost(players) : room.hostUid;

    // Leaving mid-match ends the game for everyone still in the room.
    if (room.status === "playing") {
      const living = players.filter((p) => !p.eliminated);
      const winnerUid = living.length === 1 ? living[0].uid : null;
      const game = room.game
        ? {
            ...room.game,
            winnerUid,
            questionHistory: archiveCurrentQuestion({
              ...room.game,
              questionHistory: room.game.questionHistory ?? [],
            }),
          }
        : null;
      const next = withPlayerUids({
        ...room,
        hostUid,
        status: "ended",
        players,
        game,
        endReason: `${leaversName} left the room`,
        updatedAt: Date.now(),
      });
      tx.set(ref, next);
      return;
    }

    const next = withPlayerUids({
      ...room,
      hostUid,
      players,
      endReason: null,
      updatedAt: Date.now(),
    });
    tx.set(ref, next);
  });
}

export function subscribeRoom(
  code: string,
  onNext: (room: RoomDoc | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const normalized = normalizeRoomCode(code);
  return onSnapshot(
    roomRef(normalized),
    (snap) => {
      if (!snap.exists()) {
        onNext(null);
        return;
      }
      onNext(snap.data() as RoomDoc);
    },
    (err) => onError?.(err),
  );
}

export async function getRoom(code: string): Promise<RoomDoc | null> {
  const snap = await getDoc(roomRef(normalizeRoomCode(code)));
  if (!snap.exists()) return null;
  return snap.data() as RoomDoc;
}

export async function startRoomGame(args: {
  code: string;
  hostUid: string;
}): Promise<RoomDoc> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);

  return runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error("Room not found.");
    }

    const room = snap.data() as RoomDoc;
    if (room.hostUid !== args.hostUid) {
      throw new Error("Only the host can start the game.");
    }

    // Persist solo-friendly minPlayers so older rooms can start alone.
    const settings = { ...room.settings, minPlayers: 1 };
    const pack = loadPack(room.packId);
    const started = engineStartGame({
      room: { ...toEngineRoom(room), settings },
      pack,
      now: Date.now(),
    });

    const next = withPlayerUids({
      ...room,
      settings,
      status: started.status,
      players: started.players,
      game: started.game,
      updatedAt: Date.now(),
    });
    tx.set(ref, next);
    return next;
  });
}

export async function rematchRoom(args: {
  code: string;
  hostUid: string;
}): Promise<RoomDoc> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);

  return runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error("Room not found.");
    }

    const room = snap.data() as RoomDoc;
    if (room.hostUid !== args.hostUid) {
      throw new Error("Only the host can rematch.");
    }

    const reset = resetToLobby(toEngineRoom(room));
    const next = withPlayerUids({
      ...room,
      status: reset.status,
      players: reset.players,
      game: null,
      endReason: null,
      updatedAt: Date.now(),
    });
    tx.set(ref, next);
    return next;
  });
}

export async function updateRoomDraft(args: {
  code: string;
  uid: string;
  draft: string;
}): Promise<void> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);
  const draft = args.draft.slice(0, 120);

  // Patch only the draft field (no full-doc transaction) so keystrokes
  // don't fight timeout/submit writers and fail silently.
  const snap = await getDoc(ref);
  if (!snap.exists()) return;

  const room = snap.data() as RoomDoc;
  if (room.status !== "playing" || !room.game) return;

  const active = room.players.find((p) => p.seat === room.game!.activeSeat);
  if (!active || active.uid !== args.uid) return;
  if ((room.game.draftAnswer ?? "") === draft) return;

  await updateDoc(ref, {
    "game.draftAnswer": draft,
    updatedAt: Date.now(),
  });
}

export type SubmitRoomAnswerResult = {
  room: RoomDoc;
  accepted: boolean;
  gainedLife: boolean;
  reason?: "empty" | "used" | "invalid";
};

export async function submitRoomAnswer(args: {
  code: string;
  uid: string;
  input: string;
}): Promise<SubmitRoomAnswerResult> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);

  return runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error("Room not found.");
    }

    const room = snap.data() as RoomDoc;
    const pack = loadPack(room.packId);
    const updated = engineSubmitAnswer({
      room: toEngineRoom(room),
      pack,
      uid: args.uid,
      input: args.input,
      now: Date.now(),
    });

    const next = withPlayerUids({
      ...room,
      status: updated.room.status,
      players: updated.room.players,
      game: updated.room.game,
      updatedAt: Date.now(),
    });
    tx.set(ref, next);
    return {
      room: next,
      accepted: updated.accepted,
      gainedLife: updated.gainedLife,
      reason: updated.reason,
    };
  });
}

export async function timeoutRoomTurn(args: {
  code: string;
}): Promise<RoomDoc | null> {
  const code = normalizeRoomCode(args.code);
  const ref = roomRef(code);

  return runTransaction(getFirebaseDb(), async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      return null;
    }

    const room = snap.data() as RoomDoc;
    if (room.status !== "playing" || !room.game) {
      return room;
    }

    // Small skew allowance so clients don't miss the deadline by a few ms.
    const now = Date.now();
    const expectedDeadline = room.game.turnDeadlineAt;
    if (now + 50 < expectedDeadline) {
      return room;
    }

    const pack = loadPack(room.packId);
    const updated = engineTimeoutTurn({
      room: toEngineRoom(room),
      pack,
      // Force the engine past the deadline if we're within the skew window.
      now: Math.max(now, expectedDeadline),
    });
    const next = withPlayerUids({
      ...room,
      status: updated.status,
      players: updated.players,
      game: updated.game,
      updatedAt: now,
    });
    tx.set(ref, next);
    return next;
  });
}
