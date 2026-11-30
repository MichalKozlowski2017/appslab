import type { Scene } from '@appslab/kit2d';
import { runToResume } from './sim/run.ts';
import { basketReceipt } from './sim/shop.ts';
import { save } from './state.ts';

/** The screen to reopen today's errand on after a restart, or null to start on the day screen. */
export async function resumeScene(): Promise<Scene | null> {
  const run = runToResume(save.run, save.day);
  if (!run) return null;
  const { trip } = run;
  switch (run.stage) {
    case 'list':
      if (trip.kind === 'self') return new (await import('./scenes/pantry.ts')).PantryScene(trip);
      return new (await import('./scenes/list.ts')).ListScene(trip);
    case 'shop':
      return new (await import('./scenes/shop.ts')).ShopScene(trip);
    case 'pack':
      return new (await import('./scenes/receipt.ts')).ReceiptScene(basketReceipt(run.basket, run.promos ?? []), trip);
  }
}
