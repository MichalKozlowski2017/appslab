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

- `code-08` `pointercancel` musi kończyć gest tak samo jak `pointerup`, inaczej przeciąganie zostaje zablokowane.
- `code-09` Gest zaczynający się w polu przycisku trafia do przycisku.
- `code-10` Pole dotyku liczone w punktach ekranu, nie w pikselach obrazka: ta sama grafika na telefonie i tablecie ma różny rozmiar pod palcem.

## Zapis i stan

- `code-11` Zapis przetrwa ponowną instalację z kablem. Każda zmiana kształtu zapisu potrzebuje migracji, a wersje testowe potrzebują przełącznika stanu (Bystrzakowo: `VITE_PREVIEW=full`).
- `code-12` Funkcje zależne od czasu (próba, wyzwanie dnia) muszą znosić cofnięcie zegara.
- `code-13` Wznawianie przerwanej sesji (`save.run` w Spiżarni) projektuj od początku, nie po fakcie.

## Budowa gry

- `code-14` **Logika w `sim/` od pierwszego dnia.** Dzięki temu Glut dostał bota, balans, powtórki z weryfikacją i wyzwanie dnia z seedem z daty bez przepisywania.
- `code-15` **Przełączniki w adresie** (`?bot`, `?tour`, `?diag`, `?scene=`, `?style=`, `?free`, `?lang=`) zwracają się wielokrotnie: w testach, zrzutach sklepowych i nagraniach.
- `code-16` **Funkcje wyłączone flagą zostają w kodzie** (reklamy w Glucie: `ADS_ENABLED=false`), ale ich biblioteki natywne trzeba usunąć z paczek, bo sklep ocenia to, co jest w binarce.
- `code-17` **Wtyczki natywne i sieć:** w grze dla dzieci każde połączenie sieciowe trzeba umieć wymienić i uzasadnić w deklaracjach sklepów.
- `code-18` **Robot Google Play** (Firebase Test Lab) uruchamia grę przed publikacją i zaśmieca statystyki; oznaczaj go jako ruch deweloperski.
- `code-19` **Wydajność:** ukryty licznik (w Glucie 5 stuknięć w numer wersji) pozwala zmierzyć płynność na telefonie właściciela bez kabla.
- `code-20` **Fizyka:** pakowanie w Spiżarni przeszło z siatki na prawdziwą fizykę (planck.js), bo siatka nie dawała wrażenia dotyku. Jeśli sednem gry jest dotyk, zacznij od stołu testowego (`?scene=touch`), nie od pętli gry.

## Język

Nowy kod po angielsku, w tym id w danych i nazwy plików. Starszy kod Gluta i Bystrzakowa zawiera polskie nazwy; nie kopiuj ich jako wzorca. Polskie znaki w nowym kodzie gier wyłapuje `pnpm guard` (reguła `polish-in-code`); nazw bez polskich znaków nie wyłapie.
