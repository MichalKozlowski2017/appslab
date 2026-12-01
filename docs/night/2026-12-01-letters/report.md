# Raport z nocy: Na Literę, 2026-12-01

Gałąź: `night/2026-12-01` · Zlecenie: `order.md` · Zmiana: 1.12 22:00 – (w toku)

## Podsumowanie

(w toku)

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. Ikona i znak gry | w toku | |
| 2. Pierwsze uruchomienie | w toku | |
| 3. Więcej kategorii specjalnych | czeka | |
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
