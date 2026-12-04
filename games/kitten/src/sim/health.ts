/**
 * Illnesses of the kitten. Nearly every one comes from care that went wrong and shows a sign before it breaks out.
 * One at a time, never deadly, and the medicine is only a game: nothing here is advice for a real cat.
 */
export const ILLNESSES = ['poison', 'bellyache', 'fleas', 'ringworm', 'hairball', 'cold', 'ears', 'eyes', 'thorn', 'tooth'] as const;
export type IllnessId = (typeof ILLNESSES)[number];

/** What the player can give. Things without a price are always at hand. */
export type Remedy = 'charcoal' | 'massage' | 'shampoo' | 'ointment' | 'paste' | 'drops' | 'swabs' | 'eyewash' | 'tweezers' | 'toothbrush' | General | 'vitamins';
/** Works on every illness. Each one has its own clock and goes with any other medicine. */
export type General = 'warmth' | 'syrup';

interface Course { cures: IllnessId | 'all' | 'none'; doses: number; hours: number; price: number }

export const REMEDIES: Record<Remedy, Course> = {
  charcoal: { cures: 'poison', doses: 2, hours: 3, price: 4 },
  massage: { cures: 'bellyache', doses: 2, hours: 1, price: 0 },
  shampoo: { cures: 'fleas', doses: 2, hours: 5, price: 5 },
  ointment: { cures: 'ringworm', doses: 3, hours: 7, price: 5 },
  paste: { cures: 'hairball', doses: 2, hours: 3, price: 3 },
  drops: { cures: 'cold', doses: 2, hours: 4, price: 4 },
  swabs: { cures: 'ears', doses: 2, hours: 5, price: 4 },
  eyewash: { cures: 'eyes', doses: 2, hours: 3, price: 3 },
  /** Out, and that was it. */
  tweezers: { cures: 'thorn', doses: 1, hours: 1, price: 2 },
  toothbrush: { cures: 'tooth', doses: 3, hours: 4, price: 5 },
  /** The home remedy: slow. */
  warmth: { cures: 'all', doses: 5, hours: 2, price: 0 },
  /** Quick and dear. */
  syrup: { cures: 'all', doses: 3, hours: 3, price: 6 },
  /** For a kitten that is well, and wants to stay so. */
  vitamins: { cures: 'none', doses: 1, hours: 0, price: 5 },
};

export interface Ailing {
  id: IllnessId;
  /** Hours since it broke out. */
  hours: number;
  /** Towards recovery, 0..1. */
  progress: number;
  /** Time of the last dose of the right medicine, ms. */
  dosed: number;
  /** Time of the last warm blanket, and of the last spoon of syrup. */
  warmed?: number;
  soothed?: number;
  /** Medicines that were wrong. Each one costs time only once. */
  wrong?: Remedy[];
}

/** Above this the kitten already shows a sign. */
export const SIGN = 0.55;
/** An untreated kitten goes to the vet after this long. */
const VET_HOURS = 120;
/** Love helps, but alone it is slower than the way to the vet. */
const NATURAL_HOURS = 190;
/** After an illness nothing else breaks out for this long: whatever the care is like, most days are healthy ones. */
export const HARDY_HOURS = 72;
/** Vitamins can be given again when this little of it is left. */
export const FADING_HOURS = 24;

type Risks = Partial<Record<IllnessId, number>>;

export function sicken(risk: Risks, id: IllnessId, amount: number): void {
  risk[id] = Math.min(1.2, (risk[id] ?? 0) + amount);
}

/** Early sign of what may break out, if any. */
export function sign(risk: Risks): IllnessId | null {
  const worst = ILLNESSES.reduce((a, b) => ((risk[b] ?? 0) > (risk[a] ?? 0) ? b : a));
  return (risk[worst] ?? 0) >= SIGN ? worst : null;
}

/** Time passes for the healthy and the ill. True when it has to go to the vet. */
export function suffer(patient: { risk: Risks; ill: Ailing | null; love: number; hardy?: number; bouts?: number }, hours: number): boolean {
  const { risk, ill } = patient;
  for (const id of ILLNESSES) if (risk[id]) risk[id] = Math.max(0, risk[id] - hours / 90);
  if (!ill) {
    patient.hardy = Math.max(0, (patient.hardy ?? 0) - hours);
    if (patient.hardy > 0) return false;
    const id = ILLNESSES.find((i) => (risk[i] ?? 0) >= 1);
    if (id) {
      patient.ill = { id, hours: 0, progress: 0, dosed: 0 };
      patient.bouts = (patient.bouts ?? 0) + 1;
      // One at a time, and a break after it.
      for (const other of ILLNESSES) risk[other] = other === id ? 0 : Math.min(risk[other] ?? 0, 0.4);
    }
    return false;
  }
  ill.hours += hours;
  patient.hardy = HARDY_HOURS;
  if (patient.love > 0.3) ill.progress += hours / NATURAL_HOURS;
  if (ill.progress >= 1) patient.ill = null;
  return ill.progress < 1 && ill.hours > VET_HOURS;
}

/** The medicine that helps. */
export const cureOf = (ill: Ailing): Remedy => (Object.keys(REMEDIES) as Remedy[]).find((r) => REMEDIES[r].cures === ill.id)!;

const CLOCKS = { warmth: 'warmed', syrup: 'soothed' } as const;
export const isGeneral = (remedy: Remedy): remedy is General => remedy in CLOCKS;

/** When the next dose can be given, ms. */
export const dueAt = (ill: Ailing, remedy: Remedy): number => (isGeneral(remedy) ? (ill[CLOCKS[remedy]] ?? 0) : ill.dosed) + REMEDIES[remedy].hours * 3_600_000;

/** How many more doses it takes. */
export const dosesLeft = (ill: Ailing, remedy: Remedy): number => Math.max(1, Math.ceil((1 - ill.progress) * REMEDIES[remedy].doses - 0.01));

export function treat(ill: Ailing, remedy: Remedy, now: number): 'cured' | 'better' | 'wrong' | 'too-soon' {
  const course = REMEDIES[remedy];
  if (!isGeneral(remedy) && course.cures !== ill.id) return 'wrong';
  if (now < dueAt(ill, remedy)) return 'too-soon';
  if (isGeneral(remedy)) ill[CLOCKS[remedy]] = now;
  else ill.dosed = now;
  ill.progress += 1 / course.doses;
  return ill.progress >= 0.999 ? 'cured' : 'better';
}
