# Na Literę: model na wzór konkurencji, która zarabia (2026-12-01)

Właściciel odrzucił modele wyprowadzone z naszej gry (A/B/C z `na-litere-run-i-rynek.md`) i poprosił: wziąć model konkurencji, która się dobrze sprawdza, zrobić podobny, potem go wzbogacić. Materiał: dwie analizy `concept-designer` (gry z rytuałem dnia; gry w kategorie i szybkie gry słowne), liczby z API iTunes i szacunków AppGoblin / Sensor Tower (szacunki, nie dane firm).

## 1. Dwa sprawdzone wzorce

### Wzorzec 1: rytuał dnia (NYT Games, Literalnie, Krillion, Squaredle)

- **Za darmo:** zagadka dnia, taka sama dla wszystkich, seria, udostępnianie wyniku bez odpowiedzi.
- **Płatne:** to, co poza rankingiem: archiwum dawnych dni, brak reklam, dodatkowe tryby, statystyki. NYT: 6 USD/mies.; Literalnie: 5,99 zł/mies. albo 59,99 zł/rok; Krillion: każdy zakup wyłącza reklamy.
- **Skala:** NYT 11,2 mld rozwiązań w 2025; Literalnie 5274 oceny w iOS PL, 500 tys.+ na Androidzie.
- **Słabość dla nas:** jedna sesja dziennie, więc reklamy zarabiają mało, a gracz po zagadce nie ma co robić (to, co właściciel zauważył sam).

### Wzorzec 2: pojedynki asynchroniczne (Stop, Wordfeud, Words With Friends, Trivia Crack)

- **Pętla:** kilka otwartych meczów naraz, każdy „twój ruch” to powód, żeby otworzyć aplikację. Mecz trwa dni, runda minutę.
- **Zarabianie:** reklama po ruchu albo po meczu; **67–76% przychodu z reklam** (AppGoblin: Stop, WWF, Trivia Crack). Dodatki, które zarabiają najwięcej, są też najbardziej znienawidzone: życia, monety potrzebne do grania, podpowiedzi za monety.
- **Najczystszy wariant: Wordfeud.** Wszystko za darmo, reklama po każdym ruchu, jednorazowe Premium tylko bez reklam, bez monet i żyć. Firma jednoosobowa, autor według prasy „multimilionerem”. **Ale:** sukces z lat 2010–2011 w Skandynawii, w grze turowej (ruch rywala zmienia planszę), napędzany parami znajomych, którzy i tak grali razem. Polska miara tego wzorca to **Literaki** (asynchroniczne Scrabble po polsku od 2014): 1851 ocen w iOS PL przez 12 lat.
- **Stop** (gra w kategorie, ten sam gatunek co my): 52 mln instalacji na Androidzie, **nie ma polskiego**. Gracze narzekają na życia, monety, reklamy i odrzucane słowa.
- **Polski lider „Państwa Miasta”** (Dyrak): 1 mln+ na Androidzie, ale 2,05 w iOS; skargi: reklamy wyrzucające z gry, odrzucane słowa, angielski interfejs.

## 2. Krytyka pierwszej wersji („Literalnie + Wordfeud”)

Pierwsza wersja (mecz do 3 wygranych z nagraniem albo znajomym, kilka meczów naraz, serwer meczów) przeszła niezależną krytykę `concept-designer`. Werdykt: **kierunek tak, struktura meczu nie**. Najważniejsze zarzuty:

- **Państwa-miasta mają rundy równoległe, nie tury.** Rywal nie zmienia Twojego zeszytu, wpływa tylko na wynik po fakcie, więc „twój ruch” to zaproszenie do gry solo. Pojedynek z nagraniem, którego nie widać w trakcie rundy, to obecna gra rankingowa z liczbą rywala obok.
- **Przychód był zawyżony 3–5 razy.** Wordfeud pokazywał reklamę po każdym ruchu, my po meczu; 4 mecze dziennie to 20–28 minut, a nasze sesje mają 1–5 minut; stawki dla Polski są niższe od średniej europejskiej, Android ma w Polsce ok. 64%, część graczy odmówi zgody na reklamy. Ostrożnie: **ok. 400–550 zł/mies. przy 1000 graczy dziennie**, z czego pojedynki dokładają 100–300 zł. Pojedynki trzeba uzasadniać utrzymaniem i pozyskiwaniem graczy, nie reklamami.
- **Bez powiadomień push mecz ze znajomym umiera po drugiej rundzie**, a serwer meczów z pushem, tożsamością, stanami meczu i odroczonymi linkami to raczej 8–12 dni niż 4–7.
- **Pula zestawów pojedynków musi być rozłączna z kalendarzem litery dnia**, inaczej pojedynki pokazujące odpowiedzi rywala uczą odpowiedzi do rankingu dnia.
- **Punktacja 20/10/5 jest już w Letter Rush** (potwierdzone w opisie w App Store), więc nie jest wyróżnikiem. „Ławnik” daje rywalowi narzędzie do oszukiwania, a „ranga 4+” myli się z oceną dnia 1–6.
- **Za dużo trybów i tablic** (drabinka, rankingowa, trening, lista, pojedynki, Wielka Lista) i nierozstrzygnięty los obecnej gry rankingowej.

## 3. Model po krytyce: „Literalnie + wyzwanie przez link + duch”

**Dla gracza w jednym zdaniu:** „Codziennie litera dnia dla wszystkich, a w każdej chwili runda przeciw duchowi prawdziwego gracza albo wyzwanie dla znajomego wysłane linkiem.”

| | Wzorzec | Co u nas |
|---|---|---|
| **Litera dnia** (rytuał) | Literalnie, NYT | drabinka 3 kartek, ocena 1–6, seria z wolnym dniem, karta wyniku; zawsze za darmo |
| **Gra rankingowa z duchem** | duchy w grach wyścigowych (Real Racing 3: rywal widoczny na torze w trakcie wyścigu) | obecna gra rankingowa, ale obok Twojego zeszytu w rubrykach rywala w czasie nagrania pojawiają się stemple bez słów („ma już Miasto”, 14 s); na koniec porównanie. Opcjonalnie **STOP z kartki**: gdy duch wypełnił zeszyt w 34 s, Twoja runda też kończy się w 34 s (do sprawdzenia botem, bo nagradza szybkość) |
| **Wyzwanie dla znajomego** | „pobij mój wynik” z koncepcji, Wordle (udostępnianie) | link z zakodowaną rundą (zestaw, słowa, czasy, ok. 100 bajtów): znajomy gra ten sam zestaw przeciw Twojemu duchowi, widzi porównanie i odsyła rewanż. Licznik pary „Ty 7 : 5 Ania” w telefonie. **Komunikator robi za push, bez serwera, bez podziału iOS–Android.** Link przyprowadza nowych graczy |
| **Trening** | wszyscy | bez zegara i lista bez limitu, za darmo (lista przenosi się do treningu, menu ma 3 tryby) |
| **Reklamy** | Wordfeud (po rundzie, nigdy w trakcie) | pełnoekranowa po wyniku gry rankingowej i wyzwania (co 2.–3. raz); po literze dnia osobna decyzja, najwyżej po zamknięciu karty do udostępnienia; nigdy w rundzie, nigdy po „graj” |
| **Zakup** | Wordfeud, Krillion | jednorazowe „bez reklam” ok. 14,99 zł; później kosmetyka (tusze, okładki zeszytu, świadectwo) i paczki polskich kategorii poza rankingiem |
| **Czego nie ma** | lekcja z opinii o Stop, Scattergories i Dyraku | żyć, energii, monet, podpowiedzi za pieniądze, reklam z nagrodą, czatu, nicków |

**Pula duchów:** rundy prawdziwych graczy z gry rankingowej (anonimowo, przez serwis `letters-stats`) na zestawach rozłącznych z kalendarzem litery dnia; na start boty z `sim/`, podpisane jako boty. Duch to tylko czasy stempli i poziomy rzadkości, słowa rywala widać dopiero po rundzie.

**Koszt:**
- duch w grze rankingowej z nagraniami w paczce: 2–3 dni (bez serwera);
- wyzwanie przez link: 2–3 dni (universal links / app links; bez serwera meczów);
- zbieranie rund do puli duchów na serwerze `letters-stats`: 1–2 dni, później.

**Wzbogacenia, które zostają:**
1. **Dogrywka na liście** (gotowy kod): w wyzwaniu przy remisie minutowa lista w jednej rubryce.
2. **Świadectwo miesiąca** z czerwonym paskiem za średnią ocen litery dnia od 4,75 (kosmetyka, najlepszy polski haczyk).
3. Weekendowa Wielka Lista: później, gdy będzie wiadomo, ilu graczy wraca.

## 4. Test przed budową (1–2 dni)

Pytanie: **czy widoczny rywal sprawia, że ludzie grają więcej rund?**

1. Nagrania rund Twoich i testerów (słowa, czasy) z `?diag` w paczce gry; na start boty podpisane jako boty.
2. Gra rankingowa w trzech wariantach na zmianę w kolejne dni: (A) solo jak dziś, (B) wynik ducha na końcu, (C) duch widoczny w trakcie + STOP.
3. Mierzymy liczbę rund dziennie bez namawiania i powroty w ciągu dnia. Jeśli C nie wygrywa wyraźnie z A, duch nie ma sensu i zostaje rytuał + wyzwanie przez link.

Osobno: zagrać kilka dni w Letter Rush i sprawdzić na telefonie, czy Scattergories w Netflix Puzzled ma polski.

## 5. Do decyzji

1. Kierunek „Literalnie + wyzwanie przez link + duch”.
2. Test A/B/C przed budową.
3. Menu z trzema trybami: litera dnia, gra rankingowa (z duchem), trening (z listą).
4. Reklama po literze dnia: tak (po zamknięciu karty) czy nie.
