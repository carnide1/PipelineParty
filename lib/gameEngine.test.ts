import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  advanceClockwise,
  createLobbyPlayer,
  pickSuccessorHost,
  resetToLobby,
  startGame,
  submitAnswer,
  timeoutTurn,
  type EngineRoom,
} from "@/lib/gameEngine";
import { DEFAULT_SETTINGS } from "@/types/game";
import type { QuestionPack } from "@/types/content";

const pack: QuestionPack = {
  id: "test-pack",
  title: "Test",
  questions: [
    {
      id: "q1",
      prompt: "Name a phase of mitosis.",
      answers: ["prophase", "metaphase", "anaphase", "telophase"],
    },
    {
      id: "q2",
      prompt: "Name a noble gas.",
      answers: ["helium", "neon", "argon"],
    },
  ],
};

function lobbyRoom(): EngineRoom {
  return {
    status: "lobby",
    settings: { ...DEFAULT_SETTINGS, answersPerQuestion: 3 },
    players: [
      createLobbyPlayer({ uid: "a", name: "Ada", seat: 0 }),
      createLobbyPlayer({ uid: "b", name: "Bea", seat: 1 }),
      createLobbyPlayer({ uid: "c", name: "Cara", seat: 2 }),
    ],
    game: null,
  };
}

describe("gameEngine", () => {
  it("advances clockwise skipping eliminated players", () => {
    const players = [
      createLobbyPlayer({ uid: "a", name: "A", seat: 0 }),
      { ...createLobbyPlayer({ uid: "b", name: "B", seat: 1 }), eliminated: true },
      createLobbyPlayer({ uid: "c", name: "C", seat: 2 }),
    ];
    assert.equal(advanceClockwise(players, 0), 2);
    assert.equal(advanceClockwise(players, 2), 0);
  });

  it("starts a game with lives and a first question", () => {
    const started = startGame({
      room: lobbyRoom(),
      pack,
      now: 1_000,
      random: () => 0,
    });
    assert.equal(started.status, "playing");
    assert.ok(started.game);
    assert.equal(started.game?.questionId, "q1");
    assert.equal(started.players.every((p) => p.lives === 3), true);
    assert.equal(started.game?.activeSeat, 0);
    assert.equal(started.game?.turnDeadlineAt, 1_000 + 15_000);
  });

  it("picks the lowest seat as successor host", () => {
    const players = [
      createLobbyPlayer({ uid: "b", name: "Bea", seat: 2 }),
      createLobbyPlayer({ uid: "c", name: "Cara", seat: 1 }),
    ];
    assert.equal(pickSuccessorHost(players), "c");
  });

  it("accepts a valid answer and advances the turn", () => {
    const started = startGame({
      room: lobbyRoom(),
      pack,
      now: 1_000,
      random: () => 0,
    });
    const after = submitAnswer({
      room: started,
      pack,
      uid: "a",
      input: "Prophase",
      now: 2_000,
      random: () => 0,
    });
    assert.equal(after.accepted, true);
    assert.equal(after.room.game?.usedAnswers.includes("prophase"), true);
    assert.equal(after.room.game?.activeSeat, 1);
    assert.equal(after.room.players.find((p) => p.uid === "a")?.streak, 1);
  });

  it("archives prompts into questionHistory when rotating", () => {
    const started = startGame({
      room: {
        ...lobbyRoom(),
        settings: { ...DEFAULT_SETTINGS, answersPerQuestion: 1 },
      },
      pack,
      now: 1_000,
      random: () => 0,
    });
    const after = submitAnswer({
      room: started,
      pack,
      uid: "a",
      input: "Prophase",
      now: 2_000,
      random: () => 0,
    });
    assert.equal(after.accepted, true);
    assert.equal(after.room.game?.questionId, "q2");
    assert.equal(after.room.game?.questionHistory.length, 1);
    assert.equal(after.room.game?.questionHistory[0]?.questionId, "q1");
    assert.deepEqual(after.room.game?.questionHistory[0]?.usedAnswers, [
      "prophase",
    ]);
  });

  it("resets streak but keeps the turn on invalid answer", () => {
    const started = startGame({
      room: lobbyRoom(),
      pack,
      now: 1_000,
      random: () => 0,
    });
    const withStreak: EngineRoom = {
      ...started,
      players: started.players.map((p) =>
        p.uid === "a" ? { ...p, streak: 2 } : p,
      ),
    };
    const after = submitAnswer({
      room: withStreak,
      pack,
      uid: "a",
      input: "not-a-real-answer",
      now: 2_000,
      random: () => 0,
    });
    assert.equal(after.accepted, false);
    assert.equal(after.reason, "invalid");
    assert.equal(after.room.game?.activeSeat, 0);
    assert.equal(after.room.game?.turnDeadlineAt, started.game?.turnDeadlineAt);
    assert.equal(after.room.players.find((p) => p.uid === "a")?.streak, 0);
    assert.equal(after.room.players.find((p) => p.uid === "a")?.lives, 3);
  });

  it("timeout reduces a life and can eliminate", () => {
    let room = startGame({
      room: lobbyRoom(),
      pack,
      now: 1_000,
      random: () => 0,
    });

    for (let hit = 0; hit < 3; hit += 1) {
      while (room.game && room.game.activeSeat !== 0 && room.status === "playing") {
        room = timeoutTurn({
          room,
          pack,
          now: room.game.turnDeadlineAt,
          random: () => 0,
        });
      }
      room = timeoutTurn({
        room,
        pack,
        now: room.game!.turnDeadlineAt,
        random: () => 0,
      });
    }

    const ada = room.players.find((p) => p.uid === "a");
    assert.equal(ada?.lives, 0);
    assert.equal(ada?.eliminated, true);
  });

  it("allows a solo lobby to start and keep playing after correct answers", () => {
    const started = startGame({
      room: {
        status: "lobby",
        settings: { ...DEFAULT_SETTINGS, minPlayers: 1, answersPerQuestion: 3 },
        players: [createLobbyPlayer({ uid: "a", name: "Ada", seat: 0 })],
        game: null,
      },
      pack,
      now: 1_000,
      random: () => 0,
    });
    assert.equal(started.status, "playing");
    const after = submitAnswer({
      room: started,
      pack,
      uid: "a",
      input: "Prophase",
      now: 2_000,
      random: () => 0,
    });
    assert.equal(after.accepted, true);
    assert.equal(after.room.status, "playing");
    assert.equal(after.room.game?.winnerUid, null);
    assert.equal(after.room.game?.activeSeat, 0);
  });

  it("grants a life after streakForLife correct answers", () => {
    // Keep Bea alive so turns can stay on Ada via manual seat resets.
    let room: EngineRoom = {
      status: "playing",
      settings: {
        ...DEFAULT_SETTINGS,
        streakForLife: 3,
        maxLives: 4,
        answersPerQuestion: 99,
      },
      players: [
        {
          ...createLobbyPlayer({ uid: "a", name: "Ada", seat: 0 }),
          lives: 2,
          streak: 0,
        },
        createLobbyPlayer({ uid: "b", name: "Bea", seat: 1 }),
      ],
      game: {
        questionId: "q1",
        questionText: "Name a phase of mitosis.",
        usedAnswers: [],
        acceptedThisQuestion: 0,
        turnsThisQuestion: 0,
        activeSeat: 0,
        turnStartedAt: 1_000,
        turnDeadlineAt: 16_000,
        roundIndex: 1,
        winnerUid: null,
        askedQuestionIds: [],
        draftAnswer: "",
        questionHistory: [],
      },
    };

    const answers = ["prophase", "metaphase", "anaphase"] as const;
    let gained = false;
    for (const answer of answers) {
      room = {
        ...room,
        game: room.game
          ? {
              ...room.game,
              activeSeat: 0,
              turnStartedAt: (room.game.turnStartedAt ?? 0) + 10,
              turnDeadlineAt: (room.game.turnStartedAt ?? 0) + 20_000,
            }
          : room.game,
      };
      const result = submitAnswer({
        room,
        pack,
        uid: "a",
        input: answer,
        now: (room.game?.turnStartedAt ?? 0) + 1,
        random: () => 0,
      });
      room = result.room;
      if (result.gainedLife) gained = true;
    }

    const ada = room.players.find((p) => p.uid === "a");
    assert.equal(ada?.lives, 3);
    assert.equal(ada?.streak, 0);
    assert.equal(gained, true);
  });

  it("resetToLobby clears game state", () => {
    const started = startGame({
      room: lobbyRoom(),
      pack,
      now: 1_000,
      random: () => 0,
    });
    const reset = resetToLobby(started);
    assert.equal(reset.status, "lobby");
    assert.equal(reset.game, null);
  });
});
