# Na Literę: koncepcja

Status (2026-11-30): **prototyp, etap 1 na iPhonie właściciela** (`games/letters`, szczegóły w jego `README.md`). Koncepcja wybrana z zestawienia w `docs/new-game-concepts.md`, potem poprawiona po krytyce świeżej instancji `concept-designer` (zmiany na końcu dokumentu). Nazwa „Na Literę” jest robocza. Slug roboczy: `games/letters`, bo nazwy w kodzie są po angielsku.

## Ustalenia z właścicielem (2026-11-30)

- **Gra dla dorosłych.** Klimat szybki i dynamiczny, nie spokojny.
- **Serce gry: statystyki innych graczy.** Po rundzie widzisz, ilu graczy wpisało to samo co ty.
- **Rubryki dnia:** codziennie 4 kategorie z większej puli i jedna **dzika rubryka**: dowolne słowo na literę. Zestaw jest taki sam dla wszystkich.
- **Polskie znaki:** klawiatura ma ą, ć, ę, ł, ń, ó, ś, ź, ż w osobnym rzędzie.
- **Klawiatura własna, w grze.** Systemowa odpada: pasek podpowiedzi słów, zasłanianie ekranu, brak reakcji na stuknięcie.
- **Głos na później:** możliwy tryb imprezowy „Na głos”, gdy podstawowa gra się obroni.
- **Poprawki z krytyki przyjęte:**
  - płatne jest archiwum zamiast gry swobodnej;
  - punkty to podstawa plus rzadkość;
  - ranking dnia liczy nasz serwer;
  - prototyp ma dwa etapy, z prawdziwymi testerami.

## Jedno zdanie

Państwa-miasta w minutę: losujesz literę, wpisujesz pięć odpowiedzi na czas, a potem widzisz, ilu graczy w Polsce wpadło na to samo.

## Runda (60 sekund)

1. **Bęben** losuje literę: kręci się, zwalnia i staje z łupnięciem.
2. **Zeszyt** ma 5 rubryk, np. Państwo, Owoc, Zawód, Rzeka i ★ Dowolne słowo. Pod spodem jest klawiatura, a nad zeszytem licznik 60 s. Pusta rubryka podpowiada, czego oczekuje („rzeka na K”, „dowolne słowo na K, min. 4 litery”).
3. **Wpisywanie:** aktywna rubryka jest podświetlona, a stuknięcie w inną rubrykę ją wybiera. Pierwszą literę gra wpisuje sama i wyraźnie ją wyróżnia.
4. **Stempel:** wpisane słowo, które jest w słowniku rubryki, dostaje stempel. Stempel ma mocny efekt: wibrację, dźwięk i krótki hitstop. Jego kolor albo poziom od razu pokazuje rzadkość odpowiedzi (np. brąz, srebro, złoto). Kursor przeskakuje do następnej pustej rubryki. Przycisku „zatwierdź” nie ma.
5. **Stemplowaną rubrykę można poprawić.** Stuknięcie w nią otwiera ją ponownie: gracz może zamienić odpowiedź na rzadszą albo naprawić przedwczesny stempel.
6. **Pułapka przedrostków:** „Koło” to miasto, ale też początek „Kołobrzegu”; „Nowa” zaczyna kilkanaście nazw. Jeśli słowo z listy jest początkiem dłuższego słowa z listy, stempel wchodzi dopiero po krótkiej pauzie w pisaniu (ok. 0,6 s, do strojenia) albo po klawiszu „gotowe”. W pozostałych przypadkach wchodzi od razu.
7. **Trzy stany bez stempla wyglądają różnie:**
   - czekanie na przedrostek: pulsujące kropki;
   - słowo spoza słownika: po pauzie szare „nie znam” z przyciskiem „to powinno się liczyć”;
   - za krótkie albo niepełne słowo: brak sygnału.
8. **Ogonki nie są wymagane, ale tylko wewnątrz słowa.** „Lodz” zalicza „Łódź” w rundzie na Ł, ale w rundzie na L już nie. Litera rundy jest wpisana i nie podlega normalizacji, więc w rundzie na L nie da się wpisać „Łodzi”, a na Z „Żaby”.
9. **Spacja i myślnik** są na klawiaturze (Nowy Jork, Bielsko-Biała). Normalizacja ignoruje różnice w spacjach i myślnikach („bielsko biala” zalicza).
10. **Koniec rundy:** po 60 s albo po wypełnieniu wszystkich rubryk.
11. **Podsumowanie**, karta po karcie:
    - twoja odpowiedź i jej punkty;
    - „wpisało to 3% graczy”;
    - przy pustej rubryce „mogłeś wpisać…”: popularna odpowiedź, a nie najrzadsza (zob. Uczciwość).

**Dynamika:** licznik pulsuje i przyspiesza w ostatnich 10 s, a szybkie stemple jeden po drugim dają serię z narastającym dźwiękiem i efektem. Czas i seria **nie dają punktów** (zob. Punkty), ale czas rozstrzyga remisy. Dynamika jest w odczuciu, a ranking mierzy pomysłowość.

## Punkty

**Od 2026-12-01 (analiza `docs/na-litere-wciaganie.md`, decyzja właściciela „oba, od punktacji”):**
- Stempel = **50 + 10 × rzadkość** (50–100 pkt), litera dnia max 400.
- **Próg „znane słowo”:** słowa do 3 liter, imiona poniżej 200 osób w PESEL i miasta poniżej 40 (popularność w słowniku) dostają stempel, ale rzadkość najwyżej 1. Nic nie wypada ze słownika.
- **Gra rankingowa:** +1 pkt za każdą sekundę zapasu po komplecie (max 460); słowo ostemplowane już w tej rubryce w tym tygodniu daje tylko 50 pkt i szary stempel „było”. Tydzień jak tablica Play Games: od niedzieli 07:00 UTC.
- **Seria:** jeden opuszczony dzień na 7 jest wybaczany.
- Litera dnia i trening: bez premii za tempo i bez świeżości.

**Rzadkość słów pospolitych (od 2026-12-02, decyzja właściciela „Tak, wprowadź”):**
- Zwierzęta, rośliny, owoce i warzywa, zawody, sporty, potrawy: udział graczy liczony ze średniej z częstości słowa w polskich tekstach (wordfreq, skala Zipfa, dane CC BY-SA 4.0, `data/word-freq.json` z `scripts/dict-check/layer1.py --freq`) i ręcznego poziomu 1–3 zamienionego na tę skalę (3,6 / 2,6 / 1,6), waga po 0,5, stromość 0,7 (`dictionary.ts`, `shareWeight`). Udział stempli prawie bez zmian (brąz/srebro/złoto 33/43/24% → 32/46/23%); zmienia się, które słowo dostaje który stempel (pizza, banan, szef taniej; kałamarnica, brukselka drożej).
- Imiona (PESEL), miasta (ludność), państwa (Wikipedia) i marki aut bez zmian.
- Słowo spoza wordfreq liczy się jak częstość 1 (dolna granica listy), słowo bez wpisu w `word-freq.json` (np. dodane ze zgłoszeń) jak jego poziom.
- Czekanie na dłuższe słowo podczas pisania („Mysz” czeka na „Myszołów”) dalej zależy tylko od poziomu ręcznego, nie od częstości.
- Odrzucone: ocena rzadkości modelem językowym na Legionie (Bielik 11B). Pojedyncze odpowiedzi zbiegały się w jedno słowo, listy miały ślepe plamy i błędy. Docelowo rzadkość z prawdziwych odpowiedzi graczy (wymaga zgody, polityki prywatności i serwera).

**Rzadkość państw (od 2026-12-02, decyzja właściciela „Tak, wprowadź” po pytaniu o Dominikę za 60 pkt):**
- Liczba wersji językowych Wikipedii jest dla państw prawie płaska (Dania 400, Dominika 268), a na literze z kilkoma państwami nawet nieznane dostawało tanią rzadkość. Teraz udział wyznacza ręczny poziom (`data/country-tiers.json`: 74 państwa na 3, 75 na 2, reszta 1), a liczba języków rozdziela tylko państwa w obrębie poziomu (±0,3).
- Litera liczy się tak, jakby miała co najmniej 3 państwa z poziomu 3 (Oman na O).
- Nazwa na inną literę (Persja, Syjam, Zair) ma tam poziom 1, wyjątki w `aliases` (USA 3; Ameryka, Niderlandy, Emiraty, Birma 2).
- Stemple państw: brąz/srebro/złoto 42/44/14% → 30/35/35% (około 40% listy to wyspy, terytoria i dawne państwa). Pisanie bez zmian: czekanie na dłuższą nazwę i literówki dalej liczą się z liczby języków.
- Odsłony polskiej Wikipedii nie pomagają (też płaskie, DRK ma ich więcej niż Dominikana), częstość w tekstach też nie („Dominika” to imię, „dania” to liczba mnoga od „danie”).

Niżej pierwotna wersja z koncepcji (skala 5 + 0–5):


- **Podstawa:** każda poprawna odpowiedź daje 5 punktów. Nowy gracz, który wpisze „Kraków”, nie czuje się ukarany za dobrą odpowiedź.
- **Premia za rzadkość: 0–5 punktów.** To ten sam poziom, który pokazuje stempel. Maksimum rundy to 50.
- **Jedna tabela:** punkty i procent na podsumowaniu pochodzą z tej samej tabeli rzadkości, zamrożonej na początku dnia. Bierze się ją ze wszystkich wcześniejszych rund z tą samą kategorią i literą. Gracz o 7:00 i gracz o 23:00 liczą punkty z tej samej tabeli. Liczby „dziś, na żywo” są osobną, podpisaną ciekawostką i nie wpływają na wynik.
- **Remis:** wygrywa ten, komu zostało więcej czasu.
- **Zimny start:** przed premierą i przy małej liczbie odpowiedzi rzadkość szacujemy z danych: liczby mieszkańców miasta, częstości słowa, popularności imienia. Przy kategoriach bez naturalnej miary (potrawy, sporty, instrumenty) szacunek układamy ręcznie w trzech koszykach: częste, średnie, rzadkie. Procent graczy pokazujemy dopiero powyżej progu (np. 50 odpowiedzi), a poniżej tylko poziom stempla.

### Dzika rubryka (★ Dowolne słowo)

- Słownik to **słowa znane przeciętnemu dorosłemu**: formy podstawowe z filtrem częstości, ok. 30–50 tys., zamiast pełnego SJP z 300 tys. form. Minimum 4 litery.
- **Lista zakazanych słów** (wulgaryzmy, obelgi) obowiązuje zawsze. Takie słowo nie dostaje stempla, tylko neutralne „tego nie liczymy”. Gra nigdy nie przybija fanfar pod obelgą.
- **Punktowanie, do decyzji właściciela:**
  - **A. „Pomyśl jak wszyscy” (rekomendacja):** w tej jednej rubryce punkty są za zgodność z tłumem; najpopularniejsze słowa dnia dają premię. Rozwiązuje to problem, że przy dużym słowniku prawie wszystko jest „rzadkie”. Daje kontrast z resztą rundy i hasło do udostępnienia („najpopularniejsze słowo na K w Polsce dziś”).
  - **B. Za rzadkość,** jak pozostałe rubryki, ale tylko na ograniczonym słowniku.
  - Sprawdzimy to w 2. etapie prototypu na prawdziwych odpowiedziach testerów.

## Tryby i zarabianie

| Tryb | Co | Za darmo |
|---|---|---|
| **Litera dnia** | jedna runda dziennie, zestaw wspólny dla wszystkich, ranking dnia, statystyki, seria dni | tak, zawsze |
| **Runda treningowa** | przy pierwszym uruchomieniu, po ekranie powitalnym (od 2026-12-03), poza rankingiem; zegar startuje od pierwszego naciśnięcia | tak |
| **Wyzwanie** | link „pobij mój wynik na K”: znajomy gra tę samą literę dnia i widzi porównanie | tak |
| **Archiwum** | wszystkie dawne litery dnia z prawdziwymi statystykami z tamtego dnia (jak archiwum Wordle) | jednorazowy zakup |
| Na głos | tryb imprezowy z rozpoznawaniem mowy | później |

- **W jednym zdaniu:** „Litera dnia jest zawsze za darmo; pełna wersja otwiera archiwum wszystkich dawnych liter ze statystykami”. Propozycja ceny: 14,99 zł. Zakup musi mieć przywracanie.
- Płatna część zawiera serce gry, czyli prawdziwe dane innych graczy. Archiwum rośnie z każdym dniem, więc jego wartość też rośnie.
- **Bez licznika rund i bez reklam.** Darmowa część na start jest mała, bo może potem rosnąć, ale nie może się kurczyć (`concept-07`).
- **Gry swobodnej na losowej literze na start nie ma** (zob. Uczciwość). Można ją dodać później na kategoriach spoza puli litery dnia.

### Miejsca na reklamy (przygotowane, wyłączone)

Noc 2026-11-30: tylko miejsca w układzie, flaga `ADS_ENABLED = false` w `games/letters/src/ads.ts`, podgląd przez `?ads=preview`.

- **Baner** na dole menu i podsumowania (120 jednostek). Gdy reklamy są wyłączone, układ go nie rezerwuje.
- **Reklama pełnoekranowa** między rundami treningu, najwyżej co 3. runda.
- **Nigdy:** w trakcie rundy, w literze dnia ani z nagrodą (`owner-15`).
- **Do włączenia potrzeba:**
  - wtyczki AdMob w `games/letters` (zestaw ma `ads` w `@appslab/core`);
  - zgody na reklamy;
  - deklaracji w sklepach;
  - wymiany podglądów na prawdziwe wywołania.
- **Decyzja właściciela:** koncepcja zakładała zarabianie bez reklam (archiwum za jednorazowy zakup).

### Uczciwość rankingu

- Kombinacji kategorii i litery jest ok. 200, więc wracają co kilka miesięcy. Gra, która pokazuje najrzadsze możliwe odpowiedzi, uczy ich do przyszłych liter dnia. Przy płatnym trybie bez limitu byłoby to **płacenie za przewagę przez wiedzę** (`owner-14`).
- Dlatego:
  - „mogłeś wpisać” pokazuje popularne odpowiedzi;
  - archiwum pokazuje tylko statystyki z tamtego dnia, czyli to, co gracze naprawdę wpisali;
  - gra nigdzie nie pokazuje listy najrzadszych słów.
- Gracz grający archiwum i tak pozna część odpowiedzi. To akceptowalne, bo te same statystyki widział każdy, kto grał w tamte dni, ale kalendarz układamy tak, żeby ta sama kombinacja nie wracała zbyt często.

### Powroty

- **Seria dni z rzędu** (jak w Glucie), z jednym darmowym dniem przerwy w tygodniu.
- **„Statystyki dnia rosną”:** rano procenty opierają się na kilkudziesięciu graczach, a wieczorem na tysiącach. Druga wizyta w ciągu dnia nie wymaga drugiej rundy. Bez nachalnych powiadomień.
- Kolekcja wpisanych słów („12 z 240 miast na K”).
- **Zadania dnia:** trzy małe cele, te same dla wszystkich, bez nagród i bez wpływu na ranking (owner-14), znikają o północy bez komunikatu (owner-17). Pierwsze to zawsze litera dnia, dwa losują się z puli, najwyżej jedno w Szkole (`sim/tasks.ts`). Od 3 grudnia 2026 pula ma 15 zadań zamiast 9 (właściciel, 2026-12-02: więcej zadań): doszły komplet czterech rubryk, słowo z najwyżej 4 literami, nazwa z dwóch członów, podwójna litera, dwa złote stemple w rundzie i złoty stempel w Szkole. Dni wcześniejsze losują ze starej puli, żeby zadania z dnia, który już był, się nie zmieniły. Wykonalność sprawdzona na słownikach: przy każdej literze dnia są popularne słowa do każdego zadania (podwójna litera jest najrzadsza, na K i P to 1–2 słowa).

## Pula kategorii

Na start ok. 12 kategorii. Każda kategoria to zamknięta lista do sprawdzenia.

| Kategoria | Źródło (licencja do potwierdzenia) | Rozmiar |
|---|---|---|
| Państwo | Wikidata (CC0), polskie nazwy | ok. 200 |
| Miasto (Polska i świat) | Wikidata, GeoNames (CC BY, wymaga atrybucji), TERYT | ok. 5 tys. |
| Imię | dane.gov.pl, imiona z rejestru PESEL | ok. 2 tys. |
| Zwierzę | Wikidata, polskie nazwy gatunków i potoczne, zdrobnienia | ok. 1,5 tys. |
| Roślina | Wikidata, polskie nazwy | ok. 1,5 tys. |
| Rzeka | Wikidata (kilka rzek o tej samej nazwie liczy się jako jedna odpowiedź) | ok. 1 tys. |
| Zawód | klasyfikacja zawodów GUS **plus formy żeńskie** (nauczycielka, lekarka) | ok. 3 tys. |
| Owoc lub warzywo | ręcznie z Wikidata | ok. 300 |
| Potrawa | ręcznie | ok. 500 |
| Sport | ręcznie z Wikidata | ok. 300 |
| Instrument | ręcznie z Wikidata | ok. 200 |
| Część ciała | ręcznie | ok. 200 |
| ★ Dowolne słowo | lista form podstawowych z częstością (SJP z tagami z Morfologika albo PoliMorfa, licencje do sprawdzenia), lista zakazanych słów | 30–50 tys. |

Kategorie z marką, osobą publiczną albo tytułem (filmy, piosenkarze) odpadają, bo to prawdziwe marki i dane (`concept-11`).

**Kalendarz liter dnia jest wbudowany w aplikację** i obejmuje rok do przodu. Litera dnia wylicza się offline, a każdy gracz z tą samą wersją ma ten sam zestaw. Nowe kategorie i poprawki słowników przychodzą w aktualizacjach. Przyjęte z kolejki słowa mogą przychodzić z serwera, ale liczą się dopiero od następnego dnia, bez zmian wstecz w rankingu.

**Losowanie litery:** tylko litery, na które każda wylosowana rubryka ma co najmniej ok. 15 sensownych odpowiedzi. Ta sama kombinacja kategorii i litery wraca nie częściej niż co kilka miesięcy. Sprawdza to skrypt przy układaniu kalendarza. Ą, Ę, Ń, Y, Q, V i X odpadają z bębna, ale są na klawiaturze (Quito, Xalapa).

**Litery bez powtórek (właściciel, 2026-12-02).** Od 3 grudnia 2026 litery dnia idą w cyklach po 16 dni: każda litera z `DAILY_LETTERS` raz na cykl, w kolejności z ziarna, a cykl nie zaczyna się literą z ostatnich 6 dni poprzedniego. Ta sama litera wraca więc najwcześniej po 7 dniach. Dni wcześniejsze zostały przy dawnym losowaniu (1 i 2 grudnia obie D), żeby zagrane dni się nie zmieniły. Pojedynek w Szkole nie losuje liter z ostatnich 8 pojedynków; gdy wylosowane rubryki zostawiają za mało liter, gra omija tylko najnowsze z nich (`calendar.ts`, `pickFresh`).

## Klawiatura

- **Układ:** trzy rzędy QWERTY, rząd polskich liter, spacja, myślnik, Backspace i „gotowe”. Dodatkowo przytrzymanie „a” daje „ą”, jak na iPhonie.
- **Rozmiar:** klawisz ma ok. 62 × 90 jednostek. **To świadomy wyjątek** od minimum 88 na szerokość: klawisze systemowej klawiatury iPhone'a mają w naszych jednostkach ok. 57. Pole dotyku liczymy w punktach ekranu (`code-10`).
- **Szybkie pisanie dwoma kciukami:**
  - wiele palców naraz: drugi kciuk ląduje, zanim pierwszy się podniesie;
  - granice klawiszy bez martwych stref (wygrywa najbliższy klawisz);
  - podgląd wciśniętej litery nad palcem;
  - przytrzymanie Backspace powtarza kasowanie.
- **Reakcje:** klawisz podskakuje i daje dźwięk, a wpisana litera „leci” do rubryki. Wibracja przy klawiszu jest bardzo lekka i można ją wyłączyć, bo przy ok. 35 naciśnięciach na rundę tani silnik w Androidzie brzęczy. Mocna wibracja jest tylko przy stemplu.
- **Hitstop nie połyka naciśnięć ani nie zatrzymuje zegara.**
- Klawiatura zajmuje stałe miejsce na dole, więc plansza nigdy nie skacze.
- **iPad w poziomie:** 4 rzędy klawiatury i 5 rubryk nie mieszczą się w jednej kolumnie. Potrzebny jest osobny układ: zeszyt i klawiatura obok siebie albo węższa klawiatura (`code-05`). Policzone w planie.

## Serwer

Używamy tego samego serwera co statystyki Gluta (Vercel + Neon).

- **Statystyki:** gra wysyła **anonimowo**, bez identyfikatora gracza: dzień, kategorię, literę i znormalizowaną odpowiedź. Odbiera tabelę rzadkości i statystyki dnia.
- **Do statystyk trafiają tylko odpowiedzi przyjęte przez słownik**, z limitem zapytań na adres IP. Utrudnia to podbijanie liczników skryptem.
- **Kolejka „to powinno się liczyć”:** odpowiedzi spoza słownika, przeglądane raz w tygodniu. Słowa z listy zakazanych odpadają automatycznie. Przegląd to stała praca właściciela; trzeba ją ułatwić skryptem (grupowanie, liczba zgłoszeń).
- **Ranking dnia liczy nasz serwer:** percentyl dnia („lepiej niż 82% graczy dziś”), wspólny dla iOS i Androida, bez nicków i bez treści od graczy. Dzień w grze i dzień w rankingu jest ten sam.
- **Wejście do rankingu tygodnia (od 2026-12-03):** kafelek „Ranking” obok przycisku Szkoły w menu oraz „Tablica wyników” po pojedynku. Bez zalogowania kafelek pokazuje krótką podpowiedź.
- **Game Center i Play Games tylko na rekordy i serię dni.** Ich dzienne tablice mają własne godziny resetu: Play Games UTC-7, czyli 8:00 albo 9:00 w Polsce, a Game Center 00:00 UTC (`release-15`). Do rankingu dnia się nie nadają.
- **Gra działa bez internetu.** Rundę zagraną offline gra zapisuje i liczy z tabeli dnia, gdy sieć wróci. Do rankingu trafia tylko wynik liczony z tabeli dnia. Funkcje zależne od daty muszą znieść cofnięcie zegara (`code-12`).
- **Wyzwania przez link** wymagają universal links i app links (plik na domenie mkdev.com.pl). Gdy aplikacji nie ma, link prowadzi do sklepu, a wyzwanie czeka po instalacji (odroczony link) albo zostaje strona z wynikiem nadawcy.

## Styl

**Od 2026-12-01: styl rysunkowy.** Zeszyt w kratkę, rysowane długopisem ramki i przyciski (`src/sketch.ts`), font odręczny Shantell Sans, stemple jako pieczątki z kolorowego tuszu, bez białych pastylek pod tekstem. Komunikaty rundy na karteczce nad klawiaturą, nigdy na niej. Pierwotny styl A (błyszczące elementy 3D z Fluxa) został pod `?style=a` tylko jako grafiki. Bęben i stemple to główne momenty „łubudu”: mają mieć ciężar, trzęsienie ekranu i cząsteczki atramentu. Stemple mają trzy poziomy rzadkości (np. brąz, srebro, złoto), czytelne bez czytania liczb.

## Konkurencja i czym wygrać

- **Stop** (Fanatee): ten sam format: jedna litera, 5 kategorii, 60 s. Ma 4,6 przy 106 tys. ocen w USA. W polskim App Store ma 4,3 przy 64 ocenach i **nie ma języka polskiego**. Są w nim reklamy, życia i waluta. Format działa. Zagrożenie: Stop może dodać polski.
- **Państwa Miasta** (Simplicity Games): 2,05 przy 3264 ocenach. Skargi na klawiaturę i odrzucanie poprawnych odpowiedzi.
- **Państwa Miasta** (Trefl, 2025): aplikacja towarzysząca grze książkowej. Trefl używa tej nazwy jako nazwy produktu.
- **Krillion** (przeglądarka, 2026): punkty za rzadkość, ale liczone z korpusów, nie z odpowiedzi graczy. Wokół gry powstały strony z odpowiedziami dnia. **Przed kodowaniem zagrać w Krillion przez 3 dni.**

**Czym wygrać:**
- porządnym polskim słownikiem (cel poniżej 2% odrzuceń poprawnych słów, coś, co widać w opisie i w opiniach);
- brakiem reklam i żyć;
- prawdziwymi statystykami graczy, których Krillion nie ma.

Nie konkurujemy z Fanatee trybem wieloosobowym.

## Odpowiedzi na pytania z `concept.md`

1. **Dla kogo:** dorośli. Kategoria wiekowa w nowej skali Apple (4+, 9+, 13+, 16+, 18+): prawdopodobnie 13+ albo niżej, bo lista zakazanych słów wycina wulgaryzmy, a gra nie pokazuje treści od graczy poza słowami ze słownika. Nie jest to gra z kategorii dla dzieci.
2. **Ranking:** tak, percentyl dnia na naszym serwerze. Dlatego nie ma żadnych płatnych przewag, także przez wiedzę (zob. Uczciwość).
3. **Darmowe i płatne w jednym zdaniu:** „Litera dnia jest zawsze za darmo; pełna wersja otwiera archiwum wszystkich dawnych liter ze statystykami”.
4. **Wspólny zasób treści:** słowniki kategorii z tabelami rzadkości i kalendarz liter. Zasilają literę dnia, archiwum, wyzwania, podpowiedzi „mogłeś wpisać” i w przyszłości tryb głosowy. Na start wystarczy 12 kategorii.
5. **Główne ryzyko:** gra odrzuca poprawne odpowiedzi albo przyjmuje złe. Sprawdzenie: w 1. etapie prototypu liczniki w `?diag`, a przed wydaniem 30 rund testowych z celem poniżej 2% odrzuceń poprawnych słów. **Drugie ryzyko:** czy statystyki innych graczy naprawdę bawią. Sprawdza je 2. etap prototypu.
6. **Pytania prototypu:** dwa osobne, w dwóch etapach (zob. niżej).
7. **Języki:** tylko polski. Każdy kolejny język to nowe słowniki i dane rzadkości. Gra nie zależy od mowy, dopóki nie ma trybu „Na głos”.
8. **Orientacja i urządzenia:** pion, telefon. iPad we wszystkich orientacjach, z osobnym układem w poziomie.

## Prototyp: dwa etapy

### Etap 1 (dni 1–2): klawiatura i stempel

**Pytanie:** czy pisanie na własnej klawiaturze z automatycznym stemplem jest przyjemne przez 10 rund z rzędu?

**Zakres:**
- 4 kategorie, które łatwo mieć czyste:
  - państwa;
  - miasta polskie powyżej progu ludności;
  - imiona z PESEL;
  - owoce i warzywa ułożone ręcznie.

  Czysty słownik jest ważny, bo odrzucone poprawne słowa zafałszują ocenę frajdy.
- `sim/`: stan rundy, normalizacja (ogonki w granicach litery rundy, spacje, myślniki), dopasowanie z pułapką przedrostków, punkty. Testy Vitest.
- Bęben, zeszyt, klawiatura z wieloma palcami i stempel z pełnymi reakcjami (efekt, dźwięk, wibracja). Reszta szara.
- Rzadkość tylko z szacunków, bez serwera, bez procentów graczy.
- `?diag` z licznikami: pomyłki klawiszy, fałszywe stemple przedrostka, puste rubryki, znaki na sekundę.
- Przełączniki w adresie: `?letter=K`, `?cats=`, `?time=`. Bez limitu rund, żeby właściciel mógł dużo grać.

### Etap 2 (dzień 3, potem 5 dni grania): statystyki innych graczy

**Pytanie:** czy liczby od innych graczy bawią i czy chce się wrócić następnego dnia?

**Zakres:**
- Mały endpoint na istniejącym serwerze (Vercel + Neon): zapis odpowiedzi i odczyt liczników.
- Wspólna litera dnia przez 5 dni dla 5–10 testerów z TestFlight. „2 z 8 osób wpisały Kalisz” to już prawdziwy sygnał.
- Dzika rubryka w obu wariantach punktowania („jak wszyscy” i „za rzadkość”) na zmianę w kolejnych dniach.

**Poza prototypem:** ranking, archiwum, wyzwania, zakup, grafika z Fluxa, pula 12 kategorii.

## Plan po prototypie (szacunek, nie pomiar)

1. Prototyp: etap 1 (1–2 dni), etap 2 (1 dzień pracy i 5 dni grania testerów).
2. **Słowniki: 7–10 dni.** To największa praca w tej grze:
   - 12 kategorii, ich czyszczenie i licencje;
   - formy żeńskie i potoczne;
   - szacunki rzadkości dla każdej kategorii;
   - lista zakazanych słów;
   - skrypt kalendarza liter.
3. Serwer: statystyki, percentyl dnia, kolejka przeglądu, limity: 2 dni.
4. Grafika z Fluxa, dźwięk, karta wyniku, wyzwania z linkami: 3–4 dni.
5. Archiwum, zakup, seria dni, runda treningowa, iPad w poziomie, sklepy: 3 dni.

Razem ok. 3–4 tygodni do sklepu.

## Ryzyka

- **Słownik odrzuca poprawne słowa.** Cel to poniżej 2%. Środki: formy żeńskie, nazwy potoczne, odmiany pisowni, kolejka przeglądu.
- **Statystyki nie bawią albo nie ma ich z czego liczyć.** Kombinacja kategorii i litery wraca co kilka miesięcy, więc przez pierwsze miesiące tabela opiera się głównie na szacunkach. Do policzenia przed wydaniem: ilu graczy dziennie trzeba, żeby procenty miały sens, i ilu ma dziś Glut.
- **Stop doda polski.** Bronimy się słownikiem, brakiem reklam i statystykami graczy.
- **Strony z odpowiedziami dnia** (jak przy Krillionie). Słabsze niż przy jednym haśle, bo rzadkość premiuje własne pomysły, ale ranking to odczuje.
- **Pisanie na czas może męczyć,** zwłaszcza długie nazwy. Mierzymy w etapie 1; ewentualnie 75–90 s.
- **Trolle w kolejce przeglądu** i podbijanie liczników. Środki: tylko słowa ze słownika w statystykach, limit na IP, automatyczne odrzucanie zakazanych słów.
- **Nazwa:** „Państwa Miasta” jest używana jako nazwa produktu (Trefl). W tytule, podtytule i słowach kluczowych jej nie używamy, dopóki nie sprawdzimy UPRP i EUIPO. Nazwę „Na Literę” sprawdzić w obu sklepach przed przywiązaniem się do niej (`concept-09`).
- **Licencje słowników:** SJP, Morfologik i PoliMorf, GeoNames, listy częstości. Każde źródło trafi do `CREDITS.md`.
- **Prywatność:** w etykiecie prywatności opisać anonimowe odpowiedzi wysyłane na serwer („dane gry, niepowiązane z użytkownikiem”) i adres IP w logach Vercela. Dopisać to też w polityce na mkdev.com.pl.
- **Recenzja Apple:** gra nie pokazuje treści od graczy poza słowami ze słownika po filtrze, więc nie podpada pod zasadę 1.2 (zgłaszanie i blokowanie treści). Jeśli kiedyś pokażemy więcej, trzeba to wrócić.

## Decyzje z 2026-12-01

- **Zarabianie:** reklamy (poza rundą) i jednorazowy zakup, który je wyłącza. Zastępuje to płatne archiwum.
- **Zegar rundy** biegnie dalej także w tle, w każdym trybie.
- **Wynik 0** nie przedłuża serii.
- **Przycisk „Zakończ”** jest w każdym trybie, także w literze dnia.
- **Styl A** zostaje na razie (zmienione tego samego dnia: styl rysunkowy, niżej).
- **Trzy tryby:** litera dnia (jedna próba, 60 s, seria), gra rankingowa (losowa litera, 60 s, rekord tygodnia w Game Center i Play Games) i trening (bez zegara, bez rankingu).
- **Styl rysunkowy** z fontem Shantell Sans (wybrany z Kalam, Patrick Hand i Shantell), bez białych pastylek; komunikaty rundy nad klawiaturą.
- **Nieznane słowa od graczy** zbieramy anonimowo i przeglądamy razem przed dodaniem do słowników:
  - serwis `services/letters-stats`;
  - skrypt `games/letters/scripts/review-words.ts`;
  - przyjęte słowa trafiają do `data/extra-words.json`.

## Decyzje z 2026-12-01 (wieczór i noc)

- **Szkoła gra otwartą kartkę** (pomysł właściciela): 4 rubryki, w każdej dowolnie wiele słów przez 60 s; najwięcej daje komplet, reszta to premie. Właściciel wolał od razu zastąpić nią Szkołę niż testować w Treningu.
- **Kategorie specjalne:** w ok. 1/4 pojedynków Szkoły ostatnia kolumna jest specjalna (marki aut, zawody, sport, potrawy), tylko na literach z kilkoma znanymi odpowiedziami, nigdy w literze dnia.
- **Reklamy już w 1.0:** poza rundą, z zakupem „Usuń reklamy” (przy akceptacji zlecenia nocy).

## Decyzje z 2026-12-02 i 2026-12-03

- **Zdrobnienie to to samo imię** (Darek = Dariusz): po jednym drugie liczy się jako powtórka (`data/name-diminutives.json`). Zdrobnienie na inną literę (Kuba, Gosia) jest osobnym wpisem z 1/10 popularności pełnego imienia.
- **Rywala w Szkole widać w trakcie rundy:** co robi, nad którą rubryką myśli, jak mu idzie. Same punkty pod wynikiem to za mało.
- **Bez muzyki:** po propozycji spokojnego motywu w menu i na wyniku gra została przy samych efektach.
- **Ocena litery dnia w menu** jak u nauczyciela: czerwona cyfra w odręcznym kółku i skrót szkolny (dst, bdb, cel) obok kafelka litery, nie zdanie.
- **Karta liter w dzienniku nazywa się „Litery dnia”**, bo pokazuje 16 liter dnia, nie cały alfabet.
- **Statystyki: wariant A** bez identyfikatora i bez okna zgody, zbierane możliwie szeroko (odpowiedzi, rundy we wszystkich trybach, lejek, powroty, reklamy, zakup, udostępnianie, błędy).
- **„Usuń reklamy”: 14,99 zł.** Konto AdMob na koncie studia, komunikat RODO z widocznym „Nie zgadzam się”.
- **Tylko Polska:** dostępność aplikacji, zakup i ustawienia sklepów tylko w Polsce.
- **Tylko iPhone** w 1.0 (build 7, `TARGETED_DEVICE_FAMILY = 1`): na iPadzie tryb zgodności. iPada można dodać w kolejnej wersji, odjąć po wydaniu już nie.

## Otwarte pytania do właściciela

1. **Dzika rubryka:** punkty za zgodność z tłumem („pomyśl jak wszyscy”, rekomendacja) czy za rzadkość? Może też poczekać na 2. etap prototypu.
2. Ostateczna nazwa i slug.
3. ~~Cena zakupu wyłączającego reklamy.~~ 14,99 zł (2026-12-02).

## Zmiany po krytyce (2026-11-30)

Krytyka: świeża instancja `concept-designer`. Przyjęte przez właściciela w całości.

- **Płatna gra swobodna zastąpiona archiwum dawnych liter dnia.** Gra swobodna nie miała serca gry (prawdziwych statystyk) i uczyła rzadkich odpowiedzi do przyszłych liter dnia, czyli dawała przewagę za pieniądze.
- **Punkty:** 5 za poprawną odpowiedź i 0–5 za rzadkość, widoczne od razu na stemplu. Czas i seria tylko jako efekt i rozstrzygnięcie remisu. Wcześniej trzy osie (rzadkość, czas, seria) nagradzały sprzeczne zachowania.
- **Jedna tabela** dla punktów i procentów. Liczby na żywo to osobna ciekawostka.
- **Dzika rubryka:** ograniczony słownik, minimum 4 litery, lista zakazanych słów i do decyzji punktowanie „jak wszyscy”.
- **Ranking dnia na własnym serwerze** (percentyl) zamiast dziennych tablic Game Center i Play Games, które zerują się o innych godzinach niż dzień w grze.
- **Wpisywanie:**
  - spacja i myślnik;
  - ogonki tylko w granicach litery rundy;
  - poprawianie stemplowanej rubryki;
  - trzy rozróżnialne stany bez stempla;
  - wiele palców, lekka i wyłączalna wibracja.
- **Kalendarz liter wbudowany w aplikację,** słowa z kolejki liczone od następnego dnia, do statystyk tylko słowa ze słownika z limitem na IP.
- **Prototyp w dwóch etapach:** klawiatura na czystych słownikach, potem prawdziwe statystyki z testerami z TestFlight.
- **Dodane:**
  - seria dni;
  - runda treningowa;
  - podpowiedzi w pustych rubrykach;
  - formy żeńskie zawodów;
  - układ na iPada w poziomie;
  - nowe kategorie wiekowe Apple;
  - sekcja o konkurencji (Stop, Krillion, Trefl).
- **Plan wydłużony** z 2–3 do 3–4 tygodni, głównie przez słowniki.
