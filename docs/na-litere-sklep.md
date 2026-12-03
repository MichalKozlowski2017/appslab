# Na Literę: teksty do sklepów (szkic, 2026-11-30)

Szkic z nocnej zmiany. Nic nie jest wysłane. Nazwa jest robocza. Sprawdzić w obu sklepach i w UPRP/EUIPO przed przywiązaniem się do niej (`concept-09`). W tytule, podtytule i słowach kluczowych nie ma „Państwa Miasta” (Trefl używa tej nazwy dla swojego produktu).

## App Store

- **Nazwa (30 znaków):** Na Literę: gra słowna
- **Podtytuł (30):** Litera dnia, 60 sekund, stempel
- **Tekst promocyjny (170):** Nowa litera każdego dnia, ta sama dla wszystkich. Wpisz państwo, miasto, imię i więcej w minutę, zbieraj stemple i buduj serię.
- **Słowa kluczowe (100):** litera,słowa,miasta,quiz,dnia,rozgrywka,minuta,polska,gra słowna,zabawa,kategorie,szybka
- **Kategoria:** Gry / Słowne (druga: Rozrywka). Wiek: 4+ albo 9+ (gra nie pokazuje treści od innych graczy i nie ma czatu; ma reklamy AdMob poza rundą, więc w kwestionariuszu wieku i w etykiecie prywatności zaznaczyć reklamy).

## Google Play

- **Nazwa (30):** Na Literę: gra słowna
- **Krótki opis (80):** Litera dnia dla wszystkich. Minuta, cztery rubryki, stemple i seria.

## Opis (wspólny)

Pamiętasz grę na kartce, w której losowało się literę i na wyścigi wpisywało państwo, miasto, imię…? Na Literę to ta sama zabawa w telefonie: szybka, bez konta, bez internetu i bez drugiej osoby.

**Jak to działa**
- Bęben losuje literę, a Ty masz 60 sekund na cztery rubryki.
- Piszesz na wygodnej klawiaturze z polskimi literami. Słowo, które gra zna, od razu dostaje stempel: brązowy, srebrny albo złoty, zależnie od tego, jak rzadka jest odpowiedź.
- Ogonki nie są wymagane, a drobna literówka nie przekreśla odpowiedzi.

**Litera dnia**
- Codziennie nowa litera i nowy zestaw rubryk, taki sam dla wszystkich.
- Jedna próba dziennie. Zbieraj serię dni z rzędu.
- Udostępnij wynik znajomym jako kolorową kartę, bez zdradzania odpowiedzi.

**Trening bez limitu**
- Losowa litera i rubryki, tyle rund, ile chcesz.

**Co w środku**
- Ponad 33 tysiące miast świata i wszystkie polskie miasta.
- Państwa, terytoria i dawne państwa, imiona z polskiego rejestru, setki zwierząt, roślin, owoców i warzyw.
- Statystyki: seria, rekord, średnia i kolekcja wpisanych słów.

Gra nie zbiera danych o graczach i nie wymaga konta.

## Kraje: tylko Polska (właściciel, 2026-12-02)

Gra jest tylko na Polskę: aplikacja, zakupy i wszystko, co ustawiamy w sklepach.

- **App Store:** dostępność aplikacji (Pricing and Availability) ustawić na samą Polskę przy pierwszej wysyłce. Na 2026-12-02 aplikacja nie ma jeszcze ustawionej dostępności.
- **Google Play:** przy wydaniu na ścieżkę otwartą albo produkcyjną w „Kraje/regiony” zaznaczyć tylko Polskę.
- **Zakup „Usuń reklamy”** (`letters.noads`, jednorazowy, 14,99 zł), założony 2026-12-02 tylko w Polsce:
  - Apple READY_TO_SUBMIT, z Chmurą rodzinną; trzeba go dołączyć do pierwszej wersji wysyłanej do recenzji;
  - Google aktywny, pozostałe regiony NO_LONGER_AVAILABLE.
  - Opisy i zrzut do recenzji są w `games/letters/store/iap-*`. Ponowne ustawienie: `asc.ts iap-set … --only POL`, `play.ts product-set … --set "PL=14.99" --only PL`.

## Do uzupełnienia przed wysyłką (właściciel)

- Ostateczna nazwa i ikona (warianty w `docs/night/2026-11-30-letters/`).
- Model zarabiania (archiwum za jednorazowy zakup czy reklamy) i odpowiednio etykieta prywatności.
- Polityka prywatności na mkdev.com.pl.
- Zrzuty i grafiki do sklepów (skill `store-graphics`).
