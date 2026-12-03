import type { Reaction } from '../sim/story.ts';
import type { GiftId } from '../sim/things.ts';

/** Present tense everywhere: the name may be of any gender. */
export const pl = {
  feed: 'Nakarm kotka',
  play: 'Baw się wędką',
  basket: 'Koszyk na rzeczy',
  askName: 'Jak ma na imię Twój kotek?',
  names: ['Mruczek', 'Luna', 'Pączek', 'Figa'],
  nameLabel: 'Imię kotka',
  done: 'Gotowe',
  brings: (name: string, gift: GiftId) => `${name} przynosi ${{ sock: 'skarpetkę', duck: 'kaczuszkę', hat: 'czapeczkę', bell: 'dzwoneczek', key: 'czyjś klucz' }[gift]}`,
  choices: { cuddle: 'Głaszcz po głowie', play: 'Wyciągnij i rzuć', take: 'Schowaj do koszyka' } satisfies Record<Reaction, string>,
  firstGift: 'Od Ciebie zależy, jaki kotek z tego wyrośnie.',
  stolenBack: 'Prosto z koszyka!',
  remembers: {
    play: (name: string) => `Ostatnio była zabawa, więc ${name} rozrabia.`,
    cuddle: (name: string) => `Ostatnio było głaskanie, więc ${name} się przytula.`,
    take: (name: string) => `${name} wciąż liczy na zabawę.`,
  } satisfies Record<Reaction, (name: string) => string>,
  answered: {
    play: 'Ale zabawa!', cuddle: 'Ile czułości!', take: 'Schowane. Na jak długo?',
  } satisfies Record<Reaction, string>,
  tomorrow: (name: string) => `${name} to zapamięta. Jutro rano znów coś przyniesie.`,
  pranks: {
    push: ['Kubek w niebezpieczeństwie!', 'Dotknij kotka, żeby przestał.'],
    steal: ['Złodziejaszek!', 'Złap kotka, żeby oddał.'],
    topple: ['Bęc!', 'Stuknij w kubek, żeby go odstawić.'],
    stopped: ['Nic z tego!', ''],
    caught: ['Mam Cię!', ''],
    escaped: ['Łup zdobyty!', ''],
  } satisfies Record<string, [string, string]>,
  test: {
    open: 'Panel testowy', morning: 'Następny ranek', rascal: 'Łobuz', cuddler: 'Pieszczoch', reset: 'Zacznij od nowa', opened: 'Otwarcia gry',
  },
};
