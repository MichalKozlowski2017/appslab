# Raport z nocy: Na Literę, 2026-12-01

Gałąź: `night/2026-12-01` · Zlecenie: `order.md` · Zmiana: 1.12 22:00 – (w toku)

## Podsumowanie

(w toku)

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. Ikona i znak gry | w toku | |
| 2. Pierwsze uruchomienie | gotowe | `3ba5a7f`, `458f983` |
| 3. Więcej kategorii specjalnych | gotowe (bramki w toku) | `0bd4b8f` |
| 4. Dziennik ocen i świadectwo | czeka | |
| 4a. Reklamy i zakup | czeka | |
| 5. Słowniki i porządki | czeka | |
| 6. Grafiki i teksty do sklepów | czeka | |
| 7. Sklepy: aplikacje i buildy testowe | czeka | |
| 8. Przegląd końcowy | czeka | |

## Zobacz

## Pytania do Ciebie

## Czeka na Ciebie

## Zadania

### 2. Pierwsze uruchomienie: gotowe

- **Zrobione:**
  - karty z zasadami przed pierwszym wejściem w Szkołę, literę dnia, listę i trening (`src/intro.ts`, `src/sim/intro.ts`);
  - liczby w kartach biorą się z zasad gry, a test pilnuje, że każda linia istnieje;
  - notka przy pierwszej kolumnie specjalnej z przykładami (np. Fiat, Toyota);
  - dymek rozgrzewki zszedł z zegara i punktów;
  - zapis ma pole `intro` (z migracją).
- **Bramki:** check ok. Playtester: nic blokującego, cztery uwagi „do poprawy”, poprawione. Recenzja: dwa błędy, poprawione:
  - na iPadzie karta wychodziła poza ekran i blokowała Szkołę, teraz się zmniejsza, a stuknięcie w tło też zamyka kartę;
  - karta dnia źle mówiła, z czego jest ocena.
  
  Podejść: 2.
- **Decyzje techniczne:** karta nie pokazuje się przed już zaczętą literą dnia, bo jej zegar biegnie w tle.
- **Zostało:**
  - bęben litery przez ok. 1–2 s ignoruje klawisze; to celowo, ale playtester to zauważył;
  - jednorazowo pusty ekran w playteście z błędem `Unexpected token '<'`, nieodtworzony, prawdopodobnie przeładowanie serwera Vite.
- **Zrzuty:**
  - `/Users/michal/Sites/appslab/.shots/intro/school/1-card.png`;
  - `/Users/michal/Sites/appslab/.shots/intro2/ipad/1-card.png`;
  - `/Users/michal/Sites/appslab/.shots/intro2/note3/1-note.png`.

### 3. Więcej kategorii specjalnych: gotowe

- **Zrobione:**
  - Zawód (256 haseł z formami żeńskimi), Sport (169), Potrawa (237): ręczne listy w `data/`, poziomy popularności 3/2/1;
  - kolumna specjalna wypada w ok. 1/4 pojedynków Szkoły i jest losowana spośród czterech kategorii (z markami);
  - kolekcja słów w statystykach pokazuje wszystkie 10 kategorii.
- **Liczby:**
  - litery, na które kategoria pasuje (przypięte testem): marki 12, zawody 19, sport 12, potrawy 15;
  - bot z kolumną specjalną ma wynik od −0,8% do −3,7% względem rund bez niej (poziomy 1, 5, 9, 13).
- **Bramki:** check ok (457 testów). Test złoty: 27 nowych par z tej samej znanej klasy przedłużeń po pauzie (Tort + T… → Tortellini), przypięte.
- **Decyzje techniczne:** usunąłem „MMA” i „Formuła 1”, bo nie da się ich wpisać: klawiatura połyka drugą literę M na początku, a cyfr nie ma. MMA zostało jako alias „mieszanych sztuk walki”.
- **Do przejrzenia przez Ciebie:** listy układałem z pamięci, więc warto je przejrzeć na stronie słownika (zadanie 5 ją odświeży).

## Stan wyjściowy

- Gałąź startowa: `main` @ `ae86478`. Wieczorne zmiany (wygląd premium, marki samochodów) zacommitowane przed startem za Twoją zgodą: `84b7bd9`, skrzynka lekcji `ae86478`. Bez pusha.
- Pliki zmienione przed startem: brak.
- `pnpm check` przed startem: przechodzi (451 testów, guard ok).
- Zgody z akceptacji zlecenia: reklamy w 1.0 (nowe zależności dozwolone), sklepy (założenie aplikacji, TestFlight, test wewnętrzny Google, szkic karty, bez recenzji i cen), strona słownika.

## Odrzucone polecenia i przeszkody

## Lekcje z nocy

## Rano

```sh
git log --oneline main..night/2026-12-01      # co zrobiła noc
git switch main && git merge night/2026-12-01 # przyjąć wszystko
git switch main && git branch -D night/2026-12-01   # odrzucić wszystko
```
