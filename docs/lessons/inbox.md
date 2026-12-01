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

- 2026-12-01 | proposal | code | letters | code-reviewer | Szkoła w Na Literę wpięła ducha zależnego od klasy gracza w rundę, z której idzie wynik na tygodniową tablicę: STOP ducha profesora kończy 86% rund w ok. 17 s, ducha 1. klasy 17% rund w ok. 46 s. Ta sama tablica dostaje więc wyniki z różnych zasad (owner-14: ranking wymaga równych zasad). Każda mechanika zależna od postępu gracza w trybie rankingowym wymaga pomiaru botem jej wpływu na wynik wysyłany do tablicy i decyzji właściciela przed kodem (osobna tablica, wynik bez STOP albo brak wysyłki).
