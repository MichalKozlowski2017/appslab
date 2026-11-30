# Raport z nocy: <gra>, <RRRR-MM-DD>

Gałąź: `night/<data>` · Zlecenie: `order.md` · Zmiana: <start>–<koniec>

## Podsumowanie

<Trzy, cztery zdania: co działa rano, czego nie udało się zrobić, ile pytań czeka.>

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. <nazwa> | gotowe / częściowo / odłożone | `<hash>` |

`pnpm check` na końcu: <przechodzi / nie przechodzi: co>

## Zobacz

- Nagranie: `<pełna ścieżka>`
- Zrzuty: `<pełne ścieżki>`
- Warianty do wyboru: `<pełne ścieżki arkuszy>`

## Pytania do Ciebie

Od najważniejszego. Przy każdym: co proponuję i co od tego zależy.

1. <pytanie> — proponuję: <odpowiedź>. Blokuje: <zadanie albo „nic”>.

## Czeka na Ciebie

Czynności, których noc nie wykonuje (push, sklepy, publikacje, instalacje).

- <czynność i gotowe polecenie albo kroki>

## Zadania

### 1. <nazwa>: <wynik>

- **Zrobione:** <co powstało, które pliki>
- **Bramki:** check <ok/nie>, playtester <werdykt>, recenzja <werdykt>; podejść: <n>
- **Decyzje techniczne:** <co wybrałem i dlaczego>
- **Zostało:** <zgłoszenia „do poprawy” i drobiazgi nienaprawione>
- **Nie sprawdzone:** <np. dźwięk i płynność na telefonie>

## Stan wyjściowy

- Gałąź startowa: `<nazwa>` @ `<hash>`
- Pliki zmienione przed startem (nietknięte, niezacommitowane): <lista albo „brak”>
- `pnpm check` przed startem: <wynik>

## Odrzucone polecenia i przeszkody

<Polecenia zablokowane przez uprawnienia, awarie Legiona, rzeczy, które zabrały czas. Albo „brak”.>

## Lekcje z nocy

Zapisane w skrzynce `docs/lessons/inbox.md`, czekają na retro (`/retro games/<slug>`).

- Propozycje: <liczba>, najważniejsza: <jedno zdanie>
- Powtórki (błąd mimo lekcji): <numery lekcji albo „brak”>

## Rano

```sh
git log --oneline main..night/<data>
git switch main && git merge night/<data>          # przyjąć wszystko
git switch main && git branch -D night/<data>      # odrzucić wszystko
```
