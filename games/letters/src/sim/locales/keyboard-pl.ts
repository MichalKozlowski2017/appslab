/** Polish keyboard layout and the letters the drum may draw. */
export const KEY_ROWS: readonly (readonly string[])[] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', 'BACK'],
  ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'],
  ['-', 'SPACE', 'DONE'],
];

/** Drum letters (Ą, Ę, Ń, Y, Q, V, X never start a round). Playable ones are filtered by the dictionaries. */
export const DRUM_ALPHABET: readonly string[] = 'A B C D E F G H I J K L Ł M N O P R S Ś T U W Z Ż'.split(' ');
