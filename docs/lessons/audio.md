# Lekcje: dźwięk i lektor

Szczegóły narzędzi: skill `tts` oraz `docs/bystrzakowo.md` (sekcje „Lektor z ElevenLabs”, „Sprawdzanie nagrań lektora”, „Testy”).

## Lektor

- `audio-01` **Ton:** spokojny i naturalny, jak przedszkolanka albo narrator bajek. Głosy „radosne” brzmiały mechanicznie i krzyczały; właściciel je odrzucił.
- `audio-02` **Interpunkcja steruje głosem.** Pojedyncze słowo z wykrzyknikiem („Owal!”) model czyta jak okrzyk albo z dziwnym akcentem. Z kropką brzmi dobrze. Kwestie kończ kropką, pytania pytajnikiem, wykrzyknik tylko w pochwałach i rzadko.
- `audio-03` **Przy nowym głosie albo języku** daj właścicielowi do porównania 3–4 spokojne głosy na tych samych kwestiach.
- `audio-04` **Rodzimy głos dla każdego języka.** Polskie próbki czytające po niemiecku miały polski akcent, co rodzima użytkowniczka od razu wychwyciła. Dla de, en, es wygrały głosy z biblioteki ElevenLabs (`scripts/voice-eleven.ts`). Polski został na dotychczasowych nagraniach: zamiana nie dała wyraźnej poprawy.
- `audio-05` **Czego synteza nie umie:** czystej spółgłoski („sss” wychodzi „sy”). Zabawa z głoskami została przeprojektowana na nazwy liter. Jeśli projekt gry zależy od dźwięku, którego model nie wypowie, zmień projekt, nie walcz z modelem.
- `audio-06` **Wymowa wbrew pisowni:** „Jabłko” było czytane „jabuko”; pomógł zapis dla lektora „Japko.”. Trzymaj osobno tekst na ekranie i tekst dla lektora.
- `audio-07` **Różne silniki do różnych zadań:** VoxCPM2 do zdań po polsku, Chatterbox do sylab i liter, ElevenLabs do języków obcych. Wybór silnika, głosu i seeda zapisuj przy każdej kwestii (`voice/<język>.json`), żeby dało się odtworzyć jedno nagranie.

## Kontrola przed odsłuchem

Właściciel słucha tylko tego, co przeszło automatyczną kontrolę. Sprawdzaj:

- `audio-08` zgodność z tekstem (rozpoznawanie mowy) i z wymową wzorcową z natywnego syntezatora (Piper); gdy rozpoznawanie myli się już na wzorcu, jego wynik waży mniej,
- `audio-09` powtórzone słowa na końcu, doklejone dźwięki, szum i syk po końcu mowy,
- `audio-10` krzyk: słowo wyraźnie wyższe albo głośniejsze niż reszta,
- `audio-11` zlane sylaby i pauzy,
- `audio-12` czas trwania: pojedyncze słowo trwające 2–3 s zwykle ma dopowiedzenie, którego rozpoznawanie nie zgłasza (około 10% słów de/es z Chatterboxa).

Podejrzane nagrania generuj ponownie w kilku wariantach i podmieniaj tylko przy wyraźnej poprawie. Przycięcie końca przyjmuj tylko, gdy rozpoznawanie dalej słyszy ten sam tekst. W raporcie napisz, co sprawdziłeś i czego automat nie potrafi ocenić. Języków, których właściciel nie zna, musi odsłuchać rodzimy użytkownik.

Skala prac: Bystrzakowo ma około 2530 nagrań w 4 językach. Strona odsłuchu z ocenami Dobrze/Źle zapisywanymi w bazie sprawdziła się lepiej niż wysyłanie plików.

## Dźwięk w grze

- `audio-13` **iOS:** kontekst audio trzeba odbudować po uśpieniu telefonu (przy pierwszym dotknięciu); pliki ze schematu `capacitor://` mają status 0 i nie wolno ich odrzucać; lektor ma grać w trybie cichym (`navigator.audioSession.type = "playback"`). Tego nie widać w emulacji.
- `audio-14` **Android:** głośniki telefonów brzmią ostrzej. W Glucie wyjście ma ogranicznik i korekcję wysokich tonów, a perkusja na Androidzie jest ciemniejsza i cichsza.
- `audio-15` **Muzyka proceduralna** (Glut): warstwy dokładane z postępem, akcenty w rytm zdarzeń gry, sample CC0 (VSCO2 CE). Narzędzia: `tools/audio/`.
- `audio-18` **Muzyka z ACE-Step** (workflow `ace15`): utwór ma 62–70 s treści, dalej jest cisza, więc zlecaj 75 s. Wariant wybieraj po równości głośności w oknach 1 s i sprawdź przester. Pętla ma długość całych taktów (okres z autokorelacji, bywa 87,5 zamiast 88 BPM), koniec przenika w materiał sprzed startu: `tools/audio/crossfade-loop.sh` (Kotek, 2026-12-03).
- `audio-16` **Efekty:** paczki CC0 (Kenney) sprawdziły się jako baza; każde źródło do `CREDITS.md`. Kenney.nl blokuje `curl` (403): paczki są w repozytoriach GitHub (`Calinou/kenney-interface-sounds`, `Boyquotes/kenney-impact-sounds-for-godot`), `git clone --depth 1`. Warstwy 2–3 uderzeń (ffmpeg `amix` + `adelay`) dają stopniowanie efektu bez syntezy (Na Literę, 2026-11-30).
- `audio-17` W grach dla dzieci i w grach spokojnych: bez głośnych, nagłych dźwięków.
