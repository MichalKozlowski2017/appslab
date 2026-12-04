# Źródła

- **Model kotka**: obraz z Flux 2, model z TRELLIS.2 (kod i wagi na licencji MIT), szkielet i porządki w Blenderze. Prompty i seedy leżą w `assets-raw/kitten/` (poza repo). Przed wydaniem do sklepu sprawdzić licencje modeli pomocniczych użytych przy generowaniu (DINOv3, BiRefNet).
- **Widok za oknem** (`public/art/garden.webp`): Flux 2, opis w `garden.json`.
- **Dźwięki**: liczone w kodzie (`src/voice.ts`), bez nagrań.
- **Meble i pokój**: bryły z kodu (`src/furniture.ts`, `src/room.ts`).
- **three.js**: MIT.
- **Meble, rzeczy do opieki i zabawki** (`public/models/home/`): modelowane w Blenderze skryptami z `tools/home/`, bez cudzych modeli. Szkice z Flux 2 służyły tylko za wzór.
- **Ikony i miniatury do sklepiku** (`public/art/icons/`): rendery tych samych modeli.
- **Pory dnia i roku za oknem** (`public/art/garden-*.webp`, `snow-*.webp`, `spring*.webp`, `autumn*.webp`, widoki z balkonu `balcony-*.webp`): Flux 2 z `garden` jako wzorem, opisy w plikach `.json`.
- **Muzyka w tle** (`public/sound/music-day.m4a`, `music-evening.m4a`): wygenerowana modelem ACE-Step 1.5 (licencja MIT, instrumentalna) na Legionie; prompty i seedy w plikach `.json` obok, surowe warianty w `assets-raw/kitten/music/`. Pętle i normalizacja w ffmpeg.
- **Ikona aplikacji i obraz powitalny** (`public/art/welcome*.webp`, po jednym na futerko): Flux 2 z obrazem referencyjnym (render kotka z gry), opisy w plikach `.json` obok; surowe warianty ikony w `assets-raw/kitten/icon/` (poza repo). Ekran startowy (łapka): rysowany z kodu.
- **Portrety futerek** (`public/art/coats/`): zrzuty kotka z gry.
