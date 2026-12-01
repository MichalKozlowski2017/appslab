import type { GameServicesConfig } from '@appslab/core';

/**
 * Leaderboards of the game (owner, 2026-12-01: Game Center and Play Games, the record of the week counts).
 * The same ids have to exist in App Store Connect (Game Center → Leaderboards, recurring, weekly, starting on a
 * Sunday 07:00 UTC like the Play Games weekly view and `weekKey`) and in Play Console (Play Games services →
 * Leaderboards). Both: "best score", integer, suffix "pkt", score range 0..460 (4 stamps x 100 + 60 s speed
 * bonus; the range drops forged scores). An empty id switches the board off on that platform, so until the
 * boards are created nothing is sent.
 */
export const GAME_SERVICES: GameServicesConfig = {
  ios: { weekly: '' },
  android: { weekly: '' },
};
