# Pełna Spiżarnia

Gra Funfactory. Kod gry jest w `src/`, a wspólne rzeczy w `packages/`.

```sh
pnpm --filter @funfactory-game/pantry dev   # przeglądarka
pnpm shot games/pantry                       # zrzuty z telefonu (Playwright)
pnpm --filter @funfactory-game/pantry ios    # Xcode
pnpm --filter @funfactory-game/pantry android
```

Koncepcja: `docs/cozy-shopping.md`. Nazwa i slug są robocze.

## Prototyp (2026-11-28)

Dwa rdzenie do sprawdzenia przed grafiką:

- **Pakowanie torby** (`src/sim/packing.ts`, `src/scenes/pack.ts`): przedmioty spadają w torbie, kruche zgniatają się pod ciężarem 3+. Każda torba jest rozwiązywalna (sprawdza ją `autoPack`).
- **Godzina promocji** (`src/sim/hunt.ts`, `src/scenes/hunt.ts`, paragon w `receipt.ts`): 60 s, odnawiana lista, 4 tempa. Przyspieszenie tylko po „Dawaj!” albo z włączonym „Rozkręcaj się sam”. Strojenie: `node games/pantry/src/sim/bot.ts`.

Skróty do playtestów: `?scene=pack`, `?scene=tempo`, `?scene=hunt`.

## Ceny

- Wbudowane: `public/prices.json` (odświeżanie: `pnpm --filter @funfactory-game/pantry prices`). Ceny z GUS (DBW, zmienna 303, średnie ceny detaliczne, miesięcznie) dla 13 produktów, pozostałe to ceny z katalogu przeliczane indeksem cen żywności Eurostatu (HICP CP011).
- Na żywo: serwis `services/pantry-prices` na Vercelu, https://pantry-prices.vercel.app/api/prices (inny adres: `VITE_PRICES_URL` przy buildzie). Paczka jest liczona przy zapytaniu i trzymana w CDN przez dobę; przy awarii GUS CDN podaje ostatnią dobrą przez tydzień. Gra zapisuje ostatnią paczkę i działa offline. W playtestach (Playwright) zostaje paczka wbudowana.
- Licencja danych GUS: CC BY 4.0, podpis „GUS” (widać go w menu).
