# Lekcje: kod i urządzenia

Zasady ogólne są w `CLAUDE.md`. Tu są pułapki, które już raz kosztowały czas.

## iOS

- `code-01` **Tekstury:** duży canvas wgrany do WebGL dawał na iPhonie przezroczystą teksturę. Tylko `pixelsToTexture` albo `svgTexture`. Pilnuje `pnpm guard` (reguła `texture-from`).
- `code-02` **Bezpieczny obszar** iOS podaje z opóźnieniem. kit2d ponawia odczyt; układ sceny nie może zakładać, że pierwsza wartość jest ostateczna.
- `code-03` **Dźwięk:** kontekst audio odbudowany po uśpieniu telefonu; pliki z `capacitor://` mają status 0; tryb cichy wymaga `navigator.audioSession.type = "playback"`.
- `code-04` **Gesty systemowe:** blokada Reachability i gestów przy krawędziach wymaga własnego kontrolera widoku (Glut: `GameViewController` podpięty w `SceneDelegate`, tam też rejestracja wtyczek natywnych).
- `code-05` **iPad:** zablokowana orientacja dawała czarne pasy na iPadOS 26; wspieraj wszystkie orientacje. Widok iPada w pionie to tylko 720×960 jednostek: w Na Literę ucięło to w jednej nocy kartę zasad, dziennik, menu i arkusz nad klawiaturą (trzy powtórki `owner-25`). Gra pionowa ustawia `minHeight` w `new Game({...})` (kit2d, Na Literę 1280): niski ekran dostaje szerszy widok zamiast ściśniętego (2026-12-01).
- `code-06` **Manifest prywatności** (`PrivacyInfo.xcprivacy`) jest wymagany także dla wtyczek Capacitora: Preferences (UserDefaults, CA92.1), Filesystem (znaczniki czasu plików, C617.1).
- `code-07` **Bundle ID** rejestruje automatycznie dopiero eksport z `ExportOptions.plist`; wcześniej zarejestruje go API (`release-08`).

## Dotyk

- `code-08` `pointercancel` musi kończyć gest tak samo jak `pointerup`, inaczej przeciąganie zostaje zablokowane. Robi to kit2d (`Game.start` zamienia go na `pointerup`), więc gry nie piszą własnej obsługi; przerwany dotyk liczy się jak puszczenie palca (klawiatura Na Literę wpisuje literę). Gdy przerwanie ma anulować akcję, potrzebna jest flaga w kit2d (Na Literę, 2026-11-30).
- `code-09` Gest zaczynający się w polu przycisku trafia do przycisku.
- `code-10` Pole dotyku liczone w punktach ekranu, nie w pikselach obrazka: ta sama grafika na telefonie i tablecie ma różny rozmiar pod palcem.

## Zapis i stan

- `code-11` Zapis przetrwa ponowną instalację z kablem. Każda zmiana kształtu zapisu potrzebuje migracji, a wersje testowe potrzebują przełącznika stanu (Bystrzakowo: `VITE_PREVIEW=full`).
- `code-12` Funkcje zależne od czasu (próba, wyzwanie dnia) muszą znosić cofnięcie zegara. Każda data w zapisie (dzień wolny serii, klucz tygodnia) po cofnięciu staje się datą z przyszłości: traktuj ją jako nieważną. Wznowienie odliczania zapisuje zużyty czas gry i bierze mniejszą z wartości, bo różnica `Date.now()` obcięta do zera daje po cofnięciu pełną minutę (Na Literę, 2026-12-01, powtórka złapana w recenzji).
- `code-21` **Zamrożone wejścia wyzwania dnia.** Litera dnia w Na Literę zależała od aktualnych słowników, więc poprawka słownika zmieniała literę danego dnia między wersjami gry. Seed z daty działa tylko na stałej liście (litery, kategorie) i z testem złotym konkretnych dat (`games/letters/src/sim/progress.test.ts`). Test złoty porównuje z zapisanymi wartościami, nie funkcję z nią samą: wywołanie `dailyLadder` dwa razy z tą samą datą przepuściłoby każdą zmianę (Na Literę, 2026-11-30 i 2026-12-01). Powtórzyło się przy zadaniach dnia (`dailyTasks`, pula z `Object.keys`): pula losowana z daty to jawna stała tablica, nowe pozycje na końcu (2026-12-01).
- `code-22` **Aplikacja żyje przez noc i w tle.** iOS trzyma ją w pamięci, więc ekran zależny od daty sprawdza zmianę dnia w `update()`. Pętla kit2d stoi na `visibilitychange`, a `performance.now()` stoi, gdy telefon śpi: czas w tle licz z różnicy `Date.now()` obciętej do zera. Co robi tryb jednorazowy w tle (liczy, kończy, pauzuje), ustal z właścicielem przed kodem. Przycisk na ekranie zbudowanym dla dnia X przekazuje ten dzień, nie bierze `today()` w chwili stuknięcia, a klucz dnia zdarzenia łap raz na starcie sesji: runda przez północ trafiała do złego dnia (Na Literę, 2026-12-01, powtórka złapana w recenzji).
- `code-13` Wznawianie przerwanej sesji projektuj od początku, nie po fakcie. Od retro 2026-12-01 to punkt listy kontrolnej `code-reviewer` (tryby jednorazowe).

## Wynik i nagrody

- `code-30` **Nagrody i efekty licz ze stanu, nie z drogi do niego.** Premia za tempo zależała od przyczyny końca rundy, więc komplet zakończony przyciskiem w 0,8 s łaski tracił do 59 pkt; szary stempel „było” za 50 pkt dostawał efekty złotego, bo scena brała poziom z rzadkości słowa. Zadanie „Zagraj literę dnia” liczone ze zdarzenia końca rundy nie zaliczało się po zabitej aplikacji, a runda wczorajszej litery skończona po północy zaliczała je dziś. Licz z tego, co gracz faktycznie ma w zapisie (`progress.days[dzień]`), zdarzenia przypisuj do dnia złapanego na starcie (`mode.day`), a każdą drogę końca (czas, komplet, przycisk, zabicie i rozliczenie w menu, północ) pokryj testem (Na Literę, 2026-12-01).
- `code-31` **Rywal w czasie rzeczywistym:** poddanie się gracza nie zatrzymuje rywala, a zabicie aplikacji w trakcie liczy się jako przegrana. W Szkole Na Literę „Zakończ” przy prowadzeniu wygrywało każdy pojedynek, dopóki recenzja tego nie złapała (`duelEndAt`, `settlePending`). Taką zasadę pokaż też na ekranie (`owner`, dogrywka ducha) (2026-12-01).

## Animacje

- `code-23` **`Tweens.killOf` rozwiązuje `done`**, więc `.done.then()` odpala się także po przerwaniu tweena: w Na Literę cofnięty stempel dawał pełny efekt (cząsteczki, dźwięk, wibracja). W takim callbacku sprawdzaj aktualny stan obiektu albo użyj `timers.after` (Na Literę, 2026-11-30).
- `code-32` **Pomocnik, który ponownie używa węzła** (wspólny baner), zabija wszystkie jego tweeny, także alfy, i anuluje własne timery (`timers.after` zwraca cancel): dwa banery w tej samej klatce w Na Literę i wygaszenie pierwszego zjadało drugi (2026-12-01).
- `code-33` **Stan pokazywany inny niż model** (dogrywka ducha, powtórka, podgląd) trzymaj w polu sceny, z którego czyta też `resize()`. Zegar dogrywki podawany parametrem wracał po przerysowaniu do czasu modelu (Na Literę, 2026-12-01).
- `code-36` **Stan „w trakcie znikania” trzymaj w polu sceny.** Tweens zmieniają obiekt dopiero w `update()`, więc kod czytający `alpha` w tej samej klatce widział 1 i chował podpowiedź od razu, a wygaszenie nigdy nie grało (Na Literę, 2026-12-01).
- `code-34` **Scena, która w `enter()` wraca wcześniej**, zostawia pola z `!` puste, a `resize()` zaraz po `enter()` rzuca wyjątek: biała kurtyna zostaje i gra wisi. Warunek wejścia sprawdzaj w scenie wołającej, przed `go()` (Na Literę, 2026-12-01).
- `code-24` **Przyciski animuje scena sama** (kit2d `AutoTick`, od retro 2026-12-01; w Na Literę ręczne `tick` pominięte w każdej scenie). Własny przycisk gry implementuje `AutoTick` i ignoruje drugie wywołanie w klatce (`sceneFrame()`).

## Słowniki i dane

- `code-25` **Pokrycie słownika testem.** Bruksela, Brugia i „Marakesz” (jedno „r”) dotarły do właściciela, bo testy sprawdzały kilka nazw, a miasta świata miały próg 500 tys. mieszkańców. Gra słownikowa ma listę odpowiedzi, które gracz na pewno wpisze, razem z wariantami pisowni (`games/letters/data/must-know.json` i test pokrycia), a dopasowanie toleruje jedną literówkę (Na Literę, 2026-11-30).
- `code-26` **Zmiana źródła danych z porównaniem przed i po.** Obniżenie progu imion PESEL (z 50 do 5) po cichu zepsuło tolerancję literówek: rzadkie imiona stały się drugą kandydatką i 162 z 956 literówek popularnych imion przeszło na „nie znam”. Każda zmiana źródła: porównanie na prawdziwym słowniku (prefiksy, rzadkość, literówki popularnych odpowiedzi), a tolerancja wybiera kandydata dominującego udziałem, nie tylko jedynego (Na Literę, 2026-12-01).
- `code-35` **Reguły dopasowania przy pisaniu pilnuje test złoty** `games/letters/src/sim/golden-typing.test.ts` (literówki i szybkie pisanie odpowiedzi z `must-know.json`; znane sklejenia przypięte listą, która może tylko maleć). Dwa przecieki i dwie rundy recenzji (Stasia, Londek Zdrój, Porton → Porta, „Kotrzysztof”) wzięły się z testów na słowach dobranych ręcznie. Przy retro test znalazł trzy błędy; szybkie poprawki dwóch z nich przeszły testy, a recenzja porównująca starą i nową wersję na całym słowniku znalazła trzy regresje (Pająk + Piotr → „Potr”, „Daka|r” → Dhaka) i zostały cofnięte. Każda zmiana reguły wpisywania: porównanie starej i nowej wersji na wszystkich odpowiedziach spoza ogona, przy kilku odstępach między słowami (0,12 s, poniżej i powyżej `prefixPause`) i każdej drodze do stempla (klawisz, pauza, Gotowe, wybór rubryki, literówka z pauzy). Wyjątków testu nie wyznaczaj funkcją, którą test sprawdza; źródło stanu przekazuj jawnie, nie jako odwrotność flagi o innym znaczeniu (`!waited` objęło Gotowe). Flaga użyta do nowej decyzji: wypisz, co ją zeruje w każdej kategorii (Na Literę, 2026-12-01). Przy porównaniu dobieraj następne słowo pod styk (jego druga litera = ostatnia litera poprzedniego albo dalszy ciąg aliasu), regułę działającą między kolumnami sprawdzaj na różnych kategoriach obok siebie (słownik kolumny docelowej, nie źródłowej), a pytanie „czy gracz zaczyna znane słowo” zadawaj odpowiedziom spoza ogona. Porównanie na całych danych jest punktem listy `code-reviewer`.
- `code-37` **Próg „znane większości” licz z bezwzględnej popularności źródła** (poziom listy ręcznej, must-know), nie z rzadkości: rzadkość jest względna w obrębie litery, więc na literze z samymi niszowymi markami każda wychodziła „pospolita” i kolumna specjalna wypadała na G bez jednej znanej marki. Listę dopuszczonych liter przypnij testem (Na Literę, 2026-12-01).
- `code-38` **Ręczne listy i ich aliasy.** Alias krótszy od nazwy o 1–2 litery (Pieróg dla Pierogi) zjadał literę następnego słowa; pilnuje test `games/letters/src/sim/data-guards.test.ts`. Każdą pisownię (nazwę i aliasy, także dłuższe: Aktorka, Mercedes Benz) wpisuje test złoty arkusza każdą drogą końca słowa. Nowa kategoria to też serwis zgłoszeń i strona słownika: pilnuje ten sam plik testów (Na Literę, 2026-12-01).
- `code-27` **Ułatwienia wpisywania na granicach reguł.** Bez ogonków i bez spacji sprawdzaj na literze rundy: L kontra Łódź, Z kontra Żaba, nazwy wielowyrazowe. W Na Literę pierwsza litera liczy się dokładnie, reszta po normalizacji (2026-11-30).

## Budowa gry

- `code-14` **Logika w `sim/` od pierwszego dnia.** Dzięki temu Glut dostał bota, balans, powtórki z weryfikacją i wyzwanie dnia z seedem z daty bez przepisywania.
- `code-15` **Przełączniki w adresie** (`?bot`, `?tour`, `?diag`, `?scene=`, `?style=`, `?free`, `?lang=`) zwracają się wielokrotnie: w testach, zrzutach sklepowych i nagraniach. Scena podmieniona w menu dostaje w tym samym commicie swój `?scene=` (stary przełącznik otwierał martwy tryb Szkoły). Flaga stylu po zmianie wspólnego kodu (przyciski, klawiatura) przestaje pokazywać stary wygląd: opisz przy niej, co naprawdę robi (Na Literę `?style=a`, 2026-12-01).
- `code-28` **Rankingi platform mają własne godziny:** dzienna tablica Play Games zeruje się według stałego UTC-7 (8–9 rano w Polsce), cykliczna Game Center od 00:00 UTC. Dzień w grze musi się z nimi zgadzać albo ranking dnia liczy własny serwer; Na Literę wybrało rekord tygodnia (2026-12-01).
- `code-16` **Funkcje wyłączone flagą zostają w kodzie** (reklamy w Glucie: `ADS_ENABLED=false`), ale ich biblioteki natywne trzeba usunąć z paczek, bo sklep ocenia to, co jest w binarce.
- `code-17` **Wtyczki natywne i sieć:** w grze dla dzieci każde połączenie sieciowe trzeba umieć wymienić i uzasadnić w deklaracjach sklepów.
- `code-18` **Robot Google Play** (Firebase Test Lab) uruchamia grę przed publikacją i zaśmieca statystyki; oznaczaj go jako ruch deweloperski.
- `code-19` **Wydajność:** ukryty licznik (w Glucie 5 stuknięć w numer wersji) pozwala zmierzyć płynność na telefonie właściciela bez kabla.
- `code-20` **Fizyka:** pakowanie w Spiżarni przeszło z siatki na prawdziwą fizykę (planck.js), bo siatka nie dawała wrażenia dotyku. Jeśli sednem gry jest dotyk, zacznij od stołu testowego (`?scene=touch`), nie od pętli gry.

- `code-39` **Liczby w tekstach zasad** podstawiaj z tych samych stałych co logika (`SHEET_RULES`, `WINS_TO_PROMOTE`): strojenie po cichu zrobiłoby z karty zasad kłamstwo. Wzór i test: `games/letters/src/sim/intro.ts` (Na Literę, 2026-12-01).

## Reklamy

- `code-40` **AdMob `showInterstitial` rozwiązuje obietnicę przy pokazaniu, nie przy zamknięciu** (wtyczka 8.3.0, iOS i Android): runda startowała pod reklamą. `Ads.showInterstitial` w `@appslab/core` czeka teraz na `Dismissed`/`FailedToShow`. Przy wtyczce natywnej sprawdzaj w jej kodzie, kiedy obietnica się kończy, nie w komentarzu (2026-12-01).
- `code-41` **Baner reklamy:** zgoda na baner należy do sceny (`bannerAllowed`), nie do listy id, bo ta sama scena podsumowania służy literze dnia (`owner-15`). Każda scena z banerem odejmuje `bannerHeight()` od dołu układu, a formularze zgód (RODO, ATT) czekają na pierwsze menu, nigdy nad rundą (Na Literę, 2026-12-01).

- `code-29` **Udostępnianie obrazka na iOS** wymaga `NSPhotoLibraryAddUsageDescription`: pilnuje `pnpm guard`, reguła `share-photos-key`.

## Język

Nowy kod po angielsku, w tym id w danych i nazwy plików. Starszy kod Gluta i Bystrzakowa zawiera polskie nazwy; nie kopiuj ich jako wzorca. Polskie znaki w nowym kodzie gier wyłapuje `pnpm guard` (reguła `polish-in-code`); nazw bez polskich znaków nie wyłapie.
