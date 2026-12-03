# Zlecenie na noc: Kotek, 2026-12-03

Gra: `games/kitten`
Koniec zmiany: 06:30
Legion: tak (grafiki i modele 3D)

Właściciel (2026-12-03, 21:30): „chcę żebyś zaczął to wszystko robić przez całą noc, cała odpowiedzialność będzie na was, zróbcie jak najwięcej, sam oceniaj efekt. Korzystaj z Legiona do generowania 3D i grafik.” Przyjęty plan: `docs/kotek.md`, sekcja „Ekosystem kotka”.

## Cel nocy

Z jednego pokoju z głaskaniem ma powstać tamagotchi w całym mieszkaniu: opieka, balans, choroby, zabawy i postęp, grywalne na iPhonie.

## Zadania

### 1. Symulacja życia kotka
- **Co:** potrzeby, karmy, waga, kuweta, nastrój, choroby, guziki, czas poza grą; czysta logika w `sim/` z testami i botem.
- **Gotowe, gdy:** testy przechodzą; bot „normalny opiekun” trzyma wagę i zdrowie przez 30 dni, „rozpieszczający” ma grubego kotka po ok. 4 dniach, „niedbały” ma bałagan i obrażonego kotka, ale zawsze może to naprawić.

### 2. Modele 3D i ikony
- **Co:** meble i przedmioty czterech pomieszczeń, rzeczy do opieki, ikony.
- **Gotowe, gdy:** arkusz podglądu w stylu i palecie gry, budżet trójkątów dotrzymany.
- **Kto:** agent na Legionie (Blender, Flux, TRELLIS)

### 3. Mieszkanie
- **Co:** salon, kuchnia, łazienka, sypialnia; kamera przesuwana palcem; kotek chodzi wszędzie i używa przedmiotów.
- **Gotowe, gdy:** na zrzutach widać cztery urządzone pomieszczenia i kotka na meblach.
- **Zależy od:** 2

### 4. Opieka w 3D
- **Co:** miski i cztery karmy, kuweta ze sprzątaniem, tycie na modelu, psoty z głodu, nudy i brudu, smutek i obrażanie.
- **Zależy od:** 1, 3

### 5. Zdrowie
- **Co:** sześć chorób widocznych na kotku, badanie, apteczka, kąpiel, szczotkowanie, weterynarz.
- **Zależy od:** 4

### 6. Zabawy i sztuczki
- **Co:** wędka, laser, piłka, karton, mysz, sztuczki za przysmaki; różne spalanie.
- **Zależy od:** 3

### 7. Postęp
- **Co:** guziki, sklep z meblami i karmą, dorastanie.
- **Zależy od:** 4

### 8. Kontrola i wersja na iPhone'a
- **Co:** playtester, recenzja kodu, balans, instalacja na iPhonie właściciela, raport.

## Decyzje z góry

- Wygląd, nazwy, liczby → wybiera noc („sam oceniaj efekt”), raport wymienia wybory, które łatwo odwrócić.
- Śmierć kotka → nie ma; najgorzej weterynarz na dobę.
- Leki i guziki za prawdziwe pieniądze → nie. Zakupów w aplikacji w tym etapie nie ma.
- Zadanie za duże → najmniejsza działająca część, reszta w raporcie.

## Dodatkowe zgody na tę noc

- Instalacja na iPhonie właściciela (nie w sklepach). iPhone Sofii bez zmian: trwa tam test wieczór → ranek.
- Legion: generowanie. Bez instalacji, pobierania modeli i usuwania plików.
