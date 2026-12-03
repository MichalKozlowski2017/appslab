# Dziennik retrospektyw

Każde retro (skill `retro`) dopisuje wiersz. Następne retro zaczyna zakres od commita z ostatniego wiersza. Kolumna przecieków i powtórek to miara postępu zespołu: przy podobnej ilości pracy powinna maleć.

| Data | Gra | Etap | Commit | Lekcje: dodane / zmienione / usunięte | Przecieki / powtórki | Nowe automaty |
|---|---|---|---|---|---|---|
| 2026-11-30 | wszystkie | spis początkowy z Gluta, Ostatniej Bramy, Bystrzakowa i Pełnej Spiżarni | `0150922` | 8 plików / 0 / 0 | nie liczono | 0 |
| 2026-12-01 | letters (+ koncepcje nowej gry) | koncepcja, prototyp, noc, wersja na telefon, styl rysunkowy | `480c4a0` | 26 / 6 / 0 | 4 przecieki / 2 powtórki | reguła `share-photos-key`, kit2d `AutoTick` z testem, listy kontrolne `playtester` i `code-reviewer` |
| 2026-12-01 | letters | punktacja, drabinka dnia, lista, Szkoła z duchem, dopasowanie słów | `18a34d4` | 15 / 8 / 0 | 2 przecieki / 3 powtórki | test złoty `golden-typing.test.ts` (literówki i szybkie pisanie z `must-know.json`; znalazł 3 błędy dopasowania: literówki poprawione, 2 przypięte jako znane po regresjach w recenzji) |
| 2026-12-02 | letters (+ kit2d, core) | otwarta kartka, kategorie specjalne, noc 2026-12-01 (atrakcje, reklamy, sklepy, iPad) | `2d53cff` | 13 / 10 / 0 (release.md: 6 lekcji scalonych, procedura przeniesiona do docs/release.md) | 0 przecieków / 5 powtórek (owner-25 ×2, code-21, code-22, playtest-13) | reguła `game-min-height` + `minHeight` w kit2d i szablonie, testy `data-guards.test.ts` (aliasy, kategorie w serwisie), `pnpm shot` z `\n`, listy `code-reviewer` i `playtester`, commit w `night-shift` za kodem wyjścia |
| 2026-12-02 | bystrzakowo | recenzja Apple (automat 1.3 Kids) i premiera iOS | `1076e20` | 1 / 2 / 0 (release-13, release-16; owner-30 nowa) | 0 przecieków / 0 powtórek | brak; procedura wydania przez API w `docs/release.md` |
