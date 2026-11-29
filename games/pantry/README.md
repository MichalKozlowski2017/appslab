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

**Dzień** (główna ścieżka, `src/sim/recipes.ts`, sceny `day`, `cookbook`, `list`): wybór „dla sąsiada” (sąsiedzi zmieniają się co dzień, każdy prosi o jedno danie) albo „dla siebie” (1–2 przepisy z książki kucharskiej). Lista zakupów powstaje z przepisów; wspólne składniki kupuje się raz. Potem sklep (tryb wycieczki w `hunt.ts`: produkt z listy kupujesz od razu po zwykłej cenie albo czekasz na promocję, czego zabraknie po 45 s, kupujesz przy kasie), paragon, pakowanie kupionych rzeczy (`levelFor`: najmniejsza torba, którą da się idealnie spakować) i ekran gotowego dania (`cooked`). Oszczędności trafiają do skarbonki. Minigra gotowania przyjdzie później.

**Spiżarnia** (tylko „dla siebie”, `src/sim/pantry.ts`, sceny `pantry`, `kitchen`, widok `pantry-view.ts`): przepisy liczą porcje, sklep sprzedaje opakowania, produkty się psują. Przed sklepem gracz ogląda spiżarnię, w sklepie jej nie widać (tylko „📞 Dom” na 2,5 s), w kuchni wychodzi, czego zabrakło (sklepik na rogu +30%) albo co kupił podwójnie. Zasady: `docs/cozy-shopping.md`, sekcja „Spiżarnia”.

**Ulepszenia domu** (`src/sim/upgrades.ts`, scena `home`): chlebak, lodówka, tablica, zamrażarka za pieniądze ze skarbonki. Bez lodówki nabiał i mięso psują się szybko. Zmarnowane jedzenie zabiera pieniądze ze skarbonki, sąsiedzi dają napiwek. Skrót: `?scene=home`.

**Wprowadzanie przez granie** (`src/sim/progress.ts`, flagi `seen` w zapisie): gra nie ma menu, startuje od ekranu dnia. Dzień 1: tylko Pani Halina, sklep bez zegara i promocji, rączka pokazuje, co stuknąć, a przy pierwszej torbie, jak przeciągać. Dzień 2: promocje (zapowiedź w sklepie). Dzień 3: książka kucharska od Haliny, „Dla siebie” i spiżarnia. Od dnia 4: Dom, gdy skarbonka wystarczy na pierwsze ulepszenie. Dzień 5: pierwsze „Godzina promocji! Przyspieszyć?” w trakcie zakupów (sklep czeka na odpowiedź). Zakupy zawsze zaczynają się w tempie „Spokojnie”. Ustawienia (⚙ na ekranie dnia): styl grafiki, „Zacznij od nowa”, źródło cen.

Ćwiczenia (w Domu), dwa rdzenie osobno:

- **Pakowanie torby** (`src/sim/bag-physics.ts` na planck.js, `src/scenes/pack.ts`): prawdziwa fizyka, bez kratki. Kruche produkty pękają po chwili pod ciężarem 3+. Każda torba jest rozwiązywalna w kratce (`autoPack`) i w fizyce (`src/sim/levels.ts`).
- **Godzina promocji** (`src/sim/hunt.ts`, `src/scenes/hunt.ts`, paragon w `receipt.ts`): 60 s, odnawiana lista, 4 tempa. Przyspieszenie tylko po „Dawaj!” albo z włączonym „Rozkręcaj się sam”. Strojenie: `node games/pantry/src/sim/bot.ts`.

Skróty do playtestów: `?scene=pack`, `?scene=tempo`, `?scene=hunt`, `?scene=home`; dzień ustawiasz zapisem w `localStorage` (`pantry.save.v1`, np. `{"day": 4}`).

## Ceny

- Wbudowane: `public/prices.json` (odświeżanie: `pnpm --filter @funfactory-game/pantry prices`). Ceny z GUS (DBW, zmienna 303, średnie ceny detaliczne, miesięcznie) dla 13 produktów, pozostałe to ceny z katalogu przeliczane indeksem cen żywności Eurostatu (HICP CP011).
- Na żywo: serwis `services/pantry-prices` na Vercelu, https://pantry-prices.vercel.app/api/prices (inny adres: `VITE_PRICES_URL` przy buildzie). Paczka jest liczona przy zapytaniu i trzymana w CDN przez dobę; przy awarii GUS CDN podaje ostatnią dobrą przez tydzień. Gra zapisuje ostatnią paczkę i działa offline. W playtestach (Playwright) zostaje paczka wbudowana.
- Licencja danych GUS: CC BY 4.0, podpis „GUS” (widać go w ustawieniach).
