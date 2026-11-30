# Lekcje: balans i strojenie

Wzór: `games/glut/src/sim/bot.ts`, `games/glut/src/sim/balance.ts`, opis w `docs/glut.md` („Balans”) i `docs/ostatnia-brama.md` („Wnioski z prototypu”).

## Metoda

- **Bot w kilku profilach gracza**, różniących się czasem reakcji i celnością (Glut: nowy 0,7–1,6 s, przeciętny 0,45–1,1 s, wprawny 0,3–0,7 s). Jeden „idealny” bot nic nie mówi o nowym graczu.
- **Raport ma odpowiadać na pytania projektowe:** rozkład wyniku (mediana, p90), długość sesji, odsetek prób kończących się w pierwszych sekundach (frustracja na starcie), ile graczy widzi każdy etap treści, waluta na godzinę, co zabija gracza.
- **Setki przebiegów na profil** (150–300), stałe seedy, wynik przed i po zmianie w jednej tabeli.
- **Porównanie z ustawieniem losowym** w grach strategicznych: w Bramie mądre ustawienie wygrywało około 65%, losowe 0%. Jeśli losowa gra wygrywa podobnie często, decyzje gracza nie mają znaczenia.

## Wnioski, które się powtórzą

- **Pierwsza wersja zwykle zabija nowych.** W Glucie przed strojeniem 33% biegów nowego gracza kończyło się poniżej 30 m, a dalsze światy widziało 2% przeciętnych.
- **Jeden błąd nie powinien kończyć próby.** Łagodniejsze doganianie w Glucie i rany zamiast natychmiastowej śmierci w Bramie naprawiły to samo: gracz dostaje szansę na powrót.
- **Początek musi coś robić od razu.** W Bramie pierwsza fala potrzebowała 25 s, zanim cokolwiek się działo; wrogowie zostali przyspieszeni 1,6 raza.
- **Mechanika, która nie zmienia wyniku bota, nie jest dźwignią balansu** (czas kruszenia czekolady, limit skoków w locie). Nie stroj jej dla trudności.
- **Zmiana trudności zmienia ekonomię.** Po każdym strojeniu sprawdź walutę na godzinę: jeśli się nie zmieniła, ceny zostają.
- **Zasięg i ograniczenia nadają sens ustawieniu:** w Bramie leczenie tylko sąsiadów i krótkie zasięgi sprawiły, że pozycja zaczęła mieć znaczenie.

## Kalibracja na człowieku

- Bot nie oddaje gry doświadczonego człowieka. Właściciel grał wyraźnie lepiej niż profil „wprawny” i dwa razy ocenił wynik strojenia jako „za łatwo”.
- Profile kalibruj na prawdziwych danych z telefonu (statystyki biegów z zapisu gry), nie na wyczuciu.
- Trudność dla nowych i dla wprawnych to dwie osobne krzywe: początek łagodny, wzrost później i stromiej. Strojenie pod właściciela nie może zabić pierwszych minut nowego gracza.
- Po strojeniu botem ostateczna ocena należy do człowieka na telefonie. W raporcie podaj liczby i zaznacz, czego bot nie potrafi ocenić (frajda, czytelność, zmęczenie).
