import type { Question, QuestionPack } from "@/types/content";
import {
  DEFAULT_SETTINGS,
  type GameState,
  type PlayerState,
  type QuestionRoundRecord,
  type RoomSettings,
} from "@/types/game";
import { validateAnswer } from "@/lib/validateAnswer";

/** Prefer the lowest seat among remaining players when the host leaves. */
export function pickSuccessorHost(players: PlayerState[]): string {
  if (players.length === 0) {
    throw new Error("No players left to become host");
  }
  const sorted = [...players].sort((a, b) => a.seat - b.seat);
  return sorted[0].uid;
}

/** Snapshot the current prompt into history (for end-screen review). */
export function archiveCurrentQuestion(
  game: GameState,
): QuestionRoundRecord[] {
  const entry: QuestionRoundRecord = {
    questionId: game.questionId,
    questionText: game.questionText,
    usedAnswers: [...game.usedAnswers],
  };
  const last = game.questionHistory[game.questionHistory.length - 1];
  if (
    last &&
    last.questionId === entry.questionId &&
    last.questionText === entry.questionText
  ) {
    // Replace the trailing entry (e.g. finalizing an already-archived prompt).
    return [...game.questionHistory.slice(0, -1), entry];
  }
  return [...(game.questionHistory ?? []), entry];
}

export type EngineRoom = {
  status: "lobby" | "playing" | "ended";
  settings: RoomSettings;
  players: PlayerState[];
  game: GameState | null;
};

function livingPlayers(players: PlayerState[]): PlayerState[] {
  return players.filter((p) => !p.eliminated);
}

export function advanceClockwise(
  players: PlayerState[],
  fromSeat: number,
): number {
  if (players.length === 0) return 0;
  const living = livingPlayers(players);
  if (living.length === 0) return fromSeat;

  const ordered = [...players].sort((a, b) => a.seat - b.seat);
  const startIdx = ordered.findIndex((p) => p.seat === fromSeat);
  const base = startIdx >= 0 ? startIdx : 0;

  for (let step = 1; step <= ordered.length; step += 1) {
    const next = ordered[(base + step) % ordered.length];
    if (!next.eliminated) return next.seat;
  }

  return fromSeat;
}

export function pickRandomLivingSeat(
  players: PlayerState[],
  random: () => number = Math.random,
): number {
  const living = livingPlayers(players);
  if (living.length === 0) {
    throw new Error("No living players");
  }
  const idx = Math.floor(random() * living.length);
  return living[idx].seat;
}

function pickNextQuestion(
  pack: QuestionPack,
  askedQuestionIds: string[],
  random: () => number = Math.random,
): Question {
  const remaining = pack.questions.filter((q) => !askedQuestionIds.includes(q.id));
  const pool = remaining.length > 0 ? remaining : pack.questions;
  if (pool.length === 0) {
    throw new Error("Question pack is empty");
  }
  const idx = Math.floor(random() * pool.length);
  return pool[idx];
}

function dealQuestion(args: {
  pack: QuestionPack;
  askedQuestionIds: string[];
  activeSeat: number;
  roundIndex: number;
  now: number;
  turnSeconds: number;
  questionHistory?: QuestionRoundRecord[];
  random?: () => number;
}): GameState {
  const question = pickNextQuestion(
    args.pack,
    args.askedQuestionIds,
    args.random,
  );
  const turnStartedAt = args.now;
  return {
    questionId: question.id,
    questionText: question.prompt,
    usedAnswers: [],
    acceptedThisQuestion: 0,
    turnsThisQuestion: 0,
    activeSeat: args.activeSeat,
    turnStartedAt,
    turnDeadlineAt: turnStartedAt + args.turnSeconds * 1000,
    roundIndex: args.roundIndex,
    winnerUid: null,
    askedQuestionIds: args.askedQuestionIds,
    draftAnswer: "",
    questionHistory: args.questionHistory ?? [],
  };
}

function shouldDrawNewQuestion(
  game: GameState,
  settings: RoomSettings,
): boolean {
  // V1: rotate after N accepted answers on this prompt.
  // (Full-circle rotation can be re-added later without breaking packs.)
  return game.acceptedThisQuestion >= settings.answersPerQuestion;
}

function withNewTurnClock(
  game: GameState,
  activeSeat: number,
  now: number,
  turnSeconds: number,
): GameState {
  return {
    ...game,
    activeSeat,
    turnStartedAt: now,
    turnDeadlineAt: now + turnSeconds * 1000,
    draftAnswer: "",
  };
}

function applyLifeGain(player: PlayerState, settings: RoomSettings): PlayerState {
  let streak = player.streak + 1;
  let lives = player.lives;
  if (streak >= settings.streakForLife) {
    lives = Math.min(lives + 1, settings.maxLives);
    streak = 0;
  }
  return { ...player, streak, lives };
}

function findWinner(players: PlayerState[]): string | null {
  const living = livingPlayers(players);
  // Solo practice: one living player is normal, not a win.
  // Multiplayer: last person standing wins.
  if (living.length === 1 && players.length > 1) return living[0].uid;
  return null;
}

export function createLobbyPlayer(args: {
  uid: string;
  name: string;
  seat: number;
  startingLives?: number;
}): PlayerState {
  return {
    uid: args.uid,
    name: args.name,
    seat: args.seat,
    lives: args.startingLives ?? DEFAULT_SETTINGS.startingLives,
    streak: 0,
    connected: true,
    eliminated: false,
  };
}

export function startGame(args: {
  room: EngineRoom;
  pack: QuestionPack;
  now?: number;
  random?: () => number;
}): EngineRoom {
  const { room, pack } = args;
  const now = args.now ?? Date.now();
  const settings = room.settings;

  if (room.status !== "lobby") {
    throw new Error("Game already started");
  }
  if (room.players.length < settings.minPlayers) {
    throw new Error("Not enough players");
  }
  if (pack.questions.length === 0) {
    throw new Error("Question pack is empty");
  }

  const players = room.players.map((p, index) => ({
    ...p,
    seat: p.seat ?? index,
    lives: settings.startingLives,
    streak: 0,
    eliminated: false,
    connected: true,
  }));

  const activeSeat = pickRandomLivingSeat(players, args.random);
  const game = dealQuestion({
    pack,
    askedQuestionIds: [],
    activeSeat,
    roundIndex: 1,
    now,
    turnSeconds: settings.turnSeconds,
    random: args.random,
  });

  return {
    ...room,
    status: "playing",
    players,
    game,
  };
}

export type SubmitAnswerResult = {
  room: EngineRoom;
  /** True when the answer was accepted and the turn advanced. */
  accepted: boolean;
  /** True when the active player gained a life from streak. */
  gainedLife: boolean;
  reason?: "empty" | "used" | "invalid";
};

export function submitAnswer(args: {
  room: EngineRoom;
  pack: QuestionPack;
  uid: string;
  input: string;
  now?: number;
  random?: () => number;
}): SubmitAnswerResult {
  const { room, pack, uid, input } = args;
  const now = args.now ?? Date.now();

  if (room.status !== "playing" || !room.game) {
    throw new Error("Game is not in progress");
  }

  const game = room.game;
  const active = room.players.find((p) => p.seat === game.activeSeat);
  if (!active || active.uid !== uid) {
    throw new Error("Not your turn");
  }
  if (active.eliminated) {
    throw new Error("Player eliminated");
  }

  const question = pack.questions.find((q) => q.id === game.questionId);
  if (!question) {
    throw new Error("Unknown question");
  }

  const result = validateAnswer({
    input,
    acceptedAliases: question.answers,
    usedNormalized: game.usedAnswers,
  });
  if (!result.ok) {
    // Empty: no penalty. Used/invalid: break streak but keep the turn + timer
    // so the player can keep trying until they get it right or time out.
    if (result.reason === "empty") {
      return { room, accepted: false, gainedLife: false, reason: "empty" };
    }

    const players = room.players.map((p) =>
      p.uid === uid ? { ...p, streak: 0 } : p,
    );

    return {
      room: {
        ...room,
        status: "playing",
        players,
        game: {
          ...game,
          draftAnswer: "",
        },
      },
      accepted: false,
      gainedLife: false,
      reason: result.reason,
    };
  }

  const before = room.players.find((p) => p.uid === uid);
  const players = room.players.map((p) =>
    p.uid === uid ? applyLifeGain(p, room.settings) : p,
  );
  const after = players.find((p) => p.uid === uid);
  const gainedLife = !!before && !!after && after.lives > before.lives;

  let nextGame: GameState = {
    ...game,
    usedAnswers: [...game.usedAnswers, result.normalized],
    acceptedThisQuestion: game.acceptedThisQuestion + 1,
    turnsThisQuestion: game.turnsThisQuestion + 1,
  };

  const winnerUid = findWinner(players);
  if (winnerUid) {
    return {
      room: {
        ...room,
        status: "ended",
        players,
        game: {
          ...nextGame,
          winnerUid,
          questionHistory: archiveCurrentQuestion(nextGame),
        },
      },
      accepted: true,
      gainedLife,
    };
  }

  if (shouldDrawNewQuestion(nextGame, room.settings)) {
    const asked = nextGame.askedQuestionIds.includes(nextGame.questionId)
      ? nextGame.askedQuestionIds
      : [...nextGame.askedQuestionIds, nextGame.questionId];
    const history = archiveCurrentQuestion(nextGame);
    const activeSeat = advanceClockwise(players, game.activeSeat);
    nextGame = dealQuestion({
      pack,
      askedQuestionIds: asked,
      activeSeat,
      roundIndex: nextGame.roundIndex + 1,
      now,
      turnSeconds: room.settings.turnSeconds,
      questionHistory: history,
      random: args.random,
    });
  } else {
    const activeSeat = advanceClockwise(players, game.activeSeat);
    nextGame = withNewTurnClock(
      nextGame,
      activeSeat,
      now,
      room.settings.turnSeconds,
    );
  }

  return {
    room: {
      ...room,
      status: "playing",
      players,
      game: nextGame,
    },
    accepted: true,
    gainedLife,
  };
}

export function timeoutTurn(args: {
  room: EngineRoom;
  pack: QuestionPack;
  now?: number;
  random?: () => number;
}): EngineRoom {
  const { room, pack } = args;
  const now = args.now ?? Date.now();

  if (room.status !== "playing" || !room.game) {
    throw new Error("Game is not in progress");
  }

  const game = room.game;
  if (now < game.turnDeadlineAt) {
    throw new Error("Turn still active");
  }

  const active = room.players.find((p) => p.seat === game.activeSeat);
  if (!active) {
    throw new Error("Active player missing");
  }

  const players = room.players.map((p) => {
    if (p.seat !== game.activeSeat) return p;
    const lives = Math.max(0, p.lives - 1);
    return {
      ...p,
      lives,
      streak: 0,
      eliminated: lives <= 0,
    };
  });

  let nextGame: GameState = {
    ...game,
    turnsThisQuestion: game.turnsThisQuestion + 1,
  };

  const winnerUid = findWinner(players);
  if (winnerUid) {
    return {
      ...room,
      status: "ended",
      players,
      game: {
        ...nextGame,
        winnerUid,
        questionHistory: archiveCurrentQuestion(nextGame),
      },
    };
  }

  if (livingPlayers(players).length === 0) {
    return {
      ...room,
      status: "ended",
      players,
      game: {
        ...nextGame,
        winnerUid: null,
        questionHistory: archiveCurrentQuestion(nextGame),
      },
    };
  }

  if (shouldDrawNewQuestion(nextGame, room.settings)) {
    const asked = nextGame.askedQuestionIds.includes(nextGame.questionId)
      ? nextGame.askedQuestionIds
      : [...nextGame.askedQuestionIds, nextGame.questionId];
    const history = archiveCurrentQuestion(nextGame);
    const activeSeat = advanceClockwise(players, game.activeSeat);
    nextGame = dealQuestion({
      pack,
      askedQuestionIds: asked,
      activeSeat,
      roundIndex: nextGame.roundIndex + 1,
      now,
      turnSeconds: room.settings.turnSeconds,
      questionHistory: history,
      random: args.random,
    });
  } else {
    const activeSeat = advanceClockwise(players, game.activeSeat);
    nextGame = withNewTurnClock(
      nextGame,
      activeSeat,
      now,
      room.settings.turnSeconds,
    );
  }

  return {
    ...room,
    status: "playing",
    players,
    game: nextGame,
  };
}

export function resetToLobby(room: EngineRoom): EngineRoom {
  return {
    ...room,
    status: "lobby",
    game: null,
    players: room.players.map((p) => ({
      ...p,
      lives: room.settings.startingLives,
      streak: 0,
      eliminated: false,
    })),
  };
}
