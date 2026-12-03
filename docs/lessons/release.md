# Lekcje: wydanie do sklepów

Doświadczenia z wydania Gluta (Google Play 2026-11-25, Apple w recenzji) i Bystrzakowa (wysłane do obu sklepów 2026-11-30, iOS wydane 2026-12-02). Procedury krok po kroku: `docs/release.md`, `docs/bystrzakowo-wydanie.md`, `docs/bystrzakowo-zakupy.md`. Narzędzia API i ich kłopoty: skill `app-stores`.

Kolejność kroków wydania i podział czynności między API, przeglądarkę i właściciela: `docs/release.md`, sekcja „Kolejność i podział pracy”.

## Co trwa dni i blokuje (zgłoś na początku)

- `release-01` Apple: akceptacja nowej wersji umowy dewelopera. Eksport archiwum pada wtedy z „PLA Update available”.
- `release-02` Apple: umowa Paid Apps, bank, formularze podatkowe, DAC7. Bez nich zakupy nie przejdą.
- `release-03` Google: konto dewelopera i weryfikacja tożsamości; konto sprzedawcy i weryfikacja banku przelewem testowym.
- `release-04` Google: konto osobiste wymaga testu zamkniętego z 12 testerami przez 14 dni. Konto firmowe (nasze) nie.
- `release-05` Recenzja Apple potrafi czekać ponad tydzień (Glut: 9 dni w okolicy Święta Dziękczynienia; przyspieszenie tylko za zgodą właściciela), nowej aplikacji w Google do 7 dni.
- `release-07` Uprawnienia nowego klucza API w Google potrafią rozchodzić się kilka godzin.

## Apple

- `release-08` **Bundle ID** rejestruje API przed formularzem nowej aplikacji (Na Literę, 2026-12-01); inaczej zrobi to dopiero eksport z `ExportOptions.plist`.
- `release-09` **Szyfrowanie:** ustaw na stałe `ITSAppUsesNonExemptEncryption = NO` w `Info.plist`, inaczej każdy build czeka na deklarację.
- `release-10` **Przetwarzanie buildu** trwa 5–30 minut. Grupa zewnętrzna TestFlight wymaga Beta App Review; wewnętrzna z „all builds” dostaje każdy build sama (przypisanie przez API daje 422).
- `release-11` **Zakupy:** nazwa do 30 znaków, opis do 45. Ceny zawierają podatek. Po założeniu produkt jest chwilę w stanie MISSING_METADATA, po przetworzeniu zrzutu READY_TO_SUBMIT. Pierwsze zakupy przechodzą recenzję razem z wersją aplikacji. Kraje euro w App Store to także Bułgaria, Chorwacja, Czarnogóra, Kosowo, Bośnia i Serbia.
- `release-12` **Darmowa próba** to darmowy produkt o nazwie według wzoru Apple („3-day Trial”, wytyczna 3.1.1), z prostą regułą: dni kalendarzowe od rozpoczęcia.
- `release-13` **Notatki dla recenzenta:** Glut dostał „2.1 Information Needed” (nagranie ekranu i opis). Od razu pisz, jak dojść do każdej funkcji i jak przetestować zakup, i dołącz nagranie. Pole ma limit, wersja Gluta miała około 1500 znaków. Gra w kategorii Kids dostaje dodatkowo automat z wytycznej 1.3 (Bystrzakowo, 2026-12-02): wersja pokazuje się jako „Rejected, 2.1.0 App Completeness”, a w Resolution Center są 4 pytania (analityka zewnętrzna, reklamy zewnętrzne, udostępnianie danych, inne dane o użytkowniku i urządzeniu). Odpowiedzi wpisz z góry do notatek, a po wysyłce przy stanie UNRESOLVED_ISSUES czytaj Resolution Center (API nie pokazuje treści). Po odpowiedzi recenzja wznowiła się sama, bez „Resubmit”, i wersja przeszła tego samego dnia.
- `release-14` **Dostępność w krajach** trzeba ustawić wprost; raz została pusta. Chiny kontynentalne wyłączone (wymagają osobnych zgłoszeń).
- `release-15` **Tablice Game Center** idą do recenzji w tym samym zgłoszeniu co wersja; cykliczna tablica startuje o 00:00 UTC. Zwykłą spację na początku przyrostka („ pkt”) App Store Connect obcina, także w API; twarda spacja U+00A0 zostaje i jest poprawna typograficznie (Na Literę, 2026-12-03).
- `release-16` **Wydanie ręczne:** po akceptacji wersja czeka (PENDING_DEVELOPER_RELEASE), a wypuszcza ją API (`POST /v1/appStoreVersionReleaseRequests`) po „tak” właściciela. Na Androida nie czekamy: Bystrzakowo wyszło na iOS 2026-12-02, gdy Google jeszcze sprawdzał wersję.
- `release-17` **Zakupy testowe z TestFlight zostają na koncie Apple na stałe.** Do testów zakupu: konto sandbox i build deweloperski, po odinstalowaniu poprzedniej wersji. Historię zakupów konta sandbox czyści się w App Store Connect.
- `release-18` **Wymóg wersji Xcode** zmienia się co roku; sprawdź termin przed planowaniem wydania.

## Google Play

- `release-19` **`versionCode` rośnie przy każdej wysyłce**, także na test wewnętrzny.
- `release-20` **Nowa aplikacja przyjmuje przez API tylko wersje robocze** na produkcji. Test wewnętrzny działał od razu.
- `release-21` **Ścieżka testu „Nieaktywna”** oznacza brak przypisanej listy testerów.
- `release-22` **Produkty jednorazowe:** stare API jest wyłączone. Bazę ceny podaj w USD, a polską i euro nadpisz; ceny z VAT. „Precondition check failed” przy przeliczaniu oznacza brak konta sprzedawcy. Darmowych produktów nie ma: próba na Androidzie włącza się w aplikacji.
- `release-24` **Data safety** musi zgadzać się z kodem co do szczegółu: historia zakupów zadeklarowana; statystyki nie są „opcjonalne”, jeśli pierwsze zdarzenie wychodzi, zanim użytkownik może je wyłączyć.
- `release-25` **Raport przed publikacją:** robot Google uruchamia każdy wgrany build i wysyła zdarzenia. Oznaczaj go jako ruch deweloperski.
- `release-26` **Kategoria** (`appCategory game` w manifeście) i program „Dla rodzin” ustawia się osobno; domyślny język karty ustala się na początku, każdy język to osobne opisy i grafiki.
- `release-27` **Zasoby wygenerowane przez AI** oznacza się w karcie sklepu.
- `release-28` **Tablety:** osobne zrzuty 16:10 (2560×1440), ten sam zestaw do pól 7 i 10 cali.
- `release-30` **Play Games:** klient OAuth potrzebuje SHA-1 klucza podpisującego Google, nie klucza uploadu.
- `release-50` **Play Games Services nowej gry:** projekt Cloud zakłada się osobno (console.cloud.google.com/projectcreate, potem przeładowanie listy w Konfiguracji). Dane logowania wymagają ekranu zgody OAuth, którego ostatni krok (zasady danych API Google) akceptuje właściciel. SHA-1 klucza Google jest tylko pod przyciskiem kopiowania, nie w treści strony (odczyt przez `pbpaste`). Publikacja PGS i przełączenie OAuth na produkcję należą do właściciela (Na Literę, 2026-12-02).
- `release-51` **Deklaracje w konsolach:** agent wypełnia w Play Console wszystkie poza oceną treści (IARC) i statusem przedsiębiorcy, bo te są akceptacją warunków; zapisy czekają w „Przeglądzie publikowanych zmian”, dialog po zapisie zamykaj „Nie teraz”. W App Store Connect App Privacy agent zapisuje, a Publish (oświadczenie) klika właściciel. App Privacy i status DSA nie są dostępne w API: w raporcie oznaczaj je „do sprawdzenia w przeglądarce” (2026-12-02).

## Prywatność i treści

- `release-31` **Manifest prywatności** (`PrivacyInfo.xcprivacy`) musi wymieniać API używane przez wtyczki (Preferences: UserDefaults CA92.1; Filesystem: znaczniki czasu plików C617.1) i te same typy danych co App Privacy.
- `release-32` **Biblioteka nieużywanej funkcji nie może zostać w paczce.** AdMob w Glucie został usunięty z buildów natywnych, bo sklep widzi wywołania śledzenia w binarce nawet przy wyłączonej fladze.
- `release-33` **Statystyki bez identyfikatora** urządzenia i sesji trzymają grę dla dzieci poza danymi osobowymi. W tekstach sklepu pisz wtedy „bez śledzenia”, nie „bez zbierania danych”; tekst o prywatności w aplikacji wymienia tylko sklep bieżącej platformy.
- `release-52` **Polityka prywatności w aplikacji** (ekran albo link w Ustawieniach) w każdej grze, nie tylko dla dzieci: Apple 5.1.1 i zasady danych Google. Na Literę miała ją tylko na stronie; wyszło to w nocy przed wysyłką i kosztowało build (2026-12-02).
- `release-34` **Gry dla dzieci:** bez reklam, bramka rodzica przed zakupem i każdym linkiem, komunikaty neutralne bez namawiania dziecka do zakupu (także w nagraniach lektora), polityka prywatności dostępna w aplikacji.
- `release-36` **Poradnik zgodności** (`github.com/mjmirza/app-store-compliance`) przechodzony ręcznie przed każdą wysyłką wykrył brak manifestu prywatności w Bystrzakowie. Jego skryptów nie uruchamiamy.

## Karta sklepu

- `release-37` **Karta sklepu:** grafiki są przycinane (symuluj kadry, `art.md`), liczby w podpisach muszą zgadzać się z grą, karty pisz dla kupującego w każdym języku osobno (nazwa pod ikoną: `InfoPlist.strings`, `values-*`). Rozmiary: iPhone 6,9″, iPad 13″, Android 1920×1080. Gra z `TARGETED_DEVICE_FAMILY` 1,2 wymaga zestawu iPada 13″, czego API sklepu samo nie zgłasza: przed wysyłką porównaj rodzinę urządzeń z `appScreenshotSets`. iPada można dodać w kolejnej wersji, odjąć po wydaniu już nie (Na Literę wyszło tylko na iPhone'a, 2026-12-03).
- `release-41` Zmiana opisu, słów kluczowych i zrzutów w opublikowanej karcie wymaga zgody właściciela.

## Zasady stałe

- `release-42` **Każda wysyłka do recenzji i każde wydanie** wymaga osobnego, wyraźnego „tak” właściciela dla tej wersji. Przed pytaniem pokaż dokładnie, co pójdzie.
- `release-43` **Klucze:** upload Androida w `~/.appslab-keys/` (właściciel ma mieć kopię zapasową), API sklepów w `~/.store-keys/`. Nigdy w repo ani w raporcie.
- `release-44` **Dzień premiery** ma własne kroki (np. data startu statystyk, usunięcie przekierowań dla starych buildów). Zapisz je, zanim wersja trafi do recenzji.
- `release-53` **Usługi na Vercelu** (`services/*`) wdrażamy tylko z CLI. Projekt letters-stats sam podpiął repo (Root Directory „.”), więc każdy push na main wdrażał katalog główny bez `api/` i endpoint odpowiadał 404; zgłoszenia słów czekały w kolejkach telefonów (przeciek, 2026-12-02). Po `vercel deploy`: `vercel project inspect` (Git: Not connected) i `curl` endpointu (403 albo 405, nie NOT_FOUND).
- `release-45` **Usuwanie danych testowych** (zdarzenia statystyk, stare tabele): pytaj przed każdym usunięciem.

## Testy przed wydaniem

- `release-47` Nowy telefon testowy: parowanie, tryb dewelopera, pierwszy build z rejestracją urządzenia. Darmowe buildy wymagają kabla przy każdej aktualizacji, TestFlight nie. Błąd połączenia przy instalacji: ponów samą instalację, bez przebudowy (zapis i przełączniki stanu: `code-11`).
- `release-49` Test z prawdziwym odbiorcą (rodzina z dzieckiem na teście wewnętrznym) dał uwagi, których nie dał żaden test automatyczny. Zaplanuj go przed decyzjami o monetyzacji.
