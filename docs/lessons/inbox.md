# Skrzynka lekcji

Tu trafia wszystko, co może stać się lekcją, od razu, gdy się pojawi. Skrzynka nie jest sprawdzona: wpisy weryfikuje i przenosi do plików ról dopiero retro (skill `retro`), które potem usuwa je stąd. Agenci nie czytają tego pliku na starcie.

Wpisy dodaje polecenie, nie ręczna edycja:

```sh
pnpm lessons add --type proposal --role playtest --game pantry --from playtester "co się stało, dlaczego, co robić następnym razem"
pnpm lessons add --type owner    --role owner    --game pantry "co właściciel powiedział, dosłownie albo blisko"
pnpm lessons add --type escape   --role playtest --game pantry "co wyszło, która bramka to przepuściła i dlaczego"
pnpm lessons repeat code-07 --game pantry "co się powtórzyło mimo lekcji"
```

| Typ | Co to jest |
|---|---|
| `proposal` | propozycja lekcji od agenta albo z rozmowy głównej |
| `owner` | uwaga, gust albo decyzja właściciela |
| `escape` | przeciek: błąd znaleziony przez właściciela, gracza albo sklep, choć bramka (playtester, recenzja, `pnpm check`) dała zielone światło |
| `repeat` | powtórka: błąd wrócił, mimo że istnieje lekcja, która miała mu zapobiec |

Format wiersza: data | typ | rola | gra | od kogo | treść.

## Wpisy
- 2026-12-03 | proposal | release | letters | main | Wersja debug na Androidzie loguje się do Gier Play tylko wtedy, gdy SHA-1 klucza debug ma własnego klienta OAuth (Android) w projekcie Google Cloud gry i pozycję w danych logowania usług gier w Play Console. Objaw w logcat: DEVELOPER_ERROR z pakietem i odciskiem do wpisania.
- 2026-12-03 | escape | release | letters | main | Gra pionowa obracała się do poziomu na telefonie (właściciel, 2026-12-03). Info.plist miał orientacje z szablonu Capacitora, manifest Androida nie miał screenOrientation. Buildy 1-7 (iOS) i 1-6 (Android) przeszły bez kontroli: lista przed wysyłką nie sprawdza orientacji, a zrzuty są zawsze pionowe. Kandydat na regułę strażnika (pionowa gra: Info.plist tylko Portrait, manifest screenOrientation=portrait, appCategory=game).
- 2026-12-03 | proposal | code | letters | code-reviewer | Logowanie do Game Center / Play Games ma trzy stany: trwa, zalogowany, niezalogowany. Przycisk rankingu traktował »trwa« jak »niezalogowany« i nie ponawiał logowania, więc komunikat kłamał tuż po starcie i po zalogowaniu w Ustawieniach. Przycisk wymagający logowania woła gameServices.connect(), a komunikat pokazuje dopiero po nieudanej próbie.
- 2026-12-03 | proposal | playtest | letters | playtester | Podczas przebiegu pnpm shot na gorącej kopii roboczej (pliki gry zmieniane przez sesję główną) Vite przeładował stronę i test 'po rundzie próbnej' skończył na powitaniu zamiast na podsumowaniu. Przy dziwnej scenie na końcu sprawdź git status i powtórz przebieg; w rundzie próbnej bez wpisania litery zegar nie rusza, więc 'wait' nie kończy rundy (użyj eval z __type).
- 2026-12-03 | proposal | art | letters | artist | Nagłówek App Store: Flux nie utrzyma motywu w bezpiecznym obszarze 34-66% x 8-59%. Działa: motyw osobno w kadrze 1280x1152 (prompt 'fills the entire frame'), boki osobno w 2048x1152 z pustym środkiem (Flux to respektuje), skład skryptem: boki wygaszone do koloru tła od 52% wysokości, motyw powiększony 1,4-1,6x ze sprawdzoną treścią w zielonej ramce, miękka maska brzegu, korekta koloru tła motywu do tła boków. Flux dopisuje pseudonapisy na tablicach autobusu i kasku (zamaluj prostokątem) i dubluje przedmioty; plik PNG z bogatymi bokami łatwo przekracza 9,5 MB (posterize 64). W zsh nie ma , skrypty paczek pisz w bash.
- 2026-12-03 | owner | owner | bystrzakowo | main | Komunikat po rezygnacji z darmowej próby: »Nic nie zapłacono« wprowadza w błąd, bo sugeruje, że próba kosztuje. Mów wprost, że próba jest darmowa.
