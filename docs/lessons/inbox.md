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
- 2026-12-03 | proposal | release | letters | main | Wersja debug na Androidzie loguje się do Gier Play tylko wtedy, gdy SHA-1 klucza debug ma własnego klienta OAuth (Android) w projekcie Google Cloud gry i pozycję w danych logowania usług gier w Play Console. Objaw w logcat: DEVELOPER_ERROR z pakietem i odciskiem do wpisania.
