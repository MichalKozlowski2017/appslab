# Cozy zakupy: koncepcja (nazwa robocza)

Status (2026-11-28): **szary prototyp dwóch rdzeni** w `games/pantry` (slug i tytuł „Pełna Spiżarnia” robocze): pakowanie torby i Godzina promocji z tempem za zgodą. Na iPhonie właściciela do testu. Ceny z GUS i Eurostatu (szczegóły w `games/pantry/README.md`).

## Ustalenia z właścicielem (2026-11-28)

- **Gracz:** dorośli (18+). Gra cozy: bez stresu i przegrywania, sesje 5–15 minut.
- **Rynek:** najpierw Polska (polskie ceny, teksty i realia). Angielska wersja później.
- **Cel dnia do wyboru:** gotowanie dla sąsiada (jego prośba) albo **zakupy dla mnie**: gracz przed wyjściem sam wybiera z listy przepisów, co chce przygotować.
- **Tryb polowania na promki:** kontrolowana adrenalina. Tempo rośnie tylko za zgodą gracza i zawsze da się je obniżyć.
- **Ceny z zewnątrz:** realistyczne, aktualne ceny przychodzą z naszego serwera, bez wydawania nowej wersji gry.
- **Dane (etap 2, opcjonalnie):** zbiorcze raporty o tym, co ludzie chcą kupować, mają sens dopiero przy dużej bazie graczy. Gra ma bronić się sama i zarabiać na graczach.
- **Kolejność:** najpierw ta gra. Gra dla dzieci o zakupach (budżety kategorii, lista marzeń w sklepie) może później powstać na tym samym fundamencie (katalog produktów, serwer cen, sklepy).

## Pomysł w jednym zdaniu

Mieszkasz w małym miasteczku, co dzień robisz zakupy w przytulnych sklepikach za tygodniowy budżet, pakujesz je do torby i spiżarni, a potem gotujesz dla siebie albo dla sąsiadów. Raz dziennie możesz wpaść na „Godzinę promocji” i zapolować na okazje w tempie, które sam wybierasz.

## Świat

Miasteczko z kilkoma sklepikami. **Wszystkie sieci i sklepy są wymyślone.** Nie przypominają żadnej prawdziwej sieci nazwą, kolorami ani logo. Produkty są bez marek („masło 200 g”, „czekolada mleczna”). Robocze sklepiki:

| Sklepik | Co sprzedaje | Charakter |
| --- | --- | --- |
| Piekarnia | pieczywo, drożdżówki, mąka | zapach z rana, pani zna Twoje ulubione bułki |
| Warzywniak | owoce, warzywa, zioła | sezonowość widać najmocniej |
| Nabiał i sery | mleko, jajka, sery, masło | |
| Mały market | wszystko z półek, chemia | tu odbywa się Godzina promocji |
| Targ (w weekend) | lokalne produkty, przetwory | rzadkie składniki do specjalnych przepisów |

**Sprzedawcy i sąsiedzi** to postaci z charakterem (robocze typy: emerytowany kucharz, studentka-wegetarianka, tata trójki dzieci, łasuch z parteru). Pamiętają Twoje wybory, a relacja z nimi rośnie: sprzedawcy dają drobne rabaty i odkładają rzadkie produkty, sąsiedzi rewanżują się przepisami i meblami do kuchni.

Postaci mówią tekstem z krótkimi „bełkotliwymi” dźwiękami głosu (typowe dla gier cozy). Pełny lektor nie jest potrzebny.

## Pętla dnia (jedna sesja)

1. **Poranek w kuchni:** wybierasz cel dnia:
   - **Dla sąsiada:** prośba z tablicy („upiecz mi szarlotkę na urodziny wnuczki”). Nagroda: relacja i niespodzianka.
   - **Dla mnie:** wybierasz 1–3 przepisy z książki kucharskiej. Gra układa z nich **listę zakupów**, uwzględniając to, co już masz w spiżarni.
2. **Gazetka dnia:** przeglądasz promocje w sklepikach i planujesz trasę. Ceny są prawdziwe, a promocje i sezonowość zmieniają się co tydzień.
3. **Zakupy:** chodzisz po sklepikach i wybierasz produkty: tańsze lub lepsze, większe lub mniejsze opakowanie, z promocji albo nie.
4. **Pakowanie (rdzeń dotykowy):** układasz zakupy w torbie, a w domu w lodówce i spiżarni. To łamigłówka z kształtami na siatce: ciężkie na dół, jajka na górę. Dobrze ułożona torba daje bonus.
5. **Gotowanie:** krótka, dotykowa minigra z kilku kroków (krojenie gestem, mieszanie, wstawianie do piekarnika), bez porażki. Lepsze składniki dają ładniejsze danie.
6. **Wieczór:** sąsiad odbiera danie albo jesz sam. Dzień się zamyka, a resztki zostają w spiżarni.

**Tydzień:** każdy tydzień ma budżet. Niewydane pieniądze przechodzą dalej jako oszczędności, za które urządzasz kuchnię i dom oraz odblokowujesz nowe sklepiki i przepisy.

**Bez porażki:** przekroczysz budżet, to odkładasz coś na półkę. Nie ma długu, głodu ani psucia się jedzenia, które karałoby za przerwę w graniu. Świeże produkty mogą najwyżej dawać bonus do dania.

## Pakowanie fizyczne (2026-11-28)

Właściciel: pakowanie torby bardziej fizycznie, nie na slotach.

- Fizyka 2D planck.js (port Box2D, MIT), `src/sim/bag-physics.ts`. Produkty to bryły z komórek swojego kształtu, z masą zależną od wagi (1–3). Spadają, przechylają się, opierają o siebie i o ścianki torby.
- Trzymany produkt wisi na „sprężynie” pod palcem (nad palcem, żeby go nie zasłaniać) i pozostaje prosto. Po puszczeniu robi to, co mówi fizyka. Produkty w torbie można chwycić i przełożyć. Puszczony poza torbą wraca na półkę; obrót stuknięciem na półce.
- Kruche produkty czują ciężar leżący na nich (suma wag przez kontakty, jak wcześniej próg 3). Przy przeciążeniu przez 0,45 s czerwienieją i drżą (jest czas zdjąć ciężar), potem pękają.
- Torba ma jeden zapasowy rząd nad wysokością z planu. Spakowane = wszystko w torbie, pod brzegiem, nic się nie rusza przez 0,8 s; jeśli coś wystaje, gra mówi „Coś wystaje z torby!”.
- Uczciwość: generator (`src/sim/levels.ts`) wrzuca produkty w fizyce tam, gdzie zaplanował je w kratce; torba, która się nie zmieści (np. L wiszące nad pustką), jest odrzucana.

## Spiżarnia (zakupy dla siebie, 2026-11-28)

Właściciel: spiżarnia ma być w trybie „dla siebie”, z logiką, w której trzeba pamiętać, co jest w domu, żeby nie kupować podwójnie.

- **Porcje i opakowania:** przepis zużywa porcje, sklep sprzedaje całe opakowania (jajka: 10 porcji, mąka: 4 po 250 g, masło: 4). Szarlotka bierze 3 jajka, więc z 10 kupionych 7 zostaje w spiżarni.
- **Terminy:** każdy produkt ma liczbę dni ważności (mleko 4, chleb 3, kurczak 2, mąka 60, cukier i konserwy rok). Rano gra wyrzuca to, co się zepsuło, i pokazuje „Zmarnowane: 2,00 zł”. Kafelki w spiżarni ostrzegają „do jutra” i „dziś”, a książka kucharska i karta „dla siebie” podpowiadają „Zużyj: 🥛🥚”.
- **Przebieg:** książka kucharska (1–2 przepisy), potem spiżarnia: co potrzeba (w porcjach) i co jest w domu. „Zapamiętaj, co masz. W sklepie spiżarni nie widać!”
- **Sklep dla siebie:** bez narzuconej listy. Na produktach z przepisów naklejka „potrzeba 6 / w opak. 4”, reszta półki to pokusy (można kupić „na zapas?”). Najwyżej 3 opakowania jednego produktu. „📞 Dom” pokazuje spiżarnię na 2,5 s, a zegar biegnie dalej, więc podgląd kosztuje czas. Zakupy kończy „Do kasy” albo koniec czasu (bez dokupowania).
- **Kuchnia:** zakupy trafiają do spiżarni, przepisy biorą porcje (najpierw te z najkrótszym terminem). Lista pokazuje „potrzeba 2, masz 1” i ✓ albo „brakuje 1”. Brak: „Sklepik na rogu” (całe opakowania, 30% drożej, koszt odejmowany od oszczędności dnia) albo „Gotuj bez tego” (danie wychodzi gorsze). Nadmiar zostaje i może się zepsuć.
- **Na start** gracz ma w spiżarni trochę rzeczy (mąka, cukier, olej, 4 jajka, mleko do jutra, masło, cebula, cynamon, makaron, puszka pomidorów), żeby pamiętanie miało znaczenie od pierwszego dnia.
- Zakupy dla sąsiada zostają przy gotowej liście (całe opakowania, bez spiżarni).

Pomysły na później: rozpakowywanie zakupów na półki spiżarni jako łamigłówka (jak pakowanie torby), odznaka „bez marnowania” za tydzień bez zepsutego jedzenia, przepisy „z resztek” odblokowywane, gdy w spiżarni zbiera się dużo jednego produktu.

## Ulepszenia domu i skarbonka (2026-11-28)

Właściciel: najpierw sama spiżarnia, potem kupujemy lodówkę, w której produkty wytrzymują dłużej; zmarnowane jedzenie odejmujemy od skarbonki.

- **Start bez lodówki:** produkty chłodzone (nabiał, kurczak) wytrzymują około jednej czwartej swojego czasu (mleko i kurczak 1 dzień, jajka i masło 3). Suche zapasy bez zmian.
- **Ulepszenia** (ekran „Dom”, przycisk „🏠 Dom” na ekranie dnia), ceny wstępne:
  - Chlebak, 15 zł: pieczywo +2 dni.
  - Lodówka, 40 zł: produkty chłodzone trzymają się normalnie (mleko 4 dni, jajka 10). To, co już jest w domu, „wkłada się” do lodówki i też zyskuje dni.
  - Tablica na lodówce, 30 zł: „📞 Dom” w sklepie trwa 5 s zamiast 2,5.
  - Zamrażarka, 90 zł (po lodówce): mięso i pieczywo trzymają się 30 dni.
- **Skarbonka:** wpływają oszczędności z promocji i napiwek od sąsiada (5 zł za danie); odpływają sklepik na rogu i zmarnowane jedzenie (wartość zepsutych porcji, rano). Skarbonka nie spada poniżej zera.
- W spiżarni produkty w lodówce lub zamrażarce mają ❄️.
- Do strojenia po testach: ceny ulepszeń względem tego, ile gracz odkłada dziennie (szacunek: 5–10 zł).

## Wprowadzanie przez granie (2026-11-29)

Właściciel: na start za dużo naraz (menu z trzema kartami, wybór tempa przed sklepem). Przepływ ma być naturalny, a elementy mają się pojawiać w trakcie gry.

- **Bez menu.** Gra startuje od ekranu dnia; ustawienia (styl, zacznij od nowa, źródło cen) pod ⚙.
- **Jedna nowość dziennie:**
  - Dzień 1: puk, puk, Pani Halina prosi o szarlotkę; jedyny przycisk „Jasne, idę do sklepu!”. Sklep bez zegara i bez promocji, rączka wskazuje produkty z listy. Pierwsza torba z rączką, która pokazuje przeciąganie.
  - Dzień 2: promocje i licznik oszczędności (zapowiedź „Dziś promocje!”, zegar stoi, dopóki gracz jej nie zamknie). Przy pierwszych kruchych produktach w torbie podpowiedź „Jajka i pieczywo na wierzch”.
  - Dzień 3: Halina w podziękowaniu daje książkę kucharską: „Dla siebie” i spiżarnia (zapasy startowe pojawiają się tego dnia).
  - Od dnia 4: „🏠 Dom” z plakietką „Nowe!”, gdy skarbonka wystarczy na pierwsze ulepszenie (nigdy tego samego dnia co książka).
  - Dzień 5: pierwsze „Godzina promocji! Przyspieszyć?” w trakcie zakupów, z jednym zdaniem wyjaśnienia; sklep czeka na odpowiedź.
- **Tempo tylko w sklepie:** zakupy zaczynają się spokojnie, pytanie o przyspieszenie przychodzi po 8 s, potem co 20 s. Ekran wyboru tempa został tylko w ćwiczeniach.
- **Ćwiczenia** (pakowanie, godzina promocji z wyborem tempa) są w Domu.
- Słowa tylko przy pierwszym razie; później ekrany bez instrukcji.

## Tryb: Polowanie na promki

Raz na dzień w grze w małym markecie zaczyna się **Godzina promocji**. Jest nieobowiązkowa i kto ją pomija, nic nie traci.

**Przebieg (60–120 s):**
- Lista 4–6 produktów i wózek.
- Na półkach wyskakują promocje z odliczaniem („-40%, jeszcze 8 s”). Trzeba je złapać, zanim zgasną.
- Towaru jest mało i polują też inni klienci (sympatyczni: starsza pani z koszykiem na kółkach, tata z wózkiem).
- Łapanie promocji jedna po drugiej daje combo.
- Na koniec **paragon**: „Zaoszczędziłeś 23,40 zł” z wyróżnionymi najlepszymi okazjami. Paragon można udostępnić.

**Tempo za zgodą gracza:**
1. **Wybór przed startem:** Spokojnie (długie promocje, brak konkurencji), Żwawo (standard), Szał zakupów (krótkie promocje, więcej klientów, szybsza muzyka).
2. **Przyspieszenie tylko na „tak”:** co około 20 s pytanie „Podkręcić tempo?” z dużym przyciskiem „Dawaj!” i małym „Zostaję”. Bez odpowiedzi tempo się nie zmienia. W ustawieniach można włączyć „Rozkręcaj się sam”.
3. **Hamulec:** przycisk „Zwolnij” obniża tempo o poziom, pauza działa zawsze. Za hamowanie nie ma kary.
4. **Tempometr** na ekranie. Z każdym poziomem mocniejszy juice: szybsza muzyka, mocniejsza haptyka, cząsteczki, krótki hitstop przy najlepszej promocji.

**Nagrody bez przymusu:**
- Oszczędności z polowania zasilają budżet tygodnia, ale z limitem, więc tryb nie jest warunkiem postępu.
- Za wysokie tempo: ozdoby i trofea (np. złoty wózek), bez przewagi w grze.
- Żadnych ciemnych wzorców: bez liczników w prawdziwym czasie, „ostatniej szansy” i zakupów za pieniądze w trakcie polowania.

## Główny pomysł techniczny: katalog produktów

Jak w Bystrzakowie: jeden katalog zasila wszystko. Każdy produkt ma:
- id (po angielsku), nazwę w `locales/pl.ts`, kategorię i sklepik,
- ilustrację (Flux, jeden styl, przezroczyste tło),
- **kształt do pakowania** (klocek na siatce), wagę i kruchość,
- cenę bazową, opakowania (np. 200 g / 500 g) i sezon,
- tagi do przepisów (np. „mąka pszenna” pasuje do „mąka”).

Przepisy to listy składników z tagami. Dzięki temu lista zakupów, gazetka, polowanie i gotowanie korzystają z tych samych danych, a nowy produkt od razu działa w całej grze.

## Ceny z serwera

- Serwer (Vercel + Neon, jak statystyki Gluta) udostępnia **paczkę cen** jako JSON: cena bazowa każdego produktu z katalogu, sezonowość i data paczki.
- **Gazetka tygodnia** powstaje z cen bazowych i ziarna tygodnia (rok + numer tygodnia). Wszyscy gracze widzą w danym tygodniu te same promocje, co ułatwia rozmowy i udostępnianie paragonów.
- Gra pobiera paczkę po starcie, zapisuje ją w `SaveStore` i działa offline na ostatniej paczce. W buildzie jest paczka zapasowa, więc gra nigdy nie wymaga internetu (wymóg recenzji sklepów).
- **Źródło cen (ustalone 2026-11-28, aktualizacja automatyczna):**
  - GUS DBW API (zmienna 303, średnie ceny detaliczne żywności, miesięcznie, opóźnienie ok. 4–6 tygodni, bez klucza, CC BY 4.0): 13 produktów z katalogu (chleb, mąka, kurczak, mleko, jajka, masło, olej, jabłka, marchew, cebula, ziemniaki, cukier, sok).
  - Eurostat HICP, żywność (CP011, Polska, miesięcznie): pozostałe produkty to ceny z katalogu (z października 2026) mnożone przez zmianę indeksu.
  - Do rozważenia później: roczne ceny GUS BDL (ser, ryż, makaron, kawa, herbata, miód, czekolada) i tygodniowe ceny owoców i warzyw z ZSRIR (dane.gov.pl, ceny hurtowe, trzeba przeliczać na detal).
  - Serwis `services/pantry-prices` liczy paczkę na żądanie i trzyma ją w CDN przez dobę. Bez zbierania danych ze stron sieci handlowych.

## Model biznesowy

- Darmowe pobranie, kilka pierwszych tygodni w grze (do ustalenia, ile) za darmo, potem **jednorazowy zakup pełnej wersji**. Możliwe płatne pakiety treści: nowe sklepiki, kuchnie świata, sezonowe przepisy (święta, grill).
- Bez reklam w trakcie gry. Bez subskrypcji na start.
- Darmowy start jest ważny, bo duża baza graczy to warunek etapu 2 (dane).

## Dane (etap 2, opcjonalnie)

Tylko jeśli będzie duża baza (szacunek: od ok. 10 tys. aktywnych graczy miesięcznie) i zainteresowanie partnera:
- funkcja przydatna dla gracza: **eksport listy zakupów** z gry do prawdziwej listy (udostępnij, skopiuj),
- za jawną zgodą gracza, zbiorczo i bez identyfikatorów urządzeń: jakie przepisy i produkty ludzie planują, które promocje łapią najchętniej, przy jakim rabacie przestają się wahać,
- przed startem: umowa z partnerem i porada prawnika (RODO, regulaminy sklepów).

Na starcie gra nic takiego nie wysyła. Układamy kod tak, żeby dało się to włączyć później bez przebudowy.

## Grafika i dźwięk

- Gatunek cozy stoi nastrojem: ciepłe światło, miękkie kolory, jedna paleta dla całej gry. Ilustracje produktów, wnętrz sklepików i postaci z Fluxa (warianty do wyboru), detale i animacje z kodu.
- Ekran pionowy, obsługa jedną ręką (domyślne 720 jednostek z kit2d).
- Muzyka spokojna w miasteczku, przyspieszająca w polowaniu. Dźwięki: szelest torby, stuk słoików, dzwonek drzwi, kasa.

## Ryzyka

- **Poprzeczka graficzna:** cozy bez ładnej, spójnej oprawy nie działa. Styl trzeba wybrać przed produkcją treści.
- **Dużo treści:** produkty, przepisy i postaci. Katalog i generowanie z tagów to ograniczają.
- **Prawa:** wymyślone sklepy i produkty bez marek. Bez imitacji prawdziwych sieci.
- **Pakowanie** musi być przyjemne samo w sobie, bo to najczęstsza czynność w grze. Sprawdzamy to w prototypie przed grafiką.

## Plan

1. **Szary prototyp dwóch rdzeni** (bez grafiki): pakowanie torby i polowanie na promki z trzema tempami. Symulacja w `sim/`, bot do strojenia polowania. Cel: sprawdzić, czy oba są przyjemne. **Zrobione 2026-11-28, czeka na test właściciela.** Zmiana po bocie: lista w polowaniu się odnawia (złapany produkt zastępuje nowy), runda trwa 60 s, a wynik to oszczędności; przy stałej liście z 5 produktów runda kończyła się po 7–14 s.
2. **Wybór stylu:** 3–4 warianty z Fluxa (sklepik, produkt, postać). Wybiera właściciel.
3. **Pętla dnia:** cel dnia, lista zakupów z przepisów, sklepiki, spiżarnia, gotowanie, budżet tygodnia. **Częściowo zrobione 2026-11-28** (na prośbę właściciela przed testem prototypu): wybór sąsiad / dla siebie, 10 przepisów, 5 sąsiadów, lista z przepisów, zakupy w jednym sklepie (kup od razu albo czekaj na promocję), pakowanie kupionych rzeczy, ekran gotowego dania i skarbonka. Brakuje: spiżarni (odejmowania tego, co już jest w domu), kilku sklepików, minigry gotowania i budżetu tygodnia.
4. **Serwer cen i gazetka tygodnia.**
5. **Treść do 1.0** (propozycja): 4 sklepiki + targ, ok. 80 produktów, 15–20 przepisów, 4–6 postaci.
6. Strefa zakupu pełnej wersji, buildy, testy na telefonie, sklepy.

## Otwarte pytania

- **Nazwa** (propozycje do sprawdzenia w sklepach): Pełna Spiżarnia, Koszyk i Kuchnia, Promka, Uliczka Smaków, Miasteczko od Kuchni.
- Ile tygodni w grze za darmo i jaka cena pełnej wersji.
- Czy w polowaniu mają być wyzwania między znajomymi (porównanie paragonów z tego samego tygodnia).
