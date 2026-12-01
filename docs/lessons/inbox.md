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

- 2026-12-01 | owner | owner | letters | main | Jednorazowa litera dnia jest słaba: raz zagrasz i nie ma nic do roboty. Zastanowić się nad rankingiem (czy liczyć czas, po coś jest limit 60 s), jak wkręcić graczy, żeby chcieli ciągle grać, czy mniej punktować te same wyrazy wpisywane w kółko (ale to zakłóci globalny ranking). Luźne przemyślenia, analizę zostawia zespołowi (2026-12-01).
- 2026-12-01 | proposal | concept | letters | concept-designer | Pętlę powrotu rozpisz w koncepcji, zanim powstaną tryby: co gracz robi po pierwszej rundzie dnia, w 10. rundzie i w 30. dniu. Na Literę miała trzy tryby, z których żaden nie dawał celu po pierwszej rundzie (2026-12-01).
- 2026-12-01 | proposal | concept | letters | concept-designer | Ranking 'najlepszy wynik okresu' z sufitem punktów i bez limitu prób nasyca się w kilka dni: po dobrym wyniku każda kolejna runda jest warta zero, szczyt tablicy to remisy. Potrzebna ciągła oś (czas) albo agregat (suma N najlepszych, świeżość w okresie); sprawdź botem wykuwacza przed zgłoszeniem tablic.
- 2026-12-01 | proposal | concept | letters | concept-designer | Kara za powtarzane słowa nie psuje rankingu, jeśli obowiązuje w okresie rankingu i zeruje się wszystkim naraz; psuje go kara liczona z całej historii gracza (weteran kontra nowicjusz).
- 2026-12-01 | proposal | concept | letters | concept-designer | Model zarabiania i pętla powrotu muszą pasować: reklamy poza rundą zarabiają na liczbie rund, a zagadka dnia z jedną próbą daje 1-2 wyświetlenia dziennie. Zapytaj właściciela o akcent: wracać codziennie czy grać dużo.
- 2026-12-01 | proposal | concept | letters | concept-designer | Limit czasu ma sens tylko wtedy, gdy w rundzie jest więcej do zrobienia, niż starcza czasu; inaczej zegar to dekoracja (Na Literę: 4 pola wypełnia się w 20-30 s).
- 2026-12-01 | proposal | concept | letters | concept-designer | Rzadkość szacowana ze słownika (PESEL, liczba mieszkańców) nagradza ogon słownika: w Na Literę imię 'Ki' i miasto 'Kom' dawały pełne punkty, a wykuwacz robił 40/40 w 5 s. Przed ustaleniem punktacji wypisz na każdą kombinację najtańszą odpowiedź za maksimum; potrzebny próg 'znane słowo'.
- 2026-12-01 | proposal | concept | letters | concept-designer | Słownik w paczce jest publiczny, a tryb bez zegara z widocznym poziomem odpowiedzi działa jak wyrocznia: zakładaj, że lista najlepszych odpowiedzi wycieknie.
- 2026-12-01 | proposal | concept | letters | concept-designer | Rzadkość z odpowiedzi graczy nie koryguje nadużyć mniejszości (słowo wykute przez 1% elity dalej jest rzadkie): próg sensowności zostaje także po uruchomieniu serwera.
- 2026-12-01 | proposal | concept | letters | concept-designer | Tydzień w grze zgraj z tablicami: Play Games zeruje tydzień w niedzielę 00:00 UTC-7 (8-9 rano w Polsce), cykliczną tablicę Game Center ustawia się w UTC; lokalny tydzień ISO się z nimi rozjeżdża (rozszerza release-15).
- 2026-12-01 | owner | owner | letters | main | Po analizie wciągania: 'Oba, od punktacji' - i codzienne powroty (drabinka litery dnia), i dużo rund (ranking), zaczynając od uczciwej punktacji (2026-12-01).
- 2026-12-01 | proposal | code | letters | code-reviewer | Premia za tempo w Na Literę zależała od przyczyny końca rundy (endReason === 'filled'), a nie od stanu: gracz z kompletem stempli, który w 0,8 s łaski stuknie Zakończ, traci do 59 pkt. Premie i nagrody za ukończenie licz ze stanu rundy (wszystko ostemplowane, czas ostatniego stempla), a każdą drogę końca (czas, komplet, przycisk, powrót z tła) pokryj testem.
- 2026-12-01 | proposal | code | letters | code-reviewer | Obniżona wartość akcji musi obniżać też efekty: szary stempel 'było' (50 pkt) w Na Literę dostawał cząsteczki, dźwięk i haptykę złotego stempla, bo scena brała poziom z rzadkości słowa, a nie z przyznanych punktów. Poziom efektów licz z tego, co gracz faktycznie dostał.
- 2026-12-01 | proposal | code | letters | code-reviewer | Każda data zapisana w stanie (dzień wolny serii, klucz tygodnia) przy cofnięciu zegara staje się datą z przyszłości: w Na Literę streak.freeDay z przyszłości blokował wybaczanie na tydzień i dłużej, a cofnięty tydzień rankingu kasował listę słów bieżącego tygodnia. Przy porównaniach z dniem dzisiejszym traktuj daty z przyszłości jak nieważne i dodaj test cofnięcia zegara dla każdego nowego pola daty (rozwinięcie code-12).
- 2026-12-01 | proposal | playtest | letters | playtester | Stempel w Na Literę stawia się dopiero po krótkiej pauzie (prefiks słowa), więc w krokach shot po każdym słowie daj wait:700, inaczej kolejne słowo dopisuje się do tej samej rubryki. Litera losowana w bębnie: pierwsze wait min. 3500 ms przed pisaniem. Do sprawdzenia stempli 90/100 i szarych 'było' użyj słów z rzadkością 4-5 (skrypt z LetterIndex z sim/dictionary.ts) i zapisu weekly.used z usedKey/weekKey wstrzykniętego przez --init.
- 2026-12-01 | proposal | playtest | letters | playtester | Nowe liczby w kółku (stempel +100) sprawdzaj w powiększeniu na podsumowaniu, gdzie kółko jest mniejsze niż w rundzie: tekst wychodzi poza obrys mimo że zmiana skali była tylko w liczbach.
- 2026-12-01 | repeat | code | letters | main | `code-12` Nowe pola dat w zapisie (dzień wolny serii, klucz tygodnia rankingu) nie znosiły daty z przyszłości po cofnięciu zegara; złapał code-reviewer przed telefonem.
- 2026-12-01 | proposal | code | letters | main | Alias krótszy od nazwy (Kalis dla Kalisza z GeoNames) dawał stempel przed końcem słowa, a reszta wpisywanych liter ('z') wpadała do następnej rubryki jako 'Kz'. Przeszło przez wszystkie bramki, bo testy i playtester wpisywały słowa bez takich aliasów. Następnym razem: przy dopasowaniu 'stempel od razu' sprawdź, co dzieje się z literami, które gracz jeszcze dopisze do pełnej nazwy (test na prawdziwym słowniku).
- 2026-12-01 | proposal | code | letters | code-reviewer | Połykanie liter po aliasie krótszym od nazwy (pole spelled w Round i ListRound) zjadało pierwszą literę następnego słowa, gdy alias jest pełnym słowem, a nazwa ciągnie się dalej: Stany -> Stany Zjednoczone, potem Szymon dawało Symon (inne imię), Szpak i Szczaw 'nie znam'; Kasztan -> Kasztanowiec, potem Kokos/Kot; Szczypior -> Szczypiorek, potem Serbia. Test sprawdzał tylko Kalis/Kalisz na sztucznym słowniku. Następnym razem: przy każdej regule, która przypisuje klawisze poprzedniemu słowu, przeskanuj prawdziwy słownik (aliasy będące prefiksem nazwy, w danych jest ich ponad 2200) i zrób test złoty z parą 'alias pełnym słowem + popularne słowo następnej rubryki na tę samą drugą literę'.
- 2026-12-01 | proposal | code | letters | code-reviewer | Rosnąca lista na ekranie (kartka z listą w Na Literę) skalowała się do minimum 0.55, ale zawijała wiersze według niezeskalowanej szerokości, więc przy ok. 25 słowach na ekranie 720x1281 słowa wchodziły pod klawiaturę, a prawa połowa kartki stała pusta; licznik punktów i 'nie znam' nachodziły na przycisk Zakończ. Następnym razem: układ, który rośnie z wynikiem, sprawdź zrzutem na najmniejszym ekranie z liczbą elementów dobrego gracza (owner-20), wstrzykniętą przez eval na scenie.
- 2026-12-01 | repeat | playtest | letters | main | `playtest-13` Klawisz ł w rzędzie polskich liter (Kalam) wygląda jak t z rzędu 1; powtórka na klawiaturze, w polu wpisu ł też bliskie t (Koło)
- 2026-12-01 | proposal | playtest | letters | playtester | Prototyp z klawiaturą ekranową: pisz generator kroków z wysokości widoku (klawiatura przy dole: kbY = H - 524 przy safe.bottom 0, rzędy co 102) i wstawiaj wait:50 między tapami, bez tego pierwsze litery giną. Przed testem końca rundy czekaj na wyświetlenie wyniku (1,2 s po końcu), inaczej tap w przycisk wyniku trafia w próżnię. Eval w --steps nie może mieć przecinków (używaj stringów składanych plusem).
- 2026-12-01 | owner | owner | letters | main | Prototyp kartki z listą (60 s, jedna rubryka, ile zdążysz) po zagraniu na telefonie: 'fajnie się gra nawet' (2026-12-01).
