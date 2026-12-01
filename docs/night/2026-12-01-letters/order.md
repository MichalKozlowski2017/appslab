# Zlecenie na noc: Na Literę, 2026-12-01

Gra: `games/letters`
Koniec zmiany: 07:00 (2.12)
Legion: tak (ikona, grafiki do sklepów)

## Cel nocy

Rano Na Literę ma być gotowa dla nowego gracza (z reklamami i zakupem, który je wyłącza), który jej nie zna: zrozumiała od pierwszego uruchomienia, z nową ikoną, z bogatszą zawartością (więcej kategorii specjalnych i jedna nowa aktywność), z kompletem grafik i tekstów do sklepów, a jeśli właściciel się zgodzi, także założona w obu sklepach z buildem testowym.

## Zadania

Kolejność = priorytet. Zadanie, które nie przejdzie bramek w 3 podejściach, zostaje odłożone.

### 1. Ikona i znak gry

- **Co:** `artist` generuje we Fluxie 4–6 wariantów ikony w stylu rysunkowym gry (zeszyt, długopis, kafel litery, `owner-21`), czytelnych w 60 px i w masce iOS/Android. Najlepszy wariant wpinam jako ikonę iOS, Androida (adaptive) i ekran startowy. Pozostałe warianty trafiają na arkusz do wyboru rano.
- **Gotowe, gdy:** ikona w `ios/App/App/Assets.xcassets` i `android/.../mipmap-*` jest podmieniona, arkusz wariantów leży w `docs/night/2026-12-01-letters/`, a podgląd w 60 px i 180 px jest obejrzany (bez cienkich kresek, które znikają).
- **Kto:** artist (Legion), sesja główna (wpięcie).
- **Zależy od:** nic. Start jako pierwsze, Legion pracuje w tle.
- **Nie ruszać:** grafik w grze (`public/art/sketch/`).

### 2. Pierwsze uruchomienie dla nowego gracza

- **Co:** gracz, który nie zna gry, ma zrozumieć bez instrukcji obok:
  - co to otwarty arkusz w Szkole: kilka słów w kolumnie, premia za komplet, malejące punkty za dodatkowe, przeciwnik-bot gra do końca;
  - co znaczy gwiazdka kolumny specjalnej;
  - czym są litera dnia, Szkoła i trening.
  
  Krótkie karty albo podpowiedzi w miejscu, za pierwszym razem, z możliwością pominięcia. Zasady liczenia mają być widoczne (`owner-28`), a komunikaty nie mogą leżeć na klawiaturze (`owner-26`). Do tego przegląd pustych stanów i tekstów menu pod kątem kogoś, kto widzi grę pierwszy raz.
- **Gotowe, gdy:** playtester w roli „pierwszy raz, dorosły, zna papierowe państwa-miasta” przechodzi od świeżej instalacji do pierwszego pojedynku i litery dnia, umie powiedzieć, za co dostał punkty, i nie zgłasza nic na poziomie „blokuje”. Zrzuty przejścia są w raporcie.
- **Kto:** sesja główna.
- **Zależy od:** nic.
- **Nie ruszać:** zasad punktacji arkusza (`SHEET_RULES`), litery dnia (zamrożone wejścia `calendar.ts`).

### 3. Więcej kategorii specjalnych

- **Co:** trzy nowe kolumny specjalne obok marek samochodów: **Zawód**, **Sport** (dyscypliny) i **Potrawa**. Każda to ręczna lista z poziomami 3/2/1 i aliasami (bez liczby mnogiej tam, gdzie nie pasuje), z listą must-know oraz przepuszczona przez testy złote (literówki, sklejanie, dłuższe aliasy). Kolumna specjalna nadal wypada w około 1/4 rund Szkoły, losowana spośród tych, które pasują do litery. Do tego statystyki: kolekcja słów pokazuje też kategorie specjalne.
- **Gotowe, gdy:**
  - `pnpm check` przechodzi;
  - każda kategoria pasuje do co najmniej 10 liter bębna (`specialFits`, lista przypięta w teście);
  - bot daje z każdą kategorią wynik w granicach ±5% od rund bez niej (poziomy 1, 5, 9, 13);
  - zrzut rundy z każdą nową kolumną jest obejrzany.
- **Kto:** sesja główna (listy, kod), balancer tylko gdy wynik wyjdzie poza ±5%.
- **Zależy od:** nic.
- **Nie ruszać:** litery dnia, listy i trybu klasycznego.

### 4. Nowa aktywność: dziennik ocen i świadectwo miesiąca

- **Co:** z analizy `docs/na-litere-wciaganie.md` (4.3, „Miesiąc”):
  - ekran dziennika: kalendarz miesiąca z oceną 1–6 litery dnia na każdy dzień;
  - świadectwo miesiąca (średnia, najlepszy dzień, seria, „z wyróżnieniem” przy wysokiej średniej) jako ładna karta do udostępnienia;
  - wejście z menu albo ze statystyk.
  
  Bez serwera, z zapisu postępu. Nagrody kosmetycznej nie budujemy; ewentualny pomysł opisz w raporcie.
- **Gotowe, gdy:**
  - logika ocen i świadectwa jest w `sim/` z testami;
  - zrzuty dziennika są obejrzane: pusty, w połowie miesiąca, pełny miesiąc (dane wstrzyknięte w `eval`), na małym i dużym ekranie;
  - karta świadectwa daje się udostępnić tak jak karta wyniku.
- **Kto:** sesja główna, artist ewentualnie po element zdobniczy świadectwa (pieczęć, ramka).
- **Zależy od:** nic.
- **Nie ruszać:** zasad oceny dnia (`grade.ts`), poza ich odczytem.

### 4a. Reklamy i zakup wyłączający reklamy (decyzja właściciela przy akceptacji zlecenia)

- **Co:** zgodnie z `docs/na-litere.md` (decyzje 2026-12-01) i `owner-15`:
  - baner na dole menu i podsumowania;
  - reklama pełnoekranowa między pojedynkami Szkoły, najwyżej co 3. rundę i nie po pobitym rekordzie;
  - nigdy w trakcie rundy, w literze dnia ani z nagrodą;
  - jednorazowy zakup „bez reklam” z przywracaniem;
  - zgoda na reklamy (UMP/ATT) tak jak wymagają sklepy.
  
  Wtyczki biorę te same, których używają już inne gry w repo (`@appslab/core`: `ads`, zakupy jak w Bystrzakowie). W buildach testowych idą testowe identyfikatory Google, a prawdziwe ID AdMob i produkt w sklepach czekają na właściciela.
- **Gotowe, gdy:**
  - na symulatorze iOS i w APK widać testową reklamę w dozwolonych miejscach, a w rundzie nie widać jej nigdy;
  - zakup (sandbox albo atrapa w przeglądarce) wyłącza reklamy i przetrwa restart;
  - `pnpm check` przechodzi;
  - recenzja kodu nie zgłasza błędów;
  - raport ma listę „przed wydaniem”: konto i ID AdMob, produkt w sklepach z ceną, etykiety prywatności.
- **Kto:** sesja główna.
- **Zależy od:** nic (przed zadaniem 7, żeby build testowy miał reklamy).
- **Nie ruszać:** cen i produktów w sklepach.

### 5. Słowniki i porządki

- **Co:**
  - zgłoszenia właściciela ze strony słownika (artefakt, kolekcja `reports`): każde rozpatrzone, ze zmianą w danych albo uzasadnieniem w raporcie (zgłoszenia właściciela to jego decyzje, `owner-23`);
  - poprawka sklejania Fasola + FSO z recenzji;
  - usunięcie martwej klasycznej ścieżki rankingowej w `RoundScene` i `SummaryScene` (Szkoła gra otwarty arkusz);
  - ponowne zbudowanie i opublikowanie strony słownika z zakładką marek i nowymi kategoriami (to ta sama prywatna strona właściciela, aktualizacja pod tym samym adresem).
- **Gotowe, gdy:** `pnpm check` przechodzi, recenzja kodu nie zgłasza błędów, a raport ma tabelę zgłoszeń z rozstrzygnięciem każdego.
- **Kto:** sesja główna.
- **Zależy od:** 3 (strona słownika na końcu).
- **Nie ruszać:** zgłoszeń graczy w `letters-stats`: przeglądamy je razem z właścicielem.

### 6. Sklepy: grafiki, teksty, polityka prywatności

- **Co:** skill `store-graphics`:
  - zrzuty App Store 6,9" i 6,5" oraz Google Play telefon, karty z podpisami po polsku, pokazujące Szkołę, literę dnia, stemple, kategorię specjalną i dziennik;
  - grafika główna Google Play 1024×500 i podgląd przycięć (Play tnie do 16:9, nagłówek App Store pokazuje górny środek);
  - teksty z `docs/na-litere-sklep.md` zaktualizowane o Szkołę, otwarty arkusz, kategorie specjalne i dziennik;
  - szkic polityki prywatności (anonimowe zgłoszenia słów, bez kont, bez reklam w 1.0) w `docs/`; strony mkdev w nocy nie publikujemy.
- **Gotowe, gdy:** komplet plików w `games/letters/store/` (albo w miejscu, którego używa skill) w wymaganych rozmiarach, arkusz podglądu obejrzany, a teksty mieszczą się w limitach znaków (sprawdzone skryptem).
- **Kto:** sesja główna, artist (tło grafiki głównej).
- **Zależy od:** 1, 2, 3, 4 (zrzuty na końcowej wersji; w razie braku czasu robimy je na tym, co jest).
- **Nie ruszać:** nic w sklepach w tym zadaniu.

### 7. Sklepy: założenie aplikacji i buildy testowe (tylko za zgodą z sekcji „Dodatkowe zgody”)

- **Co:**
  - wersja 1.0.0, nowe numery buildów;
  - założenie aplikacji „Na Literę” w App Store Connect i w Google Play Console (przeglądarka właściciela, przez agenta `publisher`; API tam nie sięga);
  - podpisany build iOS do TestFlight (grupa wewnętrzna „Ja”) i podpisany AAB na test wewnętrzny Google;
  - wpisanie szkicu karty sklepu (teksty, zrzuty, ikona) bez wysyłania do recenzji.
- **Gotowe, gdy:** `asc.ts status` i `play.ts status` pokazują build, a raport ma listę tego, co zostało do zrobienia przed recenzją (deklaracje, polityka prywatności, ceny).
- **Kto:** publisher (przeglądarka, API), sesja główna (buildy).
- **Zależy od:** 1, 6 (karta sklepu), reszta może dojść w kolejnym buildzie.
- **Nie ruszać:** recenzji Apple, wydania produkcyjnego, cen, produktów w aplikacji.

### 8. Przegląd końcowy

- **Co:**
  - playtester przechodzi całą grę jako nowy gracz na 375×667, 393×852 i 440×956, też w webkit;
  - recenzja kodu całej nocy;
  - poprawki;
  - wgranie na iPhone'a właściciela (jeśli jest podłączony);
  - nagranie rundy do raportu.
- **Gotowe, gdy:** nie ma zgłoszeń „blokuje”, `pnpm check` przechodzi, a raport jest kompletny.
- **Kto:** sesja główna, playtester, code-reviewer.
- **Zależy od:** wszystkie.
- **Nie ruszać:** —

### 9. Nowe funkcje i atrakcje (dopisane przez właściciela w trakcie nocy)

- **Co:** właściciel (22:30): „jak zrobisz robotę, to możesz się zastanowić nad nowymi funkcjonalnościami i atrakcjami”. Po zadaniach 1–8 w kolejności:
  - `concept-designer` (kilka instancji z różnym nastawieniem) proponuje nowe atrakcje;
  - wybieram tanie i bezpieczne, które nie wymagają decyzji o gustach ani serwera, i buduję je z tymi samymi bramkami;
  - resztę opisuję w raporcie jako propozycje do wyboru.
- **Gotowe, gdy:** każda zbudowana atrakcja przeszła bramki, a raport ma listę propozycji z kosztem.
- **Kto:** sesja główna, concept-designer.
- **Zależy od:** 1–8.
- **Nie ruszać:** jak w pozostałych zadaniach.

## Decyzje z góry

- **Zarabianie w 1.0** → reklamy poza rundą i zakup wyłączający reklamy (właściciel przy akceptacji: „Akceptuję, ale z reklamami”). Nowa zależność AdMob i zakupów jest dozwolona. Bez konta AdMob: identyfikatory testowe i miejsce na prawdziwe. Cena zakupu: propozycja w raporcie, nie wpisujemy jej w sklepach.
- **Nazwa w sklepach** → „Na Literę”, a gdy zajęta: „Na Literę: gra słowna”. Bundle `com.mkdev.letters`, SKU `letters`.
- **Wiek i kategoria** → Gry / Słowne, 4+ (albo 9+, jeśli kwestionariusz tak wyjdzie), bez reklam.
- **Ikona** → wpinam najlepszy wariant według czytelności w 60 px i zgodności ze stylem; reszta czeka na wybór rano.
- **Kategorie specjalne** → częstość zostaje 1/4; nowe kategorie mają zwykłą punktację (jak marki).
- **Modele aut** (Polonez, Syrena, Warszawa) → zostają, Maluch i modele zagraniczne nie.
- **Tekst na ekranie** → tylko po polsku w `locales/pl.ts`; angielskiej wersji w nocy nie robimy.
- **Gdy zadanie 7 utknie** w przeglądarce (np. weryfikacja, nowa umowa do akceptacji) → stop, opis w raporcie, nic nie akceptujemy za właściciela.

## Do wyboru rano

- Ikona: arkusz wariantów (zadanie 1).
- Wygląd świadectwa miesiąca: 2 warianty, jeśli tanio.
- Grafika główna Google Play: 2–3 warianty.

## Dodatkowe zgody na tę noc

Domyślnie: commity tylko na `night/2026-12-01`, bez pusha, bez sklepów, bez płatnych usług.

Zgody potwierdzone przez właściciela 2026-12-01 wieczorem:

- Zadanie 7: założenie aplikacji w App Store Connect i Google Play Console (także oświadczenia przy tworzeniu aplikacji w Google), build do TestFlight (grupa wewnętrzna) i na test wewnętrzny Google, szkic karty sklepu. Bez recenzji, bez wydania i bez cen.
- Zadanie 4a: nowe zależności (AdMob, zakupy).
- Zadanie 5: aktualizacja prywatnej strony słownika (artefakt) pod tym samym adresem.
- Przed startem: commit wieczornych zmian (wygląd premium, marki samochodów) na `main`, bez pusha.
