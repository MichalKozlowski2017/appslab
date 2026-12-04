# Lekcje: testowanie

## Narzędzia poza `pnpm shot`

- `playtest-01` **Sesja sterowana:** `node tools/playtest/drive.ts games/<slug> --port 7777 --query "..."`. Gra działa w tle i przyjmuje polecenia HTTP (`/shot`, `/tap`, `/drag`, `/wait`, `/eval`) we współrzędnych zrzutu. Nadaje się do grania krok po kroku z decyzją po każdym zrzucie, czego stała lista kroków w `shot` nie umożliwia.
- `playtest-02` **Test „małpki”:** `games/bystrzakowo/scripts/monkey.ts`: losowe stuknięcia i przeciągnięcia, wyłapuje błędy JS i zawieszenia. Wzór do skopiowania w nowej grze.
- `playtest-03` **Granie w roli odbiorcy.** W Bystrzakowie tester grał jak czterolatek: nie czyta, stuka w to, co kolorowe, przerywa gest w połowie. Znalazł rzeczy, których test scenariuszowy nie znajdzie. Graj jak docelowy gracz, nie jak autor.
- `playtest-04` **Tryb wycieczki** (`?tour` w Bystrzakowie) i **tryb bota** (`?bot` w Glucie): gra sama przechodzi ekrany. Warto dodać taki tryb w każdej grze, bo służy też do zrzutów sklepowych i nagrań.

## Błędy, które już wystąpiły

- `playtest-05` **Przerwany dotyk blokował przeciąganie** (`pointercancel`; naprawione w kit2d). Sprawdzaj gesty przerwane w połowie i wyjeżdżające poza ekran.
- `playtest-06` **Zagadki rozwiązywalne bez myślenia:** sylaby dało się ułożyć bez czytania, historyjki obrazkowe były niejednoznaczne. Pytaj, czy da się wygrać, stukając na ślepo.
- `playtest-07` **Za słaba bramka rodzica:** dziecko przechodziło ją przypadkiem. Potem okazała się za trudna dla dorosłego i bez informacji o blokadzie. Sprawdzaj oba kierunki.
- `playtest-08` **Elementy pod wycięciem ekranu:** licznik metrów w Glucie. iOS podaje bezpieczny obszar z opóźnieniem, więc pierwszy zrzut może kłamać.
- `playtest-09` **Baner i paski systemowe zasłaniały przyciski** (Glut).
- `playtest-10` **Gesty systemowe iOS** przy krawędziach (Reachability, przesunięcie od dołu) przerywały grę. Gesty gry zaczynające się przy krawędzi ekranu są podejrzane.
- `playtest-11` **Pola za małe dla palca:** w kolorowance części mniejsze od opuszki nie dawały się pokolorować. Dla małych dzieci pola powinny mieć co najmniej 2 × 2 cm.
- `playtest-12` **Tablet:** iPadOS dawał czarne pasy przy zablokowanej orientacji; panel zaprojektowany na telefon był na tablecie za duży. Jeśli gra wspiera tablety, testuj osobny rozmiar.
- `playtest-13` **Czcionka:** w Baloo 2 litera „ł” wyglądała jak „t”, w Shantell Sans na przyciskach też (Abecadło, Szkoła; Na Literę 2026-12-01). W grach z nauką liter oglądaj każdy znak z osobna. Powtórki w Na Literę (Kalam: ą jak q, ł jak t na klawiszach): punkt 7 w definicji `playtester`, a klawisze mają font systemowy (`KEY_FONT` w `games/letters/src/keyboard.ts`), nie font odręczny.
- `playtest-14` **Zapis przetrwał ponowną instalację:** stan z poprzedniej wersji (np. zakończona próba) zostaje na telefonie. Testuj także start ze starym zapisem, nie tylko czysty.

- `playtest-15` **Zmienne napisy w najdłuższym wariancie.** Napis serii w menu Na Literę wyszedł poza ekran na telefonie właściciela, bo playtester i sesja główna oglądali menu tylko w stanie świeżym („Zagraj literę dnia…”), a nie „Jutro stempel w literze dnia zacznie serię”. Po zmianie fontu albo tekstów: każda scena w stanach zapisu (świeży, zagrany dziś bez stempla, seria, przerwana runda). Zapis wstrzykuj krokiem `eval:localStorage['<klucz>']=decodeURIComponent('<json>');location.reload()` (2026-12-01); bez przeładowania postęp trzymany w pamięci nadpisuje wstrzyknięty zapis (oferta po trzeciej reklamie, 2026-12-02).
- `playtest-16` **`pnpm shot` w grze z klawiaturą ekranową:** współrzędne są w jednostkach gry, ale wysokość widoku zależy od `--size`, więc klawisze z innego rozmiaru trafiają obok. Kroki dzielą się po przecinkach (JSON w `eval` koduj przez `encodeURIComponent`). `tap` kończy się przed zrzutem, stan wciśnięcia pokazuje `hold` + `release`. Każde uruchomienie czyści `.shots/<slug>`, równoległe przebiegi dostają `--out`. `drive.ts` przyjmuje piksele zrzutu, nie jednostki. Szybciej niż stukanie w klawisze: `eval` na scenie (`__ff.game.scenes.current.handle(s.round.type('a'))`), a scenę otworzysz wprost przez `eval:import('/src/scenes/round.ts').then(m=>__ff.game.scenes.go(new m.RoundScene({kind:'ranked'})))`. Stempel z pauzy potrzebuje `wait:700` po słowie; `eval` z przecinkami rozdzielaj od innych kroków nową linią (Na Literę, 2026-12-01). W pętli zsh zmienna z kilkoma słowami (`SZ='--size 768x1024@2'`) nie rozbija się na argumenty i „zrzut iPada” był zrzutem telefonu: rozmiar pisz jawnie i sprawdzaj linię `widok:` w wyniku (2026-12-02).

- `playtest-17` **Zrzut końca rundy: każdy licznik w stanie końcowym.** Zegar Na Literę stał po końcu na „1” zamiast „0”, a było to widać na zrzutach playtestera i sesji głównej: oceniano wynik i przyciski, nie zegar (przeciek, 2026-12-01). Punkt 8 w definicji `playtester`.
- `playtest-18` **Układ, który rośnie z grą** (lista słów, nowa sekcja statystyk, karta menu z przyciskiem w kilku stanach), oglądaj na najmniejszym ekranie z liczbą elementów dobrego gracza i w każdym stanie przycisku. W Na Literę słowa wchodziły pod klawiaturę, sekcja statystyk wypadła poza ekran bez przewijania, a linię pod przyciskiem zasłaniał przycisk; świeży zapis tego nie pokazywał (2026-12-01). Punkt 9 w definicji `playtester`.

- `playtest-19` **iPad przy każdej zmianie układu.** Gra z `TARGETED_DEVICE_FAMILY` 1,2 ma widok 720×960 na iPadzie w pionie i 720×540 w poziomie: w Na Literę jednej nocy ucięło menu, dziennik, kartę zasad i arkusz nad klawiaturą, a każdy ekran sprawdzany tylko na telefonach był „w porządku”. Zrzut `--size 768x1024@2` dla każdego zmienionego ekranu i nakładki, także z `?banner=60` (2026-12-01).
- `playtest-20` **Chwilowe notki** (kolumna specjalna, zadanie dnia, awans) łap zrzutem 1–3 s po starcie i po końcu rundy, razem z klawiaturą: zasłaniały aktywny wiersz, górny rząd klawiszy albo tytuł wyniku (Na Literę, 2026-12-01).
- `playtest-21` **`pnpm shot` w Na Literę:** akcja klawiatury to `{kind:'char',ch}`; zegar przeglądarki bez ekranu biegnie wolniej niż ścienny (długie `wait` nie dają końca rundy, użyj `&time=N`); bęben ignoruje klawisze ok. 3 s; stan zapisu wpływający na scenę (klasa Szkoły) wstrzykuj przed jej zbudowaniem (`tools/store/letters-shots.sh`). Nowe linie w `--steps` działają teraz także przez `pnpm` (2026-12-01).
- `playtest-22` **Dekoracja dostaje tylko nadmiar miejsca:** ilustracja w menu Na Literę zjadała odstępy, a ikona na przycisku zasłaniała najdłuższą etykietę („3. rok studiów”). Zrzut z najdłuższym tekstem z danych przy 1280, 1390 i 1560 wysokości (2026-12-01). Także napisy wypełniane później (komunikat po zakupie, dymek rywala): najdłuższą wartość wstrzyknij przez `eval` (`code-43`).

- `playtest-23` **Rozmiar widoku w `pnpm shot`:** domyślny viewport Playwrighta (393×659) dawał widok 763×1280 zamiast 720×1561 jak w aplikacji i ukrywał napis nad banerem. Od retro 2026-12-03 `pnpm shot` bez `--size` bierze cały ekran urządzenia; `drive.ts` nadal wymaga jawnego `--size` (Na Literę, 2026-12-02).
- `playtest-24` **Nakładka: oceniaj też to, co spod niej prześwituje.** Przyciski dziennika pod przyciemnieniem 55% stały dokładnie pod przyciskami świadectwa; zrzuty nakładek były, ale nikt nie ocenił tła. Zgłosił właściciel z iPhone'a (przeciek, 2026-12-02, `code-42`).
- `playtest-25` **Baner w trakcie animacji.** Udawany baner pojawiał się od razu, prawdziwy w trakcie animacji, więc nierówne karty wyniku wyszły tylko na telefonie (przeciek, 2026-12-02, `code-33`). Od retro 2026-12-03 `?banner=60` pokazuje się po 0,9 s (`&bannerDelay=0`: od razu): scenę z banerem łap zrzutem tuż po starcie i po 1,5 s (punkt 11 w definicji `playtester`).
- `playtest-26` **Gra 3D: obejrzyj każde miejsce po kolei, nie wybrane zrzuty.** Kotek drapał drapak, stojąc w środku stolika, i przebijał głową tunel, a dwóch testerów tego nie zgłosiło (przeciek, 2026-12-04). Arkusz wszystkich miejsc robi `games/kitten/scripts/places.ts` (skill `playtest`).
- `playtest-27` **Stan przestawiony przez `eval` ukrywa czekanie.** Komunikat końca wizyty działał w każdym teście z `eval`, a prawdziwy gracz czekałby na niego 4 minuty. Pierwszą wizytę zagraj od początku do końca bez `eval`. W każdej nowej minigrze poczekaj też kilka sekund bez dotykania i sprawdź, dokąd celuje podpowiedź (Kotek, 2026-12-04).

## Czego emulacja nie pokazała

Wyszło dopiero na prawdziwym iPhonie: przezroczyste tekstury z dużego canvasa, cisza po uśpieniu telefonu, brak dźwięku w trybie cichym, pliki audio odrzucane przy schemacie `capacitor://`, spadki płynności. Gdy raport dotyczy dźwięku, wydajności albo tekstur, zaznacz, że potrzebny jest test na urządzeniu.

## Kalibracja

Właściciel gra lepiej niż przeciętny gracz i ocenia trudność z tej pozycji. Oceniając pierwsze minuty, przyjmij gracza, który widzi grę pierwszy raz i reaguje wolno.
