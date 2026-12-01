# Na Literę: jak wciągnąć graczy na dłużej (analiza, 2026-12-01)

Odpowiedź na uwagę właściciela z 2026-12-01: litera dnia jest jednorazowa i potem nie ma nic do roboty; czy ranking ma liczyć czas, skoro jest limit 60 s; czy mniej punktować te same wyrazy wpisywane w kółko, skoro to może zakłócić ranking globalny.

Materiał:
- pomiary na prawdziwych słownikach gry (sesja główna);
- dwie niezależne analizy `concept-designer`: pętle powrotu (A) oraz punktacja i ranking (B), z przeglądem rynku.

Nic z tego nie jest jeszcze zbudowane. Na końcu dokumentu są decyzje do podjęcia.

## 1. Co pokazały pomiary

Słowniki z `public/dict`, 16 grywalnych liter, 123 kombinacje litery i rubryki z co najmniej 3 odpowiedziami.

| Fakt | Liczba |
|---|---|
| Rubryki, które na każdą literę mają odpowiedź za pełne 10 pkt | miasto, imię (22 z 22 liter) |
| Średnia długość najkrótszej odpowiedzi za 10 pkt | 3,6 znaku |
| Przykłady odpowiedzi za 10 pkt | imię: Ki, Ke, Md, My; miasto: Kom, Kus, Pa, Pau |
| Zwykły gracz, który wpisuje najpopularniejsze odpowiedzi | ok. 21,5 / 40 pkt |
| Gracz, który wykuje ok. 120 takich słów | 40 / 40 w ok. 5 s |
| Kombinacje litery i rubryki w literze dnia przez 2 lata | 96 |

**Główna dziura:** rzadkość liczę z liczebności w PESEL i z liczby mieszkańców, więc punkty dostaje ogon słownika, a nie pomysłowość. Słowniki leżą w paczce jako zwykły JSON, a trening bez zegara działa jak wyrocznia: wpisujesz „Ka”, „Kb”… i widzisz, co dostaje złoty stempel. Lista najlepszych odpowiedzi wycieknie.

## 2. Diagnoza

1. **Litera dnia to formularz na 4 pola.** Wprawny gracz kończy ją w 20–30 s i nie ma celu na resztę dnia. Nie da się jej przegrać ani „prawie” zdobyć, więc nie ma do czego wracać (Wordle ma porażkę, Spelling Bee drabinkę rang).
2. **Limit 60 s prawie nic nie znaczy,** bo 4 pola wypełnia się szybciej. Czas ma sens tylko wtedy, gdy w rundzie jest więcej do zrobienia, niż starcza czasu.
3. **Gra rankingowa liczy najlepszą rundę tygodnia.** Przy suficie 40 i bez limitu prób:
   - zaangażowani gracze mają 40 już we wtorek, a remisu nic nie rozstrzyga;
   - poniżej szczytu wynik zależy od liczby rund i od szczęścia w losowaniu rubryk (miasto i imię dają więcej niż roślina);
   - „Zakończ” pozwala za darmo przerwać złą literę;
   - po dobrym wyniku każda kolejna runda jest dla rankingu warta zero.
4. **Trening nie ma celu, kolekcja nie ma mianownika** („Miasta: 57” przy 33 tys. miast nic nie mówi).
5. **Seria nie ma bufora:** jedna zapomniana niedziela zeruje miesiąc. Planowany dzień przerwy w tygodniu nie jest w kodzie.
6. **Model zarabiania nie pasuje do pętli.** Reklamy poza rundą zarabiają na liczbie rund, a jedyny tryb z rytuałem daje jedną rundę dziennie.
7. **Tydzień jest liczony w trzech miejscach.** Gra liczy tydzień ISO od lokalnego poniedziałku, Play Games zeruje tablicę w niedzielę ok. 8–9 rano w Polsce (UTC-7), a Game Center według ustawienia w UTC.

## 3. Wnioski z rynku (skrót)

- **Dzienne gry trzymają nawykiem, nie długością gry** (NYT Games 2025: Wordle 4,2 mld rozwiązań, Connections 1,6 mld). Napięcie robi możliwa porażka albo drabinka celu.
- **Spelling Bee:** rangi to procent maksimum dnia (Genius 70%, Queen Bee 100%). Cel ma kilka warstw, a gracze wracają w ciągu dnia, żeby dopisać słowa.
- **Wordscapes:** turniej weekendowy podniósł przychód na gracza o ok. 20%. Grupy po 250 graczy nic nie dały, bo gracze daleko w tabeli nie wierzą, że się przebiją. Globalna tablica nie motywuje środka stawki.
- **Duolingo:** gracz z serią 7 dni ma 2,4 razy większą szansę, że wróci; ligi dały +17% czasu nauki.
- **Stop (4,6, ok. 104 tys. ocen):** gracze chwalą szybkie rundy, narzekają na reklamy, życia i odrzucane poprawne słowa. **Proszą o tryb bez limitu.**
- **Państwa Miasta, Simplicity Games, PL (2,1):** monety na podpowiedzi, czyli przewaga za pieniądze, i reklamy wyrzucające z gry.
- **Krillion:** wynik dnia zamienia się w trwały postęp (zanurzanie w oceanie), bez serwera.

Źródła są w raportach agentów; najważniejsze: NBC o NYT Games 2025, PocketGamer.biz o turniejach Wordscapes, blog Duolingo o serii, dokumentacja tablic Play Games i App Store Connect.

## 4. Rekomendacja

Trzy warstwy, w tej kolejności. Pierwsza jest konieczna niezależnie od reszty, bo bez niej każdy ranking da się wykuć.

### 4.1. Punktacja: nagradzać pomysłowość, nie ogon słownika (przed zgłoszeniem tablic)

- **Próg „znane słowo”:**
  - twardy: wpisy, których przeciętny dorosły nie może znać, wypadają ze słownika (np. imię poniżej ok. 50 osób w PESEL);
  - miękki: poniżej drugiego progu słowo się liczy, ale rzadkość ma najwyżej 1 (np. imię poniżej ok. 500 osób; miasto, państwo, zwierzę i roślina według liczby wersji językowych Wikipedii; polskie miasta zawsze „znane”).
  
  Progi to dane do przejrzenia razem z właścicielem, tak jak nieznane słowa od graczy.
- **Skala ×10:** stempel = 50 + 10 × rzadkość (50–100 pkt). Daje miejsce na premię za tempo i mniej remisów.

### 4.2. Ranking: czas i świeżość, bez psucia rankingu globalnego

- **Premia za tempo (tylko gra rankingowa):** +1 pkt za każdą sekundę, która została w chwili ostemplowania ostatniej rubryki. Tylko przy komplecie, „Zakończ” jej nie daje. Limit 60 s zaczyna coś znaczyć: gracz w każdej rundzie wybiera, czy szukać złota, czy kończyć.
  - Waga 1 pkt/s jest celowa: przy 2 pkt/s wykuwacz krótkich słów dogania wolnego erudytę.
  - Odrzucone: mnożnik czasu i punkty malejące w czasie (karzą namysł nad rzadką odpowiedzią, uczą wpisywać banały).
- **Świeżość tygodnia (pomysł właściciela, w wersji, która nie psuje rankingu):** słowo, które gracz w tej samej rubryce ostemplował już w tym tygodniu, daje tylko podstawę (50 pkt) i szary stempel „było”.
  - Reguła zeruje się wszystkim naraz razem z tablicą, więc pierwsza runda tygodnia jest równa dla każdego. Ranking psułaby dopiero kara liczona z całej historii gracza (weteran kontra nowicjusz).
  - Jedna wykuta lista nie wystarcza już do wielokrotnego bicia rekordu; trzeba znać szeroko.
- **Jeden tydzień w grze**, zgodny z Play Games: od niedzieli 07:00 UTC; tak samo ustawić tablicę Game Center.
- **Zakres wyników w konsolach** (np. 0–460): odcina wyniki podrobione.

Szacunek dla 20 rund tygodniowo (do sprawdzenia botem):

| Profil | Dziś | Po zmianie |
|---|---|---|
| Wykuwacz prawdziwych rzadkich słów, szybki | 40 (remis) | 430–450 |
| Szybki erudyta | 40 (remis) | ok. 420 |
| Wolny erudyta | 40 (remis) | ok. 390 |
| Wykuwacz krótkich śmieciowych słów | 40 (remis) | ok. 330 |
| Zwykły gracz | ok. 30 | ok. 290–300 |

Wykuwacz dalej wygrywa, ale musi znać setki prawdziwych słów (jak lista słów w Scrabble), a szczyt tabeli to ciągła skala zamiast remisu.

### 4.3. Dzień: litera dnia jako drabinka „na szóstkę”

Ta sama litera dnia w trzech kartkach, każda raz, razem ok. 3,5 minuty:

1. **Kartka 1:** 4 rubryki, 60 s, jak dziś.
2. **Kartka 2, lista:** jedna łatwa rubryka (np. miasta na K), 60 s, wpisujesz, ile zdążysz. Po stemplu pole czyści się na następne słowo, a narastająca seria daje dźwięk i efekt. Słowa z kartki 1 się nie liczą.
3. **Kartka 3, lista:** trudniejsza rubryka (zwierzę, roślina, owoc), 60 s.

- **Ocena dnia w szkolnej skali 1–6:** progi to procent „rozsądnego maksimum” litery, liczony offline. Szóstka jest rzadka, jak Queen Bee. Po kartce 1 gra pokazuje cel: „do piątki brakuje 9 punktów”. Na karcie do udostępnienia: „K na 5+”. Szkolna skala pasuje do zeszytu i jest polskim haczykiem, którego nie ma konkurencja.
- **Tydzień:** tablica „Tydzień” = suma ocen albo punktów dni, najgorszy dzień odpada (bufor zamiast zamrożeń serii). Wszyscy grają tę samą literę, więc tablica znajomych w Game Center i Play Games jest pojedynkiem bez serwera.
- **Miesiąc:** dziennik z ocenami na każdy dzień i świadectwo miesiąca; kosmetyka (tusze, okładki zeszytu) za świadectwa.
- **Koszt:** średni, bez serwera. Lista to wariant rundy z jedną rubryką. Największa praca jest w danych: jedno miasto to jeden stempel, więc warianty pisowni (Marakesz, Marrakech) muszą mieć wspólny identyfikator.
- **Ryzyka:** lista bardziej nagradza podglądanie w Google; listy są nierówne (33 tys. miast wobec ok. 300 owoców), więc progi liczy się osobno dla rubryki; 3 minuty pisania mogą męczyć.

Gra rankingowa z punktu 4.2 zostaje do „grania dużo” i na nią przypadają reklamy między rundami.

### 4.4. Do zrobienia niezależnie od wariantu

- **Bufor serii:** jeden darmowy dzień przerwy w tygodniu (jest w koncepcji, nie ma w kodzie).
- **Rekord tygodnia w menu** liczony według tego samego tygodnia co tablica.
- **Reklama pełnoekranowa nie co 3. rundę rankingową**, gdy gracz bije rekord (przeszkadza najbardziej, kiedy jest najlepiej).

### 4.5. Później, z serwerem

- **Rzadkość z odpowiedzi graczy**, mieszana z szacunkiem i zamrażana na tydzień. Próg „znane” zostaje, bo dane graczy nie korygują nadużyć mniejszości (jeśli „Ki” wpisuje 1% elity, „Ki” dalej jest rzadkie).
- Do wiarygodnych procentów potrzeba ok. 55 rund dziennie u wszystkich graczy razem.
- **Percentyl dnia** („lepiej niż 82% graczy”) zamiast miejsca 2341 w tabeli. W polskiej niszy silnikiem będą rekord własny, znajomi i percentyl, a nie szczyt globalnej tablicy.
- „Pomyśl jak wszyscy” jako osobna rubryka albo tryb.

### Rozważone i odłożone

- **Albumy z mianownikiem** („Stolice świata 37/195”): dobry cel dla kolekcjonerów, ale drogi w danych i nie naprawia dnia ani rankingu. Może wrócić jako cel treningu.
- **Ligi z grupami podobnych graczy:** wymagają własnego serwera, kont i nicków.
- **Limit prób rankingowych dziennie:** działa jak „życia”, na które narzekają gracze Stop.
- **Pojedynki przez link:** duży koszt; tablica znajomych przy wspólnej literze dnia daje pojedynek za darmo.

## 5. Co sprawdzić najpierw

1. **Bot (`balancer`)** na profilach: zwykły, szybki erudyta, wolny erudyta, wykuwacz krótkich słów, wykuwacz prawdziwych słów, „wędkarz” przerywający złe litery; 5, 20 i 100 rund tygodniowo. Warunki: wykuwacz krótkich słów nie wyprzedza wolnego erudyty, na szczycie nie ma remisów, każda kolejna runda może coś zmienić. Z tego wyjdą progi „znane” i wagi.
2. **Prototyp listy (1–2 dni):** przełącznik `?mode=list&cat=city&letter=K`, liczniki w `?diag` (czy gracz po kartce 1 sam gra dalej, słowa na listę, odrzucone poprawne słowa). Grają właściciel i kilku testerów przez 5 dni. Jedno pytanie prototypu: czy 60 s listy jest przyjemne i czy gracz chce zagrać kolejną kartkę.
3. **Z zapisu gry właściciela** policzyć, jak często powtarza te same słowa: dużo powtórek znaczy, że świeżość tygodnia realnie zmieni grę.

## 6. Decyzje właściciela

1. **Akcent:** „wracać codziennie” (drabinka litery dnia, 4.3) czy „grać dużo rund” (gra rankingowa z reklamami, 4.2)? Od tego zależy kolejność budowy; rekomendacja: oba, najpierw 4.1 i 4.2, bo są tanie i potrzebne przed zgłoszeniem tablic, potem prototyp listy.
2. **Premia za tempo tylko w grze rankingowej** (rekomendacja: litera dnia sprawdza, ile wiesz; ranking, ile wiesz i jak szybko) **czy wszędzie?**
3. **Świeżość tygodnia** (słowo powtórzone w tym tygodniu daje tylko podstawę): tak czy nie?
4. **Szkolna skala 1–6** dla litery dnia: podoba się czy inna drabinka (np. stemple „dostatecznie, dobrze, celująco”)?
