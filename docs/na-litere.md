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
