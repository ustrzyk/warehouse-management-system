# 03 – Testy E2E aplikacji webowej Warehouse Management System

**Proces od przyjęcia do wysyłki: PASS.** Z przyjętych 12,5 q03 pracownik pobrał 2 i 3 q03. Zamówienie i wysyłka mają status `Shipped`. Po przesunięciu palety na `QA03-L2` pozostało 7,5 q03. Interfejs, odpowiedzi API i SQL Server potwierdziły ten wynik.

**Ocena interfejsu: FAIL.** Kompletacja pokazuje `szt.` zamiast jednostki produktu. Część błędów biznesowych i sieciowych nie jest poprawnie opisana po polsku. Nie stwierdzono błędu rozliczenia ilości. Nie zmieniano kodu aplikacji.

| Pole | Wartość |
|---|---|
| Data i wersja | 17.12.2026, czas lokalny UTC+01:00, `main`, `9fe853b` |
| Przeglądarka | Widoczne karty Chromium w VS Code, sterowanie Playwright, bez instalowania dodatkowych pakietów |
| Usługi | React/Vite `http://localhost:5173` → `/api` → ASP.NET Core `https://localhost:7163` → SQL Server `WarehouseDb_QA` |
| Izolacja | Proces API 36508: wskazanie bazy QA w konfiguracji uruchomienia i aktywne połączenie wyłącznie z `WarehouseDb_QA`. [Opis środowiska](00-environment.md) |
| Dane | Nowe rekordy `QA03` i powiązane dokumenty automatyczne. Pozostawiono je w QA. Nie usuwano danych ani nie zmieniano haseł kont źródłowych. |
| Dowody | [Lokalny katalog web-03](../artifacts/web-03/) jest ignorowany przez Git. Zawiera dane testowe i eksporty audytów; nie należy go publikować. |

## 1. Wyniki i granice testu

| Kontrola | Wynik | Zakres potwierdzony wykonaniem |
|---|---|---|
| Logowanie i menu | PASS | 3 role; administrator, kierownik i pracownik widzieli odpowiednio 9, 8 i 6 raportów |
| Przyjęcie, odłożenie, wydanie, wysyłka, przesunięcie | PASS | Dwa pobrania, dwa różne identyfikatory żądania, jeden ruch między lokalizacjami |
| Duplikaty | PASS | 11 rodzajów konfliktów przy tworzeniu; po jednym rekordzie dla każdego klucza testowego |
| Brakujące rekordy | PASS | 14 widoków z alertem, 18 odpowiedzi HTTP 404 |
| Powrót po utracie łączności | PASS | 25/25 widoków wróciło do danych po zdjęciu blokady i użyciu przycisku odświeżania |
| Eksport i dane raportów | PASS | 9 CSV, 9 XLSX, 1454/1454 komórki danych zgodne między formatami; 153/153 wiersze zgodne z SQL na wybranych polach |
| Podgląd wydruku | PASS | 9/9 widoków z tabelą i zdarzeniem `beforeprint` |
| Układ strony | PASS | 31 widoków × 4 rozmiary = 124 pomiary bez poziomego przepełnienia dokumentu |
| Jednostka i język komunikatów | FAIL | Trzy odtwarzalne problemy opisane w sekcji 8 |
| Pełna ocena wizualna ze zrzutów | BLOCKED | Przy przechwytywaniu części obrazów przeglądarka zmieniła obszar renderowania |
| Fizyczne drukowanie, zapis PDF i otwarcie w aplikacji Excel | NOT RUN | Sprawdzono podgląd i pliki, nie urządzenie ani aplikację biurową |

Wiersze opisują różne kryteria, nie sumę niezależnych przypadków. **PASS** dotyczy wyłącznie wymienionych czynności. **FAIL** oznacza zaobserwowaną niezgodność, **BLOCKED** – brak warunków do wiarygodnego wykonania, **NOT RUN** – czynność niewykonaną.

Operacje wykonywano na formularzach i tabelach przez kliknięcia, aktywację klawiszem Enter, wybór opcji, wpisywanie wartości i obsługę okien potwierdzenia. W razie przesunięcia współrzędnych po zmianie rozmiaru używano również aktywacji kontrolki w DOM. Żadnego zapisu biznesowego nie zastąpiono wywołaniem API ani poleceniem SQL. Dodatkowe przejścia między trasami w aktywnej sesji wykonano przez historię przeglądarki i `popstate`; testy pełnego wczytania adresu opisano osobno.

## 2. Role, adresy URL i sesja

| Rola | Potwierdzone operacje i ograniczenia |
|---|---|
| [Administrator](../artifacts/web-03/admin.png) | Użytkownicy, tworzenie i dezaktywacja konta QA, formularze struktury, wszystkie raporty, oba audyty, eksport i druk |
| [Kierownik](../artifacts/web-03/manager.png) | Tworzenie i edycja katalogów oraz struktury, zamówienie, zwolnienie, przygotowanie i potwierdzenie wysyłki. Raport pracowników i historia palet dostępne. Brak menu użytkowników; `/users`, `/users/new` i audyt użytkowników prowadziły do pulpitu |
| [Pracownik magazynu](../artifacts/web-03/worker.png) | Szczegóły słowników bez edycji, przyjęcie, paleta, odłożenie, przesunięcie, pobrania. [Podgląd wysyłki](../artifacts/web-03/worker-shipment.png) bez potwierdzania. Brak zarządzania użytkownikami, raportu pracowników i obu audytów |

- **PASS – uprawnienia UI.** Pracownik na trasach tworzenia produktów, kategorii, jednostek, partii, magazynów, stref, lokalizacji i zamówień oraz `/products/27/edit` otrzymał „Brak uprawnień” bez formularza. Wejście na `/users` lub trzy niedostępne raporty przekierowało go do pulpitu. Sprawdzono też logowanie po wejściu na `/users` jako pracownik i na `/reports/user-audit-events` jako kierownik. To test aplikacji webowej, nie niezależna ocena autoryzacji wszystkich endpointów.
- **PASS – Wstecz i Dalej.** Ze szczegółów wracano do list, a z raportów do katalogu. W szczegółach użytkownika QA sprawdzono też „Dalej”. Dodatkowo po 26 przejściach SPA „Wstecz” wróciło 26 razy do widoku wyjściowego. Strefy i lokalizacje dopisały do adresu odpowiednio `warehouseId=6` oraz `warehouseId=6&zoneId=8`; widoczne były 1 strefa i 2 lokalizacje.
- **PASS – bez sesji.** Bezpośrednie otwarcie 27 adresów oraz ponowne wczytanie każdego z nich: 27/27 + 27/27 odpowiedzi dokumentu HTTP 200, zachowany adres, widoczny formularz logowania, bez nawigacji magazynowej i wierszy danych. Zakres: pulpit, 14 list i widoków danych z sekcji 3, kompletacja, zmiana hasła, katalog raportów i 9 raportów.
- **PASS – ponowne logowanie wymagane po przeładowaniu.** Kierownik na [zamówieniu 18](../artifacts/web-03/before-reload.png) po pełnym odświeżeniu zobaczył [logowanie](../artifacts/web-03/after-reload.png) pod tym samym adresem. Administrator na [wynikach audytu](../artifacts/web-03/admin-report-reload.png) przeszedł z 5 widocznych wierszy do logowania bez tabeli. Sesja webowa jest w pamięci komponentu, nie jest trwale przywracana. Nie utożsamiano tego z przyciskiem „Odśwież” w aplikacji.
- **PASS – wylogowanie.** Pracownik: lista 8 palet → „Wyloguj” → logowanie na `/` → „Wstecz” do `/account/change-password`, nadal logowanie, bez danych. Sprawdzono też blokadę zapisu niekompletnej zmiany hasła i anulowanie bez zmiany hasła.

## 3. Ekrany, formularze i dane

Każdy z poniższych ekranów otwarto i sprawdzono ładowanie. Listy dostępne dla trzech ról przejrzano w każdej z nich. Operacje zapisu rozdzielono między role, nie powtarzano każdej mutacji trzema kontami. W tabeli „strony” oznaczają rzeczywiste przejście dalej i powrót z kontrolą pierwszego wiersza.

| Ekran | Wyszukiwanie, filtry, strony | Szczegóły i operacje wykonane w UI |
|---|---|---|
| Pulpit | Przegląd i „Szybki dostęp” | Ostatnie dokumenty, skróty, wejście pracownika do kompletacji |
| Produkty | `QA03`, 1 nieaktywny, strony | ID 27, `QA03-P`, utworzenie i edycja nazwy, kategoria 9, jednostka 3; zapis pustego formularza zablokowany |
| Kategorie | `QA03`, 1 nieaktywna, strony | ID 9, `QA03-C`, utworzenie, szczegóły, zmiana nazwy |
| Jednostki miary | `QA03`, brak nieaktywnych; sortowanie po kodzie `BOX, PCS, QA03` i odwrotnie | ID 3, kod `QA03`, symbol `q03`, utworzenie i edycja |
| Partie | `QA03`, brak nieaktywnych, strony, odwrócenie sortowania numeru | ID 27, `QA03-B`, utworzenie, ważność zmieniona na 02.12.2028; odrzucono produkcję późniejszą niż ważność |
| Magazyny | `QA03`, brak nieaktywnych | ID 6, `QA03-W`, utworzenie i edycja nazwy |
| Strefy | `QA03`, magazyn 6, brak nieaktywnych | ID 8, `QA03-Z`, utworzenie, edycja i podgląd przez pracownika, powrót do magazynu 6 |
| Lokalizacje | `QA03`, magazyn 6 i strefa 8, brak nieaktywnych | ID 37 `QA03-L1`, edycja opisu; ID 38 `QA03-L2` jako cel ruchu. Anulowanie zachowało zakres listy |
| Palety | Numer LE, strony, wyszukiwanie celu ruchu | Ręczna LE 27 i automatyczna LE 28, pozycje, partia, odłożenie, przesunięcie i historia |
| Przyjęcia | `QA03`, 4 szkice, strony | Dokument 10; blokada zatwierdzenia pustego dokumentu, pozycja, duplikat i zatwierdzenie |
| Zamówienia | `QA03`, 9 szkiców, 8 na pierwszej stronie, strony | Zamówienie 18; odrzucona ujemna ilość, dodanie 5, próba zwolnienia przed i po odłożeniu |
| Kompletacja | Wyszukanie [nieistniejącej LE](../artifacts/web-03/picking-unknown.png), następnie właściwej palety i partii | Walidacja 0, 6 i 20 przy pozostałych 5; postęp, dwa pobrania, historia i zniknięcie zakładki pobierania |
| Wysyłki | `ORD-MOBILE-001`, filtr skompletowanych zamówień: 6 w chwili próby | Przygotowanie, szczegóły, anulowanie potwierdzenia, potwierdzenie i brak ponownego przycisku |
| Stany fizyczne | `QA03`, filtr `QA03-W`: 1 produkt, strony | Odczyt stanu z magazynu testowego |
| Dostępność | `QA03-P`, wybór magazynu, czyszczenie, strony | [Zakładka w stanach](../artifacts/web-03/availability.png) i raport: 7,5 fizycznie, 0 zapotrzebowania, 7,5 wolne |
| Użytkownicy | 6 na jednej stronie; na liście nie było pól wyszukiwania ani filtrów | Nowe konto „Tester QA03”, pracownik; zakładki roli, sesji, resetu i statusu. [Dezaktywacja](../artifacts/web-03/user-disabled.png), [audyt SQL](../artifacts/web-03/user-events.json): `UserCreated` 78 i `AccountDeactivated` 79 |

**PASS – walidacja i anulowanie.** Sprawdzono wymagane pola i wyjście bez zapisu z formularzy tworzenia produktu, kategorii, jednostki, partii, magazynu, strefy, lokalizacji, palety, przyjęcia, zamówienia i użytkownika. W formularzu konta wykryto 4 niepoprawne pola oraz komunikat „Podane hasła nie są identyczne.”. Sprawdzono czyszczenie wyszukiwania na listach z taką kontrolką.

**PASS – duplikaty.** Próby ponownego użycia kodów 7 słowników i struktury, numeru LE, przyjęcia, zamówienia i adresu konta zakończyły się HTTP 409. Formularze pokazały błąd. [SQL po próbach](../artifacts/web-03/unique.json): po 1 rekordzie dla 11 kluczy i 1 wysyłka dla zamówienia 18. Przykłady: [produkt](../artifacts/web-03/duplicate-products.png), [partia](../artifacts/web-03/duplicate-batches.png), [lokalizacja](../artifacts/web-03/duplicate-locations.png), [zamówienie](../artifacts/web-03/duplicate-orders.png). Oddzielnie sprawdzono [duplikat pozycji przyjęcia](../artifacts/web-03/receipt-duplicate.png).

**BLOCKED – druga strona** jednostek, magazynów, stref i lokalizacji w wybranym zakresie oraz użytkowników: za mało danych. Na liście obsługi wysyłek nie było przycisku „Następna”. Poza jednostkami i partiami nie potwierdzono innych przełączników sortowania na sprawdzonych listach; nie zaliczano stałej kolejności jako testu sortowania.

## 4. Ścieżka towaru – UI, odpowiedzi API i SQL

| Etap | Rzeczywisty wynik | Dowód |
|---|---|---|
| Przyjęcie `GR-QA03-001` | `0` i `1,0001` odrzucone. Przyjęto `12,5` produktu `QA03-P`, partia `QA03-B`. Powstała `LE-GR-00000010-AUTO` | [UI](../artifacts/web-03/received.png) |
| Zwolnienie przed odłożeniem | HTTP 409, dostępne 0, zamówione 5. `ORD-QA03-001` pozostało `Draft`, paleta `Created`, bez lokalizacji | [Komunikat](../artifacts/web-03/order-no-stock.png), [SQL](../artifacts/web-03/before-store.json) |
| Odłożenie i ponowne zwolnienie | `Stored`, lokalizacja 37, zapas 12,5. Następnie `Released`, rewizja 2 | [SQL po odłożeniu](../artifacts/web-03/after-store.json), [po zwolnieniu](../artifacts/web-03/released.json) |
| Pobranie 2 | HTTP 200, 2/5, pozostało pobrać 3, na palecie 10,5, zamówienie `Released` | [UI](../artifacts/web-03/partial.png), [SQL](../artifacts/web-03/partial.json) |
| Pobranie 3 | HTTP 200, 5/5, automatyczne `Completed`, na palecie 7,5. Operacje 15 i 16, dwa różne `RequestId`, obie przypisane do pracownika | [Historia](../artifacts/web-03/picking-done.png), [SQL](../artifacts/web-03/completed.json) |
| Przygotowanie `SHP-00000018` | `Prepared`, zamówienie `Completed`, rewizja 4. Odrzucenie okna potwierdzenia nie zmieniło statusów | [UI](../artifacts/web-03/shipment-prepared.png), [SQL](../artifacts/web-03/prepared.json) |
| Potwierdzenie wysłania | `Shipped` na obu dokumentach, rewizja 5, nadal 2 pobrania i 7,5 na palecie | [UI](../artifacts/web-03/shipped.png), [SQL](../artifacts/web-03/shipped.json) |
| Przesunięcie LE 28 | HTTP 201, ruch 6 z `QA03-L1` do `QA03-L2`, status `Stored`, ilość bez zmian. Audyt 16 `Moved` po dwóch `Picked` | [Historia](../artifacts/web-03/movement.png), [SQL ruchu](../artifacts/web-03/moved.json), [zdarzenia](../artifacts/web-03/final-events.json) |
| Niezależna paleta ręczna `LE-QA03-001` | Odrzucone `0` i `1,0001`; dodano `1,25` tej samej partii. `Created`, brak lokalizacji, nie zwiększyła dostępności magazynu | [Pozycja](../artifacts/web-03/manual-item.png), [obie palety](../artifacts/web-03/final-pallets.json) |

Odczyty wykonane przez przeglądarkę po operacjach, wybrane pola odpowiedzi GET:

| Ścieżka | HTTP | Kod / numer | Status i pole dodatkowe |
|---|---:|---|---|
| `/api/logistic-units/28` | 200 | `LE-GR-00000010-AUTO` | `Stored`, `storageLocationId=38` |
| `/api/goods-receipts/10` | 200 | `GR-QA03-001` | `Received` |
| `/api/warehouse-orders/18` | 200 | `ORD-QA03-001` | `Shipped`, `shippedAtUtc=2026-12-17T19:59:54.954772` |
| `/api/shipments/4` | 200 | `SHP-00000018` | `Shipped`, `shippedAtUtc=2026-12-17T19:59:54.954` |

[Końcowe zestawienie SQL](../artifacts/web-03/final-flow.json) potwierdza wartości. Różna precyzja ułamka sekundy jest widoczna także w SQL. Czas wysyłki w UI 20:59:54 odpowiada 19:59:54 UTC. Dla pobrań 20:56:37 i 20:57:35 odpowiadają 19:56:37 i 19:57:35 UTC. Nie stwierdzono przesunięcia względem lokalnego czasu zimowego.

## 5. Raporty, CSV, Excel i wydruk

**PASS – wszystkie 9 raportów.** Wyniki wygenerowano z interfejsu. Litery oznaczają role z dostępem: A – administrator, K – kierownik, P – pracownik. Eksporty wykonano jako administrator. Pierwsze trzy kolumny liczbowe dotyczą tej samej próby. Druk odbył się później, po części zapisów QA, dlatego przedstawiał inny stan.

| Raport | Role | CSV | XLSX | Zgodne z SQL | Wiersze podglądu druku | Sprawdzone pola SQL |
|---|---|---:|---:|---:|---:|---|
| [Dostępność](../artifacts/web-03/admin-reports-stock.png) | A K P | 27 | 27 | 27 | 28 | magazyn, produkt, stan, zapotrzebowanie, wolny zapas |
| [Przyjęcia](../artifacts/web-03/admin-reports-receipts.png) | A K P | 9 | 9 | 9 | 10 | numer, magazyn, status, ID palety |
| [Wysyłki](../artifacts/web-03/admin-reports-shipments.png) | A K P | 3 | 3 | 3 | 3 | wysyłka, zamówienie, status |
| [Kompletacja](../artifacts/web-03/admin-reports-picking.png) | A K P | 8 | 8 | 8 | 8 | zamówienie, magazyn, status |
| [Pobrania z palet](../artifacts/web-03/admin-reports-picking-operations.png) | A K P | 14 | 14 | 14 | 14 | ID, zamówienie, produkt, LE, ilość |
| [Pobrania według pracowników](../artifacts/web-03/admin-reports-picking-workers.png) | A K | 1 | 1 | 1 | 1 | pracownik, liczby pobrań, zamówień i produktów |
| [Przesunięcia](../artifacts/web-03/admin-reports-logistic-unit-movements.png) | A K P | 5 | 5 | 5 | 5 | ID, LE, lokalizacja źródłowa i docelowa |
| [Historia palet](../artifacts/web-03/admin-reports-logistic-unit-events.png) | A K | 9 | 9 | 9 | 13 | ID, LE, typ, obie lokalizacje |
| [Logowania i zmiany na kontach](../artifacts/web-03/admin-reports-user-audit-events.png) | A | 77 | 77 | 77 | 79 | ID, typ zdarzenia, użytkownik docelowy |
| **Razem** | | **153** | **153** | **153** | **161** | |

- **Pliki:** [18 eksportów](../artifacts/web-03/exports/). Zweryfikowano integralność ZIP każdego XLSX i odczytano XML arkusza. Po pominięciu tytułu i metadanych arkusza znaleziono nagłówek tabeli zgodny z CSV. Zgodne były liczby wierszy, szerokości i wszystkie 1454 wartości danych. Nie jest to porównanie 1454 pól z SQL.
- **SQL:** [zapytanie](../artifacts/web-03/sql-baseline.sql), [dane odniesienia](../artifacts/web-03/sql-baseline.json), [uzgodnienie](../artifacts/web-03/reconciliation.json). Stan eksportu odtworzono, ograniczając ID palet do 26, przyjęć do 9, wysyłek do 3, zamówień do 17, pobrań do 14, ruchów do 5, zdarzeń LE do 9, audytu kont do 77. Dostępność obliczono dla palet `Stored` po odjęciu niepobranych ilości z `Released`.
- **Druk:** dla każdego „Drukuj / PDF” otwarto rzeczywisty podgląd, sprawdzono tytuł, liczbę wierszy HTML i `beforeprint`. Nie zastępowano mechanizmu druku generatorem testowym.
- **Filtry:** dla QA03 znaleziono produkt, przyjęcie, wysyłkę, zamówienie, 2 pobrania oraz 2 zdarzenia użytkownika. Dla `AD-05` znaleziono 1 ruch. [Wykres](../artifacts/web-03/workers-chart.png) i wyniki bez filtra: 1 pracownik, 7 operacji po kompletacji. Tekst `worker` w polu ID nie zwrócił danych; [właściwe ID i magazyn QA](../artifacts/web-03/worker-filter-positive.png) zwróciły 2 operacje, 1 zamówienie i 1 produkt.
- **Daty:** 8/8 raportów z zakresem dat odrzuciło 18.12.2026–17.12.2026. „Wyczyść” usunęło obie daty i alert.
- **Nawigacja:** przetestowano następną i poprzednią stronę w 7 raportach, w tym w przesunięciach po dodaniu [ruchu 6](../artifacts/web-03/final-logistic-unit-movements.png). Dla wysyłek i pracowników druga strona była **BLOCKED** z powodu liczby danych. Kierownik otworzył szczegóły z raportów przyjęć, wysyłek, kompletacji, pobrań, przesunięć i historii LE; „Wstecz” wracało do wyników. Po zapisach widoczne były [wysłany dokument](../artifacts/web-03/final-shipments.png) i [zdarzenie 16](../artifacts/web-03/final-logistic-unit-events.png).

## 6. Błędy API, konsola i odzyskanie danych

**Rzeczywiste błędy HTTP.** Dla ID `999999` sprawdzono produkt, kategorię, jednostkę, partię, magazyn, strefę, lokalizację, paletę, przyjęcie, zamówienie, kompletację, wysyłkę, obsługę wysyłki według zamówienia oraz użytkownika. Każdy z 14 widoków zgłosił błąd. Niektóre pobierają równolegle dokument i pozycje, stąd 18 odpowiedzi 404. Przykłady: [produkt](../artifacts/web-03/bad-products.png), [kompletacja](../artifacts/web-03/bad-orders-999999-picking.png), [wysyłka](../artifacts/web-03/bad-shipments.png). Osobno 404 dla `/api/shipments/by-order/{id}` przed przygotowaniem przesyłki oznaczało jej brak; UI pozwolił ją przygotować.

**Kontrolowana utrata sieci.** Tylko w karcie testowej Playwright przerywał wskazane odczyty przez `internetdisconnected`. Blokadę usuwano przed uruchomieniem „Odśwież”. Nie zatrzymano backendu, nie podstawiono danych i nie przerwano żadnego zapisu.

| Grupa | Podczas przerwy | Po ponowieniu |
|---|---|---|
| 14 list i widoków danych | `Failed to fetch` | Bez alertu. Liczby wierszy: produkty 8, kategorie 8, jednostki 3, partie 8, magazyny 6, strefy 1, lokalizacje 2, palety 8, przyjęcia 8, zamówienia 8, wysyłki 8, stany 5, dostępność 5, użytkownicy 6 |
| 9 raportów | `Failed to fetch` | Bez alertu; 5, 5, 4, 5, 5, 1, 5, 5, 5 wierszy pierwszej strony w kolejności sekcji 5 |
| Pulpit | „Nie udało się pobrać części danych (4 z 5). Spróbuj odświeżyć.” | Alert zniknął, widoczne ostatnie dokumenty |
| Kompletacja | „Failed to fetch Odśwież dane, zanim zapiszesz kolejne pobranie.” | Ponownie widoczne zamówienie 18, bez alertu |

**Zapisane próbki przeglądarki.** Rejestrowano metodę, ścieżkę bez parametrów, wynik HTTP lub błąd transportu, komunikaty konsoli i liczbę nieobsłużonych wyjątków. Bufory są ograniczone i mogą się nakładać; nie stanowią pełnego śladu wszystkich wywołań.

| Próbka | HTTP 200 | 201 | 404 | 409 | `ERR_ABORTED` | Wpisy błędów/ostrzeżeń konsoli | Nieobsłużone wyjątki JS |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Administrator](../artifacts/web-03/web03-admin-net1.json) | 57 | 1 | 0 | 1 | 35 | 1 | 0 |
| [Kierownik](../artifacts/web-03/web03-manager-net1.json) | 53 | 8 | 0 | 1 | 33 | 1 | 0 |
| [Pracownik](../artifacts/web-03/web03-worker-net1.json) | 66 | 0 | 0 | 0 | 32 | 1 | 0 |
| [Błędne ID](../artifacts/web-03/web03-admin-negatives.json) | 37 | 0 | 18 | 0 | 41 | 19 | 0 |

Przy zmianach ekranów w trybie deweloperskim występowały anulowane GET. Po nich obserwowano prawidłowe pobranie danych, więc samych anulowań nie zakwalifikowano jako awarii. Konsola rejestrowała również odpowiedzi 404/409 i wymuszone `net::ERR_INTERNET_DISCONNECTED`. W ostatnich odczytach każdej z trzech kart przed wylogowaniem lub przeładowaniem liczba `pageErrors` wynosiła 0. Kolejnych próbek nie udało się zapisać przez mechanizm pobierania przeglądarki; wyniki późniejszych prób podano w tabelach powyżej.

## 7. Responsywność

| Rzeczywisty obszar renderowania | Ekrany podstawowe | Wyniki raportów | Widoki dodatkowe | Przepełnienie dokumentu |
|---|---:|---:|---:|---:|
| 1920×1080 | 17 | 9 | 5 | 0 |
| 1366×768 | 17 | 9 | 5 | 0 |
| 1024×768 | 17 | 9 | 5 | 0 |
| 390×844 | 17 | 9 | 5 | 0 |

Przed zrzutem odczytywano `innerWidth`, `innerHeight`, różnicę `scrollWidth - clientWidth` dokumentu, alerty oraz nagłówek lub oczekiwaną treść. [68 pomiarów podstawowych](../artifacts/web-03/web03-layout.json) i [36 pomiarów raportów](../artifacts/web-03/web03-layout-reports.json) zawiera nagłówki; raporty zawierały również wiersze. W dodatkowych 20 pomiarach sprawdzono wynik dostępności `QA03-P`, ruch LE 28 do `QA03-L2`, wysyłkę 4, zamówienie 18 i przyjęcie 10. Oczekiwane wartości były widoczne w DOM bez alertów. Przy 390×844 sprawdzono też 13 przejść z menu telefonu i zamknięcie menu po wyborze.

**Ograniczenie:** 158 plików PNG przeszło kontrolę integralności, ale nie wszystkie są użyteczne wizualnie. Podczas zapisu zintegrowana przeglądarka potrafiła przywrócić wymiary panelu edytora, pozostawiając w PNG fragment pulpitu lub puste tło. Dotyczy to m.in. obrazów telefonu i zrzutu po wylogowaniu. Wyników DOM nie wyprowadzano z rozmiaru plików. Pomiary nie wykluczają lokalnego przewijania tabel ani zasłonięcia pojedynczych elementów. Pełne porównanie wizualne należy powtórzyć w przeglądarce ze stałym obszarem renderowania.

## 8. Niezgodności i zalecenia

| ID / priorytet | Jak odtworzyć i co zaobserwowano | Oczekiwany wynik / zalecenie |
|---|---|---|
| WEB-03-01 – średni – FAIL | Dla produktu z jednostką `q03` i zamówionych 5 wpisać 6, potem pobrać 2. Komunikaty „Do pobrania pozostało tylko 5 szt.” i [„Zapisano pobranie 2 szt.”](../artifacts/web-03/partial.png). W [OrderPickingPanel.tsx](../../web/src/pages/orders/OrderPickingPanel.tsx) jednostka jest wpisana na stałe (wiersze 295, 303, 379). | Pokazywać `q03` z danych produktu lub neutralną ilość. Sprawdzić ponownie np. dla kg i litrów. |
| WEB-03-02 – niski – FAIL | Powtórzenie adresu użytkownika: `User with this email already exists.`. Zwolnienie bez zapasu: `Za malo towaru dla produktu ID 27. Dostepne: 0, zamowione: 5,000.`. Braki polskich znaków także przy duplikatach dokumentów. | Spójne komunikaty po polsku z poprawnymi znakami. Zachować prawidłową blokadę HTTP 409. |
| WEB-03-03 – niski – FAIL | Przerwać odczyt listy produktów lub raportu. UI pokazuje techniczne [„Failed to fetch”](../artifacts/web-03/products-offline.png). Dotyczyło 14 widoków i 9 raportów, a w kompletacji tekst był mieszany. | Podać po polsku przyczynę i sugerowaną czynność, np. „Nie udało się pobrać danych. Sprawdź połączenie i wybierz Odśwież”. Zachować działające ponowienie. |

Nie zakwalifikowano jako błędu wyczyszczenia stref po programowym ponownym wyborze tego samego magazynu. W próbie klawiaturą po powrocie do magazynu 6 nadal wybrana była strefa 8. Nie potwierdzono też przyjęcia błędnego EAN przez serwer – wartości `123` nie wysłano.

### Status po naprawach

Po zakończeniu pierwotnego E2E wdrożono zmiany kodu związane z trzema powyższymi ustaleniami:

- **WEB-03-01:** jednostka miary jest zwracana w DTO pozycji zamówienia i wyświetlana w widokach zamówienia oraz kompletacji. Test serwisu sprawdza mapowanie symbolu jednostki.
- **WEB-03-02:** zlokalizowano komunikaty dla wskazanych duplikatów i braku zapasu; test serwisu sprawdza polskie znaki w komunikacie o niewystarczającym zapasie.
- **WEB-03-03:** wspólna obsługa błędów sieciowych tłumaczy typowe komunikaty przeglądarek. Sprawdzono w Chromium `Failed to fetch`, `Load failed` i `NetworkError when attempting to fetch resource.`; wszystkie zwróciły komunikat po polsku, a inny `TypeError` zachował oryginalną treść.

Po zmianach web lint i build oraz testy backendu przechodzą. **NOT RUN:** pełne ponowne E2E tych scenariuszy przeciwko przebudowanemu backendowi; działającego procesu QA API nie restartowano, więc nie zakładano, że załadował nowe assembly. Tabela w sekcji 8 pozostaje zapisem wyników pierwotnego testu.

**NOT RUN:** pełna kombinacja każdej roli, operacji i rozdzielczości; ponowne logowanie po odświeżeniu każdego adresu; zmiany ról, wymuszanie resetu haseł i unieważnianie sesji użytkowników; zapis PDF, druk fizyczny i otwarcie plików w desktopowym Excelu. Testowano web w Chromium, nie aplikację natywną.

**Kontrola końcowa:** web `npm run lint` i `tsc -b --noEmit` – PASS. Dodatkowo mobile `npm run typecheck` – PASS; izolowany ESLint mobile – FAIL, 5 wcześniejszych błędów `react-hooks/set-state-in-effect` opisanych w [raporcie 01](01-build-and-dependencies.md). Bez automatycznych napraw, aktualizacji zależności, commitów i push.
