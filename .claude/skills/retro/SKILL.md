---
name: retro
description: Retrospektywa po etapie gry w Funfactory. Zbiera wnioski z raportów agentów, nocnych zmian, uwag właściciela i historii commitów, dopisuje je do `docs/lessons/`, usuwa nieaktualne i proponuje poprawki agentów oraz skilli. Użyj po zamknięciu etapu (koncepcja, prototyp, wersja testowa, wydanie), po nocnej zmianie, gdy właściciel przyjął jej wynik, albo gdy właściciel prosi o podsumowanie, czego się nauczyliśmy (`/retro games/<slug>`).
---

# Retro

Agenci nie pamiętają poprzednich uruchomień. Fabryka uczy się tylko przez pliki, które agenci czytają na starcie: `docs/lessons/`, skille w `.claude/skills/` i definicje w `.claude/agents/`. Retro to moment, w którym to, co wyszło w pracy, trafia do tych plików.

Retro wykonuje sesja główna, z właścicielem. Nie zlecaj go agentowi i nie rób go w trakcie nocnej zmiany.

## 1. Ustal zakres

Przeczytaj `docs/lessons/retro-log.md`. Ostatni wpis podaje commit, na którym skończyło się poprzednie retro. Zakres to wszystko od tego commita do dziś, dla gry z argumentu (bez argumentu: całe repo).

## 2. Zbierz materiał

- **Uwagi właściciela** z tej rozmowy: co poprawiał, co odrzucił, co pochwalił, co powiedział po zagraniu na telefonie. To najcenniejsze źródło, bo żaden agent nie widzi gry na urządzeniu. Jeśli w rozmowie ich nie ma, zapytaj właściciela jednym pytaniem: co go w tym etapie zirytowało, a co zadziałało lepiej, niż się spodziewał.
- **Sekcje „Propozycje lekcji”** z raportów agentów w tej rozmowie.
- **Raporty nocnych zmian:** `docs/night/*/report.md` z zakresu (sekcje „Propozycje lekcji”, „Odrzucone polecenia i przeszkody”, zadania odłożone po trzech podejściach).
- **Historia:** `git log --format='%h %s' <commit>..HEAD`. Szukaj poprawek tego samego miejsca kilka razy, cofnięć i commitów naprawiających coś, co wcześniej zgłoszono jako gotowe.
- **Dokument gry** w `docs/`: decyzje, które zmieniły się w trakcie etapu.

## 3. Odsiej

Lekcją jest tylko to, co zmieni sposób pracy przy następnej grze albo następnym etapie. Dla każdego kandydata odpowiedz:

- Czy to się powtórzy poza tą jedną sytuacją? Jeśli nie, pomiń.
- Czy to już wynika z `CLAUDE.md`, kodu albo istniejącej lekcji? Jeśli tak, pomiń albo doprecyzuj istniejący wpis.
- Czy wiem, dlaczego tak wyszło? Lekcja bez przyczyny to przesąd. Jeśli przyczyna jest domysłem, zapisz ją jako domysł albo pomiń.
- Czy propozycja agenta jest prawdziwa? Sprawdź ją w kodzie albo na zrzucie, zanim ją zapiszesz. Agent może się mylić.

Stan projektu, lista zrobionych rzeczy i plan na przyszłość nie są lekcjami: ich miejsce to dokument gry.

## 4. Zdecyduj, gdzie to trafia

| Co to jest | Gdzie |
|---|---|
| Doświadczenie: co zawiodło, co zadziałało, dlaczego | `docs/lessons/<rola>.md` |
| Gust albo stała decyzja właściciela | `docs/lessons/owner.md`, tylko gdy właściciel to faktycznie powiedział; z datą i grą |
| Procedura okazała się błędna albo niepełna; powtarzalna czynność ze skryptem | skill w `.claude/skills/` |
| Agent robił coś nie tak mimo dobrych lekcji (zakres, format raportu, uprawnienia) | definicja w `.claude/agents/` |
| Zasada obowiązująca każdy kod w repo | `CLAUDE.md` |
| Nowe narzędzie, którego zabrakło (tryb testowy, skrypt pomiaru) | zadanie do zrobienia, nie lekcja: zaproponuj je właścicielowi |

Jedna rzecz trafia w jedno miejsce. Gdy lekcja powtarza się w kilku rolach, zapisz ją w jednej i odeślij z pozostałych.

## 5. Zapisz

Lekcje w `docs/lessons/`:

- Jedna lekcja to: co się stało, dlaczego, co robić następnym razem. Dwa, trzy zdania. W nawiasie gra i data.
- Dopisuj do istniejącej sekcji pliku; nową sekcję twórz, gdy nic nie pasuje.
- Pisz po polsku, konkretnie, z nazwami plików i poleceń, które da się sprawdzić.

Zmiany w agentach, skillach i `CLAUDE.md` najpierw pokaż właścicielowi jako krótką listę (co i dlaczego), a wprowadź po jego zgodzie. Te pliki zmieniają zachowanie całej fabryki.

## 6. Posprzątaj

Przy każdym retro przejrzyj w całości pliki ról, do których dopisujesz:

- **Nieaktualne:** zmieniło się narzędzie, decyzja albo zasada sklepu. Usuń albo popraw; nie dopisuj obok sprzecznej wersji.
- **Sprzeczne:** dwie lekcje mówią co innego. Ustal, która jest prawdziwa (w razie wątpliwości zapytaj właściciela), drugą usuń.
- **Zdublowane:** połącz w jedną.
- **Odwołania:** sprawdź, czy wymienione pliki, skrypty i parametry nadal istnieją (`ls`, `grep`). Martwe odwołanie popraw albo usuń razem z lekcją.
- **Nigdy nie użyte:** lekcja sprzed kilku gier, która ani razu nie wpłynęła na pracę, jest kandydatem do usunięcia.

Plik roli, który przekracza około 80 linii, przestaje być czytany uważnie. Skracaj: łącz podobne wpisy, a szczegóły jednej gry przenoś do jej dokumentu.

## 7. Zamknij

1. Dopisz wiersz do `docs/lessons/retro-log.md`: data, gra, etap, commit `HEAD`, ile lekcji dodanych, zmienionych i usuniętych.
2. Podsumuj właścicielowi w kilku zdaniach: co doszło, co usunąłeś, co proponujesz zmienić w agentach i skillach, jakie narzędzie warto dobudować.
3. Nie commituj bez prośby właściciela.

Retro bez żadnej nowej lekcji jest poprawnym wynikiem. Nie dopisuj niczego tylko po to, żeby coś dopisać.
