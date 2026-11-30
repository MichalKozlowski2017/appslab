# Lekcje z dotychczasowych gier

Wspólna pamięć fabryki. Każdy agent z `.claude/agents/` czyta na początku pracy `owner.md` i plik swojej roli. Tu trafia tylko to, co zmienia sposób pracy przy następnej grze: błąd, który kosztował czas, decyzja właściciela, która się powtarza, sposób, który się sprawdził.

| Plik | Dla kogo |
|---|---|
| `owner.md` | wszyscy: gust i stałe decyzje właściciela |
| `concept.md` | `concept-designer` |
| `playtest.md` | `playtester` |
| `art.md` | `artist` |
| `audio.md` | `sound-designer` |
| `balance.md` | `balancer` |
| `code.md` | `code-reviewer` i rozmowa główna |
| `release.md` | `publisher` |
| `inbox.md` | skrzynka: niesprawdzone wpisy czekające na retro |
| `usage.tsv` | dziennik: która lekcja została użyta, która nie zapobiegła powtórce |
| `retro-log.md` | historia retrospektyw |

## Obieg

1. **Na bieżąco, do skrzynki.** Propozycja lekcji, uwaga właściciela, przeciek albo powtórka trafia do `inbox.md` w chwili, gdy się pojawia (`pnpm lessons add`, `pnpm lessons repeat`). Agenci zapisują swoje propozycje sami; rozmowa główna zapisuje uwagi właściciela i przecieki. Nic nie czeka w samej rozmowie.
2. **Na starcie sesji** hak wypisuje, ile wpisów czeka (`pnpm lessons status --brief`).
3. **Retro** (skill `retro`, `/retro games/<slug>`) sprawdza wpisy, przenosi je tam, gdzie zadziałają najmocniej, i opróżnia skrzynkę. Stan: `pnpm lessons status`.

**Przeciek** to błąd, który znalazł właściciel, gracz albo sklep, choć bramka (playtester, recenzja kodu, `pnpm check`) dała zielone światło. **Powtórka** to błąd, który wrócił mimo istniejącej lekcji. Oba są ważniejsze niż zwykłe propozycje, bo pokazują, czego zespół nie umie, a nie co mu się wydaje.

## Numery lekcji

Każda lekcja (punkt zaczynający się od `- `) ma stały numer, np. `` `code-07` ``. Nadaje je `pnpm lessons ids`. Agent podaje w raporcie numery lekcji, które zmieniły jego pracę, i zapisuje je przez `pnpm lessons used`. Numeru nie zmieniaj i nie używaj ponownie po usunięciu lekcji.

## Jak dopisywać

- Agent nie edytuje plików ról. Swoje propozycje zapisuje do skrzynki, a do plików przenosi je retro, po sprawdzeniu.
- Decyzję albo gust właściciela dopisuj tylko wtedy, gdy właściciel to faktycznie powiedział. Podaj datę i grę.
- Jedna lekcja to: co się stało, dlaczego, co robić następnym razem. Bez historii projektu: stan gier jest w `docs/<gra>.md`.
- Lekcję, która przestała być prawdą (inne narzędzie, zmieniona decyzja), usuń albo popraw, zamiast dopisywać obok sprzeczną.
- Lekcja, którą maszyna umie sprawdzić, nie zostaje lekcją: staje się regułą w `tools/guard/guard.ts` (część `pnpm check`), testem albo częścią `templates/game`.
- Po zamknięciu etapu gry (koncepcja, prototyp, wersja testowa, wydanie) zrób retro. Zakres i historia: `retro-log.md`.
