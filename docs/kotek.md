# Kotek: koncepcja gry

Stan na 2026-12-04: cały ekosystem z planu poniżej działa w `games/kitten/` (nocna zmiana, raport: `docs/night/2026-12-03-kitten/report.md`). Czeka na ocenę właściciela na telefonie. Jego decyzji o rozgrywce z poprzednich gier tu nie trzymamy.

## W jednym zdaniu

**Tamagotchi w prawdziwym 3D:** opiekujesz się kotkiem w całym mieszkaniu i pilnujesz równowagi, bo zaniedbany albo rozpieszczony kotek rozrabia. Bez reklam i abonamentu.

## Ekosystem kotka (plan z 2026-12-03)

Właściciel: najpierw cały ekosystem (kuweta, karma, tycie, złość z głodu, zabawy, większe mieszkanie). Kotek wychowywany we dwoje i album psot jako następny krok odrzucone. Liczby są startowe, do strojenia botem.

### Potrzeby

Stan widać po kotku i po mieszkaniu. Pasków na ekranie nie ma na stałe; pokazują się po dotknięciu ikony.

| Potrzeba | Jak ją widać | Gdy ją zaniedbasz |
|---|---|---|
| Jedzenie | brzuszek, pusta miska, miauczenie przy kuchni | przewraca miskę, kradnie ze stołu, na końcu rozrywa worek karmy i sam się przejada |
| Kuweta | grudki w żwirku, muszki | załatwia się w doniczce albo na dywanie |
| Zabawa | gania, zaczepia, ziewa z nudów | drapie kanapę, wisi na zasłonie, zrzuca rzeczy |
| Czułość | łasi się albo odwraca tyłem | obraża się i trzeba go przeprosić |

Każda psota mówi, czego kotkowi brakuje. Charakter (łobuz, pieszczoch) decyduje, jak mocno psoci.

### Balans: każda pomoc ma skutek uboczny

| Co robisz | Pomaga | Skutek uboczny |
|---|---|---|
| Karmisz | syty, spokojny | tyje, szybciej brudzi kuwetę |
| Dajesz przysmak | od razu się godzi, uczy się sztuczek | tyje najszybciej i zaczyna żebrać |
| Bawisz się | chudnie, cieszy się | głodnieje i męczy się |
| Głaszczesz | ufa Ci | przegłaskany łapie zębami za palec |

Kotek żebrze także wtedy, gdy jest najedzony. Gracz uczy się odróżniać głód od udawania.

**Waga ma pięć stopni:** chudy, szczupły, w sam raz, puszysty, gruby. Gruby kotek kołysze się, nie wskoczy na parapet i klinuje się w kartonie. Trzy posiłki i jedna zabawa dziennie trzymają wagę; pięć posiłków bez zabawy daje puszystego po 2 dniach i grubego po 4.

| Karma | Działanie |
|---|---|
| Sucha | zawsze za darmo, zwykła |
| Mokra | duża radość, bardziej brudzi kuwetę |
| Ryba | syci i prawie nie tuczy, najdroższa |
| Przysmak | do sztuczek i na zgodę, tuczy |

**Czas:** prawdziwy, 2–3 wizyty dziennie po kilka minut. Kotek choruje, ale nie umiera. Po długiej nieobecności czekają najwyżej trzy rzeczy do naprawienia i obrażony kotek.

### Zdrowie i nastrój

Choroba prawie zawsze ma przyczynę w opiece i dzień wcześniej daje znak. Naraz jest jedna.

| Choroba | Skąd | Co widać | Leczenie |
|---|---|---|---|
| Zatrucie | zepsute jedzenie w misce, kradzież ze stołu, pogryziona roślina | zielonkawy pyszczek, wymioty, leży | wyrzucić zepsute, węgiel, dzień lekkiej diety |
| Ból brzucha | przejedzenie | twardy brzuszek, marudzi | masaż brzuszka palcem, bez przysmaków |
| Pchły | brudne legowisko | drapie się, skaczące kropki na futrze | kąpiel w pianie i wyczesanie |
| Grzybica skóry | brudna kuweta, mokre futro | łysy placek na futrze | maść wcierana przez 3 dni |
| Kłaczek | brak szczotkowania | kaszle | pasta i szczotkowanie |
| Przeziębienie | niewysuszony po kąpieli, otwarte okno | kicha, szkliste oczy | krople, koc i spokój |

- **Badanie:** gracz ogląda kotka lupą, termometrem i stetoskopem; dopiero wtedy pojawiają się leki i sam wybiera jeden. Zły lek nie zużywa się, ale choroba trwa 4 godziny dłużej.
- **Apteczka:** leki kupuje się za guziki. Darmowy domowy sposób działa zawsze, tylko wolniej, więc brak guzików nie blokuje leczenia. Leków nigdy nie sprzedajemy za prawdziwe pieniądze.
- **Nieleczony kotek** po pięciu dniach jedzie na dobę do weterynarza i wraca w kołnierzu.
- **Smutek** to nie choroba i nie ma na niego leku: kotek siedzi w kącie, ma klapnięte uszy, nie chce jeść. Przyczyny: samotność, nuda, choroba. Pomaga czas razem i ulubiona zabawka.

### Mieszkanie

Cztery połączone pomieszczenia i balkon. Przesuwasz palcem po tle, żeby się rozejrzeć; kotek chodzi sam wszędzie.

| Pomieszczenie | Przedmioty i co kotek z nimi robi |
|---|---|
| Salon | drapak z półkami (wspina się), kanapa (śpi albo drapie), parapet (ogląda ptaki), karton (chowa się), doniczka (kopie) |
| Kuchnia | miski, szafka z karmą (próbuje otworzyć), blat (kradnie jedzenie), zlew (pije kapiącą wodę) |
| Łazienka | kuweta, pralka (patrzy, jak się kręci), papier toaletowy (rozwija) |
| Sypialnia | łóżko (śpi na Twojej poduszce), szafa (wchodzi do środka), robot sprzątający (jeździ na nim) |
| Balkon | ogródek w trzech doniczkach, barierka (ogląda okolicę), hamak, bańki mydlane |

### Zabawy

Wędka, laser, aportowanie piłki, chowany w całym mieszkaniu, mysz pod kołdrą, bańki na balkonie, sztuczki za przysmaki (łapa, obrót, skok przez obręcz). Różnią się tym, ile spalają i jak bardzo męczą.

Dwie minigry mają wynik i rekord: **Rybki** w kuchni (40 sekund, kotek biegnie za palcem, złota rybka daje więcej, ogórek straszy) i **Kubki** w sypialni (myszka pod jednym z trzech kubków, druga pomyłka kończy grę). Razem dają najwyżej 4 guziki dziennie, niezależnie od sposobu zakończenia.

### Postęp

- **Guziki** zamiast monet: kotek znajduje je w mieszkaniu i przynosi w pyszczku, więcej po dniu w równowadze. Kupujesz za nie lepszą karmę, meble i zabawki. Guzików nie sprzedajemy za pieniądze.
- Kotek rośnie: po kilku tygodniach z malucha robi się młody kot. Poranna rzecz w pyszczku zostaje.

### Co jest w grze, a nie było w planie

| Element | Jak działa |
|---|---|
| Futerka | sześć do wyboru na karcie z imieniem; które będą płatne, decyduje właściciel |
| Życzenia | dwa przy pierwszej wizycie dnia, trzecie później; spełnione dają 2 guziki |
| Poranne rzeczy | 12 podarunków; na podłodze leży 5 ostatnich, starsze są w koszyku |
| Zdjęcia i album | 12 zdjęć, najnowsze wisi na lodówce |
| Naklejki | 18 celów, każdy do trzech gwiazdek (4, 8 i 12 guzików); ok. 32 gwiazdki w 3 miesiące |
| Czapki, skrzydła, chustki, tapety, podłogi, dywany, karmnik, girlanda | sklep za guziki, cały w ok. 11 tygodni |
| Dział „Wymarzone” | domek grzybek, pianino, lodówka truskawka, tęczowa kanapa, wanna muszla, blat jak tort, królewskie łóżko, kwitnąca wiśnia (50–120 guzików): cel na trzeci miesiąc |
| Dział „Na przyjęcie” | balony (8 guzików), słoik świetlików (10) i deszcz gwiazd nad balkonem (12), do kupienia wiele razy, więc guziki są potrzebne także po wykupieniu sklepu |
| Dorastanie | co kilka dni centymetr, od 14 do 24 cm w 28 dni, po 2 guziki za każdy |
| Pory roku i dnia | 15 widoków za oknem i balkonem, światło płynnie przechodzi w zachód i noc |
| Ogródek | trawka 20 godz., kocimiętka 36 godz., słonecznik 60 godz.; nic nie usycha na zawsze |
| Pory roku i pogoda | widok za oknem, śnieg i deszcz, w dzień rudzik na parapecie |
| Dni specjalne | Mikołajki, Wigilia, Nowy Rok, Dzień Kota, Dzień Zwierząt, każdy okrągły miesiąc razem |

### Etapy (wszystkie cztery mają działającą wersję)

1. **Opieka:** salon, kuchnia i łazienka, cztery potrzeby, kuweta ze sprzątaniem, cztery karmy, waga widoczna na kotku, psoty z głodu, nudy i brudu, smutek.
2. **Zdrowie:** sześć chorób, badanie, apteczka, kąpiel i szczotkowanie, guziki na leki i karmę.
3. **Życie w mieszkaniu:** sypialnia, pozostałe przedmioty i zabawy, sztuczki.
4. **Postęp:** sklep z meblami, dorastanie.

Liczby pilnuje bot: `node src/sim/crowd.ts 150` (gracze i ich błędy) i `node src/sim/balance.ts 150` (ekonomia).

## Rynek (sprawdzone 2026-12-03)

| Gra | Skala | Wniosek |
|---|---|---|
| My Cat (2019, mały wydawca) | USA 109 tys. ocen, PL 1,7 tys.; szacunek Sensor Tower: ok. 53 tys. $ tygodniowo w USA na koniec 2025 | ludzie chcą kotka „jak prawdziwy”; skarżą się na opłaty (abonament 4,99–12,99 $ tygodniowo) i reklamy |
| KleptoCats (2016) | USA 32 tys. ocen, 4,8 | kot przynoszący rzeczy działa, ale z rzeczą „nie ma co robić poza patrzeniem” |
| Finch | USA 782 tys. ocen, 4,9 | zwierzak wracający z opowieściami i niczego niewymuszający |
| Widgetable | USA 390 tys., PL 5,7 tys. | siła widżetu; opieka nie może być obowiązkiem |
| Peridot (Niantic) | ok. 2,9 mln $ przez cały czas, zamykany w 2026 | po dorośnięciu zwierzaka „niewiele zostaje do roboty” |

Ostrzeżenie: w próbce z polskiego App Store żadna z 21 podobnych gier wydanych od 2025 roku nie przekroczyła 100 ocen. Wyjątek spoza tej próbki: I Am Cat (2025), gra o psoceniu jako kot, ma w Polsce 2837 ocen. KleptoCats ma ich w Polsce tylko 203. Żaden z naszych pomysłów nie jest nowy osobno. Nowe ma być połączenie: kotek fizycznie bawi się tym, co przyniósł, w stylu, którego go nauczyłeś.

## Zarabianie

- **Za darmo na zawsze:** pierwszy kotek, całe mieszkanie z opieką i zabawami oraz codzienne rzeczy.
- **Od 3. dnia jednorazowo „Koci dom”, 29,99 zł:** drugi kotek, balkon z ogródkiem i umaszczenia (w wersji z nocy oba są darmowe; podział ustala właściciel). Później jednorazowe pakiety po 9,99–14,99 zł. Bez abonamentu i bez reklam.
- Oferta w 30. dniu nie miałaby komu się pokazać: mediana gier ma po 28 dniach 0,85% graczy (GameAnalytics, I kw. 2024).
- Założenie do sprawdzenia: przy 1% kupujących z 10 000 pobrań zostaje ok. 2000 zł. Płatna reklama się nie zwróci, więc gra musi roznosić się sama (nagrania kotka do wysłania znajomym).

## Wiek i zasady sklepów

Dla nastolatków i dorosłych, kategoria Symulacja, nie dziecięca. Uroczy kotek przyciąga jednak dzieci (wydawca KleptoCats zapłacił w USA 150 tys. $ za dane zbierane od dzieci), więc budujemy grę tak, żeby przeszła też jako dziecięca: bez reklam i identyfikatorów, z bramką rodzica przed zakupem, a kotek nigdy nie prosi o zakup.

## Pierwszy prototyp (gotowy, sprzed planu ekosystemu)

Pytanie: **czy rano ktoś sam otworzy grę, żeby sprawdzić, co kotek przyniósł?**

- W środku: zapis, imię, powitanie z rzeczą w pyszczku, 5 rzeczy do zabawy, jedna reakcja dziennie ze skutkiem następnego dnia, dwa charaktery różne w ruchu. Prawdziwy czas.
- **Psoty:** kotek zrzuca kubek ze stolika (dotknięty w porę przestaje) i kradnie rzecz, a Ty go łapiesz. Łobuz psoci często, pieszczoch zamiast tego przynosi rzeczy i ugniata łapkami. Zatrzymana psota uspokaja kotka, udana rozzuchwala, ale dopiero od następnego dnia.
- **Gesty zamiast menu:** głaskanie z rzeczą w pyszczku, wyciągnięcie jej i rzut albo odłożenie do koszyka. Odłożoną rzecz kotek rano wyciąga z powrotem.
- **Podpowiedzi:** karta u góry pokazuje trzy gesty, ręka na ekranie pokazuje, jak wyciągnąć rzecz, a pasek liczy głaskanie.
- **Rzeczy:** skarpetka, kaczuszka, czapeczka, piłka z dzwonkiem, klucz sąsiada.
- Poza: potrzeby, album, sklep, ubranka, umaszczenia, dorastanie, drugi kot, zakupy, powiadomienia, widżet.
- **Panel testowy** (trzy kropki, tylko buildy z `VITE_TEST=1`): następny ranek, łobuz, pieszczoch, od nowa, godziny otwarć gry.
- Stan: prototyp gotowy i wgrany na iPhone'a właściciela 2026-12-03 (60 kl./s). Testu na dwóch telefonach jeszcze nie było.
- Test: wieczorem na dwóch telefonach. Czy rano ktoś otworzy grę sam i czy druga osoba odróżni charaktery bez podpowiedzi. Jeden ranek to sygnał, nie dowód.
