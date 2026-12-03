# Bystrzakowo: pełna wersja (zakup w aplikacji)

Model (decyzja właściciela, 21.11.2026, skrócone do 3 dni 24.11.2026, próba włączana przez rodzica od 25.11.2026):
Za darmo na zawsze: 4 zabawy z Polany Zagadek (cienie, kolory, mamy, „co nie pasuje?”; wariant B, decyzja właściciela 29.11.2026, wcześniej cała Polana). Rodzic może włączyć próbę (za pytaniem dla rodzica): 3 dni z pełnym dostępem (kalendarzowe, od dnia rozpoczęcia; dzień startu w bonusie), potem znów tylko te 4 zabawy.
Na iOS próba to darmowy produkt „3-day Trial” (wytyczna App Store 3.1.1), na Androidzie włącza się w aplikacji (Google Play nie ma darmowych produktów w aplikacji).
Pełna wersja: jednorazowo **39,99 zł** (za granicą 9,99 $ / 9,99 €; decyzja właściciela 29.11.2026), bez subskrypcji i reklam, bez zewnętrznych serwisów
(wtyczka `@capgo/native-purchases`: StoreKit 2 i Google Play Billing). Kod: `games/bystrzakowo/src/premium.ts`,
logika próby z testami: `src/sim/trial.ts`.

Identyfikator produktu w obu sklepach: **`bystrzakowo.full`**. Tylko na iOS drugi produkt: **`bystrzakowo.trial`** (cena 0).

## Kroki [właściciel]

### Apple (App Store Connect)
**Zrobione 2026-11-29:** umowa Paid Apps **aktywna** (od 29.11.2026, konto mBank zweryfikowane), W-8BEN (art. 13(1), 10%) i Certificate of Foreign Status złożone. Produkty założone przez API (`asc.ts iap-set`): `bystrzakowo.full` (PL 39,99 zł, USA 9,99 $, kraje euro 9,99 €, reszta przeliczona przez Apple; Chmura rodzinna) i `bystrzakowo.trial` (bezpłatny), opisy pl/en/de/es, zrzuty do recenzji i notatki dla recenzenta; oba READY_TO_SUBMIT. Pierwsze zakupy w aplikacji idą do recenzji razem z wersją aplikacji (dołącz je przy wysyłaniu 1.0.0). Testy w sandboxie działają. DAC7 (Compliance) uzupełniony 29.11.2026: aplikacje nie świadczą usług osobistych, status Active.

1. Aplikacja Bystrzakowo → Monetyzacja → Zakupy w aplikacji → „+”.
2. Typ: **Bez możliwości ponownego użycia** (Non-Consumable). Nazwa referencyjna: „Pełna wersja”.
   Identyfikator produktu: `bystrzakowo.full`.
3. Cena: 39,99 zł (Polska jako kraj bazowy). Potem ręcznie: USA 9,99 $, strefa euro 9,99 € (resztę Apple przeliczy). Dostępność: wszystkie kraje.
4. Lokalizacja PL: nazwa „Pełna wersja”, opis „Wszystkie 21 zabaw, pełny raport dla rodzica i pocztówka tygodnia. Jednorazowo.”
5. **Chmura rodzinna**: włącz (jeden zakup dla całej rodziny).
6. Zrzut do recenzji: ekran zakupu ze strefy rodzica (zrobię go).
7. Do testów: Użytkownicy i dostęp → Sandbox → konto testowe; na iPhonie Ustawienia → App Store → Konto sandbox.
8. **Drugi produkt: próba.** „+” → Bez możliwości ponownego użycia (Non-Consumable). Nazwa referencyjna i nazwa wyświetlana: **„3-day Trial”**
   (Apple wymaga takiego wzoru nazwy; po polsku „3 dni próby”, niemiecku „3 Tage Test”, hiszpańsku „Prueba de 3 días”).
   Identyfikator: `bystrzakowo.trial`. Cena: **bezpłatna (0)**. Opis PL: „Pełna wersja za darmo przez 3 dni. Potem zostają 4 zabawy z Polany Zagadek.”
   Zrzut do recenzji: karta próby z powitania. Dołącz go do wersji 1.0.0 razem z `bystrzakowo.full`.

### Google (Play Console)
**Zrobione 2026-11-29 przez API** (konto sprzedawcy założone tego dnia; `play.ts product-set`): `bystrzakowo.full` aktywny, PL 39,99 zł, US 9,99 $, strefa euro 9,99 €, reszta przeliczona przez Google z 9,99 $; opisy pl, en, de, es. Opłata 15% aktywna od 29.11.2026 (grupa kont „MICHAŁ KOZŁOWSKI PROGRAMOWANIE”, tylko Mkdev AppsLab). Testerka licencji: lista „Bystrzakowo testy”. Konto bankowe do wypłat dodane 29.11.2026, czeka na weryfikację (wpłata testowa od Google, kwotę wpisuje właściciel w profilu płatności).

1. Bystrzakowo → Zarabianie → Produkty → Produkty w aplikacji → Utwórz produkt.
2. Identyfikator: `bystrzakowo.full`, nazwa „Pełna wersja”, opis jak wyżej, cena 39,99 zł (USA 9,99 $, kraje euro 9,99 €; resztę przelicz automatycznie), aktywuj.
3. Do testów: Ustawienia → Testowanie licencji → dodaj swój adres Gmail (zakupy testowe bez płacenia).
   Produkt jest widoczny w aplikacji dopiero, gdy jakikolwiek build jest na ścieżce testów (test wewnętrzny).

## Zachowanie w grze
- Start próby na iOS: po pytaniu dla dorosłego gra mówi „To tylko próba, nic nie płacisz” i uprzedza o okienku Apple, które wygląda jak płatność (od 2026-12-03). Po rezygnacji: „Próba się nie włączyła. Jest darmowa i możesz ją włączyć w każdej chwili.” (bez „nic nie zapłacono”: sugeruje, że próba kosztuje; uwaga właściciela). Statystyki `trial_start`: `bought`, `closed` (zamknięte nasze wyjaśnienie), `cancelled` (zamknięte okienko sklepu), `failed` (błąd sklepu). Podgląd w przeglądarce: `?applesheet` i `?applesheet=cancel`.
- Próba trwa 3 dni kalendarzowe po dniu rozpoczęcia (start 27-go: dostęp do końca 30-go). Od 2026-11-27, wcześniej liczyły się dni zabawy (zmiana dla prostszej recenzji Apple, wytyczna 3.1.1). Cofnięcie zegara nie przywraca próby. Po ponownej instalacji na iOS próba liczy się od daty pobrania produktu „3-day Trial”.
- Po próbie płatne zabawy „śpią” (księżyc, Zzz; `FREE_ACTIVITIES` w `src/sim/trial.ts`); dotknięcie: na Polanie Lusia „Ta zabawa jeszcze śpi. Wybierzmy inną.”, w innych krainach „Ta kraina jeszcze śpi. Pobawmy się na Polanie Zagadek.” (neutralnie: bez namawiania dziecka, by poprosiło dorosłego o zakup; dyrektywa UE o nieuczciwych praktykach, zał. I pkt 28; zmiana 2026-11-24).
- Zakup i „Przywróć zakup” tylko w strefie rodzica (za bramką): zakładki Postępy i Ustawienia.
- Przy starcie gra po cichu sprawdza zakup (np. po reinstalacji albo zakup przez Chmurę rodzinną).
- Playtesty: `?free` (koniec próby bez zakupu), `?full` (kupione).
