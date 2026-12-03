# Kotek: koncepcja gry

Stan: propozycja z 2026-12-03 po niezależnej krytyce, właściciel przyjął prototyp z psotami (2026-12-03). Test techniczny (jeden pokój: głaskanie, karmienie, wędka) jest gotowy w `games/kitten/` i działa na iPhonie 15 Pro Max w 60 kl./s. Właściciel po teście: „Super, rozwijamy”. Jego decyzji o rozgrywce z poprzednich gier tu nie trzymamy.

## W jednym zdaniu

Jak **My Cat**, czyli kotek 3D, którego głaszczesz i karmisz, ale **codziennie rano coś przynosi, a Ty decydujesz, na jakiego kota wyrośnie**. Bez abonamentu.

## Pętla

1. **Rano kotek wita Cię z czymś w pyszczku**: skarpetką, dzwonkiem, kluczem sąsiada. Kładzie to pod nogi i patrzy, co zrobisz.
2. **Wybierasz reakcję palcem, nie w menu:** bawisz się z nim rzeczą, zabierasz ją albo głaszczesz go z nią w pyszczku. Następnego dnia zachowuje się inaczej.
3. **Rzecz zostaje w pokoju jako zabawka.** Jedne się toczą, inne szeleszczą, w jednych kotek siada, inne nosi na głowie.
4. W ciągu dnia wpadasz na chwilę: karmienie, głaskanie, wędka. To przyjemność i nastrój kotka, nie obowiązek. Kotek nie choruje i nie umiera.

**Charakter** bierze się z codziennych reakcji, nie z liczby karmień. Cztery potrzeby do zaspokojenia zrobiłyby z każdego kota tego samego kota.

| Dzień | Co nowego |
|---|---|
| 1 | imię, umaszczenie, pierwsza rzecz |
| 2 | kotek pamięta Twoją wczorajszą reakcję |
| 3 | pierwsza cecha charakteru widoczna w ruchu; możliwy drugi kotek |
| 4–30 | krótkie wątki na 3–5 dni (czyj to klucz, skąd ta wstążka), nowe sztuczki, kotek podrasta |
| po 30 | relacja dwóch kotów (psoty we dwoje, zazdrość, spanie razem), pory roku, nowe wątki |

Treść na 60 dni: 60 rzeczy opartych na 6 sposobach zabawy, 8 wątków, 4 charaktery. Jeden szkielet kotka służy wszystkim umaszczeniom i ubrankom.

Skąd gracz wie, że kotek wrócił: najwyżej jedno lokalne powiadomienie dziennie, za zgodą. Później widżet na ekranie telefonu z tym, co kotek właśnie robi.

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

- **Za darmo na zawsze:** pierwszy kotek, jego charakter i codzienne rzeczy.
- **Od 3. dnia jednorazowo „Koci dom”, 29,99 zł:** drugi kotek od razu oraz wypisana lista pokoi i umaszczeń. Później jednorazowe pakiety po 9,99–14,99 zł. Bez abonamentu i bez reklam.
- Oferta w 30. dniu nie miałaby komu się pokazać: mediana gier ma po 28 dniach 0,85% graczy (GameAnalytics, I kw. 2024).
- Założenie do sprawdzenia: przy 1% kupujących z 10 000 pobrań zostaje ok. 2000 zł. Płatna reklama się nie zwróci, więc gra musi roznosić się sama (nagrania kotka do wysłania znajomym).

## Wiek i zasady sklepów

Dla nastolatków i dorosłych, kategoria Symulacja, nie dziecięca. Uroczy kotek przyciąga jednak dzieci (wydawca KleptoCats zapłacił w USA 150 tys. $ za dane zbierane od dzieci), więc budujemy grę tak, żeby przeszła też jako dziecięca: bez reklam i identyfikatorów, z bramką rodzica przed zakupem, a kotek nigdy nie prosi o zakup.

## Następny prototyp (1–2 dni)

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
