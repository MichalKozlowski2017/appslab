# Lekcje: koncepcja gry

## Co zadziałało

- `concept-01` **Mała gra jako test całego łańcucha.** Glut miał sprawdzić, co da się zrobić, i wyszedł najlepiej. Wąska pętla (5–60 s na podejście) pozwoliła dojść do juice, dźwięku i sklepu w jeden dzień. Ostatnia Brama, „większa, docelowa”, stanęła po szarym prototypie.
- `concept-02` **Jedno pytanie na prototyp.** Brama: „czy ustawianie drużyny i więzi dają frajdę?”. Wszystko, co nie odpowiada na pytanie, jest poza prototypem (grafika, dźwięk, metagra).
- `concept-03` **Katalog treści, który zasila wiele trybów.** W Bystrzakowie jeden katalog obrazków karmi wszystkie zagadki, w Spiżarni jeden katalog produktów. Koncepcja powinna wskazać taki wspólny zasób: nowa treść jest wtedy tania.
- `concept-04` **Główne ryzyko nazwane na starcie i sprawdzone jako pierwsze.** W Bystrzakowie był nim lektor. Zajął więcej pracy niż rozgrywka, ale nie zaskoczył.
- `concept-05` **Badanie odbiorcy przed projektem.** `docs/bystrzakowo-rodzice.md` (czego chcą rodzice) ustawiło model biznesowy i ton gry. Analiza konkurencyjnych kolorowanek pokazała, że pomysł z powiększaniem obrazka był z innej kategorii wiekowej.

- `concept-12` **Rynek sprawdzaj liczbami, zanim rozpiszesz koncepcję.** Liczba ocen z API iTunes (`country=pl`): 100–200 to mała nisza, ponad 3000 duża, dużo ocen przy średniej poniżej 2,5 to najczytelniejsza luka. Tłok motywu sprawdź jednym wyszukiwaniem. Pusta nisza to ryzyko, nie dowód luki. Popyt na narzędzie (atlasy grzybów) nie jest popytem na grę. Sprawdź sezonowość tematu względem daty wydania. Nazwy i opinii w sklepach agent bez powłoki nie sprawdzi: robi to rozmowa główna; odczyta za to z apps.apple.com ceny zakupów, kategorię i kilka opinii, a z androidrank.org progi pobrań. Nisza zmienia się szybko (4 nowe polskie państwa-miasta w 15 miesięcy): sprawdzenie rynku powtórz przed wydaniem (koncepcje, 2026-11-30 i 2026-12-01).
- `concept-13` **Głębia mechaniki botem:** przed grafiką porównaj bota z trywialną strategią (kółka, stały rytm) z botem mądrym. Bliskie wyniki znaczą, że mechanika nie ma głębi (2026-11-30).

## Co kosztowało

- `concept-06` **Zasady rywalizacji ustalone po metagrze.** W Glucie ulepszenia za walutę powstały, zanim zapadła decyzja o rankingu, i trafiły do archiwum. Pytanie „czy gra ma ranking i równe zasady” zadaj w koncepcji.
- `concept-07` **Model darmowej wersji zmieniany cztery razy** (Bystrzakowo: 5 dni zabawy, 3 dni zabawy, 3 dni kalendarzowe, na końcu 4 darmowe zabawy na stałe). Wygrało to, co najłatwiej wytłumaczyć recenzentowi Apple i rodzicowi. Darmowa część może potem rosnąć, ale nie może się kurczyć.
- `concept-08` **Kategoria dla dzieci zmienia wszystko:** brak reklam i analityki, bramka rodzica przed zakupem i linkiem, neutralne komunikaty bez namawiania dziecka do zakupu. Koncepcja gry dla dzieci musi mieć te koszty policzone.
- `concept-09` **Nazwa.** „Bystrzaki” odpadły przez kolizję z istniejącymi tytułami. Sprawdzaj nazwę w obu sklepach przed przywiązaniem się do niej. Nazwa może zależeć od języka (Bystrzakowo, Smartyville, Schlaudorf, Listolandia). Nazwa tradycyjnej zabawy bywa czyimś produktem (Państwa-Miasta: Trefl): używaj własnej nazwy, zabawę tylko w opisie, sprawdź UPRP.
- `concept-10` **Języki.** Każdy język to setki nagrań, osobne listy słów i odsłuch przez rodzimego użytkownika. Gra oparta na mowie jest kilka razy droższa w tłumaczeniu niż gra bez słów.
- `concept-14` **Gra na słowniku kosztuje w danych, nie w kodzie.** W Na Literę słowniki (Wikidata, GeoNames, PESEL, listy ręczne) zajęły więcej pracy niż rozgrywka i dały oba przecieki z pierwszego builda. Koncepcja podaje rozmiar słowników, źródła z licencjami i miernik jakości: odsetek odrzuconych poprawnych odpowiedzi (2026-11-30).
- `concept-15` **Hak na danych innych graczy** policz przed prototypem: ilu graczy dziennie trzeba, żeby liczby miały sens, i co widzi gracz przy zimnym starcie. Sprawdzaj go na prawdziwych odpowiedziach testerów, nie na udawanych liczbach (Na Literę, 2026-11-30).
- `concept-16` **Płatna część nie może sprzedawać przewagi przez wiedzę.** Nieograniczony trening na tej samej puli co wyzwanie dnia z rankingiem uczy przyszłych odpowiedzi, gdy gra je pokazuje. Płatny tryb bez serca gry (danych innych graczy) sprzedaje słabszą wersję. Słownik w paczce jest publiczny: zakładaj, że lista najlepszych odpowiedzi wycieknie (Na Literę, 2026-11-30).
- `concept-17` **Pętla powrotu przed trybami.** Rozpisz, co gracz robi po pierwszej rundzie dnia, w 10. rundzie i w 30. dniu. Na Literę miała trzy tryby, z których żaden nie dawał celu po pierwszej rundzie, a jednorazowa litera dnia „wystarczy raz zagrać” (właściciel, 2026-12-01).
- `concept-18` **Ranking, który się nie nasyca.** Najlepszy wynik okresu z sufitem punktów i bez limitu prób robi szczyt tablicy z remisów w kilka dni; potrzebna ciągła oś (czas) albo agregat. Limit czasu ma sens, gdy w rundzie jest więcej do zrobienia niż czasu. Rzadkość ze słownika nagradza ogon („Ki”, „Kom” za pełne punkty): przed punktacją wypisz najtańszą odpowiedź za maksimum i sprawdź botem „wykuwacza” (Na Literę, 2026-12-01).
- `concept-19` **Mechanika zależna od postępu gracza w trybie z rankingiem** (duch klasy w Szkole Na Literę: STOP profesora kończy 86% rund w 17 s, 1. klasy 17% w 46 s) daje tej samej tablicy wyniki z różnych zasad (`owner-14`). Zmierz botem jej wpływ na wysyłany wynik i zostaw decyzję właścicielowi przed kodem (2026-12-01).
- `concept-20` **Model zarabiania od sprawdzonego konkurenta, nie z własnych wariantów.** Właściciel odrzucił warianty A/B/C i przyjął „jak X, czyli…”. Zacznij od tabeli konkurencji (pętla, co płatne, kadencja reklam, co trzyma, skargi, rok i skala sukcesu), funkcje potwierdzaj cytatem ze sklepu i porównuj po identyfikatorze pakietu (Letter Rush ukrywa się w Play pod tytułem „Państwa Miasta – Gra Słowna”). Reklam z nagrodą za próbę w rankingu: liczy się tylko pierwsza próba, a interstitial nie może być biletem (zasady AdMob i Play) (Na Literę, 2026-12-01).
- `concept-21` **Rywal w grze z rundami równoległymi** (nie turowymi) musi być widoczny w trakcie rundy (duch ze stemplami, STOP), inaczej pojedynek to gra solo z liczbą obok. Tani pojedynek ze znajomym bez serwera: link z zakodowaną rundą, komunikator robi za push (Na Literę, 2026-12-01).
- `concept-22` **Moment pierwszej oferty porównaj z medianą powrotów** (22,9% po dniu, 4,2% po tygodniu, 0,85% po 28 dniach; GameAnalytics, I kw. 2024): ofertę w 30. dniu widzi mniej niż 1% instalacji (Kotek, 2026-12-03).
- `concept-23` **Sprawdź, czy dwie mechaniki się nie znoszą:** potrzeby wymuszające tę samą opiekę u każdego kasują „charakter z wychowania” (Kotek, 2026-12-03).
- `concept-11` **Prawdziwe marki i dane.** W Spiżarni: tylko fikcyjne sklepy i produkty bez marek; dane o graczach wyłącznie od dorosłych, za zgodą, zbiorczo.

## Pytania, które koncepcja musi zamknąć

1. Dla kogo i w jakiej kategorii wiekowej sklepu (Apple od 2025: 4+, 9+, 13+, 16+, 18+).
2. Czy jest ranking albo rywalizacja (wyklucza kupowanie przewagi).
3. Co jest za darmo, co jest płatne i jak to wyjaśnić w jednym zdaniu.
4. Jaki wspólny zasób treści zasila grę i ile go trzeba na start.
5. Co jest głównym ryzykiem i jak je sprawdzić w pierwszym tygodniu.
6. Na jakie pytanie odpowiada prototyp.
7. Ile języków i czy gra zależy od mowy.
8. Orientacja i urządzenia (Bystrzakowo: poziomo, tablety; reszta: pion, telefon).
