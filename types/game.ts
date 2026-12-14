export type RoomStatus = "lobby" | "playing" | "ended";

export type RoomSettings = {
  startingLives: number;
  turnSeconds: number;
  streakForLife: number;
  maxLives: number;
  minPlayers: number;
  maxPlayers: number;
  /** Accepted answers on a question before drawing a new one. */
  answersPerQuestion: number;
};

export type PlayerState = {
  uid: string;
  name: string;
  seat: number;
  lives: number;
  streak: number;
  connected: boolean;
  eliminated: boolean;
};

/** One prompt from the match, kept for the end-of-round review. */
export type QuestionRoundRecord = {
  questionId: string;
  questionText: string;
  /** Normalized answers players got right on this prompt. */
  usedAnswers: string[];
};

export type GameState = {
  questionId: string;
  questionText: string;
  usedAnswers: string[];
  /** Successful answers on the current question. */
  acceptedThisQuestion: number;
  /** Turns taken on the current question (success or timeout). */
  turnsThisQuestion: number;
  activeSeat: number;
  turnStartedAt: number;
  turnDeadlineAt: number;
  roundIndex: number;
  winnerUid: string | null;
  /** Question ids already fully completed this match. */
  askedQuestionIds: string[];
  /** Live draft text the active player is typing (visible to the room). */
  draftAnswer: string;
  /** Completed prompts (plus current when the match ends) for review. */
  questionHistory: QuestionRoundRecord[];
};

export const DEFAULT_SETTINGS: RoomSettings = {
  startingLives: 3,
  turnSeconds: 15,
  streakForLife: 3,
  maxLives: 4,
  minPlayers: 1,
  maxPlayers: 8,
  answersPerQuestion: 3,
};
