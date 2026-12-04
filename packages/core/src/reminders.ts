/**
 * Reminders the phone shows while the game is closed. Nothing leaves the phone.
 * A module of its own (`@appslab/core/reminders`), so games without reminders do not need the plugin.
 * In the browser nothing is shown, and permission is always given.
 */
import { LocalNotifications } from '@capacitor/local-notifications';
import { isNative } from './platform.ts';

/** `about` comes back when the player taps it. */
export interface Reminder { at: number; title: string; text: string; about: string }

const MAX = 16;
/** The plugin makes this one by itself, with an English name. */
const CHANNEL = 'default';
let queue: Promise<boolean> = Promise.resolve(true);

/** The system asks only once. Later it answers for the player. */
export async function allowReminders(): Promise<boolean> {
  if (!isNative()) return true;
  try {
    return (await LocalNotifications.requestPermissions()).display === 'granted';
  } catch {
    return false;
  }
}

/** Replaces all reminders and clears the ones already shown. `channel` is their name in the settings of Android. False when the phone does not allow any. */
export function setReminders(reminders: readonly Reminder[], channel: string): Promise<boolean> {
  if (!isNative()) return Promise.resolve(true);
  return (queue = queue.then(() => replace(reminders.slice(0, MAX), channel)).catch(() => false));
}

async function replace(reminders: readonly Reminder[], channel: string): Promise<boolean> {
  // Without it iOS would ask for permission by itself.
  const allowed = (await LocalNotifications.checkPermissions()).display === 'granted';
  if (allowed && reminders.length) {
    await LocalNotifications.createChannel({ id: CHANNEL, name: channel, description: '', importance: 3 }).catch(() => undefined);
    // The same id replaces the old one, so a game killed halfway still has its reminders. Not to the minute: exact alarms need another permission.
    await LocalNotifications.schedule({
      notifications: reminders.map(({ at, title, text, about }, i) => ({
        id: i + 1, title, body: text, channelId: CHANNEL, isExactNotification: false, schedule: { at: new Date(at), allowWhileIdle: true }, extra: { about },
      })),
    });
  }
  const from = allowed ? reminders.length : 0;
  await LocalNotifications.cancel({ notifications: Array.from({ length: MAX - from }, (_, i) => ({ id: from + i + 1 })) });
  if (allowed) await LocalNotifications.removeAllDeliveredNotifications();
  return allowed;
}

/** The player tapped a reminder, also when that started the game. */
export function onReminder(open: (about: string) => void): void {
  if (!isNative()) return;
  void LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
    if (actionId === 'tap') open(String((notification.extra as { about?: string } | undefined)?.about ?? ''));
  });
}
