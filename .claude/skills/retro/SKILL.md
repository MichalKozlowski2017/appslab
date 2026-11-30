---
name: retro
description: Retrospektywa po etapie gry w AppsLab. Opróżnia skrzynkę lekcji (`docs/lessons/inbox.md`), zbiera wnioski z raportów agentów, nocnych zmian, uwag właściciela i historii commitów, rozlicza przecieki i powtórki, dopisuje lekcje do `docs/lessons/`, usuwa nieaktualne, zamienia sprawdzalne lekcje w automaty i proponuje poprawki agentów oraz skilli. Użyj po zamknięciu etapu (koncepcja, prototyp, wersja testowa, wydanie), po nocnej zmianie, gdy właściciel przyjął jej wynik, gdy skrzynka zawiera przeciek albo powtórkę, albo gdy właściciel prosi o podsumowanie, czego się nauczyliśmy (`/retro games/<slug>`).
---

# Retro

Agenci nie pamiętają poprzednich uruchomień. Fabryka uczy się tylko przez to, co zostaje w repo: lekcje w `docs/lessons/`, skille w `.claude/skills/`, definicje w `.claude/agents/`, reguły strażnika w `tools/guard/guard.ts` i szablon `templates/game`. Retro to moment, w którym to, co wyszło w pracy, trafia do tych plików.

Od najsłabszego do najmocniejszego: lekcja (trzeba ją przeczytać i zastosować), lista kontrolna w skillu albo definicji agenta (agent dostaje ją jako polecenie), szablon albo kit2d (zły sposób przestaje być możliwy), reguła strażnika albo test (`pnpm check` nie przejdzie). Wybieraj najmocniejsze miejsce, na jakie pozwala problem.

Retro wykonuje sesja główna, z właścicielem. Nie zlecaj go agentowi i nie rób go w trakcie nocnej zmiany.

## 1. Ustal zakres

Uruchom `pnpm lessons status`. Pokazuje skrzynkę, ostatnie retro (commit, od którego liczy się zakres), lekcje powtórzone mimo zapisu, najczęściej używane, nigdy nie cytowane, za długie pliki ról i martwe odwołania. Zakres to wszystko od commita ostatniego retro do dziś, dla gry z argumentu (bez argumentu: całe repo).

## 2. Zbierz materiał

- **Skrzynka** `docs/lessons/inbox.md`: propozycje agentów, uwagi właściciela, przecieki i powtórki zapisane na bieżąco. To główne źródło. Wpisy są niesprawdzone.
- **Uwagi właściciela** z tej rozmowy, których w skrzynce jeszcze nie ma: co poprawiał, co odrzucił, co pochwalił, co powiedział po zagraniu na telefonie. Jeśli nie ma żadnych, zapytaj właściciela jednym pytaniem: co go w tym etapie zirytowało, a co zadziałało lepiej, niż się spodziewał.
- **Raporty nocnych zmian:** `docs/night/*/report.md` z zakresu (sekcje „Propozycje lekcji”, „Odrzucone polecenia i przeszkody”, zadania odłożone po trzech podejściach).
- **Historia:** `git log --format='%h %s' <commit>..HEAD`. Szukaj poprawek tego samego miejsca kilka razy, cofnięć i commitów naprawiających coś, co wcześniej zgłoszono jako gotowe. Taki commit to przeciek, którego nikt nie zapisał.
- **Dokument gry** w `docs/`: decyzje, które zmieniły się w trakcie etapu.

## 3. Rozlicz przecieki i powtórki

Rób to przed zwykłymi lekcjami. To jedyne twarde dowody, że zespół czegoś nie umie.

**Przeciek** (`escape`): błąd dotarł do właściciela, gracza albo sklepu, choć bramka dała zielone światło. Dla każdego ustal, która bramka powinna go złapać i dlaczego nie złapała. Sprawdź to w raporcie agenta, na zrzucie albo w kodzie, nie zgaduj.

| Dlaczego przeszło | Poprawka |
|---|---|
| Bramka nie mogła tego zobaczyć (dźwięk, płynność, prawdziwy telefon) | punkt na liście „sprawdź na telefonie” w raporcie agenta; rozważ narzędzie, które to pokaże (tryb `?diag`, licznik klatek) |
| Mogła zobaczyć, ale nie sprawdziła | punkt na liście kontrolnej w definicji agenta albo w jego skillu |
| Sprawdziła i oceniła źle | kalibracja w lekcjach roli, z tym przypadkiem jako przykładem |
| Zlecenie nie kazało sprawdzić | wzór zlecenia w `CLAUDE.md` albo w skillu `night-shift` |
| Bramkę pominięto | procedura w `CLAUDE.md` |
| Lekcja już przed tym ostrzegała | to powtórka: niżej |

**Powtórka** (`repeat`): błąd wrócił mimo lekcji. Lekcja jest za słaba jako tekst i przepisanie jej innymi słowami niczego nie zmieni. Przenieś ją wyżej, w tej kolejności:

1. reguła w `tools/guard/guard.ts` albo test Vitest, jeśli maszyna umie to sprawdzić,
2. zmiana w `templates/game` albo `packages/`, po której zły sposób jest niemożliwy albo dobry jest domyślny,
3. punkt na liście kontrolnej w skillu albo definicji agenta,
4. dopiero gdy nic z tego nie pasuje: lekcja przepisana tak, żeby mówiła, kiedy dokładnie ją zastosować.

Po przeniesieniu skróć lekcję do jednego zdania z odesłaniem (np. „pilnuje `pnpm guard`, reguła `texture-from`”) albo ją usuń.

## 4. Odsiej resztę

Lekcją jest tylko to, co zmieni sposób pracy przy następnej grze albo następnym etapie. Dla każdego kandydata odpowiedz:

- Czy to się powtórzy poza tą jedną sytuacją? Jeśli nie, pomiń.
- Czy to już wynika z `CLAUDE.md`, kodu albo istniejącej lekcji? Jeśli tak, pomiń albo doprecyzuj istniejący wpis.
- Czy wiem, dlaczego tak wyszło? Lekcja bez przyczyny to przesąd. Jeśli przyczyna jest domysłem, zapisz ją jako domysł albo pomiń.
- Czy propozycja agenta jest prawdziwa? Sprawdź ją w kodzie albo na zrzucie, zanim ją zapiszesz. Agent może się mylić.
- Czy maszyna umie to sprawdzić? Jeśli tak, to nie lekcja, tylko reguła strażnika albo test.

Stan projektu, lista zrobionych rzeczy i plan na przyszłość nie są lekcjami: ich miejsce to dokument gry.

## 5. Zdecyduj, gdzie to trafia

| Co to jest | Gdzie |
|---|---|
| Doświadczenie: co zawiodło, co zadziałało, dlaczego | `docs/lessons/<rola>.md` |
| Gust albo stała decyzja właściciela | `docs/lessons/owner.md`, tylko gdy właściciel to faktycznie powiedział; z datą i grą |
| Zasada, którą widać w tekście kodu (zakazane wywołanie, brakujące wywołanie, zły import) | reguła w `tools/guard/guard.ts`; stare naruszenia zapisuje `pnpm guard --update` |
| Zasada o zachowaniu logiki | test Vitest przy kodzie |
| Wzorzec, od którego ma zaczynać każda nowa gra | `templates/game` |
| Procedura okazała się błędna albo niepełna; powtarzalna czynność ze skryptem | skill w `.claude/skills/` |
| Agent robił coś nie tak mimo dobrych lekcji (zakres, format raportu, uprawnienia) | definicja w `.claude/agents/` |
| Zasada obowiązująca każdy kod w repo, której maszyna nie sprawdzi | `CLAUDE.md` |
| Nowe narzędzie, którego zabrakło (tryb testowy, skrypt pomiaru) | zadanie do zrobienia, nie lekcja: zaproponuj je właścicielowi |

Jedna rzecz trafia w jedno miejsce. Gdy lekcja powtarza się w kilku rolach, zapisz ją w jednej i odeślij z pozostałych.

## 6. Zapisz

Lekcje w `docs/lessons/`:

- Jedna lekcja to: co się stało, dlaczego, co robić następnym razem. Dwa, trzy zdania. W nawiasie gra i data.
- Dopisuj do istniejącej sekcji pliku jako punkt zaczynający się od `- `; nową sekcję twórz, gdy nic nie pasuje.
- Pisz po polsku, konkretnie, z nazwami plików i poleceń, które da się sprawdzić.
- Na końcu uruchom `pnpm lessons ids`: nadaje numery nowym lekcjom. Numerów nie zmieniaj i nie używaj ponownie; po nich liczone są użycia i powtórki.

Zmiany w agentach, skillach, strażniku, szablonie i `CLAUDE.md` najpierw pokaż właścicielowi jako krótką listę (co i dlaczego), a wprowadź po jego zgodzie. Te pliki zmieniają zachowanie całej fabryki. Po dodaniu reguły strażnika uruchom `pnpm check`.

## 7. Posprzątaj

Przy każdym retro przejrzyj w całości pliki ról, do których dopisujesz:

- **Nieaktualne:** zmieniło się narzędzie, decyzja albo zasada sklepu. Usuń albo popraw; nie dopisuj obok sprzecznej wersji.
- **Sprzeczne:** dwie lekcje mówią co innego. Ustal, która jest prawdziwa (w razie wątpliwości zapytaj właściciela), drugą usuń.
- **Zdublowane:** połącz w jedną i zostaw starszy numer.
- **Odwołania:** `pnpm lessons status` wypisuje ścieżki, które przestały istnieć. Popraw je albo usuń razem z lekcją.
- **Nigdy nie cytowane:** lista z `pnpm lessons status`. Lekcja, której przez kilka etapów żaden agent nie użył, jest kandydatem do usunięcia. Najpierw sprawdź, czy dotyczy pracy, którą w tym czasie w ogóle wykonywano. Licznik użyć pochodzi z deklaracji agentów, więc traktuj go jako wskazówkę, nie dowód.

Plik roli, który przekracza około 80 linii, przestaje być czytany uważnie. Skracaj: łącz podobne wpisy, a szczegóły jednej gry przenoś do jej dokumentu.

## 8. Zamknij

1. Usuń ze skrzynki wpisy, które rozliczyłeś (przeniesione i odrzucone). Zostaw tylko te, które czekają na decyzję właściciela.
2. Dopisz wiersz do `docs/lessons/retro-log.md`: data, gra, etap, commit `HEAD`, ile lekcji dodanych, zmienionych i usuniętych, ile przecieków i powtórek rozliczono, ile reguł strażnika albo testów doszło.
3. Podsumuj właścicielowi w kilku zdaniach: co doszło, co usunąłeś, które przecieki i powtórki z czego wynikały, co proponujesz zmienić w agentach i skillach, jakie narzędzie warto dobudować. Porównaj liczbę przecieków z poprzednimi wierszami dziennika: to jedyna miara tego, czy zespół się poprawia.
4. Nie commituj bez prośby właściciela.

Retro bez żadnej nowej lekcji jest poprawnym wynikiem. Nie dopisuj niczego tylko po to, żeby coś dopisać.
