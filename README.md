# WeekendWay Travel — v2.1

A browser-based weekend-trip planning agent, with live travel search through a private Node.js backend and a scheduled daily deals dashboard on GitHub Pages.

WeekendWay obsługuje wszystkie 15 polskich lotnisk pasażerskich uwzględnionych w konfiguracji: WAW, WMI, KRK, KTW, GDN, WRO, POZ, RZE, LUZ, LCJ, BZG, SZZ, IEG, SZY i RDO.

## Funkcje

- Wyszukiwanie lotów na konkretne daty lub elastyczny weekend w Europie.
- Możliwość wyboru konkretnego lotniska docelowego (kod IATA) albo dowolnego kierunku, liczby dorosłych, lotów bez przesiadek, ceny biletu i oceny hotelu.
- Automatyczne dobranie hoteli dla dat lotów; do 3 różnych kierunków i do 3 hoteli dla każdego.
- Szacowanie kosztów dla jednego dorosłego, z noclegiem i deklarowanymi wydatkami dziennymi. Brak danych nie jest zamieniany na cenę 0.
- Plan wycieczki na każdy dzień, dopasowany do zainteresowań oraz tempa, z lżejszym dniem przylotu i wylotu.
- Kuratorowana baza atrakcji 12 miast oraz możliwość wzbogacenia najwyżej ocenionego wyniku o miejsca z Google Maps. Dla pozostałych nieznanych miast dostępne są kategorie i wyszukiwania na mapie, a nie wymyślone atrakcje.
- Codzienny raport w aplikacji, z datą ostatniego wyszukiwania, kryteriami i ostrzeżeniem o nieaktualności.
- Dotychczasowe funkcje: ręczne porównanie cen, katalog miast, kalkulator budżetu, checklista, eksport planu.

## Uruchomienie lokalne lub w GitHub Codespaces

Wymagany jest Node.js 22 lub nowszy. Nie ma konieczności instalowania Pythona ani pakietów NPM.

1. Załóż bezpłatne konto na [SerpApi](https://serpapi.com/pricing).
2. Otwórz prywatne Codespaces lub lokalny terminal.
3. Skopiuj plik wzorcowy: `cp .env.example .env`.
4. W pliku `.env` ustaw `SERPAPI_KEY` na swój własny klucz. Nigdy nie publikuj go w repozytorium i nie pokazuj go na zrzucie ekranu.
5. Uruchom:

```bash
npm test
npm start
```

Otwórz port 3000 w przeglądarce. **Port Codespaces pozostaw prywatny.** Serwer służy jednemu zaufanemu użytkownikowi i nie ma logowania do publicznego API; nie udostępniaj portu publicznie. Klucz jest używany wyłącznie po stronie serwera. Dostęp do plików serwera jest ograniczony do jawnej listy zasobów publicznych.

Aby pobrać raport również w lokalnej kopii:

```bash
npm run daily
```

## Codzienny raport na GitHub Pages

1. Utwórz repozytorium GitHub i skopiuj do jego katalogu głównego wszystkie pliki projektu, także folder `.github` i pliki zaczynające się kropką.
2. W **Settings → Secrets and variables → Actions → New repository secret** dodaj sekret o nazwie `SERPAPI_KEY` ze swoim kluczem.
3. W **Settings → Pages → Build and deployment → Source** wybierz **GitHub Actions**.
4. W **Actions** wybierz **WeekendWay daily deals and publish**, kliknij **Run workflow**. Pierwsze uruchomienie opublikuje stronę.
5. Otwórz adres GitHub Pages wskazany w wyniku wdrożenia.

Workflow planuje aktualizację około 08:17 w strefie Europe/Warsaw. Standardowe harmonogramy UTC obejmują czas zimowy i letni oraz dwie dodatkowe poranne próby zapasowe; próby przed 08:17 lokalnie są pomijane. Przed zaplanowanym pobraniem sprawdza aktualny publiczny raport: jeśli istnieje już raport z dzisiejszą datą (pomyślny lub częściowy z ofertami), pomija SerpApi i publikację. Ponowne ręczne uruchomienie wymusza odświeżenie. GitHub może opóźnić lub pominąć zadanie; harmonogram nie daje gwarancji konkretnej godziny. Na publicznym, nieaktywnym repozytorium harmonogram może zostać wyłączony po 60 dniach; włącz go ponownie z zakładki Actions. Publikowany jest tylko frontend i raport, bez kluczy i plików serwera.

**Ważne:** GitHub Pages jest hostingiem statycznym. Na publicznej stronie agent filtruje już pobrany raport i generuje plany; nowe dowolne wyszukiwanie na żądanie wymaga prywatnego serwera `npm start`. W trybie lokalnym raport dzienny trzeba pobrać poleceniem `npm run daily`; raport publicznej strony aktualizuje się niezależnie.

## Kryteria codziennego monitoringu

W `monitor-config.json` zapisane są ustawienia harmonogramu. Domyślny raport: Kraków (KRK), Europa, elastyczne weekendy do 3 nocy, 1 dorosły, lot bez przesiadek, cena lotu do 600 PLN, hotel 4/5, szacowany całkowity budżet 1500 PLN i 120 PLN dziennie na osobę. Pozostałe lotniska nadal są dostępne w formularzu; ustaw `origin: ALL`, aby ponownie monitorować całą Polskę. To edytowalne przykładowe ustawienia, nie potwierdzone osobiste preferencje.

- `start` i `end` (opcjonalne): dokładne daty YYYY-MM-DD. Usuń je, aby wrócić do elastycznych weekendów. Daty w przeszłości nie są akceptowane.
- `origin`: ALL lub jeden z kodów lotnisk w Polsce.
- `destination`: pusty (Europa) lub IATA (wymaga dokładnych dat).
- `maxBudget`: orientacyjny budżet jednej osoby lub 0 (bez limitu). Oferty powyżej budżetu są oznaczone, a nie ukryte.
- `maxFlight`: cena z wyników dostawcy (0 = brak filtra).
- `minRating`: ocena hotelu, od 0 do 5.
- `interest`: all, history, art, nature, food.
- `pace`: easy lub full.

Formularz wyszukiwania zapamiętuje własne wybory w przeglądarce. Nie zmienia automatycznie konfiguracji harmonogramu w publicznym repozytorium.

## Źródła i ograniczenia

Dostawca: [SerpApi Google Travel Explore](https://serpapi.com/google-travel-explore-api), [Google Flights](https://serpapi.com/google-flights-api), [Google Hotels](https://serpapi.com/google-hotels-api), [Google Maps](https://serpapi.com/google-maps-api). Aplikacja używa danych zwracanych przez dostawcę, a nie fikcyjnych ofert i nie dokonuje rezerwacji.

Bezpłatny plan SerpApi według cennika sprawdzonego 21.12.2026 oferuje 250 wyszukiwań miesięcznie. Raport z Krakowa zużywa maksymalnie 5 wyszukiwań (1 wyszukiwanie lotów, 3 wyszukiwania hoteli, maksymalnie 1 wyszukiwanie atrakcji), czyli do 155 zapytań w 31-dniowym miesiącu. W trybie ALL maksymalnie 7 zapytań na raport, czyli do 217 miesięcznie. Pełna lista znalezionych lotów pochodzi z tych samych odpowiedzi API; jej wyświetlanie i filtrowanie nie zwiększa limitu. Wyszukiwania ręczne rezerwują dostępny limit na raporty do daty odnowienia, a także mają godzinny cache i limit dwóch prób dziennie w uruchomionym procesie. Konto jest sprawdzane przez bezpłatne Account API; gdy brakuje kredytów, aplikacja pokazuje komunikat. Nie uruchamia płatnego planu. Dodatkowe ręczne uruchomienia workflow wykorzystują limit API.

Ceny są obserwacjami z wyszukiwarki, nie gwarantowanymi cenami rezerwacji. Agent zachowuje wszystkie odrębne znalezione połączenia (usuwa duplikaty według trasy, terminu, przewoźnika i przesiadek) i pokazuje je od najniższej ceny. Noclegi pobiera tylko dla trzech wybranych najtańszych propozycji, więc nie analizuje wszystkich możliwych kombinacji. Pozostałe loty nie mają sprawdzonego noclegu; nie są pełnymi ofertami wyjazdu. W grupowych wyszukiwaniach nie zawsze zostanie zwrócone dokładne lotnisko wylotu; wówczas aplikacja pokazuje grupę lotnisk do weryfikacji. W części wyników nie ma dokładnego powrotnego rejsu lub wspólnej jednostki ceny dla wielu pasażerów. Szacunek sumy dotyczy tylko jednej osoby z pełną ceną hotelu; ceny dla grup należy sprawdzić u sprzedawcy. Niektóre podatki, bagaż, transfer, bilety wstępu i inne opłaty nie są ujęte. Filtr bez przesiadek dotyczy danych i parametrów wyniku dostawcy; weryfikuj również powrót.

Plan atrakcji jest zarysem, nie rozkładem optymalizującym rzeczywiste czasy transportu; nie sprawdza godzin otwarcia, dostępności ani wymagań wjazdowych. Specyficzny kod IATA poza katalogiem może zwrócić nazwę lotniska zamiast miasta. Linki do hoteli są wyszukiwaniami nazwy, dat i miejsca, a nie bezpośrednimi rezerwacjami. Przed zakupem sprawdź wszystkie parametry na stronie dostawcy.

## Testy i struktura projektu

```text
weekendway-travel/
├── index.html, styles.css, agent-ui.js    # nowy widok agenta
├── app.js, destinations.js, travel.js     # wcześniejsze narzędzia
├── agent.js                              # walidacja, API, ranking, plan
├── server.js                             # prywatny backend wyszukiwania
├── monitor-config.json                   # ustawienia dziennego raportu
├── scripts/daily-report.js                # generowanie raportu
├── data/daily-deals.json                  # publiczny raport
├── tests/                                # testy jednostkowe
├── .github/workflows/                    # testy i harmonogram publikacji
├── .env.example, .gitignore
├── package.json, LICENSE, README.md
```

`npm test` wykonuje testy reguł i odpowiedzi API zasymulowanych na fixture'ach. Nie wymaga sekretów. Do rzeczywistego testu integracji potrzebny jest prawidłowy klucz API. Pierwszy test rzeczywistego wyszukiwania wykonaj po konfiguracji sekretu.

Źródła wdrożenia: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [harmonogram GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

MIT — [LICENSE](LICENSE).

## Darmowa wersja w ChatGPT

Skopiuj instrukcje z pliku
[WeekendWay AI — Free Chat Version](prompts/weekendway_free_version.md)
do nowej rozmowy w ChatGPT.

Prompt nie wymaga instalacji aplikacji ani klucza API.
Aktualne wyszukiwanie i harmonogram zależą od
funkcji dostępnych na platformie.
