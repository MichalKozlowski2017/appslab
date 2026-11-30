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

## Jak dopisywać

- Agent nie edytuje tych plików. Na końcu raportu podaje sekcję „Propozycje lekcji”, a dopisuje je rozmowa główna, po sprawdzeniu.
- Decyzję albo gust właściciela dopisuj tylko wtedy, gdy właściciel to faktycznie powiedział. Podaj datę i grę.
- Jedna lekcja to: co się stało, dlaczego, co robić następnym razem. Bez historii projektu: stan gier jest w `docs/<gra>.md`.
- Lekcję, która przestała być prawdą (inne narzędzie, zmieniona decyzja), usuń albo popraw, zamiast dopisywać obok sprzeczną.
- Po zamknięciu etapu gry (koncepcja, prototyp, wersja testowa, wydanie) zrób retro skillem `retro` (`/retro games/<slug>`). Zakres i historia retrospektyw: `retro-log.md`.
