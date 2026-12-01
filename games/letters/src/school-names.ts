import { tr } from './sim/i18n.ts';
import { TOP_LEVEL } from './sim/school.ts';

/** On-screen name of a School level (class 1-8, final exam, university year 1-3, professor), from locales. */
export function levelName(level: number): string {
  if (level <= 8) return tr('schoolClass', { n: level });
  if (level === 9) return tr('schoolExam');
  if (level < TOP_LEVEL) return tr('schoolUni', { n: level - 9 });
  return tr('schoolProf');
}
