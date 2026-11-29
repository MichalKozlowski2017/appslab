/**
 * Coarse context attached to every anonymous statistics event (src/stats.ts): no ids, nothing about the child.
 */
import { trialState, type TrialSave } from './trial.ts';

/** Whole days from `from` to `to` (YYYY-MM-DD), never negative; 0 without a start day. */
export function daysSince(from: string | undefined, to: string): number {
  if (!from) return 0;
  return Math.max(0, Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000));
}

export interface StatsContext {
  /** Days since the first launch (capped at 365). */
  day: number;
  /** Full version bought. */
  full: boolean;
  /** Trial: not started, running, ended. */
  trial: 'none' | 'active' | 'ended';
}

export function statsContext(save: TrialSave & { firstDay?: string }, today: string): StatsContext {
  const t = trialState(save, today);
  return {
    day: Math.min(365, daysSince(save.firstDay, today)),
    full: t.full,
    trial: !t.started ? 'none' : t.active ? 'active' : 'ended',
  };
}
