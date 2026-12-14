import type { GameState, PlayerState, RoomSettings, RoomStatus } from "@/types/game";

export type RoomDoc = {
  code: string;
  hostUid: string;
  status: RoomStatus;
  createdAt: number;
  updatedAt: number;
  packId: string;
  settings: RoomSettings;
  players: PlayerState[];
  /** Mirrors players[].uid for Firestore rules. */
  playerUids: string[];
  game: GameState | null;
  /** Set when a match ends early (e.g. a player left). */
  endReason?: string | null;
};
