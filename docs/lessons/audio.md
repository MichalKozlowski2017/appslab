# Lekcje: dźwięk i lektor

Szczegóły narzędzi: skill `tts` oraz `docs/bystrzakowo.md` (sekcje „Lektor z ElevenLabs”, „Sprawdzanie nagrań lektora”, „Testy”).

## Lektor

- **Ton:** spokojny i naturalny, jak przedszkolanka albo narrator bajek. Głosy „radosne” brzmiały mechanicznie i krzyczały; właściciel je odrzucił.
- **Interpunkcja steruje głosem.** Pojedyncze słowo z wykrzyknikiem („Owal!”) model czyta jak okrzyk albo z dziwnym akcentem. Z kropką brzmi dobrze. Kwestie kończ kropką, pytania pytajnikiem, wykrzyknik tylko w pochwałach i rzadko.
- **Przy nowym głosie albo języku** daj właścicielowi do porównania 3–4 spokojne głosy na tych samych kwestiach.
- **Rodzimy głos dla każdego języka.** Polskie próbki czytające po niemiecku miały polski akcent, co rodzima użytkowniczka od razu wychwyciła. Dla de, en, es wygrały głosy z biblioteki ElevenLabs (`scripts/voice-eleven.ts`). Polski został na dotychczasowych nagraniach: zamiana nie dała wyraźnej poprawy.
- **Czego synteza nie umie:** czystej spółgłoski („sss” wychodzi „sy”). Zabawa z głoskami została przeprojektowana na nazwy liter. Jeśli projekt gry zależy od dźwięku, którego model nie wypowie, zmień projekt, nie walcz z modelem.
- **Wymowa wbrew pisowni:** „Jabłko” było czytane „jabuko”; pomógł zapis dla lektora „Japko.”. Trzymaj osobno tekst na ekranie i tekst dla lektora.
- **Różne silniki do różnych zadań:** VoxCPM2 do zdań po polsku, Chatterbox do sylab i liter, ElevenLabs do języków obcych. Wybór silnika, głosu i seeda zapisuj przy każdej kwestii (`voice/<język>.json`), żeby dało się odtworzyć jedno nagranie.

## Kontrola przed odsłuchem

Właściciel słucha tylko tego, co przeszło automatyczną kontrolę. Sprawdzaj:

- zgodność z tekstem (rozpoznawanie mowy) i z wymową wzorcową z natywnego syntezatora (Piper); gdy rozpoznawanie myli się już na wzorcu, jego wynik waży mniej,
- powtórzone słowa na końcu, doklejone dźwięki, szum i syk po końcu mowy,
- krzyk: słowo wyraźnie wyższe albo głośniejsze niż reszta,
- zlane sylaby i pauzy,
- czas trwania: pojedyncze słowo trwające 2–3 s zwykle ma dopowiedzenie, którego rozpoznawanie nie zgłasza (około 10% słów de/es z Chatterboxa).

Podejrzane nagrania generuj ponownie w kilku wariantach i podmieniaj tylko przy wyraźnej poprawie. Przycięcie końca przyjmuj tylko, gdy rozpoznawanie dalej słyszy ten sam tekst. W raporcie napisz, co sprawdziłeś i czego automat nie potrafi ocenić. Języków, których właściciel nie zna, musi odsłuchać rodzimy użytkownik.

Skala prac: Bystrzakowo ma około 2530 nagrań w 4 językach. Strona odsłuchu z ocenami Dobrze/Źle zapisywanymi w bazie sprawdziła się lepiej niż wysyłanie plików.

## Dźwięk w grze

- **iOS:** kontekst audio trzeba odbudować po uśpieniu telefonu (przy pierwszym dotknięciu); pliki ze schematu `capacitor://` mają status 0 i nie wolno ich odrzucać; lektor ma grać w trybie cichym (`navigator.audioSession.type = "playback"`). Tego nie widać w emulacji.
- **Android:** głośniki telefonów brzmią ostrzej. W Glucie wyjście ma ogranicznik i korekcję wysokich tonów, a perkusja na Androidzie jest ciemniejsza i cichsza.
- **Muzyka proceduralna** (Glut): warstwy dokładane z postępem, akcenty w rytm zdarzeń gry, sample CC0 (VSCO2 CE). Narzędzia: `tools/audio/`.
- **Efekty:** paczki CC0 (Kenney) sprawdziły się jako baza; każde źródło do `CREDITS.md`.
- W grach dla dzieci i w grach spokojnych: bez głośnych, nagłych dźwięków.
