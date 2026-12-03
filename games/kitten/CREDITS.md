# Źródła

- **Model kotka**: obraz z Flux 2, model z TRELLIS.2 (kod i wagi na licencji MIT), szkielet i porządki w Blenderze. Prompty i seedy leżą w `assets-raw/kitten/` (poza repo). Przed wydaniem do sklepu sprawdzić licencje modeli pomocniczych użytych przy generowaniu (DINOv3, BiRefNet).
- **Widok za oknem** (`public/art/garden.webp`): Flux 2, opis w `garden.json`.
- **Dźwięki**: liczone w kodzie (`src/voice.ts`), bez nagrań.
- **Meble i pokój**: bryły z kodu (`src/furniture.ts`, `src/room.ts`).
- **three.js**: MIT.
- **Meble, rzeczy do opieki i zabawki** (`public/models/home/`): modelowane w Blenderze skryptami z `tools/home/`, bez cudzych modeli. Szkice z Flux 2 służyły tylko za wzór.
- **Ikony i miniatury do sklepiku** (`public/art/icons/`): rendery tych samych modeli.
- **Noc, deszcz, zachód słońca i śnieg za oknem** (`public/art/garden-*.webp`): Flux 2 z `garden` jako wzorem, opisy w plikach `.json`.
