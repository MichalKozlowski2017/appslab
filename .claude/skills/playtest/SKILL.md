---
name: playtest
description: Testowanie gier AppsLab w emulowanym telefonie. Zrzuty i gesty przez `pnpm shot`, granie krok po kroku przez sesję `drive.ts`, test losowych dotknięć, granie w roli docelowego gracza (np. przedszkolaka). Użyj po zmianie wizualnej albo w rozgrywce, przed wydaniem i zawsze, gdy trzeba ocenić grę oczami gracza.
---

# Playtest

Trzy narzędzia, od najprostszego. Wybierz najprostsze, które odpowiada na pytanie.

| Pytanie | Narzędzie |
|---|---|
| Czy ekran wygląda dobrze, czy znana ścieżka działa | `pnpm shot` ze stałą listą kroków |
| Czy gracz sobie poradzi, co go zmyli | sesja `drive.ts`: patrzysz na zrzut i decydujesz o następnym ruchu |
| Czy gra się nie wysypie pod przypadkowym dotykiem | test losowych dotknięć |

Wszystkie polecenia uruchamiaj z katalogu głównego repo. Zrzuty oglądaj narzędziem Read. Nie oceniaj niczego, czego nie widziałeś na zrzucie.

## 1. `pnpm shot`: stała lista kroków

```sh
pnpm shot games/<slug> --steps "shot:start,tap:360:900,wait:400,shot:after"
```

Zrzuty trafiają do `.shots/<slug>/`. Współrzędne są w jednostkach gry: szerokość 720, w grach poziomych wysokość 720.

Kroki: `wait:<ms>`, `shot:<nazwa>`, `tap:x:y`, `drag:x1:y1:x2:y2` (300 ms), `swipe:x1:y1:x2:y2` (80 ms), `hold:x1:y1:x2:y2` i potem `release`, `size:<szer>x<wys>` (obrót albo zmiana okna w trakcie gry), `eval:<kod JS>`, `rec:start` i `rec:save:<nazwa>` (nagranie mp4). Kroki rozdziela przecinek albo nowa linia. Przecinki w kodzie `eval` są dozwolone.

Opcje:

| Opcja | Do czego |
|---|---|
| `--browser webkit` | silnik Safari, łapie błędy specyficzne dla iOS |
| `--size 440x956@3` | dokładny ekran w punktach i skala; 440x956@3 daje 1320×2868 |
| `--device "Pixel 8"` | gotowy profil urządzenia (domyślnie iPhone 15 Pro); bez `--size` widok to cały ekran urządzenia (393×852), jak w aplikacji |
| `--seed 7` | ziarno losowości (domyślnie 1); ten sam seed daje ten sam przebieg |
| `--query "diag&lang=en"` | parametry doklejane do adresu |
| `--init "localStorage.setItem(...)"` | kod przed załadowaniem strony, np. przygotowany zapis gry |
| `--gpu` | płynne renderowanie, do nagrań |
| `--out <katalog>` | inny katalog zrzutów |
| `--timeout 15000` | czas na zgłoszenie gotowości sceny |

Kod wyjścia 1 oznacza błąd JS na stronie albo scenę, która nie zawołała `markReady()`. To zawsze jest zgłoszenie.

Minimalny zestaw przy każdej zmianie:

```sh
pnpm shot games/<slug> --steps "..."                       # Chromium, domyślny telefon
pnpm shot games/<slug> --steps "..." --browser webkit      # Safari
pnpm shot games/<slug> --steps "..." --size 375x667@2      # mały ekran bez wycięcia
pnpm shot games/<slug> --steps "..." --size 440x956@3      # wysoki ekran z wycięciem
```

Gra wspierająca tablety: dodatkowo `--size 1376x1032@2` (iPad 13 cali). Gra pozioma: zamień szerokość z wysokością.

Współrzędne przycisków bierz z kodu scen (`games/<slug>/src/scenes/`), nie z pomiaru zrzutu. Gest zaczynający się w polu przycisku trafia do przycisku.

Reakcję na dotyk (squash, cząsteczki, wstrząs) widać tylko tuż po geście: `tap:360:900,wait:80,shot:hit,wait:400,shot:settled`.

## 2. Sesja `drive.ts`: granie krok po kroku

Gra działa w tle i przyjmuje polecenia HTTP. Współrzędne są tu w pikselach zrzutu, więc stukasz tam, gdzie widzisz przycisk na obrazku.

```sh
node tools/playtest/drive.ts games/<slug> --port 7777 --size 440x956 --query "lang=pl" --out .shots/drive &
curl -s "localhost:7777/shot?name=a"                       # zapisuje .shots/drive/a.png
curl -s "localhost:7777/tap?x=300&y=200"
curl -s "localhost:7777/drag?x1=100&y1=400&x2=300&y2=400&ms=500"
curl -s "localhost:7777/wait?ms=1500"
curl -s --data-urlencode "js=window.__ff.scene" localhost:7777/eval
curl -s localhost:7777/quit                                # zawsze na końcu
```

Każda odpowiedź to JSON z polami `scene` (bieżąca scena) i `errors` (błędy JS od poprzedniego polecenia). Niepuste `errors` to zgłoszenie.

- Domyślny rozmiar to 956x440 (poziomo). Dla gry pionowej podaj `--size 440x956`.
- Start trwa kilka sekund: poczekaj, aż port odpowie, zanim wyślesz pierwsze polecenie.
- Sesję uruchamiaj w tle i zawsze kończ `/quit`, inaczej zostaje proces z przeglądarką. Przy kilku sesjach naraz użyj różnych portów.
- Pętla pracy: zrzut, obejrzyj, jeden ruch, krótkie `wait`, zrzut. Nie planuj wielu ruchów naprzód.

## 3. Test losowych dotknięć

Wzór: `games/bystrzakowo/scripts/monkey.ts`. Dla każdej sceny albo trybu gry buduje listę losowych stuknięć i przeciągnięć (także w puste miejsca i w przycisk powrotu), puszcza ją przez `pnpm shot` i zapisuje raport w `.shots/monkey/report.txt`.

W nowej grze skopiuj ten skrypt do `games/<slug>/scripts/` i podmień listę scen oraz sposób wejścia do sceny. Losowość przez `Rng` ze stałym seedem, żeby awarię dało się odtworzyć. Uruchamiaj przed każdym wydaniem i po zmianach w obsłudze dotyku.

## Gra 3D

Wzór: `games/kitten`. Z `?debug` gra wystawia w konsoli obiekt `play`, więc stan ustawisz w kroku `eval`.

- **Każde miejsce po kolei.** `node games/kitten/scripts/places.ts` stawia postać na każdym meblu i składa arkusz `.shots/kitten-places/sheet.png`. Szukaj łap i głowy wewnątrz mebla. Uruchamiaj po każdej zmianie mebli albo animacji. W nowej grze skopiuj ten skrypt: pojedyncze zrzuty przepuściły kotka stojącego w środku stolika (2026-12-04).
- **Każda gra przerwana.** `node games/kitten/scripts/stops.ts [gra,gra|all] [seed]` uruchamia każdą minigrę z pięciu stanów kotka (podłoga, mebel, sen, niesie rzecz, przychodzi z innego pokoju), odkłada ją po 0, 0,4, 1,2 i 3 s i sprawdza, czy kotek stoi w pokoju, nie wisi i nie skoczył więcej niż 0,35 m w jednej klatce. Kod 1 i lista problemów, gdy coś jest nie tak (2026-12-05).
- **Dotyk:** `tap` trwa zero klatek i gra może go nie zauważyć. Używaj `hold:x:y:x:y`, `wait:120`, `release`.
- **Przewijanie czasu:** `eval:for(let i=0;i<600;i++)play.update(1/60)` to 10 sekund gry w jednej chwili. W tej samej pętli policz dźwięki i największy skok pozycji na klatkę: tego na zrzucie nie widać.
- **Data i pora roku:** podmień `Date` przez `--init` (podklasa z przesunięciem).
- **Interfejs w HTML nad sceną:** `pnpm shot` przyjmuje jednostki gry, `drive.ts` piksele.
- **Karta, która czeka na odpowiedź** (prezent kotka), blokuje następne komunikaty. Sprawdź grę z kartą zignorowaną, na `--size 375x667@2`, a potem odpowiedz na nią.
- **Pierwszą wizytę zagraj raz bez `eval`**, od początku do końca: przestawiony stan ukrywa czekanie. W każdej minigrze poczekaj kilka sekund bez dotykania i sprawdź, dokąd celuje podpowiedź.

## Granie w roli gracza

Test scenariuszowy sprawdza, czy gra działa. Granie w roli sprawdza, czy gracz ją zrozumie. Używaj sesji `drive.ts`. Wybierz rolę pasującą do odbiorcy gry, trzymaj się jej przez całą sesję i nie korzystaj z wiedzy o kodzie przy wyborze ruchów.

**Nowy gracz.** Widzi grę pierwszy raz, nie czytał opisu w sklepie. Czyta tylko duże napisy. Po 5 sekundach bez zrozumienia, co robić, stuka w największy element na ekranie. Po trzech nieudanych próbach wychodzi.

**Przedszkolak (3–6 lat).** Nie czyta. Stuka w to, co kolorowe, ruchome i duże, często całą dłonią i kilkoma palcami. Przerywa gest w połowie, przeciąga poza ekran, stuka wielokrotnie w to samo miejsce, wciska przycisk powrotu przypadkiem. Polecenie zna tylko z głosu lektora, więc sprawdź w kodzie, czy scena je odtwarza. Nie rozumie kary ani licznika czasu.

**Niecierpliwy gracz.** Pomija wszystko, co da się pominąć, stuka w trakcie animacji i przejść między scenami, wychodzi z rundy w połowie i wraca.

**Wracający gracz.** Uruchamia grę ze starym zapisem (`--init` w `pnpm shot`): po przerwie, w połowie przerwanej rundy, z zapisem z poprzedniej wersji.

W każdej roli notuj:

- gdzie gracz utknął i co wtedy widział na ekranie,
- co dało się przejść na ślepo, bez zrozumienia zadania,
- które dotknięcie nie dało żadnej reakcji,
- gdzie gra ukarała za przypadkowy ruch,
- czy z każdego ekranu da się wyjść i wrócić.

## Przełączniki w adresie

Gry mają parametry przydatne w testach. Sprawdź, które istnieją w danej grze (`grep -rn "URLSearchParams\|searchParams" games/<slug>/src`). Dotychczas używane: `seed`, `diag` (tryb diagnostyczny), `bot` (gra sama), `tour` (wycieczka po ekranach), `scene=<nazwa>`, `lang=<kod>`, `full` i `free` (stan zakupu), `nohand` (bez podpowiedzi), `style=<nazwa>`.

Obiekt `window.__ff` daje dostęp do gry w krokach `eval`: `__ff.ready`, `__ff.scene`, `__ff.game.scenes.current`.

## Czego emulacja nie pokaże

Dźwięk, haptyka, płynność, tekstury na prawdziwym GPU telefonu, gesty systemowe przy krawędziach, zachowanie po uśpieniu. Jeśli pytanie dotyczy którejś z tych rzeczy, sprawdź w kodzie, co się da, i napisz w raporcie, że potrzebny jest test na urządzeniu.

Znane błędy z poprzednich gier, które warto sprawdzić za każdym razem: `docs/lessons/playtest.md`.
