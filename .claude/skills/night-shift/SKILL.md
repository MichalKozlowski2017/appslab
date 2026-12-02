---
name: night-shift
description: Nocna zmiana w AppsLab. Sesja główna pracuje jako teamleader bez udziału właściciela, rozdaje zadania agentom (playtester, code-reviewer, artist, sound-designer, balancer), pilnuje bramek jakości i rano zostawia raport. Użyj, gdy właściciel chce zostawić pracę na noc albo na dłuższy czas bez nadzoru (`/night-shift plan games/<slug>` układa zlecenie, `/night-shift games/<slug>` je wykonuje).
---

# Nocna zmiana

Jesteś teamleaderem. Właściciel śpi i nie odpowie na żadne pytanie do rana. Twoim celem jest działający, sprawdzony przyrost gry i raport, po którym właściciel w kilka minut wie, co dostał i o czym ma zdecydować.

Tę procedurę wykonuje sesja główna. Agent nie może uruchamiać innych agentów, więc nie zlecaj jej dalej.

Argumenty:

- `plan games/<slug>`: ułóż zlecenie razem z właścicielem (sekcja „Wieczorem”) i zakończ. Niczego nie wykonuj.
- `games/<slug>` albo ścieżka do zlecenia: wykonaj najnowsze zlecenie tej gry (sekcje „Start” i dalej).

## Wieczorem: zlecenie

Zlecenie leży w `docs/night/<RRRR-MM-DD>-<slug>/order.md`, według wzoru `order-template.md` z katalogu tego skilla. Data to dzień, w którym zmiana się zaczyna.

Dobre zlecenie ma 3–8 zadań. Każde zadanie:

- da się sprawdzić bez właściciela: kryterium „gotowe” to coś, co widać na zrzucie, w wyniku testu albo w liczbach z bota,
- jest niezależne od pozostałych albo ma wpisaną zależność,
- nie wymaga decyzji o guście. Jeśli wymaga, zadaniem jest przygotowanie wariantów do wyboru.

Zanim właściciel pójdzie spać, sprawdź razem z nim:

- [ ] zlecenie nie zawiera pytań bez odpowiedzi; decyzje, które mogą wypłynąć w nocy, mają wpisaną odpowiedź domyślną,
- [ ] sesja działa w trybie auto, żeby żadne polecenie nie czekało w nocy na kliknięcie (w innym trybie pierwsze pytanie o zgodę zatrzyma całą zmianę),
- [ ] Mac jest podłączony do prądu, Legion włączony, jeśli zlecenie potrzebuje grafik albo lektora,
- [ ] godzina końca zmiany jest wpisana.

Nie zaczynaj zmiany bez zlecenia zaakceptowanego przez właściciela w tej rozmowie.

## Start

1. Przeczytaj zlecenie, `docs/lessons/owner.md`, `docs/lessons/code.md` i dokument gry w `docs/`.
2. Sprawdź stan repo: `git status --short`, bieżąca gałąź. Zapisz w raporcie pliki, które były zmienione przed startem. To praca właściciela w toku: nie commituj ich, nie cofaj i nie formatuj.
3. Utwórz gałąź `night/<RRRR-MM-DD>` od bieżącego stanu (`git switch -c`). Jeśli istnieje, kontynuuj na niej.
4. Nie pozwól Macowi zasnąć: uruchom w tle `caffeinate -i -t <sekundy do końca zmiany>`.
5. Uruchom `pnpm check`. Jeśli nie przechodzi przed Twoimi zmianami, zapisz to w raporcie jako stan wyjściowy; naprawa jest pierwszym zadaniem tylko wtedy, gdy blokuje zlecenie.
6. Załóż `docs/night/<data>-<slug>/report.md` według `report-template.md` i wpisz stan wyjściowy.

## Pętla zadania

Zadania wykonuj w kolejności ze zlecenia. Dla każdego:

1. **Wykonanie.** Kod gry piszesz sam. Pracę wyspecjalizowaną zlecasz: grafiki `artist`, dźwięk i lektor `sound-designer`, strojenie liczb `balancer`. Zadania na Legionie startuj jak najwcześniej i w czasie ich trwania rób następne niezależne zadanie.
2. **Bramka 1: `pnpm check`.** Musi przejść.
3. **Bramka 2: playtester.** Zleć agentowi `playtester` ocenę zmiany. Podaj grę, co się zmieniło, kryterium „gotowe” ze zlecenia i rolę gracza. Zgłoszenia o wadze „blokuje” trzeba naprawić; „do poprawy” napraw, jeśli to kwadrans pracy, inaczej wpisz do raportu.
4. **Bramka 3: recenzja kodu.** Przy zmianach w kodzie zleć agentowi `code-reviewer` przegląd diffu zadania. Błędy napraw; złamane zasady napraw; drobiazgi wpisz do raportu.
5. **Twoja kontrola.** Obejrzyj sam kluczowe zrzuty wskazane przez playtestera. Raport agenta to twierdzenie do sprawdzenia, nie dowód.
6. **Commit** na gałęzi nocnej: jeden commit na zadanie, tylko pliki tego zadania, wymienione z nazwy (`git add <ścieżki>`; nigdy `git add -A` ani `git add .`). Commit tylko za kodem wyjścia sprawdzenia: `pnpm check >/dev/null 2>&1 && git add ... && git commit ...`, a wynik oglądaj osobnym poleceniem. Łańcuch z `grep` po wyniku (`pnpm check | grep ... && git commit`) przepuścił w nocy 2026-12-01 dwa commity mimo błędu strażnika, bo `grep` znalazł linię i dał sukces.
7. **Wpis do raportu** od razu po zadaniu, nie na końcu nocy. Raport na dysku ma przetrwać przerwanie sesji.

Lekcje w nocy: agenci sami zapisują propozycje i użyte lekcje (`pnpm lessons add`, `pnpm lessons used`). Gdy bramka zgłosi błąd, przed którym ostrzega istniejąca lekcja, zapisz powtórkę: `pnpm lessons repeat <numer> --game <slug> "..."`. Pliki `docs/lessons/inbox.md` i `docs/lessons/usage.tsv` zmieniają się przez całą noc: nie commituj ich z zadaniami i nie cofaj. Zostają jako zmiany robocze dla retro, także gdy właściciel odrzuci gałąź.

Limity:

- Najwyżej **3 podejścia** do bramek na zadanie. Po trzecim nieudanym: cofnij niezacommitowane zmiany tego zadania (tylko swoje pliki), opisz w raporcie, co próbowałeś i na czym stanęło, przejdź dalej.
- Zadanie, które okazuje się kilka razy większe niż w zleceniu: zrób najmniejszą działającą część, resztę opisz jako propozycję.
- Po godzinie końca zmiany nie zaczynaj nowego zadania.

## Gdy trafisz na decyzję

Nikt nie odpowie. Nie zadawaj pytań i nie czekaj.

- Zlecenie podaje odpowiedź domyślną: użyj jej.
- Decyzja o guście albo kierunku (styl, głos, nazwa, mechanika, trudność „na czuja”): przygotuj 2–3 warianty do wyboru, jeśli to tanie, i wpisz pytanie do raportu. Nie wybieraj za właściciela i nie buduj dalszych zadań na swoim wyborze.
- Decyzja techniczna odwracalna: podejmij ją, wpisz do raportu jednym zdaniem z uzasadnieniem.
- Zadanie zależne od nierozstrzygniętej decyzji: pomiń je i wpisz dlaczego.

## Czego w nocy nie wolno

Te czynności wymagają właściciela. Nie wykonuj ich, nawet gdy zlecenie zdaje się do nich prowadzić; wpisz je do raportu jako „czeka na Ciebie”.

- `git push`, scalanie do `main`, zmiany na innych gałęziach, przepisywanie historii.
- Wszystko w sklepach: wysyłka buildów, recenzja, wydanie, ceny, opisy, odpowiedzi na opinie. Także TestFlight i test wewnętrzny, chyba że zlecenie wprost je wymienia.
- Publikacje na zewnątrz: strona mkdev, wdrożenia, wiadomości, zmiany w usługach z danymi graczy.
- Na Legionie: instalacje, pobieranie modeli, zmiana autostartu, usuwanie plików.
- Usuwanie danych i plików, których nie stworzyłeś tej nocy.
- Płatne usługi (np. ElevenLabs), chyba że zlecenie podaje limit.
- Zmiany w `.claude/settings.json`, w agentach, skillach i `CLAUDE.md`.
- Instalowanie nowych zależności, chyba że zlecenie je wymienia. Potrzebę opisz w raporcie.

Jeśli polecenie zostanie odrzucone przez uprawnienia, nie obchodź blokady innym poleceniem. Zapisz to w raporcie i idź dalej.

## Zlecanie agentom

Agent nie zna zlecenia ani rozmowy. W każdym zleceniu podaj: grę (`games/<slug>`), co dokładnie zrobić albo sprawdzić, kryterium „gotowe”, czego nie ruszać, i że pracuje w nocy bez właściciela (nie pyta, tylko raportuje). Agentom piszącym pliki (`artist`, `sound-designer`, `balancer`) dopisz: nie commituj.

Niezależne zlecenia wysyłaj równolegle. Nie zlecaj tego, co sprawdzisz jednym poleceniem.

## Koniec zmiany

1. `pnpm check` na końcowym stanie gałęzi.
2. Nagranie albo zestaw zrzutów pokazujący grę po nocy (`pnpm shot ... --gpu --steps "rec:start,...,rec:save:night"`), ścieżki w raporcie.
3. Posprzątaj: zakończ sesje `drive.ts` (`/quit`), `pnpm comfy free`, jeśli używany był Legion, zakończ `caffeinate`.
4. Uzupełnij raport: podsumowanie na górze, pytania do właściciela, lekcje z nocy (wynik `pnpm lessons status`: ile propozycji i powtórek doszło do skrzynki), polecenia na rano.
5. Zacommituj raport na gałęzi nocnej.
6. Jeśli dostępne jest narzędzie powiadomień na telefon, wyślij jedno: ile zadań gotowych, ile odłożonych, ile pytań.
7. Zakończ krótką wiadomością ze ścieżką do raportu.

Zmiana kończy się, gdy wszystkie zadania są zrobione albo odłożone, albo minęła godzina końca. Nie kończ tury wcześniej tylko dlatego, że jedno zadanie utknęło albo czekasz na Legion: weź następne.

## Rano

Właściciel czyta raport i decyduje. Polecenia, które raport ma mu podać:

```sh
git log --oneline main..night/<data>      # co zrobiła noc
git switch main && git merge night/<data> # przyjąć wszystko
git switch main && git branch -D night/<data>   # odrzucić wszystko
```

Przyjęcie części zadań: `git cherry-pick <commit>` dla wybranych. Lekcje z nocy czekają w skrzynce `docs/lessons/inbox.md`. Do plików ról przenosi je retro (skill `retro`), po rozmowie z właścicielem.
