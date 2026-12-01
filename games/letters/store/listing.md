# Na Literę: karta w sklepach i odpowiedzi do formularzy

Szkic z nocy 2026-12-01. Zastępuje teksty z `docs/na-litere-sklep.md` (30.11), które opisywały starszą wersję gry. Nic nie jest wysłane ani wpisane w sklepach bez zgody właściciela.

Adresy (do założenia): polityka prywatności https://mkdev.com.pl/apps/letters/privacy-policy (szkic do strony mkdev: `store/privacy-letters.mdx`), strona gry https://mkdev.com.pl/apps/letters, kontakt mkdev.appslab@gmail.com.

Grafiki w tym katalogu: `screens/` (iPhone 6,9" 1320×2868, iPhone 6,5" 1242×2688, Android 1080×1920), `feature-graphic.png` (Google Play, 1024×500), `icon-1024.png` (App Store), `icon-512.png` (Google Play). Zasoby z Fluxa (ikona, tła, ilustracje): w Google Play zaznaczyć, że karta zawiera zasoby wygenerowane przez AI.

Gra jest tylko po polsku.

## Nazwa i podtytuł

| Pole | Treść | Znaki |
|---|---|---|
| Nazwa (App Store ≤ 30) | Na Literę: gra słowna | 21 |
| Podtytuł (App Store ≤ 30) | Litera, minuta i stemple | 24 |
| Nazwa (Google Play ≤ 30) | Na Literę: gra słowna | 21 |
| Krótki opis (Google Play ≤ 80) | Wpisz tyle słów na literę, ile znasz w minutę. Szkoła, litera dnia, dziennik. | 77 |

Bez „Państwa Miasta” w nazwie i słowach kluczowych (Trefl używa tej nazwy dla swojego produktu, `concept-09`); w opisie jako opis zabawy („jak w państwa-miasta na kartce”) jest bezpieczniej, ale do decyzji właściciela.

## Tekst promocyjny (App Store ≤ 170)

Nowość: kategorie specjalne (marki aut, zawody, sport, potrawy), dziennik ocen ze świadectwem miesiąca i pojedynki w Szkole. Ile słów na K zdążysz w minutę?

## Słowa kluczowe (App Store ≤ 100)

litera,słowa,miasta,państwa,quiz,minuta,szkoła,pojedynek,dziennik,kategorie,polska,słowna,zabawa

## Opis (wspólny)

Pamiętasz grę na kartce, w której losowało się literę i na wyścigi wpisywało państwo, miasto, imię, zwierzę…? Na Literę to ta sama zabawa w telefonie: szybka, bez konta i bez drugiej osoby.

SZKOŁA: POJEDYNEK Z PRZECIWNIKIEM
Losowa litera, cztery rubryki i minuta. W każdą rubrykę wpisuj tyle słów, ile znasz. Pierwsze słowo w rubryce jest warte najwięcej (rzadsze daje więcej punktów), komplet rubryk daje premię, a kolejne słowa dokładają punkty. Grasz z przeciwnikiem z Twojej klasy: trzy wygrane i idziesz do następnej klasy.

KATEGORIE SPECJALNE
Czasem ostatnia rubryka jest wyjątkowa: marki samochodów, zawody, sport albo potrawy. Tylko na literach, na które naprawdę da się coś wymyślić.

LITERA DNIA
Codziennie nowa litera, ta sama dla wszystkich. Kartka z czterema rubrykami i dwie listy, a na koniec ocena dnia w szkolnej skali od 1 do 6. Buduj serię dni i pochwal się wynikiem, bez zdradzania odpowiedzi.

DZIENNIK I ŚWIADECTWO
Wszystkie oceny miesiąca w jednym dzienniku. Na koniec miesiąca świadectwo, a przy średniej 4,75 i wyższej z czerwonym paskiem.

WYGODNA KLAWIATURA
Polskie litery na wierzchu, słowo, które gra zna, od razu dostaje stempel: brązowy, srebrny albo złoty, zależnie od tego, jak rzadka jest odpowiedź. Ogonki nie są wymagane, a drobna literówka nie przekreśla słowa.

PONAD 50 TYSIĘCY SŁÓW
Wszystkie miasta Polski i ponad 33 tysiące miast świata, imiona z polskiego rejestru, państwa, zwierzęta, rośliny, owoce i warzywa, marki aut, zawody, sport i potrawy.

Gra jest darmowa i zawiera reklamy poza rozgrywką (nigdy w trakcie rundy). Jednorazowy zakup „Usuń reklamy” wyłącza je na zawsze. Słowa, których gra nie zna, możesz anonimowo zgłaszać do uzupełnienia słownika (można to wyłączyć w ustawieniach).

## Podpisy kart (kolejność zrzutów)

1. Ile słów zdążysz w minutę?
2. Pojedynek o następną klasę
3. Litera dnia: ta sama dla wszystkich
4. Marki, zawody, sport, potrawy
5. Dziennik ocen jak w szkole
6. Świadectwo z czerwonym paskiem
7. Ponad 50 tysięcy słów w słowniku

Liczby sprawdzone w kodzie 2026-12-01: 50 082 hasła we wszystkich słownikach (`public/dict/*.json`), 33 381 miast, czerwony pasek od średniej 4,75 (`HONOURS_AVERAGE`), 3 wygrane do awansu (`WINS_TO_PROMOTE`).

## Kategoria i wiek

- Kategoria: Gry → Słowne (druga: Rozrywka). Google Play: Gry → Słowne.
- Wiek: App Store 4+ (bez treści od innych graczy na ekranie). W koncie AdMob ustawić filtr treści reklam na „G” albo „PG”, żeby reklamy pasowały do tej oceny. Google Play: kwestionariusz IARC, spodziewane PEGI 3.
- Grupa docelowa w Google Play: 18+ (gra dla dorosłych; zaznaczenie młodszych grup pociąga zasady dla dzieci i reklamy rodzinne).

## Prywatność (formularze)

App Store (App Privacy):
- Identyfikatory: identyfikator urządzenia (reklamy AdMob), używany do reklam firm trzecich, powiązany z użytkownikiem: nie; śledzenie: tak, tylko po zgodzie ATT.
- Dane o użyciu: interakcje z reklamami (AdMob).
- Zawartość użytkownika: inne (anonimowe słowa zgłaszane do słownika), niepowiązane z użytkownikiem, nie do śledzenia.
- Diagnostyka: AdMob może zbierać dane o awariach i wydajności.

Google Play (Bezpieczeństwo danych):
- Zbierane: identyfikator urządzenia lub inne identyfikatory (reklamy), interakcje w aplikacji (AdMob), treści tworzone przez użytkownika (słowa, anonimowo, opcjonalnie).
- Szyfrowanie w transmisji: tak. Usuwanie danych: słowa są anonimowe i nie da się ich przypisać; dane AdMob według zasad Google.
- Reklamy: tak (zaznaczyć „Aplikacja zawiera reklamy”).

## Zakup

- Produkt: `letters.noads`, jednorazowy (App Store: „Non-Consumable”, Google: produkt jednorazowy), nazwa „Usuń reklamy”, opis „Jednorazowy zakup. Reklamy znikają na zawsze.”
- Cena: do decyzji właściciela. Propozycja: 14,99 zł (PL) / 3,99 USD jako baza.
