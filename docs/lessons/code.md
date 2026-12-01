# Lekcje: kod i urządzenia

Zasady ogólne są w `CLAUDE.md`. Tu są pułapki, które już raz kosztowały czas.

## iOS

- `code-01` **Tekstury:** duży canvas wgrany do WebGL dawał na iPhonie przezroczystą teksturę. Tylko `pixelsToTexture` albo `svgTexture`. Pilnuje `pnpm guard` (reguła `texture-from`).
- `code-02` **Bezpieczny obszar** iOS podaje z opóźnieniem. kit2d ponawia odczyt; układ sceny nie może zakładać, że pierwsza wartość jest ostateczna.
- `code-03` **Dźwięk:** kontekst audio odbudowany po uśpieniu telefonu; pliki z `capacitor://` mają status 0; tryb cichy wymaga `navigator.audioSession.type = "playback"`.
- `code-04` **Gesty systemowe:** blokada Reachability i gestów przy krawędziach wymaga własnego kontrolera widoku (Glut: `GameViewController` podpięty w `SceneDelegate`, tam też rejestracja wtyczek natywnych).
- `code-05` **iPad:** zablokowana orientacja dawała czarne pasy na iPadOS 26; wspieraj wszystkie orientacje.
- `code-06` **Manifest prywatności** (`PrivacyInfo.xcprivacy`) jest wymagany także dla wtyczek Capacitora: Preferences (UserDefaults, CA92.1), Filesystem (znaczniki czasu plików, C617.1).
- `code-07` **Bundle ID** rejestruje dopiero eksport z `ExportOptions.plist`.

## Dotyk

- `code-08` `pointercancel` musi kończyć gest tak samo jak `pointerup`, inaczej przeciąganie zostaje zablokowane. Robi to kit2d (`Game.start` zamienia go na `pointerup`), więc gry nie piszą własnej obsługi; przerwany dotyk liczy się jak puszczenie palca (klawiatura Na Literę wpisuje literę). Gdy przerwanie ma anulować akcję, potrzebna jest flaga w kit2d (Na Literę, 2026-11-30).
- `code-09` Gest zaczynający się w polu przycisku trafia do przycisku.
- `code-10` Pole dotyku liczone w punktach ekranu, nie w pikselach obrazka: ta sama grafika na telefonie i tablecie ma różny rozmiar pod palcem.

## Zapis i stan

- `code-11` Zapis przetrwa ponowną instalację z kablem. Każda zmiana kształtu zapisu potrzebuje migracji, a wersje testowe potrzebują przełącznika stanu (Bystrzakowo: `VITE_PREVIEW=full`).
- `code-12` Funkcje zależne od czasu (próba, wyzwanie dnia) muszą znosić cofnięcie zegara.
- `code-21` **Zamrożone wejścia wyzwania dnia.** Litera dnia w Na Literę zależała od aktualnych słowników, więc poprawka słownika zmieniała literę danego dnia między wersjami gry. Seed z daty działa tylko na stałej liście (litery, kategorie) i z testem złotym konkretnych dat (`games/letters/src/sim/progress.test.ts`) (Na Literę, 2026-11-30).
- `code-22` **Aplikacja żyje przez noc i w tle.** iOS trzyma ją w pamięci, więc ekran zależny od daty sprawdza zmianę dnia w `update()`. Pętla kit2d stoi na `visibilitychange`, a `performance.now()` stoi, gdy telefon śpi: czas w tle licz z różnicy `Date.now()` obciętej do zera. Co robi tryb jednorazowy w tle (liczy, kończy, pauzuje), ustal z właścicielem przed kodem (Na Literę, 2026-12-01).
- `code-13` Wznawianie przerwanej sesji projektuj od początku, nie po fakcie. Od retro 2026-12-01 to punkt listy kontrolnej `code-reviewer` (tryby jednorazowe).

## Animacje

- `code-23` **`Tweens.killOf` rozwiązuje `done`**, więc `.done.then()` odpala się także po przerwaniu tweena: w Na Literę cofnięty stempel dawał pełny efekt (cząsteczki, dźwięk, wibracja). W takim callbacku sprawdzaj aktualny stan obiektu albo użyj `timers.after` (Na Literę, 2026-11-30).
- `code-24` **Przyciski animuje scena sama** (kit2d `AutoTick`, od retro 2026-12-01; w Na Literę ręczne `tick` pominięte w każdej scenie). Własny przycisk gry implementuje `AutoTick` i ignoruje drugie wywołanie w klatce (`sceneFrame()`).

## Słowniki i dane

- `code-25` **Pokrycie słownika testem.** Bruksela, Brugia i „Marakesz” (jedno „r”) dotarły do właściciela, bo testy sprawdzały kilka nazw, a miasta świata miały próg 500 tys. mieszkańców. Gra słownikowa ma listę odpowiedzi, które gracz na pewno wpisze, razem z wariantami pisowni (`games/letters/data/must-know.json` i test pokrycia), a dopasowanie toleruje jedną literówkę (Na Literę, 2026-11-30).
- `code-26` **Zmiana źródła danych z porównaniem przed i po.** Obniżenie progu imion PESEL (z 50 do 5) po cichu zepsuło tolerancję literówek: rzadkie imiona stały się drugą kandydatką i 162 z 956 literówek popularnych imion przeszło na „nie znam”. Każda zmiana źródła: porównanie na prawdziwym słowniku (prefiksy, rzadkość, literówki popularnych odpowiedzi), a tolerancja wybiera kandydata dominującego udziałem, nie tylko jedynego (Na Literę, 2026-12-01).
- `code-27` **Ułatwienia wpisywania na granicach reguł.** Bez ogonków i bez spacji sprawdzaj na literze rundy: L kontra Łódź, Z kontra Żaba, nazwy wielowyrazowe. W Na Literę pierwsza litera liczy się dokładnie, reszta po normalizacji (2026-11-30).

## Budowa gry

- `code-14` **Logika w `sim/` od pierwszego dnia.** Dzięki temu Glut dostał bota, balans, powtórki z weryfikacją i wyzwanie dnia z seedem z daty bez przepisywania.
- `code-15` **Przełączniki w adresie** (`?bot`, `?tour`, `?diag`, `?scene=`, `?style=`, `?free`, `?lang=`) zwracają się wielokrotnie: w testach, zrzutach sklepowych i nagraniach. Flaga stylu po zmianie wspólnego kodu (przyciski, klawiatura) przestaje pokazywać stary wygląd: opisz przy niej, co naprawdę robi (Na Literę `?style=a`, 2026-12-01).
- `code-28` **Rankingi platform mają własne godziny:** dzienna tablica Play Games zeruje się według stałego UTC-7 (8–9 rano w Polsce), cykliczna Game Center od 00:00 UTC. Dzień w grze musi się z nimi zgadzać albo ranking dnia liczy własny serwer; Na Literę wybrało rekord tygodnia (2026-12-01).
- `code-16` **Funkcje wyłączone flagą zostają w kodzie** (reklamy w Glucie: `ADS_ENABLED=false`), ale ich biblioteki natywne trzeba usunąć z paczek, bo sklep ocenia to, co jest w binarce.
- `code-17` **Wtyczki natywne i sieć:** w grze dla dzieci każde połączenie sieciowe trzeba umieć wymienić i uzasadnić w deklaracjach sklepów.
- `code-18` **Robot Google Play** (Firebase Test Lab) uruchamia grę przed publikacją i zaśmieca statystyki; oznaczaj go jako ruch deweloperski.
- `code-19` **Wydajność:** ukryty licznik (w Glucie 5 stuknięć w numer wersji) pozwala zmierzyć płynność na telefonie właściciela bez kabla.
- `code-20` **Fizyka:** pakowanie w Spiżarni przeszło z siatki na prawdziwą fizykę (planck.js), bo siatka nie dawała wrażenia dotyku. Jeśli sednem gry jest dotyk, zacznij od stołu testowego (`?scene=touch`), nie od pętli gry.

- `code-29` **Udostępnianie obrazka na iOS** wymaga `NSPhotoLibraryAddUsageDescription`: pilnuje `pnpm guard`, reguła `share-photos-key`.

## Język

Nowy kod po angielsku, w tym id w danych i nazwy plików. Starszy kod Gluta i Bystrzakowa zawiera polskie nazwy; nie kopiuj ich jako wzorca. Polskie znaki w nowym kodzie gier wyłapuje `pnpm guard` (reguła `polish-in-code`); nazw bez polskich znaków nie wyłapie.
