# Nowa gra: koncepcje (2026-11-30)

Stan na koniec sesji 2026-11-30. Etap: wybór koncepcji, przed kodowaniem. Gry jeszcze nie ma w `games/`.

## Ustalenia z właścicielem

- Start od pomysłów agentów: trzy instancje `concept-designer` (mechanika, klimat, luka na rynku).
- Skala: **mała, szybko do sklepu**. Podejście 5–60 s, pierwszy grywalny build na iPhonie w 1–2 dni (wzorzec: Glut).
- Odbiorca: bez ograniczeń.
- Model zarabiania: do ustalenia razem z koncepcją. Stałe zasady z `docs/lessons/owner.md`: bez płacenia za przewagę, bez reklam z nagrodą i w trakcie rozgrywki.

## Następny krok

**Aktualizacja (2026-11-30, wieczór):** właściciel wybrał **Na Literę**. Koncepcja po krytyce: `docs/na-litere.md`. Łubudu zostaje w zapasie.

Właściciel jeszcze nie wybrał koncepcji. Rekomendacja sesji: **zrobić szare prototypy dwóch koncepcji, Na Literę i Łubudu, na iPhonie (1–2 dni każda) i wybrać po zagraniu** (`owner-02`, `owner-03`). Przed prototypem: krótki dokument koncepcji i krytyka świeżą instancją `concept-designer`.

Do zrobienia niezależnie od wyboru:
- sprawdzić nazwę w obu sklepach przed przywiązaniem się do niej (`concept-09`);
- przy Na Literę i grzybach sprawdzić w UPRP, czy „Państwa-Miasta” i „Grzybobranie” nie są zastrzeżone.

W skrzynce lekcji leży 11 propozycji od agentów od koncepcji (`docs/lessons/inbox.md`). Po wyborze koncepcji można zaproponować retro.

## Zestawienie

| Koncepcja | Źródło | Jedno zdanie | Do sklepu | Główne ryzyko |
|---|---|---|---|---|
| **Na Literę** | luka na rynku | Państwa-miasta solo w minutę: losujesz literę, wpisujesz, gra od razu sprawdza; bez konta, internetu i drugiej osoby | ok. 2 tyg. (głównie słowniki) | słownik odrzuca poprawne odpowiedzi; klawiatura w 720 jednostkach |
| **Łubudu** | mechanika | Ciągniesz palcem ludka, za nim na łańcuchu lata ciężka kula, którą rozwalasz nadbiegających wrogów | 6–9 dni | płytkość: czy kręcenie kółek nie wystarcza |
| **Grzybobranie** | klimat i luka na rynku, niezależnie | Rozgarniasz palcem liście i zbierasz prawdziwki przed zmrokiem; nie bierz muchomora | 1,5–3 tyg. | czytelność gatunków, „to gra, nie atlas”, sezon dopiero jesienią 2027 |
| Jedz, jedz! | klimat | Gdy babcia się odwraca, przerzucasz pierogi psu; przyłapany dostajesz dokładkę | 1,5–2 tyg. | płytka pętla, pozy jednej postaci z Fluxa |
| Pętla | mechanika | Rysujesz pętlę wokół świetlików jednego koloru, byle nie złapać osy | 5–7 dni | gracz gra małymi, bezpiecznymi pętlami |
| Bez Byka | luka na rynku | Ortografia na refleks: słowo z luką, dwie opcje, jeden błąd kończy serię | ok. 1 tyg. | mały rynek, gra wygląda jak test |
| Kaczki | mechanika | Puszczanie kaczek: stukasz w chwili odbicia | 5–6 dni | wtórne, jednowymiarowe |
| Mewa i parawany | klimat | Mewa pikuje po gofry między parawanami nad Bałtykiem | 1,5–2 tyg. | temat zajęty (Chippy Bird, Sneaky Seagull i inne) |

Wspólne dla wszystkich: pion, telefon, poza kategorią dla dzieci, bez lektora, ranking dzienny z seeda z daty (jak wyzwanie dnia w Glucie), za walutę tylko kosmetyka.

---

## 1. Na Literę (podtytuł: „państwa-miasta solo, offline”)

**Luka (sprawdzone 2026-11-30, część także w rozmowie głównej przez API iTunes):**
- „Państwa Miasta” (Simplicity Games), App Store PL: **2,05 przy 3264 ocenach**, ostatnia wersja 2025-07-30, interfejs po angielsku. [Karta](https://apps.apple.com/app/id1319228852). To najwięcej ocen ze wszystkich polskich nisz, które sprawdzili agenci.
- Według agregatora [mwm.ai](https://mwm.ai/apps/pa-stwa-miasta/1319228852): 500k+ pobrań. Skargi: reklamy co etap, utrata postępu, brak prywatnych gier, fałszywe „brak internetu”, odrzucanie poprawnych słów, klawiatura, język.
- Google Play, oceny innych wersji: 3,1; 2,4; 1,8 (Trefl); 1,3; 4,3 (Onmobio). Liczb pobrań z Google Play nie udało się odczytać.
- „Państwa miasta solo” w App Store PL: 0 wyników. Nazwa „Na Literę” nie koliduje z żadną grą w obu sklepach.

**Pętla:**
- Bęben losuje literę. Zeszyt ma 5 rubryk (Państwo, Miasto, Imię, Zwierzę, Roślina), na wszystko jest 60 s.
- Klawiatura jest w grze. Gdy wpisane litery tworzą słowo ze słownika, rubryka sama dostaje stempel; nie ma przycisku „zatwierdź”. Polskie znaki nie są wymagane („lodz” zalicza „Łódź”).
- Punkty 5/10/15 za rzadkość odpowiedzi, liczoną z danych (ludność miasta, częstość słowa), bez serwera.
- Na koniec podsumowanie: „mogłeś wpisać…” i najrzadsza możliwa odpowiedź. Podejście trwa 30–70 s.

**Powroty:**
- Litera dnia z rankingiem i wynikiem do udostępnienia.
- Zeszyt-kolekcja wpisanych słów („12 z 240 miast na K”).
- „Kod rundy”, czyli czterocyfrowy seed do gry przy stole bez serwera.

**Model:** gra i Litera dnia są za darmo, bez reklam w rundzie. Jednorazowy zakup (propozycja 14,99 zł) otwiera dodatkowe rubryki w grze swobodnej i motywy zeszytu.

**Zasób:**
- Słowniki: państwa ok. 200, miasta ok. 5 tys., imiona ok. 2 tys., zwierzęta i rośliny po 1–1,5 tys.
- Źródła do potwierdzenia licencji: Wikidata, GeoNames, dane.gov.pl, sjp.pl.

**Ryzyka:**
- Odrzucanie poprawnych odpowiedzi; cel poniżej 2% w 30 rundach testowych.
- Pisanie na czas może męczyć.
- Klawisze w grze mają 72 jednostki, mniej niż minimum 88. Do wyboru świadomy wyjątek albo klawiatura systemowa.
- Gra solo może być bez smaku, bo frajda oryginału jest towarzyska.

**Pytanie prototypu:** czy samotna runda 60 s z natychmiastowym stemplem i punktami za rzadkość sprawia, że chce się wylosować kolejną literę?

**Styl:** zeszyt w kratkę i atrament, błyszczące stemple i naklejki 3D z Fluxa.

**Języki:** tylko polski. Każdy kolejny język to nowe słowniki.

## 2. Łubudu

**Pętla:**
- Przeciągasz palcem w dowolnym miejscu, a ludek rusza się o tyle, o ile palec.
- Kula wisi na łańcuchu z bezwładnością (planck.js, złącze linowe) i rozpędzasz ją ruchem ręki: kółka, ósemki, szarpnięcie jak biczem. Obrażenia zależą od prędkości kuli.
- Wrogowie biegną ze wszystkich stron. Dotknięcie ludka kończy podejście, które trwa 20–90 s.
- Trafienie przy pełnej prędkości daje hitstop, trzęsienie i mocną haptykę.

**Powroty:**
- Wrogowie wymuszający różne zamachy: tarczownik do trafienia od tyłu, grubas tylko przy pełnej prędkości, bomba do odbicia w tłum, szybki zwiadowca.
- Wyzwanie dnia, ranking w Game Center i Play Games, szafa (kule, łańcuchy, ślady).

**Model:** darmowa, kosmetyka za walutę z grania. Opcjonalny jednorazowy „pakiet wspierający” (kosmetyka).

**Konkurencja:**
- [Swinga!](https://apps.apple.com/au/app/swinga/id6444422508): bez ocen, ostatnia aktualizacja 02.2024.
- [Chain Havoc](https://apps.apple.com/app/id6748371927): 4,6 przy 450 ocenach, gra poziomowa, dużo reklam.
- Hitu w tej kategorii nie ma.

**Ryzyko:** płytkość. Test pierwszego dnia: bot „głupi” (stałe kółka) przeciw botowi „mądremu”. Jeśli głupi osiąga ponad ok. 70% wyniku mądrego, trzeba dołożyć wrogów karzących kółka, zanim powstanie grafika. Trudne technicznie: stabilność łańcucha przy szarpnięciach i deterministyczna fizyka pod wyzwanie dnia.

**Pytanie prototypu:** czy rozpędzanie kuli samym ruchem palca bawi przez 20 podejść i czy da się grać wyraźnie lepiej niż kręcąc kółka?

**Styl:** błyszcząca kreskówka 3D z Fluxa, wrogowie jako pojedyncze sprite'y animowane w kodzie.

**Pierwszy build:** 1–1,5 dnia.

## 3. Grzybobranie (robocze „Na grzyby!” albo „Pełen Kosz”)

Dwóch agentów doszło do tego tematu niezależnie od siebie.

**Luka:**
- App Store PL: „grzybobranie” daje same atlasy i mapy, gier brak (sprawdzone w rozmowie głównej).
- Atlasy mają duży popyt: „Na grzyby” (Vocom) 1 mln+ pobrań w Google Play. Popyt na atlas nie jest jednak dowodem popytu na grę.
- Za granicą powstają małe gry o grzybach (Houbar, Mushrooms Ahoy, Silent Hunt), wszystkie z jesieni 2026 i bez ocen.
- Nazwy „Na grzyby” (aplikacja Vocom) i „Grzybobranie” (prawdopodobnie planszówka) odpadają. „Pełen Kosz” w obu sklepach jest wolny.

**Pętla:**
- Widok z góry na runo leśne. Przeciągnięcie rozgarnia liście, które rozlatują się z bezwładnością i szelestem.
- Stuknięcie w odsłonięty grzyb: wyskakuje i leci do kosza.
- W ściółce są trujące sobowtóry, a przed wyjściem gra pokazuje „dziś uważaj na…”.
- Koniec po ok. 60 s (zmierzch albo mgła) albo po trzecim trującym grzybie. Wynik to wartość kosza.
- Wariant „cozy” bez licznika czasu: koniec po przejściu ścieżki.

**Powroty:**
- Las dnia z pogodą dnia, która zmienia skład gatunków.
- Atlas-kolekcja (24–30 gatunków, rzadkie tylko w określonym lesie i pogodzie).
- Jamnik chibi jako towarzysz, kosmetyka.

**Model:** pierwszy las, atlas i Las dnia za darmo. Jednorazowy zakup (ok. 14,99 zł) otwiera pozostałe lasy.

**Ryzyka:**
- Czytelność brązowych grzybów w rozmiarze ok. 100 jednostek.
- Gra o prawdziwych gatunkach nie może wyglądać na poradnik: zastrzeżenie „to gra, nie atlas”, tylko gatunki o jednoznacznym wyglądzie, kontrola grafik z atlasem.
- Monotonia gestu.
- Sezon: ruch przyjdzie dopiero we wrześniu 2027.

**Pytanie prototypu:** czy rozgarnianie i zrywanie bawi w dziesiątej rundzie z rzędu?

**Styl:** błyszcząca kreskówka 3D, złote październikowe światło. To koncepcja, która najlepiej pokazuje Fluxa.

## Pozostałe (słabsze)

- **Jedz, jedz!:**
  - Obiad u babci. Trzymasz palec, a jedzenie leci psu pod stół; puszczasz, zanim babcia się odwróci. Babcia zapowiada odwrócenie i robi zmyłki.
  - Przyłapanie oznacza dokładkę, a wieża na talerzu rośnie.
  - Najmocniejsza postać i żart na zrzucie, ale najpłytsza pętla. Bliska konkurencja: Tap Fighter: Don't Get Caught, Grandma's Dish (itch.io).
  - Angielskie „Granny” jest zajęte przez serię horrorów.
- **Pętla:** rysowana linia zaciska się wokół stworków jednego koloru (punkty rosną kwadratowo). Limit „atramentu”, osa zeruje mnożnik. Nisza prawie pusta (Wrangle Ranch: 29 ocen).
- **Bez Byka:**
  - Karta ze słowem z luką; lewo/prawo dla ó/u, rz/ż, ch/h, potem zasady pisowni obowiązujące od 2026.
  - Lider kategorii, „Polska ortografia”, ma 148 ocen na iOS, czyli rynek ok. 20 razy mniejszy niż przy Na Literę.
  - Nazwa wolna.
- **Kaczki:** pstryknięcie w chwili odbicia kamienia, kierunek podkręca tor. Robione wielokrotnie (Skipping Stone, SkipIt).
- **Mewa i parawany:** mewa pikuje stuknięciem po jedzenie. Temat zajęty: [Chippy Bird](https://apps.apple.com/mx/app/chippy-bird/id6755663760), [Sneaky Seagull](https://apps.apple.com/us/app/sneaky-seagull/id6502964719), Seagull Swipe, Moewenvibes.

Odrzucone przez agentów jeszcze przed raportem:
- cięcie na równe części (tłok hyper-casual),
- winda w bloku i morsowanie,
- skoki narciarskie, makao i tysiąc, kulki, gry słowne (Literaki, Wyrazy), tablice rejestracyjne, segregacja śmieci, kapsle: dobrze obsłużone albo bez dowodu popytu.

## Zastrzeżenia do badania

- Agenci nie mieli wglądu w liczby pobrań ani opinie w Google Play.
- Konkurencji nikt nie ograł, opisy pochodzą ze stron sklepów i recenzji.
- Szacunki czasu pracy to porównania z Glutem, nie pomiary.
