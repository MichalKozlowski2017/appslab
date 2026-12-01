import type { GameServicesConfig } from '@appslab/core';

/**
 * Leaderboards of the game (owner, 2026-12-01: Game Center and Play Games, the record of the week counts).
 * The same ids have to exist in App Store Connect (Game Center → Leaderboards, recurring, weekly from Monday)
 * and in Play Console (Play Games services → Leaderboards). An empty id switches the board off on that platform,
 * so until the boards are created nothing is sent.
 */
export const GAME_SERVICES: GameServicesConfig = {
  ios: { weekly: '' },
  android: { weekly: '' },
};
