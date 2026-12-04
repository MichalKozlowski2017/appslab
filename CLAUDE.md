# AppsLab: zasady pracy

Monorepo do tworzenia mobilnych gier 2D i 3D (iOS + Android). Claude projektuje, koduje i weryfikuje gry sam. Właściciel decyduje, co budujemy.

## Stack

- TypeScript + Vite, pnpm workspaces, Node ≥ 22.18 (skrypty `.ts` uruchamiane bezpośrednio przez `node`)
- Renderowanie 2D: PixiJS v8 (WebGL)
- Renderowanie 3D: Three.js (wzór: `games/kitten`, opis w `docs/kotek.md`)
- Natywnie: Capacitor 8 (iOS w Xcode, Android w Android Studio / Gradle)
- Testy: Vitest (logika), Playwright (zrzuty i gesty w emulowanym telefonie)
- Grafika: SVG z kodu (`@appslab/art`), paczki CC0, ComfyUI z Flux 2 na Legionie (skill `comfyui`, w repo: `pnpm comfy`)

## Układ

```
packages/core     logika niezależna od renderera: Loop, Tweens, Spring, Rng, Emitter, Timers, SaveStore, haptics, Sound
packages/art      kolory (OKLab), palety, builder SVG, szum. Bez zależności od Pixi
packages/kit2d    Pixi: Game (skalowanie, safe area), Scene/SceneManager, juice, Particles, Button, gestures, svgTexture
lab/              stanowisko testowe zestawu (nie gra). Tu sprawdzamy nowe elementy kit2d
templates/game/   szablon dla `pnpm new-game`
games/<slug>/     gry. Każda to aplikacja Vite + Capacitor
tools/            playtest (shot.ts), new-game, guard (zasady sprawdzane maszynowo), lessons (skrzynka i liczniki lekcji)
```

## Zasady

1. **Nie twórz gier bez ustaleń z właścicielem.** Koncepcję gry planujemy osobno przed kodowaniem.
2. **Kod gry trzymaj w `games/<slug>/`.** Do `packages/` przenoś tylko rzeczy, których potrzebują co najmniej dwie gry albo które są ewidentnie ogólne. Pakiety nie mogą importować z gier ani z lab.
3. **Projektuj w jednostkach gry:** szerokość 720, wysokość zmienna (`game.view.height`). UI przyklejaj do krawędzi z uwzględnieniem `view.safe`. Pola dotyku mają minimum 88 jednostek.
4. **Animacje w scenie robią `this.tweens` i `this.timers`**, nie `setTimeout`. Wtedy działają pauza, slow-motion i sprzątanie przy zmianie sceny. W `enter()` nie czekaj na `tween.done`.
5. **Losowość tylko przez `game.rng`** (seed z `?seed=`), żeby playtesty były powtarzalne.
6. **Każda scena woła `this.game.markReady()`**, gdy jest gotowa do zrzutu.
7. **Zapis gry przez `SaveStore`**, haptyka przez `haptics`. Nie wołaj Capacitora bezpośrednio w grach.
8. **Tylko składnia „wymazywalna” TypeScriptu** (`erasableSyntaxOnly`): bez `enum` i bez właściwości w parametrach konstruktora. Dzięki temu logikę gier (symulacje, boty do strojenia) da się uruchomić wprost przez `node plik.ts`.
9. **Logikę gry trzymaj w czystym TS bez Pixi** (`games/<slug>/src/sim/`): testy Vitest, a do strojenia trudności bot grający w symulację (wzór: `games/glut/src/sim/bot.ts`).

## Pętla weryfikacji (obowiązkowa)

Po każdej zmianie wizualnej albo w rozgrywce:

```sh
pnpm check                                   # typecheck wszystkiego + strażnik zasad (pnpm guard) + testy jednostkowe
pnpm shot <lab|games/slug> --steps "..."     # zrzuty do .shots/<nazwa>/, potem obejrzyj je (Read)
pnpm shot games/slug --browser webkit        # silnik Safari: łapie błędy specyficzne dla iOS
```

Opcje: `--gpu` (płynnie, do nagrań), `--size 440x956@3` (dokładny rozmiar ekranu, np. zrzuty do sklepu 1320×2868). Kroki dodatkowe: `eval:<js>`, `rec:start` / `rec:save:<nazwa>` (nagranie mp4). Kroki: `wait:<ms>`, `shot:<nazwa>`, `tap:x:y`, `drag:x1:y1:x2:y2`, `swipe:x1:y1:x2:y2`, `hold:x1:y1:x2:y2` + `release` (współrzędne w jednostkach gry). `--query diag` dokleja parametry do URL. Jeśli shot kończy się kodem 1, to na stronie był błąd JS albo scena nie zgłosiła gotowości. Nie zgłaszaj, że coś działa, dopóki nie obejrzysz zrzutu. Pamiętaj, że gest startujący w polu przycisku trafia do przycisku.

**Emulacja nie zastępuje telefonu.** Playwright i symulator iOS nie odtwarzają wszystkich błędów prawdziwego iPhone'a. Przykład: wgranie dużego canvasa do WebGL dawało na urządzeniu przezroczystą teksturę. Dlatego:
- tekstur nie twórz przez `Texture.from(canvas)`; rysuj na canvasie i przekazuj piksele przez `pixelsToTexture` (ImageBitmap); `svgTexture` robi to sam,
- gdy coś nie wygląda dobrze tylko na telefonie, poproś o `?diag` (tryb diagnostyczny gry) i zrzut ekranu, zamiast zgadywać.

Natywnie:

```sh
pnpm --filter @appslab-game/<slug> ios       # build + sync + otwiera Xcode
IOS_DEVICE="<nazwa|UDID>" pnpm --filter @appslab-game/<slug> ios:device   # build + instalacja na podłączonym iPhonie (bez Xcode)
pnpm --filter @appslab-game/<slug> apk       # debug APK (Gradle z JDK 21 z Android Studio)
xcodebuild -project games/<slug>/ios/App/App.xcodeproj -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build
```

Wydanie do sklepów (podpisany AAB, archiwum iOS, grafiki, teksty, kroki dla właściciela): `docs/release.md`. `pnpm --filter @appslab-game/<slug> aab` buduje podpisany pakiet dla Google Play (klucz uploadu poza repo, w `~/.appslab-keys/`).

Capacitor 8 wymaga JDK 21. Systemowa Java to 17, więc buildy Gradle z CLI muszą mieć `JAVA_HOME` ustawione na JBR z Android Studio (skrypt `apk` robi to sam).

## Agenci

Definicje w `.claude/agents/`. Projektowanie z właścicielem i główne kodowanie zostają w rozmowie głównej. Agentom zlecaj:

| Agent | Kiedy |
|---|---|
| `concept-designer` | Nowa gra: pomysły (kilka instancji naraz, każda z innym nastawieniem: mechanika, klimat, luka na rynku), potem krytyka wybranej koncepcji świeżą instancją |
| `playtester` | Po zmianie wizualnej albo w rozgrywce, gdy potrzebna jest ocena oczami gracza, i przed wydaniem |
| `artist` | Paczka grafik albo propozycje stylu z Fluxa, grafiki do sklepu |
| `code-reviewer` | Po większej zmianie, przed commitem i przed wydaniem |
| `sound-designer` | Lektor (skill `tts`) z kontrolą nagrań, casting głosu, efekty CC0 |
| `balancer` | Gra ma logikę w `sim/`: strojenie trudności i ekonomii botem |
| `publisher` | Buildy testowe, kontrola zgodności przed recenzją, stan w sklepach |

**Sklepy i przeglądarka.** Sprawy w App Store Connect i Google Play załatwiaj najpierw przez API (skill `app-stores`). Tam, gdzie API nie sięga, klikanie w konsolach sklepów przez Claude in Chrome zlecaj agentowi `publisher` (działa na Sonnecie), nie rób go w rozmowie głównej.

W zleceniu podaj: grę (`games/<slug>`), co się zmieniło, co ma wrócić w raporcie. Agent nie zna rozmowy. Raport agenta sprawdź, zanim przekażesz go właścicielowi: obejrzyj wskazane zrzuty i pliki.

**Skille fabryki: `.claude/skills/`.** `playtest` (zrzuty, sesja `drive.ts`, granie w roli gracza) i `store-graphics` (karty, grafiki sklepowe, podgląd kadrów). Agenci mają swoje skille przypięte polem `skills:` i dostają je na starcie. Powtarzalną procedurę z własnymi skryptami zapisuj jako skill, wnioski z gier jako lekcję.

**Nocna zmiana: skill `night-shift`.** Sesja główna pracuje jako teamleader bez właściciela: `/night-shift plan games/<slug>` układa zlecenie (`docs/night/<data>-<slug>/order.md`), `/night-shift games/<slug>` je wykonuje i zostawia `report.md`. Każde zadanie przechodzi `pnpm check`, playtestera i recenzję kodu. Commity tylko na gałęzi `night/<data>`, bez pusha, bez sklepów; decyzje należące do właściciela wracają jako pytania i warianty.

**Doświadczenia: `docs/lessons/`.** Wnioski z dotychczasowych gier, po jednym pliku na rolę, plus `owner.md` (gust i stałe decyzje właściciela). Lekcje mają numery (`code-07`). Każdy agent czyta swój plik na starcie i kończy raport sekcjami „Użyte lekcje” i „Propozycje lekcji”. Zasady: `docs/lessons/README.md`. W rozmowie głównej przed projektowaniem nowej gry przeczytaj `owner.md`, `concept.md` i `code.md`.

**Zapisuj od razu, nie na koniec.** To, co może stać się lekcją, trafia do skrzynki `docs/lessons/inbox.md` w chwili, gdy się pojawia, bo rozmowa się kończy, a plik zostaje:

```sh
pnpm lessons add --type owner  --role owner --game <slug> "..."      # właściciel coś ocenił, odrzucił albo zdecydował
pnpm lessons add --type escape --role <rola> --game <slug> "..."     # przeciek
pnpm lessons repeat <numer> --game <slug> "..."                      # powtórka
pnpm lessons status                                                  # co czeka na retro
```

- **Przeciek:** właściciel, gracz albo sklep znalazł błąd, który przeszedł przez bramkę (playtester, recenzja kodu, `pnpm check`). Zanim go naprawisz, zapisz: co wyszło, która bramka dała zielone światło i dlaczego tego nie złapała. `--role` to rola, która powinna była to złapać.
- **Powtórka:** błąd, przed którym ostrzega istniejąca lekcja. Zapisz ją z numerem lekcji, także gdy agent zgłosi ją w raporcie.
- Agenci zapisują swoje propozycje sami. Po raporcie agenta bez powłoki (`concept-designer`) zapisz je za niego, razem z użytymi lekcjami (`pnpm lessons used`).

Po zamknięciu etapu gry (koncepcja, prototyp, wersja testowa, wydanie), po przyjętej nocnej zmianie i wtedy, gdy w skrzynce leży przeciek albo powtórka, zaproponuj retro (skill `retro`). Retro sprawdza wpisy, przenosi je do lekcji, skilli, agentów albo strażnika i opróżnia skrzynkę.

**Strażnik zasad: `pnpm guard`** (część `pnpm check`, reguły w `tools/guard/guard.ts`). Sprawdza to, co widać w tekście kodu: `Math.random`, `setTimeout` w scenach, `Texture.from`, importy Capacitora w grach, scenę bez `markReady`, polski w kodzie, importy z gier w pakietach. Stare naruszenia są w `tools/guard/baseline.json` i mogą tylko maleć: nie podnoś ich dla nowego kodu. Zasada albo lekcja, którą maszyna umie sprawdzić, ma trafić tutaj, a nie zostać tekstem.

## Grafika

Kolejność wyboru:

1. **SVG z kodu**: postaci składane z części (ciało, oczy, kończyny jako osobne sprite'y), animowane w kodzie. Wzorzec: `lab/src/blob-character.ts`. Tekstury renderuj przez `svgTexture(markup, game.pixelRatio)`.
2. **Proceduralnie**: tła i tekstury z `Noise2D`, cząsteczki, Graphics.
3. **Paczki CC0** (Kenney, Quaternius, KayKit itp.): tylko CC0 albo licencje wprost pozwalające na użycie komercyjne. Każde źródło wpisz do `games/<slug>/CREDITS.md`.
4. **ComfyUI / Flux 2** (`pnpm comfy gen`, workflow `flux2`, `flux2-sprite`, `flux2-klein`): sprite'y z przezroczystym tłem, tła, ilustracje, ikony, grafiki do sklepu. Po sesji `pnpm comfy free`. Surowe wyniki trafiają do `assets-raw/` (ignorowane). Wybrane pliki kopiuj do `games/<slug>/public/` razem z plikiem `.json` z promptem i seedem.

Jedna gra ma jedną paletę (`palettes` albo własna w tym samym formacie). Grafika z każdego źródła ma się do niej stosować.

## Juice: minimum dla każdej interakcji

Reakcja wizualna (squash/pop/pulse), dźwięk, haptyka, a przy mocnych zdarzeniach cząsteczki i trzęsienie (`Shaker`) albo `game.hitstop()`. Gra bez tego wydaje się martwa.

## Język

Zero polskiego w kodzie: identyfikatory, wartości w danych (id obiektów, zabaw, kluczy zapisu), nazwy plików (także grafik i nagrań) i komentarze po angielsku. Teksty na ekranie trzymaj w słownikach (`locales/pl.ts` itd., klucze po angielsku), nie w kodzie. Dokumentacja (`docs/`) zostaje po polsku.

Wyjątek na razie: Glut (wersja w recenzji sklepu) i pakiety, z których korzysta. Nowy kod pisz już po angielsku.
