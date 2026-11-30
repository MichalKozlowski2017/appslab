# Lekcje: kod i urządzenia

Zasady ogólne są w `CLAUDE.md`. Tu są pułapki, które już raz kosztowały czas.

## iOS

- **Tekstury:** duży canvas wgrany do WebGL dawał na iPhonie przezroczystą teksturę. Tylko `pixelsToTexture` albo `svgTexture`.
- **Bezpieczny obszar** iOS podaje z opóźnieniem. kit2d ponawia odczyt; układ sceny nie może zakładać, że pierwsza wartość jest ostateczna.
- **Dźwięk:** kontekst audio odbudowany po uśpieniu telefonu; pliki z `capacitor://` mają status 0; tryb cichy wymaga `navigator.audioSession.type = "playback"`.
- **Gesty systemowe:** blokada Reachability i gestów przy krawędziach wymaga własnego kontrolera widoku (Glut: `GameViewController` podpięty w `SceneDelegate`, tam też rejestracja wtyczek natywnych).
- **iPad:** zablokowana orientacja dawała czarne pasy na iPadOS 26; wspieraj wszystkie orientacje.
- **Manifest prywatności** (`PrivacyInfo.xcprivacy`) jest wymagany także dla wtyczek Capacitora: Preferences (UserDefaults, CA92.1), Filesystem (znaczniki czasu plików, C617.1).
- **Bundle ID** rejestruje dopiero eksport z `ExportOptions.plist`.

## Dotyk

- `pointercancel` musi kończyć gest tak samo jak `pointerup`, inaczej przeciąganie zostaje zablokowane.
- Gest zaczynający się w polu przycisku trafia do przycisku.
- Pole dotyku liczone w punktach ekranu, nie w pikselach obrazka: ta sama grafika na telefonie i tablecie ma różny rozmiar pod palcem.

## Zapis i stan

- Zapis przetrwa ponowną instalację z kablem. Każda zmiana kształtu zapisu potrzebuje migracji, a wersje testowe potrzebują przełącznika stanu (Bystrzakowo: `VITE_PREVIEW=full`).
- Funkcje zależne od czasu (próba, wyzwanie dnia) muszą znosić cofnięcie zegara.
- Wznawianie przerwanej sesji (`save.run` w Spiżarni) projektuj od początku, nie po fakcie.

## Budowa gry

- **Logika w `sim/` od pierwszego dnia.** Dzięki temu Glut dostał bota, balans, powtórki z weryfikacją i wyzwanie dnia z seedem z daty bez przepisywania.
- **Przełączniki w adresie** (`?bot`, `?tour`, `?diag`, `?scene=`, `?style=`, `?free`, `?lang=`) zwracają się wielokrotnie: w testach, zrzutach sklepowych i nagraniach.
- **Funkcje wyłączone flagą zostają w kodzie** (reklamy w Glucie: `ADS_ENABLED=false`), ale ich biblioteki natywne trzeba usunąć z paczek, bo sklep ocenia to, co jest w binarce.
- **Wtyczki natywne i sieć:** w grze dla dzieci każde połączenie sieciowe trzeba umieć wymienić i uzasadnić w deklaracjach sklepów.
- **Robot Google Play** (Firebase Test Lab) uruchamia grę przed publikacją i zaśmieca statystyki; oznaczaj go jako ruch deweloperski.
- **Wydajność:** ukryty licznik (w Glucie 5 stuknięć w numer wersji) pozwala zmierzyć płynność na telefonie właściciela bez kabla.
- **Fizyka:** pakowanie w Spiżarni przeszło z siatki na prawdziwą fizykę (planck.js), bo siatka nie dawała wrażenia dotyku. Jeśli sednem gry jest dotyk, zacznij od stołu testowego (`?scene=touch`), nie od pętli gry.

## Język

Nowy kod po angielsku, w tym id w danych i nazwy plików. Starszy kod Gluta i Bystrzakowa zawiera polskie nazwy; nie kopiuj ich jako wzorca.
