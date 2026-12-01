# Na Literę: run dnia w rankingu, próby za reklamę i rynek w Polsce (2026-12-01)

Odpowiedź na propozycję właściciela: „do rankingu przechodzi cały run z 3 kartek; kolejna próba za obejrzenie reklamy (rewarded/interstitial); badanie rynku, czy w Polsce jest podobna aplikacja”.

Materiał: dwie analizy `concept-designer` (run i reklamy; rynek), dane konkurencji sprawdzone przez sesję główną w API iTunes. Nic z tego nie jest zbudowane. Decyzje na końcu.

## 1. Rynek w Polsce

**Czy jest podobna aplikacja?** Dużej nie ma. Na papierze najbliżej jest jedna mała i nowa.

| Gra | App Store PL (oceny / średnia) | Android | Co ma | Zarabianie |
|---|---|---|---|---|
| **Państwa Miasta** (Tomasz Dyrak) | **3263 / 2,05**, ostatnia wersja 2025-07 | dwie karty po ok. **1 mln+** pobrań (szacunek androidrank) | gra online z innymi, bez litery dnia i rankingu | reklamy, „bez reklam” 3,49 zł, **monety na podpowiedzi** (przewaga za pieniądze) |
| **Letter Rush** (DIREKTA s.r.o.), w Play jako „Państwa Miasta – Gra Słowna” | **4 / 5,0**, wydana 2026-09-18, wersja 1.7.5 z 2026-11-25 | b.d. | gra na jednym telefonie, online, **solo z botami, litera dnia z globalnym rankingiem, ligi tygodniowe**, 21 języków | subskrypcja 9,99 zł/mies., „bez reklam” 14,99 zł, monety do 79,99 zł |
| Categories – party game (Natanael Jop) | 970 / 4,56, bez zmian od 2024 | b.d. | imprezowa online | „bez reklam” 9,99 zł |
| Sowa, Państwa Miasta Online, Trefl | 1–3 oceny, wydane w 2026 | b.d. | gra przy stole / online / licznik do gry pudełkowej | różnie |
| **Literalnie** (Jakub Tymowski) | **5274 / 4,65** | **500 tys.+** | słowo dnia, archiwum | reklamy + Premium 5,99 zł/mies. |
| Stop (Fanatee) | 64 / 4,33 (bez polskiego) | 50 mln+ na świecie | gra turowa ze znajomymi | reklamy, życia |

**Wnioski:**
- **Popyt jest**, ale na państwa-miasta *z innymi*: lider ma ponad 2 mln pobrań na Androidzie i średnią 2,05 w iOS, czyli dużą publiczność i dużą luka jakości. Polscy gracze narzekają na reklamy co chwilę, odrzucane poprawne słowa, angielski interfejs, utratę postępu i klawiaturę.
- **Dowód, że Polacy grają w dzienny rytuał słowny:** Literalnie (5274 oceny, 500 tys.+ pobrań).
- **Bezpośredni konkurent na papierze: Letter Rush.** Ma literę dnia z rankingiem i ligi, ale jest wielojęzyczna, zaczęła we wrześniu, ma 4 oceny w Polsce i zarabia subskrypcją i monetami. Bardzo aktywna (często aktualizowana) i zajęła w Play polski tytuł „Państwa Miasta – Gra Słowna”. Jakości jej polskiego słownika nie sprawdziliśmy: trzeba w nią zagrać.
- **Nikt w Polsce nie ma naraz:** polskiego od pierwszego ekranu, słownika, który nie odrzuca poprawnych słów, gry solo bez żyć i monet, litery dnia z drabinką i oceną 1–6.
- **Nazwa „Na Literę”** jest wolna w obu sklepach (wyszukiwanie zwraca aplikacje do nauki liter dla dzieci). „Państwa Miasta” ma w tytule co najmniej 8 aplikacji w Play i 4 w iOS, w tym Trefl.
- **Ryzyka:**
  - Letter Rush może zdobyć hasło „państwa miasta” w Play, zanim wyjdziemy.
  - Sklepy wyszukują po haśle „państwa miasta”, a własna nazwa bez tego hasła jest gorzej widoczna.
  - Państwa-miasta w Polsce to głównie zabawa towarzyska; solo bronimy rytuałem dnia, jak Literalnie.
  - Reklamy tylko poza rundą nie są już wyróżnikiem, tylko standardem nowszych gier.

## 2. Run z 3 kartek w rankingu

- **Tygodniowo, nie dziennie.** Dziennej tablicy nie da się zrobić bez serwera: Play Games zeruje ją o 8–9 rano w Polsce, Game Center w UTC, a litera dnia zmienia się o lokalnej północy.
- **Wynik dnia = suma trzech kartek** (to już liczy gra). **Tablica „Tydzień” = suma 6 najlepszych dni z 7.** Suma tylko rośnie, więc działa na tablicach Game Center i Play Games z najlepszym wynikiem. Nagradza codzienny powrót, a jeden opuszczony dzień nie przekreśla tygodnia (jak dzień wolny w serii).
- **Bez premii za tempo i bez świeżości w runie:** listy same mierzą tempo, a litery dnia powtarzają się w tygodniu (w ok. 79% tygodni co najmniej jedna litera dwa razy), więc świeżość karałaby gracza za grę w oba dni.
- **Waga kartki 1** wobec list do sprawdzenia botem: dziś kartka 1 to ok. 1/5 paru dnia, więc ranking byłby głównie konkursem szybkiego wypisywania.
- **Obecna gra rankingowa** (losowa litera) przestałaby być rankingowa i została grą swobodną z rekordem osobistym i reklamą po wyniku. Dwa rankingi to dwie zasady do tłumaczenia.

## 3. Kolejna próba za reklamę

**Dosłowna wersja odpada:** przy literze dnia druga próba zna literę, rubryki i własną listę słów. Ranking „najlepsza z N prób” nagradzałby tego, kto obejrzy najwięcej reklam, a kupujący „bez reklam” dostałby nielimitowane próby za pieniądze (`owner-14`).

**Interstitial jako bilet na próbę jest niezgodny z zasadami:** AdMob zabrania nagradzania za oglądanie zwykłych reklam, a Google Play reklamy pełnoekranowej po stuknięciu „graj”. Zostaje tylko **rewarded** (dozwolone w AdMob i App Store przy wyraźnej zgodzie gracza i realnej nagrodzie), czyli zmiana Twojej decyzji `owner-15`.

**Przychód:** danych dla Polski brak. Średnia Europa (Appodeal, IV kw. 2024): interstitial ok. 3,6 USD (Android) i 5,3 USD (iOS) za 1000 wyświetleń, rewarded ok. 5,1 i 8,9 USD. Przy 500 graczach dziennie, jednym interstitialu po dniu i 30% biorących dodatkową próbę to rząd 250–300 zł miesięcznie; reklama z nagrodą dokłada dziesiątki złotych.

Do tego: zgoda na reklamy w EOG (certyfikowany CMP, np. UMP), etykiety prywatności w obu sklepach, polityka prywatności na mkdev.com.pl, limit treści reklam zgodny z kategorią wiekową.

**Luka niezależna od wariantu:** „jedna próba dziennie” pilnowana na telefonie da się obejść drugim telefonem z tym samym kontem. Bez serwera można to tylko utrudnić (zapis dnia w iCloud / zapisach gry Play Games).

## 4. Warianty

| | A. „Tydzień liter” | B. „Poprawka” (rekomendacja) | C. „Dogrywki” |
|---|---|---|---|
| Zasada w jednym zdaniu | Jedna litera dnia, trzy kartki, jedno podejście; tydzień to suma sześciu najlepszych dni. | Jak A, plus: po dniu możesz raz zrobić poprawkę tej samej litery za reklamę; liczy się do dziennika, nie do rankingu. | Litera dnia to rytuał z oceną; do rankingu idzie losowy run, pierwszy dziennie za darmo, dwa kolejne za reklamę. |
| Ranking | pierwsza i jedyna próba dnia, tablica „Tydzień” | tylko pierwsza próba; poprawka daje osobną ocenę w dzienniku („K: 4, poprawka 5”) | najlepszy losowy run tygodnia, do 3 dziennie |
| Reklama | interstitial po podsumowaniu dnia i po grach swobodnych | rewarded tylko po stuknięciu „Poprawka (reklama)”; tego dnia już bez interstitialu po wyniku | rewarded przed 2. i 3. runem, interstitial po wynikach |
| Zakup „bez reklam” | brak reklam | brak reklam, poprawka bez reklamy (dalej jedna, poza rankingiem) | ten sam limit 3 runów, bez reklam |
| Kolizje | brak | `owner-15` świadomie zmienione | `owner-15`, częściowo `owner-14` (przewaga za czas), licznik prób, który gracze Stop krytykują; zmniejsza dziś darmowy ranking (`concept-07`) |

**Rekomendacja: B.** Spełnia oba Twoje życzenia w duchu: cały run idzie do rankingu, a kolejną próbę daje reklama. Ranking zostaje uczciwy: każdy ma jedną próbę rankingową dziennie, kupujący nie ma przewagi, zasada mieści się w jednym zdaniu, a szkolna „poprawka” pasuje do oceny 1–6 i zeszytu. Słabość: poprawka na znanym zestawie to słaba nagroda, więc reklam z nagrodą będzie mało, a ekran poprawki musi przed reklamą powiedzieć, że wynik nie idzie do rankingu.

Jeśli wolisz zostać przy „bez reklam z nagrodą”, A daje to samo bez nich.

## 5. Przed decyzją warto sprawdzić tanio

1. Dwa podejścia do tego samego dnia u Ciebie i 2–3 testerów: ile daje znajomość litery.
2. Bot: waga kartki 1 wobec list w wyniku dnia.
3. Zagrać kilka dni w Letter Rush po polsku (słownik, litera dnia, ranking).
4. Sprawdzić „Państwa Miasta” w UPRP i EUIPO: od tego zależy, czy hasło może trafić do podtytułu albo słów kluczowych.

## 6. Decyzje właściciela

1. Wariant A, B czy C.
2. Czy obecna gra rankingowa (losowa litera) zostaje grą swobodną bez rankingu.
3. Czy hasło „państwa miasta” ma trafić do podtytułu lub słów kluczowych (po sprawdzeniu UPRP).
