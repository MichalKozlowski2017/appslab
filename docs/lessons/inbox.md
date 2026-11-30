# Skrzynka lekcji

Tu trafia wszystko, co może stać się lekcją, od razu, gdy się pojawi. Skrzynka nie jest sprawdzona: wpisy weryfikuje i przenosi do plików ról dopiero retro (skill `retro`), które potem usuwa je stąd. Agenci nie czytają tego pliku na starcie.

Wpisy dodaje polecenie, nie ręczna edycja:

```sh
pnpm lessons add --type proposal --role playtest --game pantry --from playtester "co się stało, dlaczego, co robić następnym razem"
pnpm lessons add --type owner    --role owner    --game pantry "co właściciel powiedział, dosłownie albo blisko"
pnpm lessons add --type escape   --role playtest --game pantry "co wyszło, która bramka to przepuściła i dlaczego"
pnpm lessons repeat code-07 --game pantry "co się powtórzyło mimo lekcji"
```

| Typ | Co to jest |
|---|---|
| `proposal` | propozycja lekcji od agenta albo z rozmowy głównej |
| `owner` | uwaga, gust albo decyzja właściciela |
| `escape` | przeciek: błąd znaleziony przez właściciela, gracza albo sklep, choć bramka (playtester, recenzja, `pnpm check`) dała zielone światło |
| `repeat` | powtórka: błąd wrócił, mimo że istnieje lekcja, która miała mu zapobiec |

Format wiersza: data | typ | rola | gra | od kogo | treść.

## Wpisy

- 2026-11-30 | proposal | concept | new-game | concept-designer | Koncepcje od mechaniki: przed grafika porownaj bota z trywialna strategia (kolka, male petle, staly rytm) z botem madrym. Bliskie wyniki znacza, ze mechanika nie ma glebi.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Pusta nisza (najblizsze tytuly bez ocen i bez hitu) to ryzyko, nie dowod luki: zapisz je i sprawdz prototypem.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Motyw i zatloczenie sprawdz jednym wyszukiwaniem, zanim rozpiszesz koncepcje (mewa kradnaca frytki: 4 tytuly; ciecie na rowne czesci: tlok hyper-casual).
- 2026-11-30 | proposal | concept | new-game | concept-designer | Popyt w polskim App Store mierz liczba ocen z API iTunes (search, country=pl). 100-200 ocen to mala nisza, ponad 3000 duza; duzo ocen przy sredniej ponizej 2,5 to najczytelniejszy sygnal luki.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Agent bez powloki nie odczyta pobran ani opinii z Google Play i nie sprawdzi nazwy w sklepach. Nazwe i opinie konkurencji sprawdza rozmowa glowna (app-stores, API iTunes) przed wyborem koncepcji.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Popyt na narzedzie nie jest popytem na gre (atlasy grzybow ponad 1 mln pobran, gier o grzybach brak). Szukaj osobnego dowodu, ze ktos szuka gry.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Gra oparta na slowniku kosztuje w danych, nie w kodzie: podaj rozmiar slownikow, zrodla z licencjami i miernik jakosci (odsetek odrzuconych poprawnych odpowiedzi).
- 2026-11-30 | proposal | concept | new-game | concept-designer | Sprawdzaj sezonowosc tematu wzgledem daty wydania (grzyby: wrzesien-pazdziernik). Mala gra wydana poza sezonem czeka na ruch nawet rok.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Nazwa tradycyjnej zabawy bywa czyims produktem (Panstwa-Miasta, Grzybobranie). Uzywaj wlasnej nazwy, nazwe zabawy tylko opisowo; sprawdz UPRP.
- 2026-11-30 | proposal | concept | new-game | concept-designer | W koncepcji opartej na jednej postaci policz jej pozy (5-6 z Fluxa) jako osobny koszt i ryzyko spojnosci.
- 2026-11-30 | proposal | concept | new-game | concept-designer | Temat z realnym ryzykiem (jadalne i trujace grzyby) wymaga od razu decyzji o zastrzezeniu 'to gra, nie atlas' i o stopniu realizmu tresci.
- 2026-11-30 | owner | owner | new-game | main | Na Literę (państwa-miasta solo) po przeczytaniu shortlisty: 'wydaje się spoko'. Pierwsza koncepcja, która przyciągnęła uwagę.
- 2026-11-30 | owner | owner | new-game | main | Na Literę: 'chcemy mieć polskie znaki'. Klawiatura w grze ma mieć ą, ć, ę, ł, ń, ó, ś, ź, ż; nie upraszczać do alfabetu bez ogonków.
- 2026-11-30 | owner | owner | new-game | main | Na Literę: najbardziej podobają się statystyki innych graczy (porównanie odpowiedzi litery dnia). Gra raczej dla dorosłych. Klimat szybszy i dynamiczny, nie spokojny.
- 2026-11-30 | owner | owner | new-game | main | Na Literę: wybrane rubryki dnia (4 kategorie z większej puli, takie same dla wszystkich) + dzika rubryka 'dowolne słowo na literę'. Punkty za rzadkość wśród graczy.
- 2026-11-30 | owner | owner | new-game | main | Na Literę: klawiatura natywna raczej odpada (po omówieniu podpowiedzi słów, zasłaniania ekranu i braku juice). Właściciel pyta o wpisywanie odpowiedzi głosem.
- 2026-11-30 | owner | owner | new-game | main | Na Literę: głos na później, jako możliwy tryb imprezowy 'Na głos' po sprawdzeniu podstawowej gry. Główny sposób wpisywania to własna klawiatura w grze.
- 2026-11-30 | proposal | concept | letters | concept-designer | Hak oparty na danych innych graczy policz przed prototypem: ilu graczy dziennie trzeba, zeby liczby mialy sens, i co gracz widzi przy zimnym starcie. Prototyp sprawdza hak na prawdziwych odpowiedziach kilku testerow (maly endpoint), nie na udawanych liczbach.
- 2026-11-30 | proposal | concept | letters | concept-designer | Platny tryb musi zawierac serce gry. Jesli hakiem sa dane innych graczy, platny tryb bez nich sprzedaje slabsza wersje; lepsze jest archiwum dawnych wyzwan dnia z prawdziwymi danymi.
- 2026-11-30 | proposal | concept | letters | concept-designer | Nieograniczony trening na tej samej puli co wyzwanie dnia z rankingiem daje przewage za pieniadze przez wiedze, gdy gra pokazuje odpowiedzi. Przy kazdej platnej grze swobodnej sprawdz, czego uczy o przyszlych wyzwaniach.
- 2026-11-30 | proposal | concept | letters | concept-designer | Dzienne tablice platform maja wlasne godziny resetu: Play Games stale UTC-7 (8-9 rano w PL), cykliczna tablica Game Center od 00:00 UTC. Dzien w grze musi sie z nimi zgadzac albo ranking dnia liczy wlasny serwer.
- 2026-11-30 | proposal | concept | letters | concept-designer | Ulatwienia we wpisywaniu (bez ogonkow, bez spacji) sprawdzaj na granicach regul gry: litera rundy L kontra Lodz, Z kontra Zaba, nazwy wielowyrazowe.
- 2026-11-30 | proposal | concept | letters | concept-designer | Apple od 2025 ma kategorie wiekowe 4+, 9+, 13+, 16+ i 18+ (12+ i 17+ zniknely). Koncepcje uzywaja nowych kategorii.
- 2026-11-30 | owner | owner | letters | main | Przyjął w całości poprawki z krytyki Na Literę: archiwum dawnych liter dnia zamiast płatnej gry swobodnej, punkty 5 + rzadkość 0-5, ranking dnia jako percentyl na własnym serwerze, prototyp w dwóch etapach z testerami.
- 2026-11-30 | proposal | playtest | letters | playtester | Gry z klawiaturą w grze: wysokość widoku zależy od rozmiaru ekranu (1207 domyślnie, 1281 dla 375x667), więc stuknięcia po współrzędnych z innego rozmiaru trafiają w złe klawisze. Przy każdym --size przelicz współrzędne klawiszy z kodu, albo użyj eval do pobrania pozycji klawiszy.
- 2026-11-30 | proposal | code | letters | code-reviewer | Tweens.killOf rozwiazuje tween.done (settle=true), wiec lancuch .done.then(...) odpala sie takze po przerwaniu tweena. W Na Literę stempel i jego cofniecie zabijaly sobie nawzajem tween skali: cofniety stempel dawal pelny efekt (czasteczki, dzwiek, wibracja), a nowy stempel znikal przez zalegly then(visible=false). Nastepnym razem: w callbacku po done sprawdzaj aktualny stan obiektu (np. status rubryki albo licznik generacji) albo uzyj timers.after zamiast done.then, gdy ten sam obiekt moze dostac przeciwna animacje.
- 2026-11-30 | proposal | code | letters | code-reviewer | kit2d (Game.start) zamienia pointercancel na pointerup, a Pixi v8 sam pointercancel nie wysyla. Handler on('pointercancel') w grze jest wiec martwy, a przerwany dotyk (powiadomienie, gest systemowy) liczy sie jak puszczenie palca: w Na Literę wpisuje litere spod kciuka. Doprecyzowac code-08: w grach nie pisac osobnej obslugi pointercancel; jesli przerwanie ma anulowac akcje (klawiatura, przycisk), kit2d musi przekazac informacje o anulowaniu (np. flaga na zdarzeniu).
- 2026-11-30 | escape | code | letters | main | Wlasciciel na iPhonie: slownik miast nie zna Brukseli ani Brugii (Belgia jest). Bramki: pnpm check, playtester i code-reviewer daly zielone swiatlo. Dlaczego nie zlapaly: testy sprawdzaly kilka wybranych nazw (Krakow, Lodz, Bielsko-Biala), a nie pokrycie listy znanych miast; playtester wpisywal tylko podane mu slowa; recenzent sprawdzal logike, nie kompletnosc danych. Przyczyna w danych: miasta swiata tylko powyzej 500 tys. mieszkancow. Na przyszlosc: test pokrycia slownika na liscie kontrolnej odpowiedzi, ktore gracz na pewno wpisze (stolice, znane miasta Europy), przed pierwszym buildem na telefon.
- 2026-11-30 | escape | code | letters | main | Wlasciciel na iPhonie: 'Marakesz' (jedno r) odrzucone, choc Marrakesz byl w slowniku. Bramki: pnpm check z testem pokrycia (tylko dokladne nazwy), bez recenzji tej zmiany. Dlaczego nie zlapaly: lista kontrolna miala poprawne pisownie, nie warianty, ktore gracz wpisze z pamieci. Na przyszlosc: lista kontrolna zawiera tez typowe warianty i literowki (podwojne litery, nazwy obce), a dopasowanie toleruje jedna pomylke.
- 2026-11-30 | owner | owner | letters | main | Na Literę: 'brakuje slow... musisz znalezc sposob na znalezienie wszystkich miast i panstw'. Kompletnosc slownika (wszystkie miasta i panstwa, takze warianty pisowni) jest warunkiem dalszego testu; rozszerzyc tez owoce i warzywa.
