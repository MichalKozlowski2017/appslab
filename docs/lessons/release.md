# Lekcje: wydanie do sklepów

Doświadczenia z wydania Gluta (Google Play 2026-11-25, Apple w recenzji) i Bystrzakowa (wysłane do obu sklepów 2026-11-30). Procedury krok po kroku: `docs/release.md`, `docs/bystrzakowo-wydanie.md`, `docs/bystrzakowo-zakupy.md`. Narzędzia API i ich kłopoty: skill `app-stores`.

## Kolejność, która działa

1. **Dzień pierwszy gry:** nazwa sprawdzona w obu sklepach, bundle ID `com.mkdev.<slug>`, kategoria wiekowa. Zgłoś właścicielowi kroki, które trwają dni (niżej).
2. **Rekordy aplikacji** w obu sklepach, zanim powstanie pierwszy build do testów.
3. **Test wewnętrzny** (TestFlight, ścieżka `internal`) jak najwcześniej: produkty w aplikacji są widoczne dopiero, gdy jakiś build jest na ścieżce testów.
4. **Strona i polityka prywatności** opublikowane (osobne repo mkdev, za zgodą właściciela): oba sklepy wymagają adresu przed recenzją.
5. **Karta sklepu:** teksty w `games/<slug>/store/listing.md`, zrzuty i karty skryptami z `tools/store/`, grafiki sprawdzone na kadrach.
6. **Deklaracje o danych** zgodne z kodem, manifest prywatności, kontrola zgodności.
7. **Zakupy:** produkty, ceny, test na koncie sandbox i na koncie testera licencji.
8. **Recenzja** po wyraźnym „tak” właściciela, wydanie ręczne.
9. **Dzień premiery:** kroki zapisane wcześniej w notatkach wydania.

## Co trwa dni i blokuje (zgłoś na początku)

- Apple: akceptacja nowej wersji umowy dewelopera. Eksport archiwum pada wtedy z „PLA Update available”.
- Apple: umowa Paid Apps, bank, formularze podatkowe, DAC7. Bez nich zakupy nie przejdą.
- Google: konto dewelopera i weryfikacja tożsamości; konto sprzedawcy i weryfikacja banku przelewem testowym.
- Google: konto osobiste wymaga testu zamkniętego z 12 testerami przez 14 dni. Konto firmowe (nasze) nie.
- Recenzja Apple potrafi czekać ponad tydzień (Glut: 9 dni w okolicy Święta Dziękczynienia). Prośba o przyspieszenie to wiadomość do Apple, tylko za zgodą właściciela.
- Recenzja nowej aplikacji w Google: do 7 dni.
- Uprawnienia nowego klucza API w Google potrafią rozchodzić się kilka godzin.

## Co robi API, co przeglądarka, co właściciel

| Czynność | Jak |
|---|---|
| Wysyłka buildów, grupy TestFlight, Beta App Review, stan wersji i recenzji, opinie | API (`asc.ts`, `play.ts`) |
| Produkty w aplikacji i ceny | API (`asc.ts iap-set`, `play.ts product-set`), po zgodzie na cenę |
| Dostępność w krajach (Apple) | API, po zgodzie |
| Nowa aplikacja w Google Play | przeglądarka; w formularzu od razu podaj nazwę pakietu, wtedy API widzi aplikację i pierwszy AAB idzie przez `play.ts upload` |
| Listy testerów z adresami, testowanie licencji (Google) | przeglądarka; listy są wspólne dla całego konta |
| Deklaracje Google: treści, grupa docelowa, Data safety, ocena wiekowa | przeglądarka |
| Dołączenie pierwszych zakupów do recenzji Apple | przeglądarka: „Add for Review” na stronie każdego produktu, potem na wersji, potem „Submit for Review”. API zwraca 409 |
| Wysłanie produkcji nowej aplikacji w Google | API tworzy tylko szkic; wysyłka z listy oczekujących zmian w przeglądarce |
| Odpowiedź recenzentowi Apple (Resolution Center), załączniki | przeglądarka |
| Grafiki, których API nie przyjmuje (nagłówek App Store) | przeglądarka; PNG poniżej 10 MB |
| Nowy rekord aplikacji w App Store Connect, identyfikator w portalu dewelopera | właściciel albo przeglądarka za jego zgodą |
| Umowy, podatki, bank, podpisy, hasła, oświadczenia prawne | tylko właściciel |

## Apple

- **Bundle ID** rejestruje dopiero eksport z `ExportOptions.plist`.
- **Szyfrowanie:** ustaw na stałe `ITSAppUsesNonExemptEncryption = NO` w `Info.plist`, inaczej każdy build czeka na deklarację.
- **Przetwarzanie buildu** trwa 5–30 minut. Grupa zewnętrzna TestFlight wymaga Beta App Review.
- **Zakupy:** nazwa do 30 znaków, opis do 45. Ceny zawierają podatek. Po założeniu produkt jest chwilę w stanie MISSING_METADATA, po przetworzeniu zrzutu READY_TO_SUBMIT. Pierwsze zakupy przechodzą recenzję razem z wersją aplikacji. Kraje euro w App Store to także Bułgaria, Chorwacja, Czarnogóra, Kosowo, Bośnia i Serbia.
- **Darmowa próba** to darmowy produkt o nazwie według wzoru Apple („3-day Trial”, wytyczna 3.1.1), z prostą regułą: dni kalendarzowe od rozpoczęcia.
- **Notatki dla recenzenta:** Glut dostał „2.1 Information Needed” (nagranie ekranu i opis). Od razu pisz, jak dojść do każdej funkcji i jak przetestować zakup, i dołącz nagranie. Pole ma limit, wersja Gluta miała około 1500 znaków.
- **Dostępność w krajach** trzeba ustawić wprost; raz została pusta. Chiny kontynentalne wyłączone (wymagają osobnych zgłoszeń).
- **Tablice Game Center** idą do recenzji w tym samym zgłoszeniu co wersja; cykliczna tablica startuje o 00:00 UTC.
- **Wydanie ręczne:** po akceptacji właściciel sam wypuszcza wersję, najlepiej razem z Androidem.
- **Zakupy testowe z TestFlight zostają na koncie Apple na stałe.** Do testów zakupu: konto sandbox i build deweloperski, po odinstalowaniu poprzedniej wersji. Historię zakupów konta sandbox czyści się w App Store Connect.
- **Wymóg wersji Xcode** zmienia się co roku; sprawdź termin przed planowaniem wydania.

## Google Play

- **`versionCode` rośnie przy każdej wysyłce**, także na test wewnętrzny.
- **Nowa aplikacja przyjmuje przez API tylko wersje robocze** na produkcji. Test wewnętrzny działał od razu.
- **Ścieżka testu „Nieaktywna”** oznacza brak przypisanej listy testerów.
- **Produkty jednorazowe:** stare API jest wyłączone. Bazę ceny podaj w USD, a polską i euro nadpisz. Ceny w krajach z VAT zawierają podatek. Błąd „Precondition check failed” przy przeliczaniu cen oznacza brak konta sprzedawcy.
- **Google nie ma darmowych produktów:** próba na Androidzie włącza się w aplikacji.
- **Data safety** musi zgadzać się z kodem co do szczegółu: historia zakupów zadeklarowana; statystyki nie są „opcjonalne”, jeśli pierwsze zdarzenie wychodzi, zanim użytkownik może je wyłączyć.
- **Raport przed publikacją:** robot Google uruchamia każdy wgrany build i wysyła zdarzenia. Oznaczaj go jako ruch deweloperski.
- **Kategoria** (`appCategory game` w manifeście) i program „Dla rodzin” ustawia się osobno.
- **Zasoby wygenerowane przez AI** oznacza się w karcie sklepu.
- **Tablety:** osobne zrzuty 16:10 (2560×1440), ten sam zestaw do pól 7 i 10 cali.
- **Domyślny język** karty ustala się na początku (u nas en-US); każdy język to osobne opisy i grafiki.
- **Play Games:** klient OAuth potrzebuje SHA-1 klucza podpisującego Google, nie klucza uploadu.

## Prywatność i treści

- **Manifest prywatności** (`PrivacyInfo.xcprivacy`) musi wymieniać API używane przez wtyczki (Preferences: UserDefaults CA92.1; Filesystem: znaczniki czasu plików C617.1) i te same typy danych co App Privacy.
- **Biblioteka nieużywanej funkcji nie może zostać w paczce.** AdMob w Glucie został usunięty z buildów natywnych, bo sklep widzi wywołania śledzenia w binarce nawet przy wyłączonej fladze.
- **Statystyki bez identyfikatora** urządzenia i sesji trzymają grę dla dzieci poza danymi osobowymi. W tekstach sklepu pisz wtedy „bez śledzenia”, nie „bez zbierania danych”.
- **Gry dla dzieci:** bez reklam, bramka rodzica przed zakupem i każdym linkiem, komunikaty neutralne bez namawiania dziecka do zakupu (także w nagraniach lektora), polityka prywatności dostępna w aplikacji.
- **Tekst o prywatności w aplikacji** wymienia tylko sklep bieżącej platformy.
- **Poradnik zgodności** (`github.com/mjmirza/app-store-compliance`) przechodzony ręcznie przed każdą wysyłką wykrył brak manifestu prywatności w Bystrzakowie. Jego skryptów nie uruchamiamy.

## Karta sklepu

- **Grafiki są przycinane** (szczegóły w `art.md`): symuluj kadry i pokaż właścicielowi przed wgraniem.
- **Teksty i podpisy muszą zgadzać się z grą:** liczby zabaw na kartach były raz nieaktualne.
- **Karty pisz dla kupującego**, w każdym języku osobno. Nazwa gry może zależeć od języka (nazwa pod ikoną: `InfoPlist.strings` na iOS, `values-*` na Androidzie).
- **Rozmiary:** iPhone 6,9″, iPad 13″, telefon z Androidem 1920×1080.
- Zmiana opisu, słów kluczowych i zrzutów w opublikowanej karcie wymaga zgody właściciela.

## Zasady stałe

- **Każda wysyłka do recenzji i każde wydanie** wymaga osobnego, wyraźnego „tak” właściciela dla tej wersji. Przed pytaniem pokaż dokładnie, co pójdzie.
- **Klucze:** upload Androida w `~/.funfactory-keys/` (właściciel ma mieć kopię zapasową), API sklepów w `~/.store-keys/`. Nigdy w repo ani w raporcie.
- **Dzień premiery** ma własne kroki (np. data startu statystyk, usunięcie przekierowań dla starych buildów). Zapisz je, zanim wersja trafi do recenzji.
- **Usuwanie danych testowych** (zdarzenia statystyk, stare tabele): pytaj przed każdym usunięciem.

## Testy przed wydaniem

- Zapis gry przetrwa ponowną instalację; wersja testowa na telefon właściciela może wymagać przełącznika stanu (pełna wersja).
- Nowy telefon testowy: parowanie, tryb dewelopera, pierwszy build z rejestracją urządzenia. Darmowe buildy wymagają kabla przy każdej aktualizacji, TestFlight nie.
- Gdy instalacja na telefon zgłasza błąd połączenia, ponów samą instalację, bez przebudowy.
- Test z prawdziwym odbiorcą (rodzina z dzieckiem na teście wewnętrznym) dał uwagi, których nie dał żaden test automatyczny. Zaplanuj go przed decyzjami o monetyzacji.
