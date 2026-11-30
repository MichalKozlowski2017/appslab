# Pełna Spiżarnia

Gra AppsLab. Kod gry jest w `src/`, a wspólne rzeczy w `packages/`.

```sh
pnpm --filter @appslab-game/pantry dev   # przeglądarka
pnpm shot games/pantry                       # zrzuty z telefonu (Playwright)
pnpm --filter @appslab-game/pantry ios    # Xcode
pnpm --filter @appslab-game/pantry android
```

Koncepcja: `docs/cozy-shopping.md`. Nazwa i slug są robocze.

## Prototyp (2026-11-28)

**Dzień** (główna ścieżka, `src/sim/recipes.ts`, sceny `day`, `cookbook`, `list`): wybór „dla sąsiada” (sąsiedzi zmieniają się co dzień, każdy prosi o jedno danie) albo „dla siebie” (1–2 przepisy z książki kucharskiej). Lista zakupów powstaje z przepisów; wspólne składniki kupuje się raz. Potem spokojny sklep (`src/scenes/shop.ts`, `src/sim/shop.ts`: bez zegara i promocji, lista z pamięci, koszyk, łagodna notka przed kasą), paragon, pakowanie kupionych rzeczy (`levelFor`: najmniejsza torba, którą da się idealnie spakować) i ekran gotowego dania (`cooked`). Oszczędności trafiają do skarbonki. Minigra gotowania przyjdzie później.

**Spiżarnia** (tylko „dla siebie”, `src/sim/pantry.ts`, sceny `pantry`, `kitchen`, widok `pantry-view.ts`): przepisy liczą porcje, sklep sprzedaje opakowania, produkty się psują. Przed sklepem gracz ogląda spiżarnię, w sklepie jej nie widać (tylko „📞 Dom” na 2,5 s), w kuchni wychodzi, czego zabrakło (sklepik na rogu po zwykłej cenie) albo co kupił podwójnie. Nic z tego nie zabiera pieniędzy ze skarbonki. Zasady: `docs/cozy-shopping.md`, sekcja „Spiżarnia”.

**Ulepszenia domu** (`src/sim/upgrades.ts`, scena `home`): chlebak, lodówka, tablica, zamrażarka za pieniądze ze skarbonki. Bez lodówki nabiał i mięso psują się szybko. Zmarnowane jedzenie liczy się tylko w statystyce, sąsiedzi dają napiwek. Skrót: `?scene=home`.

**Wprowadzanie przez granie** (`src/sim/progress.ts`, flagi `seen` w zapisie): gra nie ma menu, startuje od ekranu dnia. Dzień 1: tylko Pani Halina; w sklepie produkty z listy mają zielone metki, rączka pokazuje, co stuknąć, a podpowiedzi uczą przytrzymania i odkładania z koszyka; przy pierwszej torbie rączka pokazuje, jak przeciągać. Dzień 3: książka kucharska od Haliny, „Dla siebie” i spiżarnia. Od dnia 4: Dom, gdy skarbonka wystarczy na pierwsze ulepszenie. (Dzień 2 dostanie gazetkę w fazie 3.) Ustawienia (⚙ na ekranie dnia): stół dotyku, „Zacznij od nowa”, źródło cen.

Ćwiczenia (w Domu), dwa rdzenie osobno:

- **Pakowanie torby** (`src/sim/bag-physics.ts` na planck.js, `src/scenes/pack.ts`): prawdziwa fizyka, bez kratki. Kruche produkty pękają po chwili pod ciężarem 3+. Każda torba jest rozwiązywalna w kratce (`autoPack`) i w fizyce (`src/sim/levels.ts`).
- **Godzina promocji** (`src/sim/hunt.ts`, `src/scenes/hunt.ts`, paragon w `receipt.ts`): 60 s, odnawiana lista, 4 tempa. Przyspieszenie tylko po „Dawaj!” albo z włączonym „Rozkręcaj się sam”. Strojenie: `node games/pantry/src/sim/bot.ts`.

Skróty do playtestów: `?scene=pack`, `?scene=tempo`, `?scene=hunt`, `?scene=home`, `?scene=touch`; dzień ustawiasz zapisem w `localStorage` (`pantry.save.v1`, np. `{"day": 4}`).

## Redesign v2.0: faza 0 (2026-11-29)

Roadmapa redesignu (spokojna gra, zabawka dotykowa) jest w dokumencie „Pełna Spiżarnia: audyt i roadmapa redesignu v2.0”. Wszystkie rekomendacje przyjęte: zostaje tylko styl grafiki cartoon3d, godzina promocji zniknie z dnia (zostaje w Domu jako ćwiczenie), psucie bez kary pieniężnej, sklepik na rogu po zwykłej cenie.

Faza 0 (prototyp dotyku):

- `@appslab/core`: `TouchTracker` (stany gestu: tap, przytrzymanie, przeciągnięcie, anulowanie; jeden gest = jeden wynik), `SoundBank` (warianty nagrań, losowa wysokość, odstęp między powtórzeniami, głośność grup).
- `@appslab/kit2d`: `MATERIALS` (miękki, worek, sprężysty, twardy, płynny, kruchy), `Squishy` (reakcja obrazka na dotyk według materiału), `Touchable` (zdarzenia Pixi → `TouchTracker`), `motion` (ograniczony ruch; animacje z `juice` go respektują, gra włącza `motion.followSystem()`).
- Gra: `src/sim/materials.ts` (materiał każdego produktu), `src/sounds.ts` (nagrania z `public/audio`), scena **Stół** (`src/scenes/touch-table.ts`, ⚙ → „Stół: test dotyku”, skrót `?scene=touch`): sześć produktów, po jednym z każdego materiału, do stukania, ściskania i przestawiania, bez celu i punktów.
- Bramka A przeszła na iPhonie po wzmocnieniu reakcji.

Faza 1 (spokojny sklep):

- `src/sim/shop.ts`: półki (produkty z listy + sąsiednie z tych samych alejek, 12 miejsc), koszyk (stuknięcie = 1 opakowanie, odkładanie po jednym), sprawdzenie przed kasą (`missingOne`, `missingMany`, `shortSome`, `extraSome`), paragon po zwykłych cenach.
- `src/sim/run.ts` + `save.run` + `src/resume.ts`: dzisiejsze zadanie w zapisie (lista, sklep z tymi samymi półkami i koszykiem, paragon przed pakowaniem); kończy się w kuchni albo na ekranie dania, więc nic się nie dubluje.
- `src/scenes/shop.ts`: drewniane półki z metkami (nazwa, cena), produkty reagują materiałem, przytrzymanie nic nie kupuje, produkt leci do wiklinowego koszyka, „Lista” (bez kary) albo „📞 Dom” (dla siebie), „Do kasy” z notką: „Pokaż listę”, „Wracam do półek”, „Płacę tak”.
- Lista bez cen, przycisk „Mam w pamięci!”.
- Godzina promocji tylko jako ćwiczenie w Domu (`scenes/hunt.ts` bez trybu wycieczki); `sim/hunt.ts` ma jeszcze tryby wycieczki, do usunięcia razem z decyzją o minigrze po bramce C.
- Decyzje 2 i 3: psucie bez kary pieniężnej, sklepik na rogu po zwykłej cenie (i nie ze skarbonki).

## Spec v3.0: sklep Hidden Object, faza A (2026-11-29)

Plan: dokument „Pełna Spiżarnia v3.0: plan sklepu Hidden Object”. Styl zostaje cartoon3d.

- `src/sim/scene.ts`: tło bez towaru + powierzchnie (półki, skrzynki, kosz, listwa) + przesłony; generator z seedem rozkłada cele wśród rozpraszaczy (najpierw cele, naturalne rozmiary z kształtu opakowania, nierówne odstępy, czasem przechył) i sprawdza, że każdy cel jest widoczny i do trafienia palcem; koszyk = obiekty zabrane ze sceny, odkładanie wraca obiekt na miejsce; licznik „Znalezione n/m”.
- `src/sim/layouts.ts`: układ tła `bg/shopHo` (Legion, `assets-raw/pantry/ho1`, wariant 306), dzwonek i roślina reagują na dotyk. Podgląd układu: `?scene=shop&anchors`.
- `src/sim/difficulty.ts`: tabela poziomów (cele, rozpraszacze, podobieństwo, odstępy, widoczność) i krótsze listy sąsiadów na początku (`trimTrip`: „Resztę ma w domu”).
- `@appslab/kit2d` `alphaMask`: dotyk po przezroczystości obrazka (stuknięcie w przezroczysty róg trafia w produkt pod spodem).
- `src/scenes/shop.ts`: scena na cały ekran, dotyk szuka od przodu, tap = 1 opakowanie, przytrzymanie = zabawa, nazwa i cena nad koszykiem, kompaktowy dół (Lista, koszyk, Do kasy), samouczek z jedną rączką, `save.level` rośnie po każdych zakupach, `save.run` pamięta seed i zabrane obiekty.

Gęsta scena (uwagi właściciela 2026-11-30):

- Tło `bg/shopHo2` (Legion `assets-raw/pantry/ho2`, wariant 406, 1088×1904, ostre przy przybliżeniu): ściana regałów 2 × 7 półek, szczyt regału, 5 haków, lada ze skrzynką i wiklinowym koszem.
- Generator (`sim/scene.ts`): każda półka ma tylny rząd (mniejszy, ciemniejszy, wyziera między przednimi), skrzynki i kosze zasłaniają dolną część towaru, rekwizyty (`sim/decor.ts`, 19 grafik `ho2/*`) reagują na dotyk i nie są na sprzedaż, wiszące zioła/czosnek/rondelki na hakach, rozpraszacze w kilku egzemplarzach. ~60 obiektów w scenie; cel zawsze widoczny w co najmniej 35–55% (zależnie od poziomu).
- Przybliżanie: szczypanie dwoma palcami (do 2,6×) albo przycisk lupy (2×), przesuwanie jednym palcem po przybliżeniu; gest nawigacji nigdy nie kupuje.
- Promocje (`sim/promos.ts`): 3–6 produktów ze sklepu (nie tylko z listy), żółta naklejka „−25%” na opakowaniu i metka na krawędzi półki; po wybraniu „nazwa · stara → nowa cena”; rabat na paragonie, oszczędności do skarbonki. Oferty z gazetki: zielona naklejka i „z gazetki” (gdy powstanie gazetka).
- Produkty przekonwertowane w 512 px (ostre przy przybliżeniu).

## Ceny

- Wbudowane: `public/prices.json` (odświeżanie: `pnpm --filter @appslab-game/pantry prices`). Ceny z GUS (DBW, zmienna 303, średnie ceny detaliczne, miesięcznie) dla 13 produktów, pozostałe to ceny z katalogu przeliczane indeksem cen żywności Eurostatu (HICP CP011).
- Na żywo: serwis `services/pantry-prices` na Vercelu, https://pantry-prices.vercel.app/api/prices (inny adres: `VITE_PRICES_URL` przy buildzie). Paczka jest liczona przy zapytaniu i trzymana w CDN przez dobę; przy awarii GUS CDN podaje ostatnią dobrą przez tydzień. Gra zapisuje ostatnią paczkę i działa offline. W playtestach (Playwright) zostaje paczka wbudowana.
- Licencja danych GUS: CC BY 4.0, podpis „GUS” (widać go w ustawieniach).
