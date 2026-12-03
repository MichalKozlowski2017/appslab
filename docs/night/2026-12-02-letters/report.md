# Raport z nocy: Na Literę, 2026-12-02

Gałąź: `night/2026-12-02` · Zlecenie: `order.md` · Zmiana: 22:49–07:00

## Podsumowanie

Oba sklepy są wypełnione. Zostały tylko kroki, które wymagają Twojej akceptacji warunków albo zgody na publikację (lista „Rano, w tej kolejności” niżej). W nocy doszły dwie rzeczy spoza zlecenia: ekran „Prywatność” w grze z buildem 6 (bez niego groziło odrzucenie) i zrzuty iPada (gra działa na iPadzie, a bez tego zestawu App Store Connect nie przyjmie wysyłki).

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. Grafiki sklepowe i do wyszukiwarek | gotowe | `32095ed`, `4c7937a` |
| 2. Zrzuty w sklepach | gotowe | `32095ed` |
| 3. Ekran „Prywatność” + build 6 | gotowe | `29d6dbd`, `d1d13c8` |
| 4. Rankingi | gotowe, publikacja PGS Twoja | bez kodu |
| 5. App Store Connect | gotowe, Publish etykiet i Add for Review Twoje | bez kodu |
| 6. Google Play | gotowe, IARC, status przedsiębiorcy i wysyłka zmian Twoje | bez kodu |
| 7. Kontrola zgodności + zrzuty iPada | gotowe; rano zamienione na build 7 tylko na iPhone'a | `290be3f` |

## Rano, w tej kolejności

1. ~~**Decyzja: iPad.**~~ Rozstrzygnięte rano (2026-12-03): tylko iPhone. Build 7 z `TARGETED_DEVICE_FAMILY = 1` jest podpięty pod wersję 1.0.0, zestaw zrzutów iPada usunięty z App Store Connect (szczegóły w zadaniu 7).
2. **App Store Connect → App Privacy → Publish** (sprawdź odpowiedzi, Apple prosi o oświadczenie).
3. **App Store Connect → wersja 1.0.0 → Add for Review:** zaznacz też zakup `letters.noads` i ranking `letters.school.weekly`, potem Submit. Warto dołączyć krótkie nagranie pierwszej minuty (formularz RODO, pytanie ATT, runda), bo Glut dostał „Information Needed”.
4. **AdMob:** ustaw maksymalną ocenę treści reklam na G albo PG (App Store ma ocenę 4+ z reklamami); w nocy nie ruszałem Twojej karty AdMob.
5. **Play Console:** ocena treści (gotowe odpowiedzi w zadaniu 6), status przedsiębiorcy, potem „Przegląd publikowanych zmian” → wyślij do sprawdzenia, potem wydanie produkcyjne buildu 6 w Polsce.
6. **Play Games Services:** Publikowanie → Opublikuj; ekran zgody OAuth w Google Cloud przełącz na produkcję.
7. **Strona mkdev:** wdrożenie `store/og-image.jpg` i `store/web/screenshot-*.jpg` (pliki gotowe, strona nie zmieniona).
8. **Opcjonalnie:** inne tła podglądu linku i nagłówka (`assets-raw/letters-store/keyart2/`); ujednolicenie nazwy (App Store „Na Literę”, Google Play „Na Literę: gra słowna”) to zmiana opisu, więc tylko na Twoje słowo.

## Zadania

### 1. Grafiki sklepowe i do wyszukiwarek: gotowe

- **Zrobione:** zrzuty z aktualnej gry i karty 1–7 (iPhone 6,9" 1320×2868, 6,5" 1242×2688, Android 1080×1920; `games/letters/store/screens/`), obrazek podglądu linku 1200×630 (`store/og-image.jpg`, skrypt `tools/store/letters-og.sh`), nagłówek strony produktu App Store 5244×2950 (`store/app-store-header.png`, `tools/store/letters-header.sh`, 5,9 MB), zrzuty 660×1434 dla strony mkdev (`store/web/screenshot-01..07.jpg`, tylko pliki). Tła z Fluxa z promptem i seedem: `store/keyart/og-bg.*` (seed 302), `header-bg.*` (seed 402).
- **Bramki:** check ok; karty, podgląd linku i kadry nagłówka (crops.sh: iPhone, iPad) obejrzałem sam; recenzja skryptów: poprawione sprzątanie (`trap`) i kontrola limitu 10 MB.
- **Decyzje:** tło nagłówka 402, bo rysunki leżą w środkowym pasie, który pokazuje iPhone (w 401 były z lewej, poza kadrem).
- **Do wyboru:** inne tła w `assets-raw/letters-store/keyart2/` (og-bg-301, 303; header-bg-401, 403). Podmiana: skopiuj do `store/keyart/og-bg.png` albo `header-bg.png` i uruchom skrypt.
- **Commity:** `32095ed` (karty), `4c7937a` (podgląd linku, nagłówek, zrzuty www).

### 2. Zrzuty w sklepach: gotowe

- **Zrobione:** nowe narzędzie `tools/store/upload-screens.ts` (App Store Connect i Google Play, tryb próbny bez `--confirm`). Wgrane: App Store 6,9" i 6,5" po 7 kart (Apple: wszystkie COMPLETE), Google Play telefon 7 kart (sumy SHA-256 w Play zgodne z plikami). Nagłówek strony produktu wgrany w App Store Connect (wersja 1.0.0, „1 of 1 Header Asset”).
- **Bramki:** recenzja kodu: dwa błędy w obsłudze porażek (niepełny zestaw po przerwanym wgrywaniu, FAILED kończył się kodem 0) poprawione; kontrola typów zestawów i duplikatów numerów dodana.
- **Commit:** `32095ed`.

### 3. Ekran „Prywatność” w grze (doszło w nocy): gotowe

- **Dlaczego:** gra nie miała w środku linku ani treści polityki prywatności. Apple (5.1.1) i Google (zasady danych użytkownika, gra z reklamami) tego wymagają: to byłoby prawie pewne odrzucenie.
- **Zrobione:** przycisk „Prywatność” w Ustawieniach obok „Licencje i źródła”; przewijany ekran ze skrótem opublikowanej polityki i adresem pełnej treści (`src/scenes/credits.ts` z parametrem strony, teksty `privacy_*` w `locales/pl.ts`, `?scene=privacy` do playtestów).
- **Bramki:** check ok; playtester: czytelne na 360×640 i 440×956, przewija się do końca, powrót do Ustawień, treść zgodna z polityką na mkdev; recenzja: przyciski podniesione do 88, scena prywatności ma własny identyfikator.
- **Build 6** (z tym ekranem) wysłany do TestFlight i na test wewnętrzny Google Play (dozwolone bez pytania według zasad sklepów; dopisane do zlecenia).
- **Nie sprawdzone:** baner reklamy pod ekranem prywatności widziany tylko w kodzie i na zrzucie z `?banner=60` recenzenta; na telefonie nie.
- **Commity:** `29d6dbd` (ekran), `d1d13c8` (build 6).

### 4. Rankingi w sklepach: gotowe (publikacja PGS czeka na Ciebie)

- **Game Center:** ranking `letters.school.weekly` z polską lokalizacją; Game Center włączone w wersji 1.0.0 (`gameCenterAppVersions`, enabled). Przyrostek: App Store Connect obcina zwykłą spację z przodu (w API i w przeglądarce). Rano (2026-12-03) zapisany z twardą spacją (U+00A0) przed „pkt”, którą Apple zostawia; jak wygląda na telefonie, do obejrzenia w TestFlight.
- **Play Games Services (projekt 998253322098):** konfiguracja 5 z 6 kroków; dane logowania i tablica „Szkoła: rekord tygodnia” (`CgkI8r6j5IYdEAIQAA`) mają stan „Gotowe do publikacji”. Brakuje tylko „Opublikuj projekt”, czyli Twojego kroku.

### 5. App Store Connect, wersja 1.0.0: gotowe (oprócz Twoich kroków)

- **Ustawione przez API:** copyright „2026 Michał Kozłowski”; wsparcie i marketing https://www.mkdev.com.pl/apps/letters; polityka prywatności https://www.mkdev.com.pl/privacy-letters; prawa do treści (`USES_THIRD_PARTY_CONTENT`); ocena wieku (z reklamami, bez treści dla dorosłych); dostępność tylko w Polsce (`availableInNewTerritories: false`); cena darmowa; dane dla recenzenta (kontakt jak w Bystrzakowie, notatki zgodne z kodem: reklama pełnoekranowa co trzeci pojedynek w Szkole, nigdy w rundzie ani po nowym rekordzie, tablica wyników na podsumowaniu pojedynku, prywatność w Ustawieniach); build 6 podpięty; Game Center włączone.
- **Ustawione w przeglądarce:** nagłówek strony produktu; etykieta App Privacy zapisana jako szkic (dane według strony AdMob: przybliżona lokalizacja, identyfikator urządzenia, interakcje, dane reklamowe, wydajność powiązane i do śledzenia; dzienniki awarii, inna diagnostyka, historia zakupów, inne treści użytkownika niepowiązane).
- **Nie zrobione, bo wymaga Ciebie:**
  - „Publish” etykiety App Privacy (Apple prosi o oświadczenie, że odpowiedzi są prawdziwe).
  - „Add for Review”: wersja 1.0.0 razem z zakupem `letters.noads` i rankingiem, potem „Submit”. W nowym App Store Connect zakup i ranking dodaje się w tym samym oknie, nie na stronie wersji.
- **Stan „CANNOT_SELL”** w dostępności jest normalny przed pierwszym wydaniem (Glut miał to samo).

### 6. Google Play: gotowe (oprócz Twoich kroków)

- **Zapisane (czekają w „Przeglądzie publikowanych zmian”, wysyłka do Google należy do Ciebie):** polityka prywatności; reklamy: tak; dostęp do aplikacji bez ograniczeń; identyfikator reklamowy: tak (analityka, marketing); aplikacja instytucji państwowej: nie; funkcje finansowe: brak; zdrowie: brak; grupa docelowa: 18+; kategoria: Gry → Słowne; kraje wersji produkcyjnej: tylko Polska.
- **Bezpieczeństwo danych:** szyfrowanie w transmisji: tak; brak kont i logowania kontem zewnętrznym; pytanie o usuwanie danych (opcjonalne) zostawione puste.
  - Zbierane i udostępniane (AdMob), wymagane: przybliżona lokalizacja, interakcje z aplikacją, identyfikatory urządzenia (analityka, reklamy, zapobieganie oszustwom); dzienniki awarii i diagnostyka (analityka, zapobieganie oszustwom).
  - Tylko zbierane, opcjonalne: historia zakupów (analityka: zdarzenie zakupu w naszych statystykach), inne treści użytkowników (funkcje aplikacji: zgłaszane słowa).
- **Dane kontaktowe:** mkdev.appslab@gmail.com, www.mkdev.com.pl/apps/letters. Ta sekcja zapisuje się od razu („Zapisz i opublikuj”), ale aplikacja nie jest jeszcze publiczna.
- **Informacja o zasobach z AI:** w Play Console nie ma pola dla grafik ze sklepu ani gry. „Zawartość aplikacji” pyta tylko o aplikacje, które same generują treści AI, a Na Literę nie generuje. Nic do zaznaczenia.
- **Konto:** Mkdev AppsLab to konto organizacji, więc nie obowiązuje wymóg 14 dni testów zamkniętych.
- **Czeka na Ciebie** (panel: 9 z 12, brakują ocena treści i status przedsiębiorcy; trzeci punkt to kategoria z kontaktem, zapisana w nocy, panel może odświeżyć się później):
  - **Ocena treści (IARC):** wypełnienie kwestionariusza oznacza akceptację warunków IARC, dlatego zostawiłem to Tobie. Proponowane odpowiedzi: e-mail mkdev.appslab@gmail.com, kategoria „Gra”; przemoc, strach, seks, wulgaryzmy, narkotyki, hazard: nie; interakcja użytkowników lub udostępnianie treści: nie (ranking pokazuje tylko pseudonimy z Game Center / Play Games, bez czatu); udostępnianie lokalizacji: nie; zakupy cyfrowe: tak (`letters.noads`); reklamy: tak.
  - **Status przedsiębiorcy (DSA)** i warunki na poziomie aplikacji.
  - **„Przegląd publikowanych zmian” → „Wyślij do sprawdzenia”**, potem wydanie produkcyjne buildu 6 (versionCode 6) w Polsce.

### 7. Kontrola zgodności i zrzuty iPada: gotowe

- **Kontrola (`publisher`, tylko odczyt API i kodu, porównanie z poradnikiem app-store-compliance):** wersja 1.0.0 kompletna. Szczegóły:
  - build 6 VALID, bez szyfrowania, metadane pl, 4+ z reklamami, tylko POL, darmowa;
  - dane dla recenzenta, Game Center włączone;
  - `letters.noads` READY_TO_SUBMIT (zrzut do recenzji COMPLETE);
  - „Przywróć zakup” jest w Ustawieniach (wytyczna 3.1.1);
  - kolejność zgód: RODO przed ATT;
  - Google Play: karta, grafiki, internal z buildem 6, produkt aktywny tylko w PL.
- **Znaleziony brak:** gra działa na iPadzie (`TARGETED_DEVICE_FAMILY = "1,2"`), a w App Store Connect nie było zestawu zrzutów iPada. Bez niego nie da się wysłać wersji do recenzji. Zrobione:
  - zrzuty w 1032×1376@2 (układ gry mieści się w proporcjach 3:4, obejrzałem wszystkie 7);
  - karty 2064×2752 (`store/screens/ipad-13/`);
  - wgrane jako iPad 13″ (`APP_IPAD_PRO_3GEN_129`), wszystkie COMPLETE;
  - rozmiar `ipad-13` dopisany do domyślnych w `letters-shots.sh` i `letters-cards.sh`.

  Rano (2026-12-03) właściciel wybrał tylko iPhone'a: build 7 z `TARGETED_DEVICE_FAMILY = 1`, zestaw iPada usunięty z App Store Connect, karty `ipad-13` i rozmiar `ipad-13` usunięte ze skryptów. Android zostaje przy buildzie 6.
- **Ryzyka wskazane przez kontrolę, do Twojej oceny:**
  - nagranie ekranu dla recenzenta (Glut dostał „Information Needed”);
  - filtr treści reklam G/PG w AdMob przy ocenie 4+;
  - `PrivacyInfo.xcprivacy` gry nie wymienia danych: to w porządku, bo dane AdMob deklaruje manifest AdMob, a nasze statystyki są anonimowe i opisane w etykiecie App Privacy; dla pewności można je tam dopisać w kolejnej wersji;
  - Play może pokazać ostrzeżenie o braku zrzutów tabletów (nie są wymagane).
- **Status przedsiębiorcy w App Store (DSA):** to ustawienie konta, nie aplikacji. Glut i Bystrzakowo są w sklepie w UE, więc prawdopodobnie jest już złożony. Sprawdź w Business → Compliance, jeśli wersja nie pojawi się w Polsce.

## Lekcje z nocy

- Do skrzynki doszło 5 propozycji. Trzy są ode mnie: polityka prywatności w grze przed pierwszą wysyłką, które deklaracje Play wypełnia agent, a które właściciel, przyrostek Game Center bez spacji. Dwie są od `publisher`: zrzuty iPada a `TARGETED_DEVICE_FAMILY`, czego API sklepów nie pokazuje. Powtórek nie było.
- Skrzynka ma 40+ wpisów, w tym 3 przecieki i 2 powtórki sprzed nocy. Po przyjęciu nocy proponuję retro (`/retro games/letters`).

## Polecenia na rano

```sh
git log --oneline main..night/2026-12-02
git switch main && git merge night/2026-12-02
```

## Stan wyjściowy

- Gałąź startowa: `main` @ `8df8ee7`
- Pliki zmienione przed startem (nietknięte, niezacommitowane): `docs/lessons/inbox.md`, `docs/lessons/usage.tsv`, `.claude/launch.json`, `games/letters/scripts/school-balance.ts`. Skrypty `tools/store/letters-og.sh` i `letters-header.sh` powstały wieczorem w tej rozmowie i wchodzą do zadania 1.
- `pnpm check` przed startem: przechodzi (508 testów, guard ok).
- App Store Connect i Play Console zalogowane w Chrome.

## Odrzucone polecenia i przeszkody

- Ocena treści IARC w Play: samo wypełnienie oznacza akceptację warunków IARC, więc ją zostawiłem.
- App Privacy „Publish”: Apple prosi o oświadczenie, więc anulowałem i zostawiłem szkic.
- Przyrostek „ pkt” w Game Center: App Store Connect obcina zwykłą spację z przodu; rozwiązane rano twardą spacją (U+00A0).
- W nocy nic nie zostało odrzucone przez uprawnienia.
