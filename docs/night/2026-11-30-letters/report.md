# Raport z nocy: Na Literę, 2026-11-30

Gałąź: `night/2026-11-30` · Zlecenie: `order.md` · Zmiana: 30.11 23:08 – 1.12 00:15 (wszystkie zadania skończone przed końcem)

## Podsumowanie

Wszystkie 8 zadań jest gotowych, gra jest wgrana na Twojego iPhone'a. Masz:
- ekran startowy, literę dnia (jedną próbę dziennie, taką samą dla wszystkich), serię, statystyki i ustawienia;
- rozgrzewkę przy pierwszym uruchomieniu;
- 6 kategorii, z których litera dnia losuje 4;
- grafikę z Fluxa (styl A: zeszyt, stemple z metalu, kafel bębna, logo);
- nagrane dźwięki i kartę wyniku do udostępnienia;
- ikonę, ekran startowy i APK na Androida.

Miejsca na reklamy są przygotowane, ale wyłączone. Recenzje znalazły i pomogły poprawić 4 poważne błędy, m.in. ponowną próbę litery dnia po zamknięciu aplikacji i brak zgody na zapis do Zdjęć, przez który aplikacja by się zamknęła. Czekają 4 pytania; najważniejsze: reklamy czy jednorazowy zakup.

| Zadanie | Wynik | Commit |
|---|---|---|
| 1. Menu, litera dnia, zapis, seria, statystyki | gotowe | `53dd77b`, `721396a`, `3fcb600` |
| 2. Kategorie Zwierzę i Roślina | gotowe | `296e737` |
| 3. Grafika z Fluxa | gotowe (styl A wpięty, B i C jako makiety) | `335c4ce` |
| 4. Miejsca na reklamy | gotowe (wyłączone) | `64e7a2f` |
| 5. Karta wyniku | gotowe | `d822b64` |
| 6. Dźwięk | gotowe | `4e4c69a` |
| 7. Natywnie | gotowe | `ff9769a`, `ad760ff` |
| 8. Przegląd końcowy | gotowe | `2ecf344`, `4741b34` |

`pnpm check` na końcu: przechodzi (353 testy, guard ok).

## Zobacz

- Na telefonie: aplikacja „Na Literę” na Twoim iPhonie 15 Pro Max (wgrana 1.12 ok. 00:10). Pierwsze uruchomienie po aktualizacji: zapis z wczoraj zostaje.
- Nagranie rundy: `/Users/michal/Sites/appslab/.shots/letters-night/video/night.mp4`.
- Zrzuty:
  - menu: `/Users/michal/Sites/appslab/.shots/letters-night/art/menu/1-menu.png`;
  - runda ze stemplami: `/Users/michal/Sites/appslab/.shots/letters-night/art/round/1-round.png`;
  - karta wyniku: `/Users/michal/Sites/appslab/.shots/letters-night/art/card/1-card.png`;
  - miejsca na reklamy: `/Users/michal/Sites/appslab/.shots/letters-night/ads/menu/1-menu.png` i `/Users/michal/Sites/appslab/.shots/letters-night/ads/sum/1-summary.png`.
- Do wyboru:
  - trzy style grafiki: `/Users/michal/Sites/appslab/docs/night/2026-11-30-letters/styles.jpg`;
  - trzy ikony: `/Users/michal/Sites/appslab/games/letters/art-src/icon-1.webp` (w aplikacji), `icon-2.webp`, `icon-3.webp`.
- Android: `/Users/michal/Sites/appslab/games/letters/android/app/build/outputs/apk/debug/app-debug.apk`.

## Pytania do Ciebie

1. **Reklamy czy zakup?** Koncepcja zakładała zarabianie bez reklam: litera dnia za darmo, archiwum dawnych liter za jednorazowy zakup. Ty wieczorem prosiłeś o miejsca na reklamy. Przygotowałem je, ale są wyłączone (podgląd: `?ads=preview`). Proponuję zostać przy zakupie archiwum i reklamy włączyć dopiero przy dużym ruchu, jak w Glucie. Blokuje: etykietę prywatności i SDK.
2. **Co ma się dziać, gdy gracz wyjdzie z aplikacji w trakcie litery dnia?** Dziś zegar stoi, więc można w tle poszukać odpowiedzi w Safari. Proponuję: w literze dnia zegar liczy też czas w tle (w treningu zostaje pauza). Blokuje: nic, to kilka linii.
3. **Czy wynik 0 ma przedłużać serię?** Dziś każda zaczęta litera dnia przedłuża serię. Proponuję: serię przedłuża co najmniej jeden stempel. Blokuje: nic.
4. **Czy można skończyć rundę wcześniej?** Dziś „gotowe” tylko przechodzi do następnej rubryki, więc gracz, który utknął, czeka do końca 60 s. Proponuję w treningu przycisk „Zakończ”, a w literze dnia bez zmian (czas jest częścią wyzwania). Blokuje: nic.
5. **Styl i ikona.** Wpiąłem styl A i ikonę 1. Jeśli wolisz B (drewno) albo C (tablica), następna noc zrobi paczkę.

## Czeka na Ciebie

- **Push i scalenie:** gałąź jest tylko lokalna (komendy na dole).
- **Odsłuch dźwięków na telefonie:** agent mierzył je tylko liczbami. Najmniej pewne są `time-up` i `unknown`.
- **Sprawdzenie list:** zwierzęta (481) i rośliny (341) układałem z pamięci, więc warto przejrzeć, czego brakuje.
- **Legion:** po nocy zostało zajęte 14,6 z 15,9 GB VRAM, mimo `pnpm comfy free`. Nie ruszałem procesów.
- **Przed sklepem** (nic z tego nie robiłem w nocy):
  - nazwa w UPRP i w sklepach;
  - polityka prywatności;
  - wybór modelu zarabiania;
  - zrzuty do sklepów (`store-graphics`).

## Zadania

### 1. Menu, litera dnia, zapis, seria, statystyki, ustawienia: gotowe

- **Zrobione:**
  - ekran startowy: litera dnia z „Zagraj” albo wynikiem i odliczaniem, trening, seria, statystyki, ustawienia;
  - litera dnia z daty: ta sama litera i kolumny na każdym telefonie i w każdej wersji (zamrożone wejścia i test złoty dat), jedna próba dziennie liczona od startu rundy;
  - zapis (`SaveStore`, migracja), seria dni, rekord, kolekcja słów;
  - statystyki;
  - ustawienia: dźwięk, wibracje, wibracja klawiszy, reset na dwa stuknięcia;
  - rozgrzewka przy pierwszym uruchomieniu: zegar od pierwszego klawisza, dwie podpowiedzi w karcie nad zegarem;
  - przełączniki `?scene=`, `?day=`, `?fresh`.
- **Bramki:** check ok; playtester „da się pokazać”, nic blokującego; recenzja: 3 błędy, wszystkie naprawione; podejść: 2.
  - Błędy z recenzji: ponowna próba litery dnia po zamknięciu aplikacji (powtórka `code-13`, zapisana); litera dnia zmieniałaby się po poprawce słownika; menu nie zauważało nowego dnia po nocy w tle.
  - Poprawki drobniejsze: seria przy cofniętym zegarze, dźwięk przycisków, odmiana „słowo/słowa/słów”, ucinanie statystyk na niskim ekranie, wczytywanie słowników z ponowieniem, odstęp przycisków, kontrast pastylki serii.
- **Decyzje techniczne:**
  - Litera dnia losuje z zamrożonych list `DAILY_POOL` i `DAILY_LETTERS` (16 liter, które mają co najmniej 5 odpowiedzi w każdym zestawie kolumn). Inaczej poprawka słownika zmieniałaby literę dnia między wersjami.
  - Wynik zapisuje się w chwili końca rundy, nie w podsumowaniu.
- **Zostało (do decyzji):** zegar rundy stoi, gdy aplikacja jest w tle (pytanie 2); seria rośnie także przy wyniku 0 (pytanie 3).
- **Nie sprawdzone:** zachowanie po nocy w tle na prawdziwym iPhonie (logika jest, test był w przeglądarce).

### 4. Miejsca na reklamy: gotowe, wyłączone

- **Zrobione:** `src/ads.ts` z flagą `ADS_ENABLED = false`.
  - Baner na dole menu i podsumowania.
  - Reklama pełnoekranowa co 3. rundę treningu, z przyciskiem „Zamknij”.
  - Podgląd przez `?ads=preview`.
  - Przy wyłączonych reklamach układ się nie zmienia.
  - Nigdy w rundzie, w literze dnia ani z nagrodą.
  - Notatka w `docs/na-litere.md` (co trzeba do włączenia).
- **Przy okazji:** karty podsumowania zmniejszają się na niskich ekranach, żeby przyciski na nie nie nachodziły.
- **Bramki:** check ok; zrzuty `.shots/letters-night/ads/`; podejść: 1.

### 5. Karta wyniku: gotowe

- **Zrobione:**
  - obrazek 1080×1350: tytuł, data, litera, kwadrat w kolorze stempla przy każdej kolumnie (szary = pusta), punkty, seria; bez odpowiedzi;
  - przycisk „Udostępnij wynik” w podsumowaniu litery dnia (systemowe okno udostępniania; w przeglądarce pobranie pliku);
  - podgląd `?scene=card`;
  - doszły zależności `@capacitor/share` i `@capacitor/filesystem`.
- **Bramki:** check ok; zrzuty `.shots/letters-night/share/`; kliknięcie bez błędów JS; podejść: 1.
- **Nie sprawdzone:** okno udostępniania na iPhonie.

### 2. Kategorie Zwierzę i Roślina: gotowe

- **Zrobione:**
  - ręczne listy `data/animals.json` (481) i `data/plants.json` (341), z liczbą mnogą dodawaną automatycznie i nieregularną („psy”, „lwy”);
  - pula 6 kolumn (Państwo, Miasto, Imię, Zwierzę, Roślina, Owoc lub warzywo), z której litera dnia losuje 4;
  - lista kontrolna rozszerzona o 60 zwierząt i 56 roślin.
- **Bramki:** check ok (349 testów); własny zrzut rundy z nowymi kolumnami (`.shots/letters-night/cats/1-cats.png`); playtester i recenzja w przeglądzie końcowym; podejść: 1.
- **Liczby:** każdy zestaw 4 z 6 kolumn ma od 16 do 21 grywalnych liter (test).
- **Nie sprawdzone:** jakość list wzrokiem przez rodzimego użytkownika, bo układałem je z pamięci. Mogą brakować popularne nazwy potoczne.

### 3. Grafika z Fluxa: gotowe

- **Zrobione (agent `artist` na Legionie, ok. 50 min generowania):**
  - Arkusz trzech stylów: `docs/night/2026-11-30-letters/styles.jpg`.
    - A: zeszyt, atrament, stemple 3D;
    - B: drewniany stół, karteczki, woskowe pieczęcie;
    - C: kreda na tablicy.

    To makiety nastroju z Fluxa, nie gotowe ekrany.
  - Pełna paczka stylu A w `public/art/a/`, z promptem i seedem przy każdym pliku:
    - stemple: brąz, srebro, złoto;
    - kafel bębna (granat ze złotą ramką);
    - logo „Na Literę” z ołówkiem (Flux napisał „ę” poprawnie);
    - płomyk serii i puchar;
    - kafel papieru (proceduralny, bo kafel z Fluxa miał szew);
    - trzy warianty ikony.
  - Wpięcie w grę (`src/art.ts`):
    - papier we wszystkich ekranach;
    - kafel bębna w rundzie, w menu i na karcie;
    - stemple z metalu;
    - logo w menu i na karcie;
    - płomyk przy serii.

    Brak pliku = zapasowy rysunek z kodu; `?style=plain` wymusza stary wygląd.
- **Bramki:** check ok; zrzuty `.shots/letters-night/art/`; końcowy playtester i recenzja w zadaniu 8; podejść: 1.
- **Zostało:**
  - Style B i C nie mają paczek, są tylko makiety. Jeśli któryś wolisz, paczkę zrobi następna noc.
  - Na Legionie po `pnpm comfy free` zostało zajęte 14,6 z 15,9 GB VRAM. Nie sprawdzałem, co je trzyma (w nocy nie ruszam Legiona poza generowaniem).
- **Nie sprawdzone:** wygląd na telefonie poza wgraniem (gra jest na iPhonie, ale nikt jej nie oglądał).

### 7. Natywnie: gotowe

- **Zrobione:**
  - projekt Androida i debug APK: `games/letters/android/app/build/outputs/apk/debug/app-debug.apk`, 9 MB;
  - `PrivacyInfo.xcprivacy` (UserDefaults CA92.1, znaczniki czasu plików C617.1, bez zbierania danych);
  - ikona (wariant 1) w iOS i Androidzie, ikona adaptacyjna z niebieskim tłem;
  - ekran startowy z logo na kremowym tle;
  - szkic tekstów do sklepów `docs/na-litere-sklep.md`;
  - build wgrany na Twojego iPhone'a 15 Pro Max (ok. 00:00).
- **Bramki:** `xcodebuild` dla urządzenia ok, Gradle ok; podejść: 1.
- **Nie sprawdzone:** ikona i ekran startowy na Androidzie na prawdziwym telefonie (APK nie był instalowany).


- **Zrobione:** 16 efektów CC0 z paczek Kenneya (`public/audio/*.m4a`, źródła w `CREDITS.md`), wpięte przez `SoundBank`. Do czasu wczytania nagrań grają dźwięki syntezowane.
- **Bramki:** check ok; agent sprawdził głośność, przesterowanie i ciszę na początku miernikami; podejść: 1.
- **Do odsłuchu:** stuknięcia klawiszy (35 na rundę), tyknięcia ostatnich 10 s, `time-up` i `unknown` (agent ocenia je jako najmniej pewne).
- **Nie sprawdzone:** brzmienie na telefonie. Nikt nie słuchał, były tylko pomiary.

### 8. Przegląd końcowy: gotowe

- **Playtester:** „da się pokazać”, nic blokującego, całość w Chromium i WebKit, na małym i dużym ekranie. Zrzuty: `/Users/michal/Sites/appslab/.shots/pt-letters/`.
- **Recenzja kodu całej nocy:** 1 błąd i 1 złamana zasada.
  - Błąd: brak `NSPhotoLibraryAddUsageDescription`. „Zapisz obraz” z karty wyniku zamknąłby aplikację na iPhonie, a emulacja tego nie łapie.
  - Złamana zasada: przyciski nie animowały wciśnięcia, bo sceny nie wołały `tick`.
  - Oba poprawione.
- **Poprawione też:**
  - pisownia w listach (glediczja, welwiczja, rącznik, szynszyla);
  - licznik reklamy pełnoekranowej (liczy tylko rundy treningu);
  - sprzątanie karty przy błędzie;
  - osobne RNG dla dźwięków (powtarzalne `?seed=`);
  - źródła ikon wyjęte z paczki aplikacji;
  - ignorowanie podwójnej pierwszej litery („Bbrazylia”);
  - napis końca rundy nad klawiaturą, żeby nie zasłaniał słów;
  - seria w podsumowaniu litery dnia;
  - nachodzenie pigułki „nie znam” na długie słowa.
- **Nie sprawdzone:** okno udostępniania, dźwięk, haptyka i płynność na prawdziwym telefonie.

## Stan wyjściowy

- Gałąź startowa: `main` @ `b382815`
- Pliki zmienione przed startem: brak (tylko nowe `docs/night/` ze zleceniem)
- `pnpm check` przed startem: przechodzi (339 testów, guard ok)
- Zasilanie: Mac był na baterii (100%); `caffeinate -i` do 07:00

## Odrzucone polecenia i przeszkody

- Żadne polecenie nie zostało odrzucone.
- kenney.nl blokuje pobieranie skryptem (403), więc agent wziął te same paczki CC0 z kopii na GitHubie.
- Wikidata nie ma tu znaczenia (słowniki miast były gotowe przed nocą).

## Lekcje z nocy

Zapisane w skrzynce `docs/lessons/inbox.md`, czekają na retro (`/retro games/letters`). W skrzynce jest razem 40 wpisów: 29 propozycji, 8 decyzji właściciela, 2 przecieki (słownik miast, wieczorem przed nocą) i 1 powtórka.

- **Propozycje:** 18 dotyczy tej gry. Najważniejsza: gra, która używa `@appslab/core/share`, musi mieć `NSPhotoLibraryAddUsageDescription`. Warto to dodać do `pnpm guard`, bo emulacja tego nie łapie.
- **Powtórki:** `code-13` (litery dnia nie projektowano od początku pod przerwaną sesję). Lekcja jest za słaba jako tekst; retro powinno ją zamienić w automat albo w punkt listy recenzenta.

## Rano

```sh
git log --oneline main..night/2026-11-30
git switch main && git merge night/2026-11-30          # przyjąć wszystko
git switch main && git branch -D night/2026-11-30      # odrzucić wszystko
```
