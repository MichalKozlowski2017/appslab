import { COAT_IDS, type CoatId } from './kitten/coats.ts';
import { tx } from './locales/index.ts';
import { ILLNESSES } from './sim/health.ts';
import type { Save } from './sim/story.ts';

export interface TestActions { morning(): void; hours(count: number): void; wild(value: number): void; mess(): void; call(): void; reset(): void }

/** Only in test builds (VITE_TEST=1 or ?test): the next morning now, a chosen character, and when the game was opened. */
export function addTestPanel(save: Save, actions: TestActions): void {
  const t = tx.test;
  const panel = document.createElement('details');
  panel.className = 'test';
  const summary = document.createElement('summary');
  summary.ariaLabel = t.open;
  summary.textContent = '⋯';
  panel.append(summary);
  const button = (label: string, action: () => void) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    el.addEventListener('click', () => {
      panel.open = false;
      action();
    });
    panel.append(el);
  };
  button(t.morning, actions.morning);
  button(t.hours, () => actions.hours(6));
  button(t.sick, () => {
    const id = ILLNESSES[(ILLNESSES.indexOf(save.life!.ill?.id ?? 'cold') + 1) % ILLNESSES.length]!;
    save.life!.ill = { id, hours: 0, progress: 0, dosed: 0 };
  });
  button(t.fat, () => (save.life!.weight = save.life!.weight > 1 ? -2 : 2));
  button(t.rich, () => (save.life!.buttons += 20));
  button(t.rascal, () => actions.wild(0.5));
  button(t.cuddler, () => actions.wild(-0.5));
  button(t.fur, () => {
    const { decor } = save.life!;
    decor.fur = COAT_IDS[(COAT_IDS.indexOf((decor.fur ?? 'ginger') as CoatId) + 1) % COAT_IDS.length]!;
  });
  button(t.mess, actions.mess);
  button(t.call, actions.call);
  button(t.reset, actions.reset);
  const log = document.createElement('p');
  panel.append(log);
  panel.addEventListener('toggle', () => {
    const times = save.opened.slice(-8).reverse().map((iso) => new Date(iso).toLocaleString(tx.language, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }));
    log.textContent = `${t.opened}: ${times.join(' · ')}`;
  });
  document.body.append(panel);
}
