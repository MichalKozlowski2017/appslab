/**
 * A human-paced bot for the promo hour: it notices a promo after a reaction time, needs a moment between
 * taps, ignores temptations most of the time and says yes or no to speed-ups by a fixed policy.
 * Used to tune the tempos: calm should feel easy, frenzy exciting but still doable.
 *
 *   node games/pantry/src/sim/bot.ts
 */
import { Rng } from '@funfactory/core';
import { Hunt, TEMPOS, type HuntOptions, type Receipt } from './hunt.ts';

export interface BotSkill {
  /** Reaction time range (s) from a promo lighting up to the tap. */
  reaction: [number, number];
  /** Time between two taps (s). */
  between: number;
  /** Chance of tapping a temptation that is not on the list. */
  slip: number;
}

/** A player has to spot the promo and check the list first, so the reaction is slower than a bare tap. */
export const HUMAN: BotSkill = { reaction: [0.7, 1.4], between: 0.5, slip: 0.08 };

export type OfferPolicy = 'never' | 'always' | 'once';

export function playHunt(seed: number, opts: HuntOptions, skill: BotSkill = HUMAN, policy: OfferPolicy = 'never'): Receipt {
  const rng = new Rng(seed);
  const hunt = new Hunt(new Rng(seed * 7 + 1), opts);
  const dt = 1 / 60;
  const noticed = new Map<number, number>();
  let busy = 0;
  let accepted = 0;
  while (!hunt.ended) {
    hunt.step(dt);
    busy = Math.max(0, busy - dt);
    for (const ev of hunt.drain()) {
      if (ev.type === 'spawn') noticed.set(ev.slot, hunt.time + rng.range(skill.reaction[0], skill.reaction[1]));
      if (ev.type === 'offer') {
        const yes = policy === 'always' || (policy === 'once' && accepted === 0);
        if (yes) {
          hunt.acceptOffer();
          accepted++;
        } else hunt.declineOffer();
      }
    }
    if (busy > 0) continue;
    for (const [slot, at] of noticed) {
      if (hunt.time < at) continue;
      noticed.delete(slot);
      const s = hunt.slots[slot]!;
      if (!s.deal) continue;
      const wanted = hunt.list.includes(s.product);
      if (!wanted && !rng.chance(skill.slip)) continue;
      hunt.tap(slot);
      busy = skill.between;
      break;
    }
  }
  return hunt.receipt();
}

export interface TempoReport {
  tempo: string;
  /** Share of list promos the bot grabbed. */
  grabbed: number;
  saved: number;
  stolen: number;
  seconds: number;
}

export function tempoReport(level: number, runs = 200, skill: BotSkill = HUMAN): TempoReport {
  let grabbed = 0;
  let saved = 0;
  let stolen = 0;
  let seconds = 0;
  for (let i = 1; i <= runs; i++) {
    const r = playHunt(i, { startLevel: level, autoRamp: false }, skill);
    grabbed += r.grabbed / Math.max(1, r.wanted);
    saved += r.saved;
    stolen += r.stolen;
    seconds += r.seconds;
  }
  return { tempo: TEMPOS[level]!.id, grabbed: grabbed / runs, saved: saved / runs, stolen: stolen / runs, seconds: seconds / runs };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let level = 0; level < TEMPOS.length; level++) {
    const r = tempoReport(level);
    console.log(`${r.tempo.padEnd(7)} grabbed ${(r.grabbed * 100).toFixed(0)}%  saved ${(r.saved / 100).toFixed(2)}  stolen ${r.stolen.toFixed(2)}  time ${r.seconds.toFixed(0)}s`);
  }
  const fast = tempoReport(2, 200, { reaction: [0.45, 0.9], between: 0.35, slip: 0.03 });
  console.log(`frenzy, quick player: ${(fast.grabbed * 100).toFixed(0)}%`);
}
