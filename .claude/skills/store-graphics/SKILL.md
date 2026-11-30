---
name: store-graphics
description: Grafiki do App Store i Google Play dla gier Funfactory. Zrzuty z gry w rozmiarach sklepowych, karty z podpisami w każdym języku, grafika główna Google Play, nagłówek App Store, ikony, oraz podgląd tego, co sklep faktycznie pokaże po przycięciu. Użyj, gdy trzeba przygotować albo poprawić zestaw grafik sklepowych nowej gry lub sprawdzić kadry przed wgraniem.
---

# Grafiki do sklepów

Wszystko powstaje ze skryptów, żeby zestaw dało się odtworzyć po zmianie w grze. Polecenia uruchamiaj z katalogu głównego repo. Potrzebny jest ImageMagick (`magick`).

## Gdzie co leży

| Co | Gdzie |
|---|---|
| Gotowe grafiki do wgrania | `games/<slug>/store/` (w repo) |
| Karty: `screens/<rozmiar>-<język>/1..8.jpg` | `games/<slug>/store/screens/` |
| Teksty karty, podpisy, odpowiedzi do formularzy | `games/<slug>/store/listing.md` |
| Tła z Fluxa użyte w kartach, z plikiem `.json` (prompt, seed) | `games/<slug>/store/keyart/` |
| Pozy postaci do kart i nagłówka | `games/<slug>/store/poses/` |
| Surowe zrzuty z gry | `assets-raw/<slug>-store/shots/<rozmiar>-<język>/` (poza repo) |
| Skrypty wspólne | `tools/store/` |

## Rozmiary

| Miejsce | Rozmiar | `--size` w `pnpm shot` |
|---|---|---|
| iPhone 6,9″ (wymagany) | 1320×2868 | `440x956@3` |
| iPhone 6,5″ | 1242×2688 | `414x896@3` |
| iPad 13″ (gdy gra wspiera tablety) | 2064×2752 | `1032x1376@2` |
| Telefon z Androidem | 1080×1920 | `360x640@3` |
| Tablet z Androidem 7″ i 10″ (ten sam zestaw) | karta 2560×1440, zrzut 16:10 | `800x1280@2` |
| Ikona App Store | 1024×1024, bez przezroczystości | |
| Ikona Google Play | 512×512 | |
| Grafika główna Google Play | 1024×500 | |
| Nagłówek strony w App Store (opcjonalny) | 5244×2950 | |

Gra pozioma: zamień szerokość z wysokością (Bystrzakowo: `956x440@3`, `1376x1032@2`, `640x360@3`, `1280x800@2`). Przed wgraniem sprawdź w sklepie, czy wymagane rozmiary się nie zmieniły.

## Kolejność pracy

1. **Lista kart.** 6–8 kart, każda z jedną myślą. Pierwsze dwie widać w wynikach wyszukiwania, więc niosą najważniejszą obietnicę. Podpisy pisz dla kupującego (w grze dla dzieci dla rodzica), o korzyści, nie o funkcji. Podpisy i teksty zapisz w `listing.md`.
2. **Zrzuty z gry** skryptem `tools/store/<slug>-shots.sh`.
3. **Karty** skryptem `tools/store/<slug>-cards.sh`.
4. **Grafika główna Google Play** i ewentualnie **nagłówek App Store**.
5. **Podgląd kadrów** (`crops.sh`, niżej) i obejrzenie każdego wyniku.
6. **Pokaz właścicielowi** przed wgraniem. Wgranie i każda zmiana opublikowanej karty wymaga jego zgody.

## Zrzuty z gry

Wzory: `tools/store/glut-shots.sh` (gra pionowa, 2 języki) i `tools/store/bystrzakowo-shots.sh` (pozioma, 4 języki, tablety). Skopiuj bliższy i dostosuj. Co w nich jest ważne:

- Pętla po rozmiarach i językach; zmienne `SIZES`, `LANGS`, `ONLY` zawężają zestaw przy poprawkach.
- Każda scena to jedno wywołanie `node tools/playtest/shot.ts games/<slug> --gpu --size ... --query "lang=..." --steps "..."`.
- Stan gry ustawiany krokami `eval`: pełna szafa, wysoki wynik, wypełniony ranking, imię dziecka. Zrzut ma pokazywać grę bogatą, nie pierwszą minutę.
- Stały seed. Gdy scena zależy od przebiegu (bot ginie przed zdjęciem), skrypt próbuje kolejne seedy.
- Parametry ukrywające elementy pomocnicze (`nohand`, bez samouczka) i wymuszające stan (`full`).
- Dane demonstracyjne dopasowane do języka (imiona, daty).
- Tryb wycieczki albo bota w grze bardzo ułatwia tę pracę. Jeśli gra go nie ma, zgłoś to.

Dłuższe opisy kroków `pnpm shot`: skill `playtest`.

## Karty

- `tools/store/card.sh <zrzut> <tło> "<podpis>" <szer> <wys> <wyjście>`: tło z obrazu, podpis u góry, zrzut w białej ramce z cieniem. Najprostsza droga.
- `tools/store/frame.sh <zrzut> "<podpis>" <szer> <wys> <wyjście> [kolor_góra] [kolor_dół]`: to samo na gradiencie, bez obrazu tła.
- Wzór prostego zestawu: `tools/store/glut-cards.sh`. Wzór bogatego (okładka, siatka 2×2, postaci obok ekranu, znaczki zaufania, dymki): `tools/store/bystrzakowo-cards.sh`.

Zasady:

- Ta sama wielkość czcionki w całym zestawie. Długi podpis łam na dwie równe linie.
- Czcionka gry, jeśli licencja pozwala (OFL). Sprawdź, czy ma znaki wszystkich języków.
- Każdy język to osobny zestaw, także gdy nazwa gry zależy od języka.
- Wyjście JPEG: sklepy go przyjmują, a pliki są kilka razy mniejsze.
- Tła z Fluxa generuj skillem `comfyui`, w palecie gry, bez napisów.
- Liczby w podpisach (ile poziomów, zabaw, światów) muszą zgadzać się z grą. Sprawdź je w kodzie przed każdym przebudowaniem.
- Zrzut nie może pokazywać trybu diagnostycznego, danych testowych ani prawdziwych danych osób.

## Grafika główna Google Play (1024×500)

Wzory: `tools/store/feature.sh` (Glut) i `tools/store/bystrzakowo-feature.sh` (4 języki). Logo z konturem, podtytuł, postaci, tło z Fluxa.

Google pokazuje tę grafikę w kartach 16:9, czyli środkowe 889 z 1024 pikseli. **Nazwa, podtytuł i postaci muszą mieścić się w x od 100 do 924.** Poza tym obszarem może być tylko tło. Bez ważnych elementów przy dolnej krawędzi, bo sklep nakłada tam przycisk odtwarzania, gdy jest zwiastun.

## Nagłówek strony w App Store (5244×2950)

Wzór: `games/bystrzakowo/scripts/store-header.py`: tło z Fluxa przeskalowane do rozmiaru, na nim własne pozy postaci z gry, wstawione w widoczny obszar.

iPhone pokazuje tylko środkowy pas: mniej więcej x 31–69%, y 5–62%. iPad pokazuje pełną szerokość w tym samym zakresie wysokości. **Postaci stawiaj w x 34–66%, y 8–59%.** Dół grafiki (około 40%) jest zasłonięty przez treść strony: tam tylko tło. Bez tekstu: nazwę i podtytuł sklep nakłada sam.

Plik wgrywany przez przeglądarkę musi mieć mniej niż 10 MB. Przy bogatym tle pomaga redukcja do 6 bitów na kanał (`posterize`), niewidoczna w tej skali.

## Podgląd kadrów

```sh
S=.claude/skills/store-graphics
$S/crops.sh feature games/<slug>/store/feature-graphic.png .shots/crops
$S/crops.sh header  games/<slug>/store/app-store-header.png .shots/crops
```

Skrypt zapisuje to, co sklep pokaże po przycięciu, oraz całą grafikę z ramkami: czerwona to widoczny kadr (dla nagłówka: iPhone), pomarańczowa to kadr iPada, zielona to bezpieczny obszar na treść. Obejrzyj wynik narzędziem Read. Jeśli tekst albo postać wychodzi poza zieloną ramkę, popraw grafikę, nie ramkę.

Kadry to przybliżenie zmierzone na urządzeniach w listopadzie 2026. Sklepy zmieniają układ: gdy właściciel zgłosi, że na telefonie wygląda inaczej, popraw wartości w `crops.sh` i w tym pliku.

## Ikona

- Jedna czytelna sylwetka, bez tekstu, czytelna w rozmiarze 60 pikseli. Sprawdź pomniejszoną obok ikon innych gier z tej kategorii.
- Apple zaokrągla rogi sam: grafika kwadratowa, bez przezroczystości i bez własnych zaokrągleń.
- Android: ikona adaptacyjna, ważna treść w środkowych dwóch trzecich.
- Wygenerowane warianty z Fluxa trzymaj z plikiem `.json` (prompt, seed), jak `games/<slug>/store/icon.json`.

## Przed oddaniem

- [ ] Każdy rozmiar i język ma komplet kart, w tej samej kolejności.
- [ ] Wymiary plików zgadzają się z tabelą (`magick identify`).
- [ ] Podpisy zgadzają się z `listing.md`, a liczby z grą.
- [ ] Kadry sprawdzone skryptem i obejrzane.
- [ ] Nowe tła i pozy mają plik `.json` z promptem i seedem.
- [ ] Zasoby wygenerowane przez AI będą tak oznaczone w Google Play (informacja dla wydawcy).

Doświadczenia z poprzednich wydań: `docs/lessons/art.md` (sekcja „Sklepy”) i `docs/lessons/release.md` (sekcja „Karta sklepu”).
