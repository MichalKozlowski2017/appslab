# Raport z nocy: Kotek, 2026-12-03

Gałąź: `night/2026-12-03` · Zlecenie: `order.md` · Zmiana: 21:30–trwa

## Podsumowanie

Masz na iPhonie grywalną całość: pięć pomieszczeń, opiekę, choroby, zabawy, sklep i cele na trzy miesiące. Zrobiłem też drugą rundę, o którą prosiłeś: sprawdzenie wszystkiego od nowa, balans i grafika. Nie udało mi się zmierzyć płynności na telefonie, bo był zablokowany. Czeka siedem pytań, żadne nie blokuje gry.

| Zadanie | Wynik | Główne commity |
|---|---|---|
| 1. Symulacja życia kotka | gotowe | `0c63bb1`, `750a60c`, `93ea438` |
| 2. Modele 3D i ikony | gotowe | `344367a`, `8a20ac3b`, `7eebceda` |
| 3. Mieszkanie | gotowe, z balkonem | `0c63bb1`, `dbb02ba`, `2945fd0` |
| 4. Opieka w 3D | gotowe | `0c63bb1`, `55799ef` |
| 5. Zdrowie | gotowe | `0c63bb1`, `6ba7e50`, `93ea438` |
| 6. Zabawy i sztuczki | gotowe, z dwiema minigrami | `55799ef`, `b2c95af4`, `ffac31f8` |
| 7. Postęp | gotowe | `cf4347a`, `55fb8fad` |
| 8. Kontrola i wersja na iPhone'a | gotowe | `9fcb664`, `2fc7b12`, `e6898f4c` |

## Co powstało poza planem

- **Minigry:** Rybki w kuchni i Kubki w sypialni, z rekordami.
- **Przebieranie:** 8 czapek, 4 pary skrzydeł, chustki, sześć futerek.
- **Urządzanie:** tapety, podłogi i dywany do wyboru oraz dział „Wymarzone” z drogimi meblami (lodówka truskawka, blat jak tort, kwitnąca wiśnia).
- **Balkon:** ogródek w doniczkach, hamak i bańki mydlane.
- **Pamiątki:** aparat, album i zdjęcie na lodówce, 18 naklejek, każda do trzech gwiazdek, 12 porannych podarunków.
- **Świat za oknem:** pory roku, pogoda, rudzik na parapecie, dni specjalne.

## Balans w liczbach

Z bota, który gra za różnych ludzi po kilka miesięcy:

| Co | Zwykły gracz (2–3 wizyty dziennie) | Jedna dwuminutowa wizyta |
|---|---|---|
| Guziki na dzień | ok. 19 | ok. 14 |
| Cały sklep kupiony po | ok. 11 tygodniach | ok. 16 tygodniach |
| Choroby na 10 dni | 0,4 | 0,6 |

- Waga zależy od przysmaków i zabawy. Jeden przysmak na wizytę i 2–4 minuty zabawy dają zdrowego kotka, a dwa przysmaki przy krótkiej zabawie robią z niego grubego.
- Kotek obraża się dopiero po trzech dniach nieobecności; weekend nie karze.
- Minigry dają razem najwyżej 4 guziki dziennie.

## Pytania do Ciebie

1. **Co ma być płatne?** Plan zakładał pakiet „Koci dom” (balkon i futerka), a teraz oba są darmowe. Proponuję najpierw pokazać grę kilku osobom i dopiero wtedy ustalić podział.
2. **Czy 11 tygodni na cały sklep to dobre tempo?** Proponuję zostawić.
3. **Czy idealnie zadbany kotek ma czasem zachorować?** Teraz nie choruje nigdy. Proponuję zostawić.
4. **Czy przeziębienie ma być tak częste?** To ok. 75–80% chorób i bierze się z pominięcia ręcznika po kąpieli. Proponuję zostawić do Twojego testu.
5. **Czy brudne futerko ma być widać tak często?** Zwykły gracz widzi je w ok. połowie wizyt.
6. **Czy dodać premię za powrót po przerwie?** Teraz jej nie ma.
7. **Czy w sklepie ma się znaleźć większa miska?** Teraz zapas na weekend daje podajnik karmy.

## Wybory, które łatwo odwrócić

- Buzia i wąsy na wyglądzie „Zabawka”.
- Nowa ikona, sześć futerek do wyboru na starcie.
- Leki pojawiają się dopiero po badaniu.
- Odpowiedź na poranny prezent także przyciskiem, nie tylko gestem.
- Ceny drogich mebli i skrzydeł, dzienny limit guzików z minigier.
- Przesunięty stolik i tunel, żeby kotek nie wchodził w meble.
- Reguła strażnika kodu rozszerzona na tę grę.

## Nie sprawdzone

- **Płynność na iPhonie** z balkonem i nowymi meblami. Gra sama obniża rozdzielczość, gdy telefon nie nadąża, ale tej ścieżki nie widać na zrzutach. Wersja testowa pokazuje klatki na ekranie.
- **Muzyka na ucho.** `day-1100` pochodzi z przesterowanego nagrania; inne wersje leżą w `assets-raw/kitten/music/`.
- **Przycisk „Wyślij” przy zdjęciu** na prawdziwym iPhonie.
- **Pamięć albumu:** 12 zdjęć po ok. 50 KB trzymane razem z zapisem gry.

## Stan wyjściowy

- Gałąź startowa: `claude/3d-graphics-87bab4` @ `bddf208`
- Pliki zmienione przed startem: `docs/kotek.md`, `docs/lessons/inbox.md` (moja praca z wieczora)
- `pnpm check` przed startem: nie uruchamiany o 21:30; wcześniej wieczorem zielony, 535 testów

## Odrzucone polecenia i przeszkody

- Usunięcie starych zrzutów (`rm -f .shots/kitten/*`) zostało odrzucone; zostały na dysku, poza repo.
- Jedno polecenie commita z rozwinięciem listy plików zostało odrzucone; wysłałem je jeszcze raz z wypisanymi ścieżkami.
- Na Legionie zostały pliki robocze muzyki: `Sites\tts\music\` i `Sites\tts\music2\`.
- `games/kitten/src/room.ts` jest nieużywany. Nie skasowałem go, bo powstał przed nocą.
