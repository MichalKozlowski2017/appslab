# Lekcje: grafika

## Wybór stylu

- `art-01` **Styl wybiera się na próbkach, nie na opisie.** Spiżarnia: pięć stylów (gwasz, wektor, plastelina, akwarela, kreskówka 3D) wygenerowanych przez noc, wszystkie podpięte do gry z przełącznikiem `?style=`. Właściciel wybierał, grając. Arkusze porównawcze obok siebie, ten sam obiekt w każdym stylu.
- `art-02` **Dopisek stylu trzymaj w jednym miejscu** i doklejaj do każdego promptu (Brama: `docs/ostatnia-brama.md`, Bystrzakowo: `gen-art.ts`). Katalog z promptami i seedami pozwala przegenerować całość po zmianie stylu.
- `art-03` **Czytelność przed urodą.** Na ciemnej mapie wygrał wektor z grubym konturem. Plastelina jest ładna, ale Flux dorabia w niej szczegóły (nóżki kubka) i sylwetki są mniej czytelne.

## Generowanie

- `art-04` **Dużo wariantów, wybór pomiarem.** Proste sceny do kolorowania: 47 i 48 wariantów, z których po pomiarze pól i obejrzeniu zostało kilkanaście. Jeśli grafika ma spełniać warunek techniczny (rozmiar pól, sylwetka, kadr), napisz skrypt, który go mierzy, zamiast oceniać na oko.
- `art-05` **Postaci:** `flux2-sprite` z dopiskiem „single full body character, three-quarter front view, standing idle pose, centered, plain light gray background, no text”.
- `art-06` **Perspektywa tła:** tła mapy do Bramy wyszły w perspektywie zamiast w widoku z góry. Widok kamery podawaj w prompcie wprost i sprawdzaj na pierwszej próbce, zanim puścisz paczkę. Koloru podanego kodem w prompcie Flux nie trzyma (`#58b0a5` wyszedł neonowy): popraw go po generacji (Kotek, 2026-12-03).
- `art-07` **Napisy na opakowaniach:** Flux dopisuje tekst na produktach. W Spiżarni wymagało to osobnej rundy poprawek. Dopisuj „no text, no labels” i sprawdzaj każdy wynik.
- `art-08` **Bezszwowe powierzchnie** (ściany i półki Gluta): sprawdzaj łączenie na powtórzonym kaflu, nie na pojedynczym obrazku.
- `art-09` **Warianty tej samej postaci:** rączka pokazująca gesty w Bystrzakowie miała dwa ujęcia; wygrało od grzbietu dłoni. Przy elementach interfejsu pokazuj warianty w kontekście ekranu.
- `art-10` **Obiekt musi działać w każdej zabawie, do której trafia.** Obiekty o mało charakterystycznej sylwetce nie nadają się do zagadki z cieniami. Oznaczaj to w katalogu.

- `art-20` **Napisy we Fluxie:** logo z polskimi znakami („Na Literę”) wyszło poprawnie w 6 z 6 prób; warto spróbować napisu we Fluxie przed czcionką. Ikony „full bleed” Flux często rysuje jako zaokrąglony kwadrat na białym tle: generuj 6+ wariantów i wybieraj pełne tło (Na Literę, 2026-11-30).
- `art-21` **Kafel papieru w kratkę** z Fluxa ma bladą kratkę i widoczny szew: bezszwowy kafel rób proceduralnie (ImageMagick, okresowa siatka) (Na Literę, 2026-11-30).
- `art-22` **Styl rysunkowy z kodu** (`games/letters/src/sketch.ts`): falujące kontury z deterministycznym szumem, wypełnienie przesunięte względem konturu, owale wokół słów. Tani, spójny w każdej scenie i bez Fluxa; właściciel wybrał go zamiast błyszczących elementów 3D w grze słownej dla dorosłych (2026-12-01).
- `art-23` **Font z polskimi znakami wybieraj na zrzutach gry**, nie na arkuszu liter: Kalam odpadł, bo na klawiaturze „ą” wyglądało jak „q”, a „ł” jak „t”. Zostaje jeden plik w `public/fonts` (licencja OFL, wpis w `CREDITS.md`), reszta wypada z paczki (Na Literę, 2026-12-01).

- `art-24` **Ikona z literą:** Flux 2 narysował „A” na żółtym kaflu poprawnie w 21 z 21 prób, więc litery nie trzeba dokładać fontem; „otwarty zeszyt” wychodzi z cieniem 3D i odpada. Warstwę pierwszego planu ikony adaptacyjnej wycina flood fill z rogów (`magick -fuzz 14%`), tło kratki rób proceduralnie (Na Literę, 2026-12-01).
- `art-25` **`flux2-sprite` (BiRefNet) wycina biały papier** z kartek i kalendarzy: wnętrze dostaje dziurę. Po generacji flood fill alfy od rogu, resztę wypełnij kolorem papieru; sprite z papierem oglądaj na czerwonym tle (Na Literę, 2026-12-01).
- `art-26` **„No letters” nie działa na kaflach i stemplach:** Flux dopisuje litery i pseudonapisy; wybieraj warianty z jedną czytelną literą albo opisuj pusty kafel. Tła sklepowe trwają 3–5 min na obraz, paczka 6 około 25 min (Na Literę, 2026-12-01).

## Modele 3D

- `art-27` **Meble i rekwizyty: skrypt w Blenderze na Legionie** (`games/kitten/tools/home/`), nie modele z obrazka. Wychodzą spójne z paletą, lekkie i dają się poprawić jedną liczbą; proste meble z TRELLIS.2 były ciemne albo podarte. Z obrazka powstała tylko postać, po wycięciu wewnętrznej skorupy (`games/kitten/tools/rig.py`: z 30 tys. do 8,6 tys. trójkątów) (Kotek, 2026-12-03).
- `art-28` **Model oceniaj w three.js ze światłem gry**, nie na renderze z Blendera. Szkło to odwrócona kula z materiałem jednostronnym. Świecąca część ma punkt obrotu w miejscu lampy, bo gra stawia tam światło (Kotek, 2026-12-04).
- `art-29` **Oczy rysowane w shaderze futra** (`games/kitten/src/kitten/face.ts`) dają mruganie, spojrzenie i uśmiechnięte powieki bez dodatkowej geometrii; najpierw zamaluj oczy z tekstury (Kotek, 2026-12-03).

## Pliki

- `art-30` **Skrypty paczek trzymaj we własnym podkatalogu** z unikalną nazwą: drugi agent nadpisał wspólny `gen.sh` i paczka się urwała (Kotek, 2026-12-03).
- `art-11` Nie usuwaj obecnych grafik, dopóki nowe nie zostały wybrane.
- `art-12` Wszystkie style naraz w `public/` to megabajty (Spiżarnia: około 7,6 MB). Po wyborze stylu usuń pozostałe.
- `art-13` Nadpisania wyboru wariantów trzymaj w pliku tekstowym (`art-picks.txt`, `scripts/assets.sh`), żeby wybór dało się odtworzyć.
- `art-14` Na telefonie duże tekstury z canvasa bywały przezroczyste: tekstury przez `pixelsToTexture` albo `svgTexture`.

## Sklepy

- `art-15` Grafika główna Google Play (1024×500) jest pokazywana w 16:9: treść w x od 100 do 924. Pierwsza wersja traciła pierwszą literę nazwy.
- `art-16` Nagłówek App Store (5244×2950): iPhone pokazuje mniej więcej x 31–69%, y 5–62%. Pierwsza wersja pokazywała same głowy postaci.
- `art-17` Sprawdzony sposób: własne pozy postaci z gry nałożone na tło z Fluxa (`games/bystrzakowo/scripts/store-header.py`), potem symulacja kadrów i pokaz właścicielowi przed wgraniem.
- `art-18` Karty sklepowe pisz dla kupującego (w grze dla dzieci: dla rodzica, hasła o korzyściach), w każdym języku osobno. Skrypty: `tools/store/`.
- `art-19` Zrzuty muszą zgadzać się z grą: liczby w podpisach (ile zabaw, ile historyjek) były raz nieaktualne.
