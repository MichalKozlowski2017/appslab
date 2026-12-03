# Zlecenie na noc: Na Literę, 2026-12-02

Gra: `games/letters`
Koniec zmiany: 07:00 (2026-12-03)
Legion: tak (tła do podglądu linku i nagłówka App Store)

Zlecenie ułożone z wiadomości właściciela (2026-12-02, wieczór): „zaczynamy nocną zmianę, zrób te zrzuty, dodaj do sklepów, zrób rankingi w sklepach, musisz sobie poradzić beze mnie… Chciałbym, żeby rano było wszystko gotowe do wysyłki”.

## Cel nocy

Rano obie karty sklepowe Na Literę są kompletne: nowe zrzuty wgrane, rankingi skonfigurowane, wszystkie pola i deklaracje wypełnione. Właścicielowi zostaje tylko wysłanie do recenzji Apple, wydanie w Google Play i rzeczy, które wymagają jego decyzji.

## Zadania

### 1. Grafiki sklepowe i do wyszukiwarek

- **Co:** zrzuty z aktualnej gry (`tools/store/letters-shots.sh`), karty z podpisami (`letters-cards.sh`) dla iPhone 6,9", 6,5" i Androida; grafika główna Google Play; nagłówek App Store (5244×2950) i obrazek podglądu linku 1200×630 (og:image) z tła z Fluxa; zrzuty 660×1434 dla strony mkdev (tylko pliki).
- **Gotowe, gdy:** wymiary zgadzają się z tabelą skilla `store-graphics`, kadry sprawdzone `crops.sh`, każdy plik obejrzany, liczby w podpisach zgodne z kodem.
- **Kto:** sesja główna (Flux na Legionie), ocena: playtester.
- **Zależy od:** nic.

### 2. Zrzuty w sklepach

- **Co:** wgrać karty z zadania 1 do App Store Connect (iPhone 6,9" i 6,5", pl) i Google Play (telefon, pl-PL), w miejsce obecnych.
- **Gotowe, gdy:** API pokazuje 7 zrzutów w każdym zestawie, w kolejności z `listing.md`.
- **Kto:** sesja główna (API).
- **Zależy od:** 1.

### 3. Rankingi w sklepach

- **Co:** Game Center: przyrostek „ pkt” (ze spacją) w lokalizacji rankingu, Game Center włączone w wersji 1.0. Play Games Services: sprawdzić właściwości gry i rankingu (nazwa, ikona, polski opis), żeby były gotowe do publikacji.
- **Gotowe, gdy:** widać to w API albo w konsoli.
- **Kto:** sesja główna (API, Chrome).
- **Zależy od:** nic.

### 4. App Store Connect: wersja 1.0 gotowa do recenzji

- **Co:** adres polityki prywatności i wsparcia, copyright, oceny wiekowe (z reklamami), dostępność tylko w Polsce, build 5 i zakup `letters.noads` przypięte do wersji, dane kontaktowe dla recenzenta, prawa do treści, etykieta prywatności (App Privacy) według `listing.md` i faktycznych danych w grze.
- **Gotowe, gdy:** strona wersji nie pokazuje braków; zostaje tylko przycisk „Dodaj do recenzji”.
- **Kto:** sesja główna (API, Chrome).
- **Zależy od:** 2.

### 5. Google Play: aplikacja gotowa do wydania

- **Co:** polityka prywatności, e-mail i strona kontaktowa, dostęp do aplikacji, deklaracja reklam, kwestionariusz IARC, grupa docelowa 18+, Bezpieczeństwo danych, kraje (tylko Polska), informacja o zasobach z AI.
- **Gotowe, gdy:** lista „Skonfiguruj aplikację” w panelu jest pełna albo zostają tylko rzeczy wymagające właściciela.
- **Kto:** sesja główna (Chrome).
- **Zależy od:** nic.

### 6. Kontrola zgodności i raport

- **Co:** przegląd przed recenzją (repozytorium zasad sklepów, agent `publisher` do odczytu stanu), raport z listą rzeczy na rano.
- **Gotowe, gdy:** raport wymienia każdy brak z gotowym krokiem.
- **Kto:** sesja główna, `publisher`.
- **Zależy od:** 2–5.

## Decyzje z góry

- Copyright → „2026 Michał Kozłowski” albo to samo, co w Glucie/Bystrzakowie (skopiować).
- Kontakt dla recenzenta Apple → skopiować z Bystrzakowa albo Gluta.
- Polityka prywatności → https://www.mkdev.com.pl/privacy-letters, wsparcie i strona → https://www.mkdev.com.pl/apps/letters, e-mail → mkdev.appslab@gmail.com.
- Ocena wiekowa: najniższa zgodna z grą i reklamami (reklamy z filtrem G/PG).
- Pole, którego znaczenia nie jestem pewien w formularzu deklaracji → zostawić niewypełnione i opisać w raporcie.
- Zgody na warunki, hasła, kody, dane podatkowe → zostawić właścicielowi.

## Do wyboru rano

- Tło podglądu linku i nagłówka App Store: 2–3 warianty z Fluxa (użyty pierwszy wybór nocy, reszta do podmiany).

## Dodatkowe zgody na tę noc

- Wgranie zrzutów do obu sklepów i uzupełnienie pól, deklaracji, oceny wiekowej, dostępności i rankingów (prośba właściciela „dodaj do sklepów”, „zrób rankingi w sklepach”, „rano wszystko gotowe do wysyłki”).
- Bez: wysłania do recenzji Apple, wydania w Google Play, publikacji Play Games Services, przełączenia ekranu zgody OAuth na produkcję, zmian ceny, opisów i słów kluczowych, wdrożenia strony mkdev, pusha.

## Uzupełnienie w nocy (22:55)

- Gra nie miała w środku polityki prywatności (Apple 5.1.1, Google: zasady danych). Dodane zadanie: ekran „Prywatność” w Ustawieniach i build 6 do TestFlight oraz na test wewnętrzny Google Play (oba dozwolone bez pytania według zasad sklepów w CLAUDE.md).
