# Na Literę

Gra AppsLab. Kod gry jest w `src/`, a wspólne rzeczy w `packages/`.

```sh
pnpm --filter @appslab-game/letters dev   # przeglądarka
pnpm shot games/letters                       # zrzuty z telefonu (Playwright)
pnpm --filter @appslab-game/letters ios    # Xcode
pnpm --filter @appslab-game/letters android
```

Koncepcja: `docs/na-litere.md`.

## Stan: prototyp, etap 1 (2026-11-30)

Pytanie etapu: czy pisanie na własnej klawiaturze z automatycznym stemplem jest przyjemne przez 10 rund z rzędu.

- Logika rundy w `src/sim/` (bez Pixi, testy w `round.test.ts`):
  - `dictionary.ts`: dopasowanie bez ogonków, ale z dokładną literą rundy; pułapka przedrostka (`hasLonger`); szacowana rzadkość 0–5;
  - `round.ts`: maszyna stanów rundy; po stemplu po pauzie dalsze pisanie wraca do tej rubryki; rubryka zostawiona z poprawnym słowem odzyskuje stempel; na koniec czasu liczą się słowa czekające na pauzę.
- Klawiatura (`src/keyboard.ts`): QWERTY, rząd polskich liter, myślnik, spacja, „gotowe”. Śledzi każdy palec osobno, przy szybkim pisaniu zalicza poprzedni klawisz w chwili dotknięcia następnego, a dotyk trafia w najbliższy klawisz. Podgląd litery nad kciukiem, przytrzymanie Backspace kasuje dalej.
- Słowniki: `pnpm --filter @appslab-game/letters dict` buduje `public/dict/*.json`:
  - państwa (ok. 250): Wikidata, a do tego terytoria, części Wielkiej Brytanii i dawne państwa z `data/fixes.json`;
  - miasta (ok. 33 tys.): polskie miasta z Wikidaty, miasta świata od 15 tys. mieszkańców z GeoNames (polskie nazwy z Wikidaty, łączone po identyfikatorze GeoNames) i wszystkie warianty pisowni z GeoNames, które zaczynają się na tę samą literę („Marakesz”, „Marrakech”);
  - imiona z PESEL;
  - owoce i warzywa z listy w `data/fruit-veg.json`, a liczba mnoga jest przyjmowana automatycznie.

  Surowe pobrania leżą w `assets-raw/letters/`, a zapytania do Wikidaty idą partiami z przerwami.
- Literówki: podwójne litery nie mają znaczenia („rr” = „r”). Słowo różniące się jedną literą od dokładnie jednej odpowiedzi dostaje stempel po pauzie albo po „gotowe”, ale nie w trakcie pisania.
- Kontrola: `data/must-know.json` zawiera odpowiedzi, które każdy wpisze. Jeśli któraś przestanie przechodzić, `pnpm check` nie przejdzie.
- Przełączniki: `?letter=K`, `?cats=city,name`, `?time=20`, `?diag` (liczniki: naciśnięcia, Backspace, ponowne otwarcia, przedwczesne stemple, „nie znam”, naciśnięcia na sekundę), `?keyhaptic=0`, `?seed=`.
- iPhone: `IOS_DEVICE="<UDID>" pnpm --filter @appslab-game/letters ios:device`.
