import type { GameServicesConfig } from '@appslab/core';

/**
 * Leaderboards of the game (owner, 2026-12-01: Game Center and Play Games, the record of the week counts).
 * The same ids have to exist in App Store Connect (Game Center → Leaderboards, recurring, weekly, starting on a
 * Sunday 07:00 UTC like the Play Games weekly view and `weekKey`) and in Play Console (Play Games services →
 * Leaderboards). Both: "best score", integer, suffix "pkt", score range 0..1500: the School plays the open sheet
 * (first words 50..100, +100 for a full sheet, extra words with no cap); the strongest bot reaches about 760 and
 * 40 rare words in a minute (beyond any player) about 1360, so the range still drops forged scores. An empty id
 * switches the board off on that platform, so until the boards are created nothing is sent.
 */
export const GAME_SERVICES: GameServicesConfig = {
  // Game Center: recurring board, 7 days from Sunday 2026-12-06 07:00 UTC (the first week starts then).
  ios: { weekly: 'letters.school.weekly' },
  // Play Games project 998253322098: the School weekly record board (weekly view).
  android: { weekly: 'CgkI8r6j5IYdEAIQAA' },
};
