# Lekcje: balans i strojenie

Wzór: `games/glut/src/sim/bot.ts`, `games/glut/src/sim/balance.ts`, opis w `docs/glut.md` („Balans”) i `docs/ostatnia-brama.md` („Wnioski z prototypu”).

## Metoda

- `balance-01` **Bot w kilku profilach gracza**, różniących się czasem reakcji i celnością (Glut: nowy 0,7–1,6 s, przeciętny 0,45–1,1 s, wprawny 0,3–0,7 s). Jeden „idealny” bot nic nie mówi o nowym graczu.
- `balance-02` **Raport ma odpowiadać na pytania projektowe:** rozkład wyniku (mediana, p90), długość sesji, odsetek prób kończących się w pierwszych sekundach (frustracja na starcie), ile graczy widzi każdy etap treści, waluta na godzinę, co zabija gracza.
- `balance-03` **Setki przebiegów na profil** (150–300), stałe seedy, wynik przed i po zmianie w jednej tabeli.
- `balance-04` **Porównanie z ustawieniem losowym** w grach strategicznych: w Bramie mądre ustawienie wygrywało około 65%, losowe 0%. Jeśli losowa gra wygrywa podobnie często, decyzje gracza nie mają znaczenia.
- `balance-17` **Bot ma robić to, co człowiek, razem z błędami.** W grze o opiece bot bezbłędny dawał 100% zdrowego kota, a gracz raz dziennie widział smutnego w każdej wizycie. Potrzebne są profile: dwie minuty dziennie, powrót po weekendzie i po tygodniu, zapominalski, dziecko klikające karmę. Wizyta składa się ze zdarzeń (chwyty, sekundy głaskania), nie z jednej liczby. Miarę, pod którą stroisz, zdefiniuj wprost w bocie i w raporcie (Kotek, 2026-12-03).
- `balance-18` **Krótką przerwę (noc, dzień) rozdziel od długiej (weekend)** i mierz obie: jeden czynnik „gracza nie ma”, obniżony pod weekend, usunął wszystkie choroby z zaniedbania (Kotek, 2026-12-03).
- `balance-19` **Źródło waluty z limitem dziennym** strój botem, który codziennie wykorzystuje cały limit. Nadmiar zabawy hamuj malejącym efektem (zmęczenie: 20 minut daje ok. 3 razy tyle co 2 minuty), nie twardym limitem (Kotek, 2026-12-04).
- `balance-20` **Nowe źródło bałaganu albo zdarzenia to nowe źródło waluty.** Zerwana zasłona i jej powieszenie dawały guziki bez końca, a piłka liczyła złapania, których nie było (recenzja kodu, Kotek 2026-12-04). Zanim dodasz, policz nagrodę na minutę przy ciągłym psuciu i sprzątaniu; nagrodzone zdarzenie ma limit czasowy (`STURDY_HOURS`).
- `balance-21` **Nagroda, która przyspiesza termin** (dmuchawiec: następne marzenie od razu), nic nie daje, gdy termin już minął albo zbiera się dwie naraz. Test nagrody ma przypadki: termin minął, nagroda drugi raz z rzędu (Kotek, 2026-12-04).
- `balance-22` **Minigra na refleks:** puść symulację ze stukaniem na oślep w szybkim tempie, ze stałym spóźnieniem i bez dotyku. W płotkach 8 stuknięć na sekundę wygrywało zawsze i wyprowadzało kotka za ścianę (Kotek, 2026-12-04; to samo pytanie co `playtest-06`).

## Wnioski, które się powtórzą

- `balance-05` **Pierwsza wersja zwykle zabija nowych.** W Glucie przed strojeniem 33% biegów nowego gracza kończyło się poniżej 30 m, a dalsze światy widziało 2% przeciętnych.
- `balance-06` **Jeden błąd nie powinien kończyć próby.** Łagodniejsze doganianie w Glucie i rany zamiast natychmiastowej śmierci w Bramie naprawiły to samo: gracz dostaje szansę na powrót.
- `balance-07` **Początek musi coś robić od razu.** W Bramie pierwsza fala potrzebowała 25 s, zanim cokolwiek się działo; wrogowie zostali przyspieszeni 1,6 raza.
- `balance-08` **Mechanika, która nie zmienia wyniku bota, nie jest dźwignią balansu** (czas kruszenia czekolady, limit skoków w locie). Nie stroj jej dla trudności.
- `balance-09` **Zmiana trudności zmienia ekonomię.** Po każdym strojeniu sprawdź walutę na godzinę: jeśli się nie zmieniła, ceny zostają.
- `balance-10` **Zasięg i ograniczenia nadają sens ustawieniu:** w Bramie leczenie tylko sąsiadów i krótkie zasięgi sprawiły, że pozycja zaczęła mieć znaczenie.

- `balance-15` **Mechanika zależna od postępu gracza w trybie z tablicą** zmienia zasady wyniku: STOP ducha profesora kończył 86% rund Szkoły po ok. 17 s, ducha 1. klasy 17% rund po ok. 46 s, a wynik szedł na jedną tablicę tygodnia. Przed kodem zmierz botem wpływ na wynik wysyłany do tablicy i daj właścicielowi decyzję (osobna tablica, wynik bez tej mechaniki albo brak wysyłki) (Na Literę, 2026-12-01).

- `balance-16` **Przed i po zmianie danych:** stary kod i dane wyciągnij przez `git archive` do katalogu tymczasowego (z dowiązaniem do `node_modules`), skrypt balansu przyjmuje oba katalogi i te same seedy, a ciężką pulę rund losuj raz. Gdy bot gracza i duch dzielą silnik (`planSheetGhost`), zmiana danych przesuwa oba w tę samą stronę i bilans pojedynku prawie się nie zmienia: mierz to, nie zakładaj (Na Literę, 2026-12-02).

## Kalibracja na człowieku

- `balance-11` Bot nie oddaje gry doświadczonego człowieka. Właściciel grał wyraźnie lepiej niż profil „wprawny” i dwa razy ocenił wynik strojenia jako „za łatwo”.
- `balance-12` Profile kalibruj na prawdziwych danych z telefonu (statystyki biegów z zapisu gry), nie na wyczuciu.
- `balance-13` Trudność dla nowych i dla wprawnych to dwie osobne krzywe: początek łagodny, wzrost później i stromiej. Strojenie pod właściciela nie może zabić pierwszych minut nowego gracza.
- `balance-14` Po strojeniu botem ostateczna ocena należy do człowieka na telefonie. W raporcie podaj liczby i zaznacz, czego bot nie potrafi ocenić (frajda, czytelność, zmęczenie).
