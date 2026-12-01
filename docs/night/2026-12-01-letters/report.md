# Raport z nocy: Na Literę, 2026-12-01

Gałąź: `night/2026-12-01` · Zlecenie: `order.md` · Zmiana: 1.12 22:00 – (w toku)

## Podsumowanie

(w toku)

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. Ikona i znak gry | gotowe | `9ee2f60` |
| 2. Pierwsze uruchomienie | gotowe | `3ba5a7f`, `458f983` |
| 3. Więcej kategorii specjalnych | gotowe | `0bd4b8f`, `9f22425`, `34d1dfe` |
| 4. Dziennik ocen i świadectwo | gotowe | `6f725c2`, `df87e4b`, `bd3edab` |
| 4a. Reklamy i zakup | gotowe | `f854966`, `c0289c8`, `b93b256`, `122733c` |
| 5. Słowniki i porządki | gotowe | `d5e0c33`, `9f22425` |
| 6. Grafiki i teksty do sklepów | gotowe | `017171b` |
| 7. Sklepy: aplikacje i buildy testowe | gotowe (TestFlight: dodanie testera w toku) | `0d2dc00`, `6c1d70a` |
| 8. Przegląd końcowy | w toku | |
| 9. Nowe atrakcje | gotowe (bramki w toku) | `d24279e`, `020fcac`, `0831000` |

## Zobacz

## Pytania do Ciebie

## Czeka na Ciebie

## Zadania

### 2. Pierwsze uruchomienie: gotowe

- **Zrobione:**
  - karty z zasadami przed pierwszym wejściem w Szkołę, literę dnia, listę i trening (`src/intro.ts`, `src/sim/intro.ts`);
  - liczby w kartach biorą się z zasad gry, a test pilnuje, że każda linia istnieje;
  - notka przy pierwszej kolumnie specjalnej z przykładami (np. Fiat, Toyota);
  - dymek rozgrzewki zszedł z zegara i punktów;
  - zapis ma pole `intro` (z migracją).
- **Bramki:** check ok. Playtester: nic blokującego, cztery uwagi „do poprawy”, poprawione. Recenzja: dwa błędy, poprawione:
  - na iPadzie karta wychodziła poza ekran i blokowała Szkołę, teraz się zmniejsza, a stuknięcie w tło też zamyka kartę;
  - karta dnia źle mówiła, z czego jest ocena.
  
  Podejść: 2.
- **Decyzje techniczne:** karta nie pokazuje się przed już zaczętą literą dnia, bo jej zegar biegnie w tle.
- **Zostało:**
  - bęben litery przez ok. 1–2 s ignoruje klawisze; to celowo, ale playtester to zauważył;
  - jednorazowo pusty ekran w playteście z błędem `Unexpected token '<'`, nieodtworzony, prawdopodobnie przeładowanie serwera Vite.
- **Zrzuty:**
  - `/Users/michal/Sites/appslab/.shots/intro/school/1-card.png`;
  - `/Users/michal/Sites/appslab/.shots/intro2/ipad/1-card.png`;
  - `/Users/michal/Sites/appslab/.shots/intro2/note3/1-note.png`.

### 3. Więcej kategorii specjalnych: gotowe

- **Zrobione:**
  - Zawód (256 haseł z formami żeńskimi), Sport (169), Potrawa (237): ręczne listy w `data/`, poziomy popularności 3/2/1;
  - kolumna specjalna wypada w ok. 1/4 pojedynków Szkoły i jest losowana spośród czterech kategorii (z markami);
  - kolekcja słów w statystykach pokazuje wszystkie 10 kategorii.
- **Liczby:**
  - litery, na które kategoria pasuje (przypięte testem): marki 12, zawody 19, sport 12, potrawy 15;
  - bot z kolumną specjalną ma wynik od −0,8% do −3,7% względem rund bez niej (poziomy 1, 5, 9, 13).
- **Bramki:** check ok (457 testów). Test złoty: 27 nowych par z tej samej znanej klasy przedłużeń po pauzie (Tort + T… → Tortellini), przypięte.
- **Decyzje techniczne:** usunąłem „MMA” i „Formuła 1”, bo nie da się ich wpisać: klawiatura połyka drugą literę M na początku, a cyfr nie ma. MMA zostało jako alias „mieszanych sztuk walki”.
- **Do przejrzenia przez Ciebie:** listy układałem z pamięci, więc warto je przejrzeć na stronie słownika (zadanie 5 ją odświeży).

### 3. Kategorie specjalne: poprawki po recenzji

- **Co wyszło w recenzji:** skrypty przepuściły każdą pisownię przez arkusz, ok. 210 tys. symulacji. Znalazły:
  - formy dłuższe o 1–2 litery (Aktorka, Naleśniki, Marchewka) przy szybkim pisaniu oddawały końcówkę następnemu słowu;
  - aliasy krótsze o literę (pieróg, naleśnik) zjadały drugą literę następnego słowa;
  - brakowało oczywistych haseł („Kotlet”, „Prokurator”, „Wędkarstwo”);
  - „MMA” było nie do wpisania.
- **Poprawione:**
  - reguła w `list.ts`: cały dłuższy alias zostaje przy stemplu także bez pauzy, chyba że jego litery z następną zaczynają znane słowo w kolumnie docelowej. Test złoty wpisuje teraz każdą dłuższą formę każdą drogą końca słowa. 5 przypiętych sklejeń zniknęło, żadne nie doszło;
  - krótkie aliasy usunięte, dopisane brakujące hasła, usunięte nie-potrawy i wątpliwe zawody i sporty.
- **Litery:** zawody 20, sport 13, potrawy 15, marki 12. Bot z kolumną specjalną ma wynik od 0 do −3,5% względem rund bez niej.

### 1. Ikona: gotowe

- **Zrobione:** artysta wygenerował we Fluxie 21 kandydatów w 7 kierunkach. Wpiąłem #1: żółty kafel bębna z granatową literą A narysowaną markerem na kratce, czytelny w 60 px, bez połysku (`owner-21`). Ikona jest w iOS (1024, bez alfy) i w Androidzie (zwykła, okrągła i adaptacyjna).
- **Do wyboru:** arkusz 12 wariantów w `/Users/michal/Sites/appslab/docs/night/2026-12-01-letters/icons.jpg`, pliki zastępcze w `games/letters/art-src/icon-v2-2.png` i `icon-v2-3.png`.

### 4. Dziennik ocen i świadectwo miesiąca: gotowe

- **Zrobione:**
  - kalendarz miesiąca z oceną 1–6 każdej litery dnia (szóstki na złoto, dziś w kółku), przewijany po miesiącach;
  - pod kalendarzem średnia, szóstki, dni z oceną i najdłuższa seria;
  - świadectwo z czerwonym paskiem i napisem „z wyróżnieniem” od średniej 4,75 przy co najmniej 10 ocenach, z najlepszym dniem i pieczęcią; można je udostępnić jako obrazek;
  - wejście z przycisku „Dziennik” w statystykach i przez stuknięcie oceny na karcie dnia w menu;
  - logika w `sim/journal.ts` z testami.
- **Bramki:** recenzja znalazła dwa błędy na iPadzie (treść poza ekranem, nakładka po obrocie), oba poprawione. Poprawione też drobiazgi: dni z przyszłości po cofnięciu zegara nie liczą się, puste miesiące wypadają z listy, ekran zauważa północ. Zapisana powtórka `owner-25`.
- **Zrzuty:** `/Users/michal/Sites/appslab/.shots/journal2/768x1024@2/1-nov.png` i `/Users/michal/Sites/appslab/.shots/journal/c-375x667@2/1-cert.png`.

### 4a. Reklamy i zakup „Usuń reklamy”: gotowe (identyfikatory testowe)

- **Zrobione:**
  - AdMob z identyfikatorami testowymi Google;
  - zgody RODO i ATT pojawiają się przy pierwszym menu, nigdy nad rundą, a dopiero po nich logowanie do Game Center;
  - baner tylko w menu, statystykach, dzienniku, ustawieniach i podsumowaniach treningu i Szkoły, nigdy między kartkami litery dnia;
  - reklama pełnoekranowa przed co 3. pojedynkiem albo rundą, nigdy po rekordzie tygodnia, a gra czeka na jej zamknięcie;
  - zakup „Usuń reklamy” (`letters.noads`) z przywracaniem i ustawieniami prywatności reklam; reset postępu zachowuje zakup.
- **Sprawdzone na symulatorze iOS:** formularz zgody, polskie pytanie o śledzenie, testowy baner Google, przyciski podsumowania przesunięte nad baner. Zakup sprawdzony tylko na atrapie w przeglądarce (`?iapmock`).
- **Bramki:** recenzja znalazła dwa poważne błędy, oba poprawione:
  - wtyczka kończy `showInterstitial` przy pokazaniu reklamy, więc pojedynek startował pod nią. Poprawka jest w `packages/core/src/ads.ts`: czekanie na `Dismissed` (to dotyczy też Gluta);
  - przyciski w ustawieniach chowały się pod banerem albo poza ekranem iPada.
  
  Z simulatora wyszedł też formularz zgody nad pierwszą rundą, poprawiony.
- **Przed wydaniem (Ty):** konto AdMob i prawdziwe ID (`src/ads.ts`, `Info.plist`, `AndroidManifest.xml`), produkt `letters.noads` w obu sklepach z ceną, etykiety prywatności (reklamy, identyfikator urządzenia).

### 5. Słowniki i porządki: gotowe

- **Zgłoszenia ze strony słownika:** kolekcja `reports` jest pusta, więc nie było czego rozpatrywać.
- **Martwa klasyczna ścieżka rankingowa usunięta:** −404 linie; duch klasycznej kartki, dogrywka, podsumowanie pojedynku i 8 nieużywanych tekstów.
- **Fasola + FSO:** to ta sama znana klasa przedłużeń po pauzie, zostawiona.
- **Strona słownika:** odświeżona z zakładkami marek, zawodów, sportu i potraw: https://claude.ai/artifact/TSGHiD8jJ3JkoqDkJ99nRr

### 6. Grafiki i teksty do sklepów: gotowe

- **Karty:** 7 kart w stylu zeszytu dla iPhone'a 6,9" i 6,5" oraz Androida, w `games/letters/store/screens/`. Podpis jest w foncie gry na żółtym markerze, zrzut w granatowej ramce. Kolejność:
  1. pojedynek w trakcie;
  2. wygrany pojedynek 494 : 210;
  3. menu z oceną dnia i serią 30 dni;
  4. kolumna marek;
  5. dziennik;
  6. świadectwo;
  7. lista 17 miast.
- **Skrypty** (odtworzą zestaw po każdej zmianie gry): `tools/store/letters-shots.sh`, `letters-cards.sh`, `letters-card.sh`, `letters-feature.sh`.
- **Grafika główna Google Play** (`store/feature-graphic.png`): tło z Fluxa, tytuł jak w menu, podpis „Ile słów na literę zdążysz w minutę?”. Mieści się w kadrze 16:9 (`/Users/michal/Sites/appslab/.shots/crops/feature-graphic-play-overlay.jpg`).
- **Teksty:** `store/listing.md` z nazwą, podtytułem, krótkim opisem, opisem, słowami kluczowymi, podpisami kart i odpowiedziami do formularzy (prywatność, wiek, zakup); limity znaków sprawdzone.
- **Polityka prywatności:** szkic w `store/privacy-letters.mdx`, gotowy do mkdev, nieopublikowany.
- **Uwaga:** na odcisku stempla w tle grafiki głównej jest drobny pseudonapis z Fluxa. W skali sklepu jest blady, ale warto rzucić okiem.

### 7. Sklepy: gotowe

- **App Store Connect:**
  - założona aplikacja „Na Literę” (Apple ID 6841696767, bundle `com.mkdev.letters` zarejestrowany z In-App Purchase i Game Center);
  - wersja 1.0 w stanie przygotowania, wydanie ręczne;
  - wpisane: podtytuł, tekst promocyjny, opis, słowa kluczowe, kategoria Gry → Słowne, 7 zrzutów na każdy z dwóch rozmiarów iPhone'a;
  - build 1.0.0 (1) wgrany i przetworzony (VALID), z opisem „What to Test”;
  - grupa TestFlight „Ja” (wewnętrzna, wszystkie buildy) założona. API nie pozwala dodać testera wewnętrznego, więc dodaje Cię agent w przeglądarce (wynik niżej).
- **Google Play Console:**
  - założona aplikacja „Na Literę: gra słowna” (konto Mkdev AppsLab, oświadczenia przy tworzeniu zaakceptowane zgodnie ze zgodą);
  - główna karta sklepu z tytułem, opisami, ikoną, grafiką główną i 7 zrzutami;
  - test wewnętrzny z listą „Glut testy”;
  - podpisany AAB 1.0.0 (versionCode 1) wgrany na ścieżkę internal.
- **Klucz uploadu Androida:** `~/.appslab-keys/letters-upload.jks` z hasłami w `letters-upload.properties`. **Zrób kopię zapasową**, bez niego nie wgrasz aktualizacji.
- **Tablica tygodnia:** poprawiony opis zakresu na 0–1500 (stary 0–460 odrzucałby prawdziwe wyniki otwartego arkusza).

### 9. Nowe atrakcje

Trzy instancje projektanta zaproponowały 17 atrakcji (nawyk i powroty, gra z innymi, świeżość rundy). Zbudowałem trzy tanie, bez serwera i bez decyzji o guście:

- **Abecadło:**
  - każda z 16 liter dnia ma Twoją najlepszą ocenę, a karta w dzienniku pokazuje wszystkie (ile razy grana);
  - po ocenie dnia menu pisze „nowy rekord litery K” albo „rekord K: 6”;
  - zebranie wszystkich liter to średnio ok. 54 dni.
- **Wynik tekstem:**
  - „Udostępnij wynik” dołącza do obrazka tekst jak w Wordle: data, litera, punkty i ocena, kratki w kolorach stempli (bez odpowiedzi), seria i adres gry;
  - adres `https://mkdev.com.pl/apps/letters` jeszcze nie istnieje.
- **Zadania dnia:**
  - trzy zadania dziennie, takie same dla wszystkich; pierwsze to zawsze litera dnia, najwyżej jedno ze Szkoły, żadne nie wymaga wygranej;
  - spełniają się w zwykłej grze, nie dają punktów ani rankingu;
  - w menu linijka „Zadania dnia: 1 z 3 ›” z kartą, a po rundzie notka u góry.

Pozostałe propozycje do wyboru (koszt, co wymaga Twojej decyzji):

| Atrakcja | Co to | Koszt | Blokuje |
|---|---|---|---|
| Przy stole (jeden telefon, 2–6 osób) | wszyscy grają tę samą literę po kolei, potem wspólne czytanie kartek: to samo słowo u dwóch osób przekreślone i warte mniej, sporne słowa rozstrzyga stół | ok. 1 noc | zasady liczenia (10/5 jak na papierze?) i miejsce w menu |
| Sprawdzian „bez oczywistych” | pojedynek o awans: najpopularniejsza odpowiedź w każdej rubryce wykreślona (jak w Tabu); duch gra pod tą samą regułą | pół nocy | czy zawsze przy promocji |
| Łańcuch | pojedynek na ostatnią literę (Kanada → Albania → …), 124 państwa kończą się na A, a tylko 18 na nie zaczyna | 1–1,5 nocy | czy czwarty tryb |
| Przypomnienie z literą dnia | lokalne powiadomienie o wybranej godzinie, tylko gdy dziś nie grałeś, cichnie po 7 dniach | mały | zgoda na powiadomienia i nową wtyczkę |
| Wyzwanie dla znajomego linkiem | jego duch na Twojej kartce | 1 noc + linki uniwersalne | publikacja plików na mkdev |
| Tydzień w zeszycie | kartka podsumowania tygodnia do udostępnienia | mały | nic |
| Jak wszyscy | druga zagadka dnia: zgadnij 6 najczęstszych odpowiedzi | średni | przegląd danych z Tobą |
| Albumy z mianownikiem | Stolice 37/195, Miasta wojewódzkie 12/18 | średni–duży | dane do przejrzenia |

## Stan wyjściowy

- Gałąź startowa: `main` @ `ae86478`. Wieczorne zmiany (wygląd premium, marki samochodów) zacommitowane przed startem za Twoją zgodą: `84b7bd9`, skrzynka lekcji `ae86478`. Bez pusha.
- Pliki zmienione przed startem: brak.
- `pnpm check` przed startem: przechodzi (451 testów, guard ok).
- Zgody z akceptacji zlecenia: reklamy w 1.0 (nowe zależności dozwolone), sklepy (założenie aplikacji, TestFlight, test wewnętrzny Google, szkic karty, bez recenzji i cen), strona słownika.

## Odrzucone polecenia i przeszkody

## Lekcje z nocy

## Rano

```sh
git log --oneline main..night/2026-12-01      # co zrobiła noc
git switch main && git merge night/2026-12-01 # przyjąć wszystko
git switch main && git branch -D night/2026-12-01   # odrzucić wszystko
```
