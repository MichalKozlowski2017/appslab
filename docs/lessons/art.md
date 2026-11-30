# Lekcje: grafika

## Wybór stylu

- **Styl wybiera się na próbkach, nie na opisie.** Spiżarnia: pięć stylów (gwasz, wektor, plastelina, akwarela, kreskówka 3D) wygenerowanych przez noc, wszystkie podpięte do gry z przełącznikiem `?style=`. Właściciel wybierał, grając. Arkusze porównawcze obok siebie, ten sam obiekt w każdym stylu.
- **Dopisek stylu trzymaj w jednym miejscu** i doklejaj do każdego promptu (Brama: `docs/ostatnia-brama.md`, Bystrzakowo: `gen-art.ts`). Katalog z promptami i seedami pozwala przegenerować całość po zmianie stylu.
- **Czytelność przed urodą.** Na ciemnej mapie wygrał wektor z grubym konturem. Plastelina jest ładna, ale Flux dorabia w niej szczegóły (nóżki kubka) i sylwetki są mniej czytelne.

## Generowanie

- **Dużo wariantów, wybór pomiarem.** Proste sceny do kolorowania: 47 i 48 wariantów, z których po pomiarze pól i obejrzeniu zostało kilkanaście. Jeśli grafika ma spełniać warunek techniczny (rozmiar pól, sylwetka, kadr), napisz skrypt, który go mierzy, zamiast oceniać na oko.
- **Postaci:** `flux2-sprite` z dopiskiem „single full body character, three-quarter front view, standing idle pose, centered, plain light gray background, no text”.
- **Perspektywa tła:** tła mapy do Bramy wyszły w perspektywie zamiast w widoku z góry. Widok kamery podawaj w prompcie wprost i sprawdzaj na pierwszej próbce, zanim puścisz paczkę.
- **Napisy na opakowaniach:** Flux dopisuje tekst na produktach. W Spiżarni wymagało to osobnej rundy poprawek. Dopisuj „no text, no labels” i sprawdzaj każdy wynik.
- **Bezszwowe powierzchnie** (ściany i półki Gluta): sprawdzaj łączenie na powtórzonym kaflu, nie na pojedynczym obrazku.
- **Warianty tej samej postaci:** rączka pokazująca gesty w Bystrzakowie miała dwa ujęcia; wygrało od grzbietu dłoni. Przy elementach interfejsu pokazuj warianty w kontekście ekranu.
- **Obiekt musi działać w każdej zabawie, do której trafia.** Obiekty o mało charakterystycznej sylwetce nie nadają się do zagadki z cieniami. Oznaczaj to w katalogu.

## Pliki

- Nie usuwaj obecnych grafik, dopóki nowe nie zostały wybrane.
- Wszystkie style naraz w `public/` to megabajty (Spiżarnia: około 7,6 MB). Po wyborze stylu usuń pozostałe.
- Nadpisania wyboru wariantów trzymaj w pliku tekstowym (`art-picks.txt`, `scripts/assets.sh`), żeby wybór dało się odtworzyć.
- Na telefonie duże tekstury z canvasa bywały przezroczyste: tekstury przez `pixelsToTexture` albo `svgTexture`.

## Sklepy

- Grafika główna Google Play (1024×500) jest pokazywana w 16:9: treść w x od 100 do 924. Pierwsza wersja traciła pierwszą literę nazwy.
- Nagłówek App Store (5244×2950): iPhone pokazuje mniej więcej x 31–69%, y 5–62%. Pierwsza wersja pokazywała same głowy postaci.
- Sprawdzony sposób: własne pozy postaci z gry nałożone na tło z Fluxa (`games/bystrzakowo/scripts/store-header.py`), potem symulacja kadrów i pokaz właścicielowi przed wgraniem.
- Karty sklepowe pisz dla kupującego (w grze dla dzieci: dla rodzica, hasła o korzyściach), w każdym języku osobno. Skrypty: `tools/store/`.
- Zrzuty muszą zgadzać się z grą: liczby w podpisach (ile zabaw, ile historyjek) były raz nieaktualne.
