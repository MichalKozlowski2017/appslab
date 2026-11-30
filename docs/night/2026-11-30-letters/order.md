# Zlecenie na noc: Na Literę, 2026-11-30

Gra: `games/letters`
Koniec zmiany: 07:00
Legion: tak (grafiki z Fluxa)

## Cel nocy

Rano właściciel ma na iPhonie grę, a nie szary prototyp:
- ekran startowy i litera dnia;
- seria dni i statystyki;
- grafika z Fluxa;
- dźwięki;
- karta wyniku do udostępnienia;
- przygotowane, ale wyłączone miejsca na reklamy;
- ikona aplikacji i projekt Androida.

Wszystko na gałęzi `night/2026-11-30`, z raportem i pytaniami do decyzji.

## Zadania

Kolejność = priorytet. Zadanie, które nie przejdzie bramek w 3 podejściach, zostaje odłożone.

### 1. Ekosystem gry: menu, litera dnia, zapis, seria, statystyki, ustawienia

- **Co:**
  - **Ekran startowy:**
    - przycisk „Litera dnia” ze stanem: zagrana / do zagrania, wynik dnia;
    - przycisk „Trening” (losowa litera, bez limitu);
    - seria dni z rzędu;
    - wejście do statystyk i ustawień.
  - **Litera dnia:**
    - litera i 4 kategorie z puli, wyliczane z daty (seed z daty lokalnej, zmiana o północy), takie same na każdym telefonie z tą wersją;
    - jedna próba dziennie;
    - funkcje zależne od daty znoszą cofnięcie zegara (`code-12`).
  - **Zapis przez `SaveStore`:**
    - wyniki dni;
    - seria;
    - rekord;
    - liczba rund;
    - kolekcja wpisanych słów (ile różnych na literę i kategorię).
  - **Statystyki:** seria, najlepszy wynik, średnia, liczba rund, kolekcja słów.
  - **Ustawienia:**
    - dźwięk;
    - wibracja klawiszy;
    - reset postępu z potwierdzeniem.
  - **Runda treningowa przy pierwszym uruchomieniu:** zegar startuje od pierwszego naciśnięcia, wynik poza literą dnia, dwie krótkie podpowiedzi na ekranie.
  - Przełączniki: `?scene=`, `?day=RRRR-MM-DD` (podgląd innego dnia), `?fresh` (czysty zapis).
  - Logika (kalendarz, seria, kolekcja) w `src/sim/` z testami.
- **Gotowe, gdy:**
  - zrzuty pokazują menu, literę dnia przed i po zagraniu, statystyki i ustawienia;
  - test pokazuje, że ta sama data daje tę samą literę i kategorie;
  - seria rośnie dzień po dniu i zeruje się po przerwie (test);
  - zapis przetrwa przeładowanie strony (zrzut po `reload`).
- **Kto:** sesja główna.
- **Zależy od:** nic (zadanie 2 dokłada kategorie do puli).
- **Nie ruszać:** dopasowania słów i słowników (`dictionary.ts`, `public/dict/*`), poza wpięciem nowych kategorii.

### 2. Dwie klasyczne kategorie: Zwierzę i Roślina

- **Co:** ręcznie ułożone listy w `data/` (zwierzę ok. 400, roślina ok. 300, z liczbą mnogą i nazwami potocznymi) w tym samym formacie co owoce i warzywa. Dopisać je do budowania słowników, puli kategorii litery dnia i do `data/must-know.json`.
- **Gotowe, gdy:** test pokrycia przechodzi dla obu kategorii, a `playableLetters` z 4 kategoriami losowanymi z puli 6 daje co najmniej 14 liter.
- **Kto:** sesja główna.
- **Zależy od:** nic.
- **Nie ruszać:** list miast, państw i imion.

### 3. Grafika z Fluxa: warianty stylu i paczka domyślna

- **Co:** `artist` na Legionie (rejestracja zadań przez `legion-job.sh`, `owner-07`).
  - **Trzy warianty stylu do wyboru:**
    - A (domyślny z koncepcji): zeszyt w kratkę, atrament, błyszczące stemple 3D;
    - B: drewniany stół, karteczki;
    - C: kreda na tablicy.
  - **Pełna paczka stylu A:**
    - tło papieru (kafelek bez szwów);
    - stempel w trzech poziomach (brąz, srebro, złoto);
    - kafel bębna;
    - ikona aplikacji 1024;
    - grafika ekranu startowego (logo „Na Literę”);
    - drobne naklejki do menu (seria, rekord).
  - Wpięcie stylu A w grę, z przełącznikiem `?style=` dla wariantów, które powstaną w całości.
- **Gotowe, gdy:**
  - zrzuty rundy, menu i podsumowania w stylu A;
  - arkusz porównania trzech stylów w `docs/night/2026-11-30-letters/`;
  - plik `.json` z promptem i seedem przy każdej grafice w `public/`, wpisy w `CREDITS.md`.
- **Kto:** artist (generowanie), sesja główna (wpięcie).
- **Zależy od:** wpięcie po zadaniu 1 (ekrany muszą istnieć); generowanie startuje od razu.
- **Nie ruszać:** układu klawiatury i pól dotyku.

### 4. Miejsca na reklamy (wyłączone)

- **Co:**
  - Wyłącznie miejsca w układzie, przełączane flagą `ADS_ENABLED = false`:
    - baner na dole menu i podsumowania;
    - pełnoekranowa reklama najwyżej co 3 rundy treningowe, między rundami.
  - Podgląd miejsc w `?ads=preview` (szare prostokąty z opisem).
  - **Nigdy** reklama w trakcie rundy, w literze dnia ani z nagrodą (`owner-15`).
  - Krótka notatka w `docs/na-litere.md`: gdzie są miejsca i co trzeba zrobić, żeby je włączyć.
- **Gotowe, gdy:** zrzuty z `?ads=preview` pokazują miejsca na menu i podsumowaniu, a układ bez podglądu się nie zmienia.
- **Kto:** sesja główna.
- **Zależy od:** 1.
- **Nie ruszać:** zależności reklamowych (AdMob nie instalujemy tej nocy).

### 5. Karta wyniku do udostępnienia

- **Co:** obrazek wyniku litery dnia bez zdradzania odpowiedzi: litera, data, kolorowe kratki rzadkości, punkty, seria, nazwa gry. Przycisk „Udostępnij” w podsumowaniu (`shareImage` z `@appslab/core`).
- **Gotowe, gdy:** zrzut karty i zrzut podsumowania z przyciskiem; w przeglądarce karta się pobiera.
- **Kto:** sesja główna.
- **Zależy od:** 1 (i 3, jeśli grafika gotowa; bez niej karta w stylu szarym).
- **Nie ruszać:** nic poza podsumowaniem.

### 6. Dźwięk

- **Co:** `sound-designer`: zestaw efektów CC0 (Kenney itp.):
  - stuknięcie klawisza (kilka wariantów);
  - stempel w trzech poziomach;
  - bęben (tykanie i lądowanie);
  - tyknięcie ostatnich sekund;
  - koniec czasu;
  - komplet;
  - przycisk w menu.

  Przycięte, mono, wyrównane głośnością. Wpięcie zamiast syntezy, z syntezą jako zapasem.
- **Gotowe, gdy:** pliki w `public/audio/` z wpisami w `CREDITS.md`, raport agenta z kontrolą głośności; gra używa nagrań.
- **Kto:** sound-designer, wpięcie sesja główna.
- **Zależy od:** nic (wpięcie po 1).
- **Nie ruszać:** lektora (gra nie ma lektora).

### 7. Natywnie: ikona, ekran startowy, Android, prywatność, teksty

- **Co:**
  - Ikona i ekran startowy w iOS i Android, z paczki z zadania 3.
  - `cap add android` i debug APK (`apk`).
  - `PrivacyInfo.xcprivacy` (`code-06`).
  - Szkic tekstów do sklepów po polsku w `docs/na-litere-sklep.md`: nazwa, podtytuł, opis, słowa kluczowe, bez „Państwa Miasta” w tytule (`concept-09`).
  - Build na iPhone właściciela, jeśli telefon jest podłączony (`ios:device`).
- **Gotowe, gdy:** `xcodebuild` dla urządzenia przechodzi, APK jest zbudowany, ikona widoczna na zrzucie z symulatora albo w buildzie.
- **Kto:** sesja główna.
- **Zależy od:** 3 (ikona).
- **Nie ruszać:** niczego w sklepach.

### 8. Końcowy przegląd i nagranie

- **Co:**
  - `playtester` gra całość w roli dorosłego gracza, który pierwszy raz otwiera grę: pierwsze uruchomienie, trening, litera dnia, statystyki.
  - `code-reviewer` przegląda całą noc.
  - Nagranie wideo przejścia (`--gpu`, `rec`).
- **Gotowe, gdy:** brak zgłoszeń „blokuje”, nagranie w raporcie.
- **Kto:** sesja główna, playtester, code-reviewer.
- **Zależy od:** wszystkie.
- **Nie ruszać:** nic.

## Decyzje z góry

- Nazwa gry → robocza „Na Literę”, bez zmian.
- Styl grafiki → A z koncepcji (zeszyt, atrament, błyszczące stemple 3D). B i C tylko jako warianty do wyboru.
- Reklamy → tylko miejsca w układzie, wyłączone. Bez SDK i bez reklam w rundzie, w literze dnia i z nagrodą.
- Zakupy (archiwum, cena) → nie tej nocy. Wszystko w grze jest dostępne.
- Serwer statystyk i prawdziwe procenty graczy → nie tej nocy (wdrożenie to publikacja). Rzadkość zostaje szacunkowa z podpisem.
- Dzika rubryka („dowolne słowo”) → nie tej nocy (czeka na decyzję o punktacji i słownik SJP).
- Litera dnia → zmiana o północy czasu lokalnego. 4 kategorie losowane z puli 6, zawsze z co najmniej 3 odpowiedziami na literę.
- Długość rundy → 60 s.
- Kolejność rubryk → jak w puli, bez losowania kolejności.
- Klawiatura → bez zmian (właściciel ją zaakceptował).
- Brak polskiej nazwy dla ekranu albo przycisku → krótko, naturalnie, bez wykrzykników w komunikatach systemowych (`owner-12` w duchu: spokojny ton).
- Zależność potrzebna do udostępniania (`@capacitor/share`, `@capacitor/filesystem`) → wolno dodać do `games/letters`, te same wersje co w `packages/core`.

## Do wyboru rano

- Trzy style grafiki (A, B, C) na arkuszu porównania i, jeśli gotowe, przełącznik `?style=` w grze.
- Dwa albo trzy warianty ikony aplikacji.
- Czy w treningu ma być pełnoekranowa reklama (miejsce przygotowane, wyłączone).

## Dodatkowe zgody na tę noc

Domyślnie: commity tylko na `night/2026-11-30`, bez pusha, bez sklepów, bez płatnych usług.

- Pobieranie efektów CC0 (Kenney i podobne) przez `sound-designer`.
- Dodanie `@capacitor/share` i `@capacitor/filesystem` do `games/letters` (już są w monorepo).
- Instalacja buildu na podłączonym iPhonie właściciela (`ios:device`).
