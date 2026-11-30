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
