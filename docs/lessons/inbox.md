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

- 2026-12-01 | proposal | code | letters | code-reviewer | Szkoła w Na Literę wpięła ducha zależnego od klasy gracza w rundę, z której idzie wynik na tygodniową tablicę: STOP ducha profesora kończy 86% rund w ok. 17 s, ducha 1. klasy 17% rund w ok. 46 s. Ta sama tablica dostaje więc wyniki z różnych zasad (owner-14: ranking wymaga równych zasad). Każda mechanika zależna od postępu gracza w trybie rankingowym wymaga pomiaru botem jej wpływu na wynik wysyłany do tablicy i decyzji właściciela przed kodem (osobna tablica, wynik bez STOP albo brak wysyłki).
- 2026-12-01 | proposal | code | letters | code-reviewer | Porownanie starej i nowej reguly wpisywania bralo zawsze najpopularniejsze imie jako nastepne slowo, wiec styk (podwojona litera, koncowka liczby mnogiej) byl sprawdzany tylko tam, gdzie druga litera sasiada przypadkiem pasowala (M: Maria). Rozszerzenie o sasiadow kolidujacych na styku (druga litera = ostatnia litera slowa albo pierwsza litera dalszej czesci aliasu) dalo 1,49 mln dodatkowych przypadkow i 9 'regresji', ktore okazaly sie przypadkowymi sukcesami starej wersji przez sklejanie podwojonych liter (Sokol + l, Jaki + Jie). Nastepnym razem: sasiedzi dobierani pod styk, a kazda regresje sprawdzic, czy stara wersja nie trafiala przypadkiem.
- 2026-12-01 | proposal | code | letters | code-reviewer | hasPrefix na slowniku z dlugim ogonem (imiona PESEL) jest prawie zawsze prawdziwe dla 2-3 liter (Mya, Ria, Mea), wiec decyzja 'czy przytrzymane litery zaczynaja nastepne slowo' po pauzie rzadko je odrzuca: Morsy, pauza, Maria dalej daje Mya. Wariant liczacy tylko odpowiedzi spoza ogona dal +198 poprawek i 0 regresji na calym slowniku. Nastepnym razem: pytanie 'czy gracz zaczyna znane slowo' zadawaj odpowiedziom spoza ogona.
- 2026-12-01 | proposal | code | kit2d | code-reviewer | Odporność SceneManager.go na wyjątki (recenzja 2026-12-01): try/catch wokół enter() nie wystarczył, bo wyjątek z old.destroy() między zdjęciem starej sceny a dodaniem nowej zostawia pusty ekran bez żywej sceny (current = zniszczona, live = false), a wspólny limit 50 zgłoszeń w reportError po cichu połyka błąd kolejnej sceny, gdy niedokończona scena rzuca co klatkę. Następnym razem: test na wyjątek w każdym kroku przejścia (exit, destroy, enter, resize, update, fixedUpdate) z warunkiem, że po nim jest żywa scena albo da się z niej wyjść, a limit zgłoszeń liczony osobno dla rodzaju błędu lub z informacją o ucięciu.
