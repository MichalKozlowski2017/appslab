import { allowReminders, type Reminder, setReminders } from '@appslab/core/reminders';
import { tx } from './locales/index.ts';
import { type CallId, plan } from './sim/calls.ts';
import type { RoomId } from './sim/home.ts';
import type { Story } from './sim/story.ts';

const DAY = 24 * 3_600_000;

/** Where the player is needed. The rest comes up by itself. */
export const CALL_ROOMS: Partial<Record<string, RoomId>> = { ill: 'bath', food: 'kitchen', litter: 'bath', ripe: 'balcony' } satisfies Partial<Record<CallId, RoomId>>;

/** Test builds only: comes soon, also when the game is closed meanwhile. */
let trial: Reminder | null = null;
/** Turned off in the settings of the phone. */
let blocked = false;

/** What the kitten will need while the game is closed goes to the phone as reminders. */
export function callBack({ save, today }: Story, now = Date.now()): void {
  const calls = save.calls && save.life ? plan(save.life, now, today?.date ?? '', save.skip) : [];
  const reminders = calls.map(({ at, id }) => {
    const texts = tx.calls.about[id];
    const [title, text] = texts[Math.floor(at / DAY) % texts.length]!(save.name);
    return { at, title, text, about: id };
  });
  void setReminders([...(trial && trial.at > now ? [trial] : []), ...reminders], tx.calls.channel).then((allowed) => (blocked = !allowed));
}

/** The player wants reminders, and the phone lets them through. */
export const callsBack = ({ save }: Story): boolean => save.calls === true && !blocked;

/** False when the phone does not allow it. */
export async function allowCalls(story: Story): Promise<boolean> {
  story.save.calls = await allowReminders();
  blocked = !story.save.calls;
  callBack(story);
  return story.save.calls;
}

export async function tryCall(story: Story): Promise<void> {
  if (!(await allowCalls(story))) return;
  const [title, text] = tx.calls.about.food[0]!(story.save.name);
  trial = { at: Date.now() + 10_000, title, text, about: 'food' };
  callBack(story);
}
