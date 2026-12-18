# 04 – Testy E2E aplikacji mobilnej Warehouse Mobile (Android)

**Proces magazynowy w aplikacji mobilnej: PASS.** Pracownik utworzył w aplikacji przyjęcie `GR-QA04-001` (5 szt. ART-001 i 12,5 szt. AGR-NPK-25) i je zatwierdził. System wygenerował paletę `LE-GR-00000011-AUTO`, którą odłożono na `AD-06` i przemieszczono na `AD-07`. Zamówienie `ORD-QA04-001` skompletowano najpierw częściowo, potem całkowicie, i zamknęło się ono automatycznie. Trzy scenariusze utraty łączności podczas pobrania zakończyły się bez duplikatów. Ilości i statusy potwierdzono w SQL Server `WarehouseDb_QA`.

**Interfejs przed naprawami: FAIL, po naprawach: PASS.** Wykryto 12 niezgodności M04-01…M04-12 (6 o priorytecie średnim, 6 niskim). Najważniejsze z nich:

- aparat nie znajdował produktu, którego EAN-13 zaczyna się od zera;
- klawisz Wstecz Androida przenosił ze szczegółów i formularzy wprost do pulpitu;
- szybki Enter czytnika działającego jak klawiatura wysyłał nieaktualną wartość;
- po nadaniu uprawnienia aparatu w Ustawieniach ekran się nie odświeżał.

Wszystkie niezgodności poprawiono w kodzie aplikacji mobilnej (zmiany niezacommitowane) i sprawdzono ponownie na emulatorze: 28 re-testów zakończyło się wynikiem PASS. W Logcat nie było żadnej awarii aplikacji ani błędu JavaScript.

| Pole | Wartość |
|---|---|
| Data i wersja | 17–18.12.2026, czas emulatora UTC+01:00, `main`, `700583b` oraz niezacommitowane poprawki mobilne z sekcji 8 |
| Urządzenie | Emulator Android Studio, AVD `Pixel_9` (`sdk_gphone64_x86_64`), Android 17 / API 37, x86_64, 1080×2424, 420 dpi |
| Aplikacja | `pl.warehouse.mobile` 0.1.0 (versionCode 1), minSdk 24, targetSdk 36. Build debug z `expo-dev-client` ~58.0.23. Expo SDK 58.1.4, React Native 0.88.2, `expo-camera` ~58.0.15 |
| Usługi | Metro `:8081` z `.env.local` (`EXPO_PUBLIC_API_URL=https://localhost:7163`) → `adb reverse` 8081 i 7163 → ASP.NET Core `https://localhost:7163` → SQL Server `WarehouseDb_QA` |
| Izolacja | Backend QA uruchomiono skryptem `Start-QaBackend.ps1`. Skrypt weryfikuje, że połączenie wskazuje wyłącznie `WarehouseDb_QA` ([opis środowiska](00-environment.md)). Przed każdym zapytaniem SQL wykonywano kontrolę `Assert-QaBackendIsolated`. |
| Konta | Główne konto testowe: `worker@warehouse.test`. Kierownik `manager@warehouse.test` logował się w module 24. Konto administratora służyło tylko w API do utworzenia, resetu hasła i dezaktywacji konta `qa04.haslo.5437@warehouse.test`. Hasła przekazywano przez stdin `adb shell` i przechowywano zaszyfrowane DPAPI. Nie występują w raporcie, zrzutach ani logach. |
| Dane | Nowe rekordy z prefiksem `QA04` oraz dokumenty generowane automatycznie. Pozostawiono je w bazie QA. Nie usuwano danych ani nie zmieniano haseł kont źródłowych. |
| Automatyzacja | ADB i `uiautomator dump` (`qa/scripts/QaMobile.psm1`), wirtualna scena aparatu emulatora, proxy błędów TCP, Logcat, Metro i SQL. Maestro nie jest zainstalowany; zgodnie z wcześniejszą decyzją użytkownika go nie użyto. |
| Dowody | [Lokalny katalog mobile-04](../artifacts/mobile-04/) jest ignorowany przez Git. Zawiera 329 zrzutów ekranu, 12 [etykiet](../artifacts/mobile-04/labels/), 2 pliki Logcat, zrzut ANR, log proxy, wyniki odczytów aparatu i stan bazy sprzed testów. |

## 1. Wyniki i granice testu

| Obszar | Wynik | Zakres potwierdzony wykonaniem |
|---|---|---|
| Logowanie, pulpit, dolna nawigacja | PASS | Walidacja pól, błędne hasło z licznikiem `AccessFailedCount`, 8 kafli, zakładki Start/Skaner/Konto, HOME, Wstecz, ponowne otwarcie |
| Skaner i odczyty aparatu | PASS po naprawach M04-01, M04-06 | Rzeczywiste odczyty Code128, EAN-13/UPC-A i QR z wirtualnej sceny aparatu na 10 ekranach |
| Uprawnienia aparatu | PASS po naprawie M04-03 | Odmowa jednorazowa i trwała, dialog systemowy, Ustawienia, powrót bez nadania, ponowne nadanie, anulowanie |
| Przyjęcie → paleta → odłożenie → przemieszczenie | PASS | Walidacje, duplikaty, partie i potwierdzenia. Zgodność z SQL: `GoodsReceipts`, `LogisticUnits`, `LogisticUnitItems`, `LogisticUnitEvents`, `LogisticUnitMovements` |
| Kompletacja, podsumowanie, historia | PASS po naprawach M04-08, M04-09 | 7 negatywnych walidacji palety, weryfikacja produktu, pobranie częściowe i całkowite, automatyczne zakończenie zamówienia. Zgodność z SQL: `PickingOperations` |
| Stany fizyczne i dostępność | PASS po naprawie M04-10 | Liczby wyników, filtry, stronicowanie i rezerwacje zgodne z SQL; symulator dostępności |
| Odzyskiwanie oczekujących operacji | PASS | Utrata odpowiedzi, odmowa połączenia, ubicie procesu z wygaśnięciem sesji, wpis innego użytkownika; 0 duplikatów |
| Sesja, konto, zmiana hasła, wylogowanie | PASS po naprawach M04-02, M04-07, M04-11, M04-12 | Wygaśnięcie JWT w trakcie pracy, unieważnienie sesji resetem hasła, wymuszona i dobrowolna zmiana hasła, dezaktywacja konta |
| Wstecz Androida, praca w tle, ponowne otwarcie | PASS po naprawach M04-04, M04-08, M04-12 | Szczegóły, formularze, aparat, karta uprawnień, Wstecz zablokowany przy oczekującej operacji |
| Stabilność: Logcat, Metro, JavaScript | PASS | 815 498 wierszy Logcat: 0 FATAL EXCEPTION, 0 wpisów `ReactNativeJS` E/W. 2 wiersze ANR wynikały z zawieszenia GPU emulatora (ENV, sekcja 9). |
| Administrator w aplikacji, iOS, build release, TalkBack, orientacja pozioma | NOT RUN | Sekcja 9 |

| Rodzaj wierszy | PASS | FAIL | INFO | BLOCKED | NOT RUN | Razem |
|---|---:|---:|---:|---:|---:|---:|
| Kontrole pierwotne (sekcja 3) | 170 | 11 | 3 | 0 | 0 | 184 |
| Re-testy poprawek R.xx (sekcja 8) | 28 | 0 | 1 | 0 | 0 | 29 |
| **Razem** | **198** | **11** | **4** | **0** | **0** | **213** |

**FAIL** oznacza niezgodność zaobserwowaną przed naprawą. Wiersze FAIL zachowano jako zapis stanu pierwotnego; każdy ma re-test w sekcji 8. **INFO** to obserwacja bez werdyktu, nieliczona jako PASS. **BLOCKED** nie wystąpił. Zakres niewykonany opisano jako **NOT RUN** w sekcji 9.

Cztery niezgodności (M04-05, M04-06, M04-07, M04-11) wykryto w wierszach PASS (10.03, 3.10, 25.01, 26.07). Badana funkcja działała w nich poprawnie, a problem dotyczył komunikatu lub treści; opisano go w kolumnie uwag.

Wszystkie czynności wykonano w interfejsie aplikacji na emulatorze:

- elementy odszukiwano w hierarchii `uiautomator dump` i stukano w środek ich granic (`input tap`);
- tekst wpisywano przez `input text`;
- przewijano gestem `input swipe`;
- Wstecz, HOME i Enter wysyłano jako zdarzenia klawiszy.

Testów aparatu nie zaliczano na podstawie ręcznie wpisanego kodu. Zaliczenie wymagało rozpoznania etykiety w podglądzie kamery.

Zakres użycia API i SQL:

- API backendu QA służyło wyłącznie do przygotowania danych: produkt `QA04-UPC`, zamówienia `ORD-QA04-*`, konto QA04, reset hasła i dezaktywacja tego konta.
- SQL służył tylko do weryfikacji.

Żadnego zapisu biznesowego testowanej funkcji nie zastąpiono wywołaniem API.

| Moduł | Kontrole | PASS | FAIL | INFO | Wynik końcowy |
|---|---:|---:|---:|---:|---|
| [1. Logowanie](#31-logowanie--pass) | 6 | 6 | 0 | 0 | PASS |
| [2. Dashboard (pulpit)](#32-dashboard-pulpit--pass) | 6 | 6 | 0 | 0 | PASS |
| [3. Inteligentny skaner](#33-inteligentny-skaner--fail--pass-po-naprawach-m04-01-m04-03-m04-06) | 21 | 19 | 2 | 0 | FAIL → PASS po naprawach M04-01, M04-03, M04-06 |
| [4. Katalog produktów](#34-katalog-produktów--fail--pass-po-naprawach-m04-04-m04-10) | 12 | 10 | 2 | 0 | FAIL → PASS po naprawach M04-04, M04-10 |
| [5. Szczegóły produktu](#35-szczegóły-produktu--pass) | 1 | 1 | 0 | 0 | PASS |
| [6. Wyszukiwanie palet](#36-wyszukiwanie-palet--fail--pass-po-naprawie-m04-04) | 5 | 4 | 1 | 0 | FAIL → PASS po naprawie M04-04 |
| [7. Zawartość palet](#37-zawartość-palet--pass) | 3 | 3 | 0 | 0 | PASS |
| [8. Lista przyjęć](#38-lista-przyjęć--pass) | 5 | 5 | 0 | 0 | PASS |
| [9. Tworzenie przyjęcia](#39-tworzenie-przyjęcia--pass) | 4 | 4 | 0 | 0 | PASS |
| [10. Dodawanie pozycji przyjęcia](#310-dodawanie-pozycji-przyjęcia--pass-uwaga-usunięta-po-naprawie-m04-05) | 7 | 7 | 0 | 0 | PASS, uwaga usunięta po naprawie M04-05 |
| [11. Wybór i skanowanie partii](#311-wybór-i-skanowanie-partii--pass) | 4 | 4 | 0 | 0 | PASS |
| [12. Zatwierdzanie przyjęcia](#312-zatwierdzanie-przyjęcia--pass) | 4 | 4 | 0 | 0 | PASS |
| [13. Automatyczne generowanie palety](#313-automatyczne-generowanie-palety--pass) | 4 | 4 | 0 | 0 | PASS |
| [14. Odkładanie palet](#314-odkładanie-palet--pass) | 13 | 13 | 0 | 0 | PASS |
| [15. Przemieszczanie palet](#315-przemieszczanie-palet--pass) | 7 | 7 | 0 | 0 | PASS |
| [16. Lista zamówień](#316-lista-zamówień--pass) | 4 | 4 | 0 | 0 | PASS |
| [17. Szczegóły zamówienia](#317-szczegóły-zamówienia--fail--pass-po-naprawie-m04-08) | 4 | 3 | 1 | 0 | FAIL → PASS po naprawie M04-08 |
| [18. Kompletacja częściowa](#318-kompletacja-częściowa--fail--pass-po-naprawie-m04-09) | 10 | 7 | 1 | 2 | FAIL → PASS po naprawie M04-09 |
| [19. Kompletacja całkowita](#319-kompletacja-całkowita--pass) | 3 | 3 | 0 | 0 | PASS |
| [20. Podsumowanie kompletacji](#320-podsumowanie-kompletacji--pass) | 3 | 3 | 0 | 0 | PASS |
| [21. Historia pobrań](#321-historia-pobrań--pass) | 1 | 1 | 0 | 0 | PASS |
| [22. Fizyczne stany magazynowe](#322-fizyczne-stany-magazynowe--fail--pass-po-naprawie-m04-10) | 13 | 12 | 1 | 0 | FAIL → PASS po naprawie M04-10 |
| [23. Dostępność i rezerwacje](#323-dostępność-i-rezerwacje--pass) | 10 | 10 | 0 | 0 | PASS |
| [24. Odzyskiwanie oczekujących operacji](#324-odzyskiwanie-oczekujących-operacji--pass) | 12 | 12 | 0 | 0 | PASS |
| [25. Moje konto](#325-moje-konto--pass-uwaga-usunięta-po-naprawie-m04-07) | 2 | 2 | 0 | 0 | PASS, uwaga usunięta po naprawie M04-07 |
| [26. Zmiana hasła](#326-zmiana-hasła--fail--pass-po-naprawach-m04-11-m04-12) | 15 | 12 | 2 | 1 | FAIL → PASS po naprawach M04-11, M04-12 |
| [27. Wylogowanie](#327-wylogowanie--pass) | 3 | 3 | 0 | 0 | PASS |
| [Sesja (przekrojowo)](#328-sesja-przekrojowo--fail--pass-po-naprawie-m04-02) | 2 | 1 | 1 | 0 | FAIL → PASS po naprawie M04-02 |

## 2. Środowisko, narzędzia i dane

- **Aplikacja:** development build zainstalowany wcześniej na emulatorze. JavaScript ładowano z Metro przez `adb reverse`. Poprawki z sekcji 8 dotyczą wyłącznie kodu TypeScript, więc załadowano je przez Metro bez przebudowy natywnej.
- **Skrypty QA** (nowe, nieprodukcyjne):
  - [QaMobile.psm1](../scripts/QaMobile.psm1): obsługa ADB i hierarchii UI, zrzuty ekranu, logowanie z hasłem przez stdin.
  - [QaTempUser.psm1](../scripts/QaTempUser.psm1): konto tymczasowe, losowe hasła w magazynie DPAPI.
  - [emu-camera.mjs](../scripts/emu-camera.mjs): położenie kamery w wirtualnej scenie przez gRPC emulatora.
  - [tcp-fault-proxy.mjs](../scripts/tcp-fault-proxy.mjs): tryby `pass`, `drop-response` i `refuse` między `adb reverse` a backendem.
- **Etykiety:**
  - 12 etykiet wygenerowanych lokalnie: Code128, EAN-13 i QR 100/101 znaków;
  - etykiety użytkownika z katalogu `mobile/WMS-EAN`.

  Kody pochodzą z bazy `WarehouseDb_QA`.
- **Stan danych:** stan bazy zapisano przed testami ([sql-baseline.json](../artifacts/mobile-04/sql-baseline.json)) i sprawdzano po każdym zapisie. Poniżej podano stan końcowy.

| Tabela `WarehouseDb_QA` | Przed testem | Po teście | Różnica wynikająca z QA04 |
|---|---:|---:|---|
| `GoodsReceipts` | 10 | 11 | `GR-QA04-001` (Id 11), `Received` |
| `GoodsReceiptItems` | 17 | 19 | 2 pozycje przyjęcia |
| `LogisticUnits` | 26 | 27 | `LE-GR-00000011-AUTO` (Id 29), `Stored` na `AD-07` |
| `LogisticUnitItems` | 44 | 46 | Pozycja 45 (ART-001): 5 → 0; pozycja 46 (AGR-NPK-25): 12,5 → 8,5 |
| `LogisticUnitEvents` | 16 | 27 | Utworzenie, przyjęcie, odłożenie, przemieszczenie, pobrania |
| `LogisticUnitMovements` | 6 | 7 | Ruch 7: `AD-06` → `AD-07` |
| `PickingOperations` | 16 | 23 | Operacje 17–23 |
| `WarehouseOrders` | 18 | 23 | `ORD-QA04-001/002/003` – `Completed`; `ORD-QA04-P01/P02` – `Draft` |
| `Products` | 27 | 28 | `QA04-UPC` (EAN `0012345678905`) |
| `UserAuditEvents` | 81 | 119 | Logowania, zmiany hasła, reset, dezaktywacja |
| `ProductBatches`, `StorageLocations`, `Shipments` | 27, 38, 4 | 27, 38, 4 | Bez zmian |

W żadnej tabeli liczba rekordów nie zmalała. Konto `qa04.haslo.5437@warehouse.test` pozostawiono jako nieaktywne.

## 3. Wyniki szczegółowe modułów 1–27

Kolumna „Dowody” prowadzi do zrzutów ekranu; numer to prefiks nazwy pliku. Oznaczenia bez zrzutu:

- „SQL” – weryfikacja zapytaniem do `WarehouseDb_QA`;
- „audyt” – weryfikacja w tabeli `UserAuditEvents`;
- „—” – obserwacja w hierarchii UI.

Wiersze FAIL przedstawiają stan sprzed napraw; wyniki po naprawach podano w sekcji 8.

### 3.1 Logowanie – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 1.01 | Puste pola → walidacja | PASS | [010](../artifacts/mobile-04/010-login-empty.png) | „Wprowadź prawidłowy adres e-mail.” |
| 1.02 | Niepoprawny format adresu e-mail | PASS | [011](../artifacts/mobile-04/011-login-bad-format.png) | Ten sam komunikat walidacji, brak żądania logowania |
| 1.03 | Brak hasła | PASS | [012](../artifacts/mobile-04/012-login-no-password.png) | „Wprowadź hasło.” |
| 1.04 | Przełącznik Pokaż/Ukryj hasło | PASS | [013](../artifacts/mobile-04/013-login-show-password.png) | Pokaż → pole jawne (password=false); Ukryj → maskowanie przywrócone |
| 1.05 | Błędne hasło | PASS | [014](../artifacts/mobile-04/014-login-wrong-password.png) | „Logowanie nie powiodło się. Sprawdź dane lub skontaktuj się z administratorem.”; SQL AccessFailedCount = 1 |
| 1.06 | Poprawne logowanie pracownika (hasło z magazynu DPAPI) | PASS | [020](../artifacts/mobile-04/020-dashboard-worker.png) | Dashboard po ok. 6,7 s; SQL AccessFailedCount wyzerowany |

### 3.2 Dashboard (pulpit) – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 2.01 | Nagłówek: powitanie, rola, stan i ważność sesji | PASS | [020](../artifacts/mobile-04/020-dashboard-worker.png) | „Witaj, Test Warehouse Worker”, „Magazynier”, „Sesja aktywna”, „Sesja ważna do: 22:26:34” |
| 2.02 | 8 kafli otwiera właściwe moduły; sprzętowy Wstecz wraca do Dashboard | PASS | [021](../artifacts/mobile-04/021-tile-Przyjcia.png), [022](../artifacts/mobile-04/022-tile-Odkadanie.png), [023](../artifacts/mobile-04/023-tile-Przemieszczanie.png), [024](../artifacts/mobile-04/024-tile-Kompletacja.png), [025](../artifacts/mobile-04/025-tile-Palety.png), [026](../artifacts/mobile-04/026-tile-Produkty.png), [027](../artifacts/mobile-04/027-tile-Stanymagazynowe.png), [028](../artifacts/mobile-04/028-tile-Mojekonto.png) | Przyjęcia, Odkładanie, Przemieszczanie, Kompletacja, Palety, Produkty, Stany magazynowe, Moje konto |
| 2.03 | Przycisk „‹” (Wróć do ekranu głównego) na pasku modułu | PASS | [021](../artifacts/mobile-04/021-tile-Przyjcia.png), [022](../artifacts/mobile-04/022-tile-Odkadanie.png), [023](../artifacts/mobile-04/023-tile-Przemieszczanie.png), [024](../artifacts/mobile-04/024-tile-Kompletacja.png), [025](../artifacts/mobile-04/025-tile-Palety.png), [026](../artifacts/mobile-04/026-tile-Produkty.png), [027](../artifacts/mobile-04/027-tile-Stanymagazynowe.png), [028](../artifacts/mobile-04/028-tile-Mojekonto.png) |  |
| 2.04 | Dolna nawigacja Start / Konto | PASS | [030](../artifacts/mobile-04/030-tab-konto.png) | Konto → Moje konto z zaznaczoną zakładką; Start → Dashboard; Konto + Wstecz → Dashboard |
| 2.05 | HOME i powrót do aplikacji | PASS | — | Dashboard zachowany, ten sam proces aplikacji |
| 2.06 | Wstecz na Dashboard i ponowne otwarcie | PASS | [031](../artifacts/mobile-04/031-dashboard-back-exit.png), [032](../artifacts/mobile-04/032-relaunch-after-back.png) | Aplikacja przechodzi do tła (proces zachowany); ponowne otwarcie bez logowania |

### 3.3 Inteligentny skaner – FAIL → PASS po naprawach M04-01, M04-03, M04-06

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 3.01 | Ekran skanera, start aparatu | PASS | [040](../artifacts/mobile-04/040-scanner-open.png), [041](../artifacts/mobile-04/041-camera-virtualscene.png) |  |
| 3.02 | Aparat: paleta LE-000001 Code128 → Odłożona A-01-02 (SQL zgodny), Otwórz paletę, Wstecz | PASS | [050](../artifacts/mobile-04/050-scan-pallet-LE-000001.png), [052](../artifacts/mobile-04/052-scan-open-pallet.png) |  |
| 3.03 | Aparat: EAN-13 5901234123457 → produkt ART-001, Otwórz produkt | PASS | [053](../artifacts/mobile-04/053-scan-ean13-ART-001.png), [054](../artifacts/mobile-04/054-scan-open-product.png), [055](../artifacts/mobile-04/055-product-details-scrolled.png) |  |
| 3.04 | Aparat: NIEISTNIEJACY-999, A-01-02, B-2026-AGR-NPK-25, ORD-AVAIL-TEST-001, WH-AGRO, 0012345678905(C128) → Nie rozpoznano kodu (zgodnie z zakresem lookup) | PASS | [056](../artifacts/mobile-04/056-scan-unknown.png), [057](../artifacts/mobile-04/057-scan-location.png), [058](../artifacts/mobile-04/058-scan-batch.png), [059](../artifacts/mobile-04/059-scan-order.png), [060](../artifacts/mobile-04/060-scan-warehouse.png), [061](../artifacts/mobile-04/061-scan-digits-code128.png) | [scanner-camera-results.txt](../artifacts/mobile-04/scanner-camera-results.txt) |
| 3.05 | Aparat: Code128 ze znakiem TAB → Skanowanie zatrzymane / Kod zawiera niedozwolone znaki | PASS | [063](../artifacts/mobile-04/063-scan-control-char.png) |  |
| 3.06 | Aparat: EAN-13 0012345678905 (produkt QA04-UPC) → odczyt jako UPC-A 012345678905, produkt nie znaleziony | FAIL | [062](../artifacts/mobile-04/062-scan-ean13-leading-zero.png), [064](../artifacts/mobile-04/064-scan-ean13-leading-zero-product.png) | DEFEKT M04-01 |
| 3.07 | Ręcznie: 0012345678905 → QA04-UPC znaleziony (potwierdza, że błąd dotyczy tylko ścieżki aparatu) | PASS | [065](../artifacts/mobile-04/065-manual-ean13-leading-zero-product.png) |  |
| 3.08 | Wyczyść wynik | PASS | [066](../artifacts/mobile-04/066-clear-result.png) |  |
| 3.09 | Ręcznie: puste → Wprowadź lub zeskanuj kod. | PASS | [067](../artifacts/mobile-04/067-manual-empty.png) |  |
| 3.10 | Ręcznie: 101 znaków → walidacja przepuszcza, lookup: Kod może mieć maksymalnie 100 znaków. + Spróbuj ponownie | PASS | [068](../artifacts/mobile-04/068-manual-101-chars.png) | niespójne limity 256/100 – uwaga UX M04-06 |
| 3.11 | Ręcznie: maxLength=256 (wpisane 300 → 256) | PASS | [069b](../artifacts/mobile-04/069b-manual-maxlength-256.png) | Kod jest zbyt długi. nieosiągalne ręcznie |
| 3.12 | Kamera otwarta: ukrycie wprowadzania ręcznego; latarka Włącz/Wyłącz (stan UI) | PASS | [073](../artifacts/mobile-04/073-camera-open-controls.png), [074](../artifacts/mobile-04/074-torch-on.png), [075](../artifacts/mobile-04/075-torch-off.png) | emulator bez fizycznej latarki |
| 3.13 | Zamknij aparat (anulowanie skanowania) | PASS | [076](../artifacts/mobile-04/076-camera-closed.png) |  |
| 3.14 | Skanuj ponownie → aparat otwarty, kolejny odczyt AGR-NPK-25; LE-AG-0001 → AD-01 | PASS | [077](../artifacts/mobile-04/077-scan-pallet-le-ag-0001.png), [078](../artifacts/mobile-04/078-rescan-camera-open.png), [079](../artifacts/mobile-04/079-rescan-product-agr-npk-25.png) |  |
| 3.15 | Sprawdź ponownie (AD-01) → ponowne zapytania (6 DbCommand) | PASS | [080](../artifacts/mobile-04/080-scan-location-ad-01.png), [081](../artifacts/mobile-04/081-recheck-unknown.png) |  |
| 3.16 | Uprawnienia: revoke → karta Dostęp do aparatu → dialog systemowy → Don't allow ×1 (karta), ×2 → Otwórz ustawienia → App info | PASS | [083](../artifacts/mobile-04/083-scanner-no-permission.png), [084](../artifacts/mobile-04/084-permission-dialog.png), [085](../artifacts/mobile-04/085-system-permission-dialog.png), [086](../artifacts/mobile-04/086-permission-denied-once.png), [087](../artifacts/mobile-04/087-permission-denied-permanently.png), [088](../artifacts/mobile-04/088-open-app-settings.png) |  |
| 3.17 | Po nadaniu uprawnienia w Ustawieniach i powrocie aplikacja nadal pokazuje Otwórz ustawienia (brak odświeżenia stanu) | FAIL | [089](../artifacts/mobile-04/089-settings-camera-permission.png), [090](../artifacts/mobile-04/090-back-in-app-after-grant.png) | DEFEKT M04-03; obejście: Zamknij/Uruchom aparat |
| 3.18 | Po ponownym otwarciu aparatu: odczyt DOM-LAUN-C3 | PASS | [091](../artifacts/mobile-04/091-camera-after-regrant-reopen.png), [092](../artifacts/mobile-04/092-scan-after-regrant-dom-laun-c3.png) |  |
| 3.19 | Aparat otwarty → HOME → powrót: podgląd aparatu wznowiony | PASS | [093](../artifacts/mobile-04/093-resume-camera-open.png) |  |
| 3.20 | Wstecz Androida przy otwartym aparacie → Dashboard (zamyka ekran) | PASS | [094](../artifacts/mobile-04/094-hw-back-from-scanner-camera.png) | informacyjnie |
| 3.21 | Ręczny kod zatwierdzany Enter (czytnik zewnętrzny), 5 kodów | PASS | [379-scanner-wedge-1](../artifacts/mobile-04/379-scanner-wedge-1.png), [379-scanner-wedge-2](../artifacts/mobile-04/379-scanner-wedge-2.png), [379-scanner-wedge-3](../artifacts/mobile-04/379-scanner-wedge-3.png), [379-scanner-wedge-4](../artifacts/mobile-04/379-scanner-wedge-4.png), [379-scanner-wedge-5901234123457](../artifacts/mobile-04/379-scanner-wedge-5901234123457.png), [379-scanner-wedge-AD-05](../artifacts/mobile-04/379-scanner-wedge-AD-05.png), [379-scanner-wedge-LE-AG-0001](../artifacts/mobile-04/379-scanner-wedge-LE-AG-0001.png) | LE-AG-0001, 5901234123457, LE-AG-0006, AGR-NPK-25, LE-GR-00000009-AUTO odczytane poprawnie (lekki ekran – wyścig niewidoczny; ten sam wzorzec kodu poprawiony w M04-10) |

### 3.4 Katalog produktów – FAIL → PASS po naprawach M04-04, M04-10

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 4.01 | Lista: Znaleziono 27 (Tylko aktywne) = SQL 27/28 aktywnych | PASS | [100](../artifacts/mobile-04/100-products-list.png) | SQL |
| 4.02 | Przełącznik Tylko aktywne OFF → 28; ART-002 widoczny jako Nieaktywny | PASS | [101](../artifacts/mobile-04/101-products-all-incl-inactive.png), [102-products-search-5901234123457](../artifacts/mobile-04/102-products-search-5901234123457.png), [102-products-search-ART-002-inactive](../artifacts/mobile-04/102-products-search-ART-002-inactive.png), [102-products-search-ART-002](../artifacts/mobile-04/102-products-search-ART-002.png), [102-products-search-plyn](../artifacts/mobile-04/102-products-search-plyn.png), [102-products-search-zzz-brak-999](../artifacts/mobile-04/102-products-search-zzz-brak-999.png) |  |
| 4.03 | Wyszukiwanie: plyn → 10; zzz-brak-999 → Brak wyników + komunikat | PASS | [102-products-search-5901234123457](../artifacts/mobile-04/102-products-search-5901234123457.png), [102-products-search-ART-002-inactive](../artifacts/mobile-04/102-products-search-ART-002-inactive.png), [102-products-search-ART-002](../artifacts/mobile-04/102-products-search-ART-002.png), [102-products-search-plyn](../artifacts/mobile-04/102-products-search-plyn.png), [102-products-search-zzz-brak-999](../artifacts/mobile-04/102-products-search-zzz-brak-999.png) |  |
| 4.04 | Wyszukiwanie dokładnym kodem/EAN otwiera szczegóły (ART-002 nieaktywny, EAN 5901234123457 → ART-001) | PASS | [102-products-search-5901234123457](../artifacts/mobile-04/102-products-search-5901234123457.png), [102-products-search-ART-002-inactive](../artifacts/mobile-04/102-products-search-ART-002-inactive.png), [102-products-search-ART-002](../artifacts/mobile-04/102-products-search-ART-002.png), [102-products-search-plyn](../artifacts/mobile-04/102-products-search-plyn.png), [102-products-search-zzz-brak-999](../artifacts/mobile-04/102-products-search-zzz-brak-999.png), [104](../artifacts/mobile-04/104-products-search-ean.png) |  |
| 4.05 | ART-002 przy filtrze Tylko aktywne → 0 wyników | PASS | [103](../artifacts/mobile-04/103-products-inactive-hidden.png) |  |
| 4.06 | Wyczyść wyszukiwanie → lista 27 | PASS | [105](../artifacts/mobile-04/105-products-search-upca-12digits.png) |  |
| 4.07 | Skanuj kod w Produktach: aparat ART-001 → szczegóły; EAN 0012345678905 → aparat zwraca 012345678905, wyszukiwanie contains znajduje QA04-UPC | PASS | [106](../artifacts/mobile-04/106-products-scan-mode.png), [107](../artifacts/mobile-04/107-products-camera-ean13-leading-zero.png), [108](../artifacts/mobile-04/108-products-camera-art-001.png) | defekt M04-01 łagodzony przez wyszukiwanie contains |
| 4.08 | Stronicowanie 20/str: 1/2 → 2/2 (7), Dalej nieaktywne na końcu; zbiór kodów UI = SQL (27) | PASS | [109](../artifacts/mobile-04/109-products-list-end.png), [110](../artifacts/mobile-04/110-products-page-2.png) | SQL |
| 4.09 | Szczegóły z listy + ‹ Wróć do listy produktów | PASS | [111](../artifacts/mobile-04/111-product-detail-from-list.png) |  |
| 4.10 | Wstecz Androida na szczegółach produktu wychodzi do Dashboardu zamiast do listy (utrata wyszukiwania/strony) | FAIL | [111](../artifacts/mobile-04/111-product-detail-from-list.png) | UX M04-04 (niski) |
| 4.11 | Ponowne wejście: stan ekranu zresetowany (filtr domyślny ON) | PASS | — |  |
| 4.12 | Wyszukiwanie zatwierdzane Enter tuż po wpisaniu (M04-10) | FAIL | [380](../artifacts/mobile-04/380-products-wedge.png) | agr-c → pole nadpisane na "agr" (12 wyników), art → "a" (25), EAN 5901234123457 → "5" (16); submitSearch zapisuje nieaktualną wartość z powrotem do pola, więc wpis użytkownika ginie |

### 3.5 Szczegóły produktu – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 5.01 | Szczegóły (kod, nazwa, status, EAN, kategoria+kod, jednostka), tylko odczyt | PASS | [054](../artifacts/mobile-04/054-scan-open-product.png), [055](../artifacts/mobile-04/055-product-details-scrolled.png), [111](../artifacts/mobile-04/111-product-detail-from-list.png) |  |

### 3.6 Wyszukiwanie palet – FAIL → PASS po naprawie M04-04

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 6.01 | Lista: Znaleziono 26 = SQL 26 (Stored 19, Created 7) | PASS | [120](../artifacts/mobile-04/120-pallets-screen.png) | SQL |
| 6.02 | Wyszukiwanie AG → 7 = SQL LIKE %AG%; LE-NIEMA-999 → Brak wyników + komunikat | PASS | [123-pallets-search-AG](../artifacts/mobile-04/123-pallets-search-AG.png), [123-pallets-search-LE-NIEMA-999](../artifacts/mobile-04/123-pallets-search-LE-NIEMA-999.png) |  |
| 6.03 | Pokaż wszystkie palety → 26 | PASS | — |  |
| 6.04 | Skanuj kod (aparat) LE-000001 → szczegóły palety A-01-02 w 3,5 s | PASS | [124](../artifacts/mobile-04/124-pallets-camera-le-000001.png) |  |
| 6.05 | Wstecz Androida na szczegółach palety → Dashboard (jak w Produktach) | FAIL | [124](../artifacts/mobile-04/124-pallets-camera-le-000001.png) | UX M04-04 |

### 3.7 Zawartość palet – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 7.01 | LE-AG-0001: Odłożona, AD-01, data, Utworzona ręcznie, 2 pozycje AGR-CAL-25 80 / AGR-NPK-25 115 z partiami = SQL | PASS | [121](../artifacts/mobile-04/121-pallet-le-ag-0001-detail.png), [122](../artifacts/mobile-04/122-pallet-le-ag-0001-contents.png) | SQL |
| 7.02 | Odśwież dane palety → ponowne zapytania (6 DbCommand) | PASS | — |  |
| 7.03 | ‹ Wróć do listy palet | PASS | — |  |

### 3.8 Lista przyjęć – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 8.01 | Lista: Znaleziono 10 = SQL 10 (Draft 4, Received 6); karta z magazynem, dostawcą, datą, Wygenerowano paletę | PASS | [130](../artifacts/mobile-04/130-receipts-list.png) | SQL |
| 8.02 | Filtry statusu: Szkic 4, Przyjęte 6, Wszystkie 10 | PASS | [131](../artifacts/mobile-04/131-receipts-filter-draft.png), [132](../artifacts/mobile-04/132-receipts-filter-received.png) | SQL |
| 8.03 | Wyszukiwanie: QA03 → 1, Dostawca QA03 (dostawca) → 1, GR-NIEMA-999 → Brak wyników | PASS | [133](../artifacts/mobile-04/133-receipts-search-notfound.png) |  |
| 8.04 | Wyczyść wyszukiwanie i filtry → 10, pole puste | PASS | — |  |
| 8.05 | Skanuj kod (aparat) GR-CH-AG-001 → szczegóły szkicu (WH-AGRO, AgroChem, 2 pozycje, Dodaj produkt, Odśwież) | PASS | [134](../artifacts/mobile-04/134-receipts-camera-gr-ch-ag-001.png), [135](../artifacts/mobile-04/135-receipt-draft-detail.png) |  |

### 3.9 Tworzenie przyjęcia – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 9.01 | Przycisk „Utwórz przyjęcie” nieaktywny bez numeru i magazynu; numer złożony ze spacji → nieaktywny | PASS | [140](../artifacts/mobile-04/140-new-receipt-form.png) | Brak komunikatu wyjaśniającego (tylko blokada przycisku) |
| 9.02 | „Anuluj” wraca do listy przyjęć bez zapisu | PASS | [140](../artifacts/mobile-04/140-new-receipt-form.png) | SQL: brak nowego rekordu |
| 9.03 | Duplikat numeru GR-QA03-001 → „Konflikt zapisu. Sprawdź, czy dokument o tym numerze już istnieje.” | PASS | [141](../artifacts/mobile-04/141-new-receipt-duplicate-number.png) | Komunikat czytelny |
| 9.04 | Utworzenie GR-QA04-001 (WH-AGRO, Dostawca QA04) = SQL Id 11, Draft | PASS | [142](../artifacts/mobile-04/142-new-receipt-filled.png), [143](../artifacts/mobile-04/143-receipt-created.png) | CreatedAtUtc 22:39:33 UTC |

### 3.10 Dodawanie pozycji przyjęcia – PASS, uwaga usunięta po naprawie M04-05

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 10.01 | Produkt nieaktywny ART-002 nie jest proponowany („Nie znaleziono aktywnych produktów.”) | PASS | [145](../artifacts/mobile-04/145-add-item-inactive-product.png) |  |
| 10.02 | Produkt z wieloma partiami (ART-001: BATCH-001, LOT-2026-001, Bez partii) | PASS | [146](../artifacts/mobile-04/146-add-item-art-001-batches.png), [147](../artifacts/mobile-04/147-add-item-product-selected.png) |  |
| 10.03 | Walidacja ilości (0, -3, abc, 1000000000) i braku partii | PASS | [148](../artifacts/mobile-04/148-add-item-no-batch.png), [149](../artifacts/mobile-04/149-add-item-qty-validation.png) | UX M04-05: tylko nieaktywny przycisk, brak komunikatu |
| 10.04 | Ilości dziesiętne: „12,5” i „12.5” akceptowane, 1.2345 odrzucone | PASS | [154](../artifacts/mobile-04/154-add-item-decimal.png) | Zapisano 12.5 = SQL |
| 10.05 | Dodanie ART-001/LOT-2026-001 × 5 = SQL | PASS | [150](../artifacts/mobile-04/150-add-item-ready.png), [151](../artifacts/mobile-04/151-item-added.png) |  |
| 10.06 | Duplikat produkt+partia → „Ten produkt z wybraną partią znajduje się już w dokumencie.” | PASS | [155](../artifacts/mobile-04/155-add-item-duplicate.png) | SQL: nadal 2 pozycje |
| 10.07 | „Anuluj” formularza pozycji wraca do szczegółów, lista 2 pozycji | PASS | [157](../artifacts/mobile-04/157-receipt-detail-2-items.png) |  |

### 3.11 Wybór i skanowanie partii – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 11.01 | Skan aparatem produktu AGR-NPK-25 → produkt wybrany | PASS | [152](../artifacts/mobile-04/152-add-item-camera-product.png) | Kamera virtualscene |
| 11.02 | Skan aparatem partii B-2026-AGR-NPK-25 → radio partii zaznaczone | PASS | [153](../artifacts/mobile-04/153-add-item-camera-batch.png) | Kamera virtualscene |
| 11.03 | Ręczny numer partii + Enter → partia zaznaczona | PASS | [155](../artifacts/mobile-04/155-add-item-duplicate.png) | Bez Enter radio nie jest zaznaczane; brak przycisku „Szukaj” przy polu partii (UX informacyjnie) |
| 11.04 | Nieznana partia B-NIEMA-999 → „Nie znaleziono aktywnej partii tego produktu.” | PASS | [156](../artifacts/mobile-04/156-add-item-batch-not-found.png) |  |

### 3.12 Zatwierdzanie przyjęcia – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 12.01 | Ekran potwierdzenia: podsumowanie pozycji, ostrzeżenia, „Potwierdź przyjęcie” nieaktywny bez zaznaczenia checkboxa | PASS | [160](../artifacts/mobile-04/160-receipt-confirm-dialog.png) | SQL: Status nadal Draft |
| 12.02 | „Anuluj” na ekranie potwierdzenia wraca do szczegółów bez zmiany statusu | PASS | [161](../artifacts/mobile-04/161-receipt-confirm-cancelled.png) | SQL: Draft |
| 12.03 | Zatwierdzenie GR-QA04-001 → status Przyjęte; SQL Received, ReceivedAtUtc 22:51:21, Revision 3 | PASS | [162](../artifacts/mobile-04/162-receipt-confirm-checked.png), [163](../artifacts/mobile-04/163-receipt-confirmed.png) | Czas ok. 3 s |
| 12.04 | Po zatwierdzeniu: „Dokument został przyjęty. Dodawanie pozycji jest niedostępne.”, brak „+ Dodaj produkt” | PASS | [164](../artifacts/mobile-04/164-receipt-received-detail.png), [165](../artifacts/mobile-04/165-receipt-received-items.png) |  |

### 3.13 Automatyczne generowanie palety – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 13.01 | Paleta LE-GR-00000011-AUTO (Id 29) Created, bez lokalizacji; pozycje = pozycje przyjęcia (ART-001/LOT-2026-001 5; AGR-NPK-25/B-2026-AGR-NPK-25 12,5) | PASS | [164](../artifacts/mobile-04/164-receipt-received-detail.png), [165](../artifacts/mobile-04/165-receipt-received-items.png) | SQL LogisticUnits/LogisticUnitItems |
| 13.02 | Zdarzenia LU: Created („Automatyczne utworzenie palety”) i Received z GoodsReceiptId 11 | PASS | SQL | LogisticUnitEvents 17,18 |
| 13.03 | Szczegóły przyjęcia pokazują paletę, status „Utworzona”, „Brak lokalizacji”, „Paleta oczekuje na odłożenie” | PASS | [164](../artifacts/mobile-04/164-receipt-received-detail.png), [165](../artifacts/mobile-04/165-receipt-received-items.png) | Kod palety nie jest klikalny, brak skrótu do odkładania (UX informacyjnie) |
| 13.04 | Moduł Palety: liczba 27 (26+1), skan aparatem etykiety LE-GR-00000011-AUTO → szczegóły „Utworzona”, „Przyjęcie towaru”, 2 pozycje | PASS | [166](../artifacts/mobile-04/166-pallet-auto-detail.png) | Etykieta Code128 wygenerowana; odczyt 4,3 s |

### 3.14 Odkładanie palet – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 14.01 | Puste pole → „Wprowadź lub zeskanuj kod.” | PASS | [171](../artifacts/mobile-04/171-putaway-empty.png) |  |
| 14.02 | Nieznany kod LE-NIEMA-999 → „Nie znaleziono palety o podanym kodzie.” | PASS | [172](../artifacts/mobile-04/172-putaway-unknown.png) |  |
| 14.03 | Paleta już odłożona LE-AG-0001 → „Ta paleta nie oczekuje na pierwsze odłożenie. Aktualny status: Odłożona”, brak kroku 2 | PASS | [173](../artifacts/mobile-04/173-putaway-already-stored.png), [174](../artifacts/mobile-04/174-putaway-already-stored-bottom.png) |  |
| 14.04 | „Wyczyść operację” resetuje formularz | PASS | [175](../artifacts/mobile-04/175-putaway-pallet-scanned.png) |  |
| 14.05 | Skan aparatem palety LE-GR-00000011-AUTO → „Paleta gotowa do odłożenia”, zawartość = SQL | PASS | [175](../artifacts/mobile-04/175-putaway-pallet-scanned.png), [176](../artifacts/mobile-04/176-putaway-step2.png) | 4,0 s |
| 14.06 | Lokalizacja z innego magazynu (A-01-02 WH-DEMO, skan aparatem) → „Nie znaleziono aktywnej lokalizacji o tym kodzie w dozwolonym magazynie.” | PASS | [177](../artifacts/mobile-04/177-putaway-other-warehouse.png) | „Potwierdź odłożenie” nieaktywny |
| 14.07 | Nieznana lokalizacja ZZ-99 → ten sam komunikat | PASS | — |  |
| 14.08 | Zdublowany kod AD-04 (aktywna AG-DRY, nieaktywna AG-LIQ) → wybrana tylko aktywna AG-DRY | PASS | [178](../artifacts/mobile-04/178-putaway-ad04.png) |  |
| 14.09 | Skan aparatem AD-06 → lokalizacja wybrana, krok 3 aktywny | PASS | [179](../artifacts/mobile-04/179-putaway-ad06-selected.png) | 3,9 s |
| 14.10 | Dialog potwierdzenia: ANULUJ → brak zmian (SQL Created) | PASS | [180](../artifacts/mobile-04/180-putaway-done.png) | Dialog systemowy z wielkimi literami ANULUJ/ODŁÓŻ PALETĘ |
| 14.11 | ODŁÓŻ PALETĘ → „Paleta została odłożona”; SQL Stored, AD-06/AG-DRY, zdarzenie Stored „Pierwsze odłożenie palety” | PASS | [181](../artifacts/mobile-04/181-putaway-success.png) | Brak wiersza w LogisticUnitMovements dla pierwszego odłożenia (zdarzenie w LogisticUnitEvents) |
| 14.12 | Ponowne odłożenie tej samej palety zablokowane | PASS | [182](../artifacts/mobile-04/182-putaway-again-blocked.png) |  |
| 14.13 | Back Androida z modułu → Dashboard | PASS | — |  |

### 3.15 Przemieszczanie palet – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 15.01 | Puste pole → „Wprowadź lub zeskanuj kod.”; nieznana paleta → „Nie znaleziono palety.” | PASS | [190](../artifacts/mobile-04/190-move-start.png) |  |
| 15.02 | Paleta nieodłożona (LE-GR-00000003-AUTO, Created) → „Przemieszczać można tylko odłożone palety z lokalizacją. Aktualny status: Utworzona” | PASS | [191](../artifacts/mobile-04/191-move-created-pallet.png) |  |
| 15.03 | Skan aparatem LE-GR-00000011-AUTO → „Paleta gotowa do przemieszczenia”, lokalizacja AD-06 | PASS | [192](../artifacts/mobile-04/192-move-pallet-scanned.png) | 4,6 s |
| 15.04 | Ta sama lokalizacja AD-06 → „Lokalizacja docelowa musi być inna niż aktualna.” | PASS | [193](../artifacts/mobile-04/193-move-same-location.png) |  |
| 15.05 | Lokalizacja z innego magazynu A-01-02 (skan aparatem) → „Nie znaleziono aktywnej lokalizacji w tym samym magazynie.” | PASS | [194](../artifacts/mobile-04/194-move-other-warehouse.png) |  |
| 15.06 | Skan aparatem AD-07, notatka z licznikiem 28/250, przycisk nieaktywny bez checkboxa potwierdzenia | PASS | [195](../artifacts/mobile-04/195-move-ad07-selected.png), [196](../artifacts/mobile-04/196-move-confirm-dialog.png), [197](../artifacts/mobile-04/197-move-checked.png) |  |
| 15.07 | Potwierdzenie → „Paleta została przemieszczona”, operacja nr 7; SQL: Stored AD-07, LogisticUnitMovements Id 7 (AD-06→AD-07, notatka), zdarzenie Moved | PASS | [198](../artifacts/mobile-04/198-move-success.png) | Teksty komunikatów różnią się między Odkładaniem a Przemieszczaniem (informacyjnie) |

### 3.16 Lista zamówień – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 16.01 | Otwarcie modułu Kompletacja – domyślny filtr „Do kompletacji”, lista z API | PASS | [321](../artifacts/mobile-04/321-picking-order-list.png) | „Znaleziono: 2” = SQL Status=Released (2): ORD-QA04-001, ORD-TEST-003 |
| 16.02 | Filtry statusu: Skompletowane / Wszystkie / Do kompletacji | PASS | [322](../artifacts/mobile-04/322-picking-filter-all.png) | 5 / 19 / 2 = SQL (Completed 5, razem 19, Released 2) |
| 16.03 | Stronicowanie (21 zamówień, PageSize 20) | PASS | [323](../artifacts/mobile-04/323-picking-pagination-page1.png), [324](../artifacts/mobile-04/324-picking-pagination-page2.png) | Dodano 2 robocze zamówienia QA04 (ORD-QA04-P01/P02). „1/2” → Dalej → „2/2” z WH-ORD-2026-0001 = SQL ORDER BY CreatedAtUtc DESC OFFSET 20; Dalej na 2/2 bez zmiany |
| 16.04 | Wyszukiwanie: fragment „qa04” (bez rozróżniania wielkości liter), klient „Klient QA04”, brak wyników | PASS | [325](../artifacts/mobile-04/325-picking-search-not-found.png) | 3 / 1 / „Znaleziono: 0, Brak zamówień, Nie znaleziono zamówień spełniających wybrane kryteria.” |

### 3.17 Szczegóły zamówienia – FAIL → PASS po naprawie M04-08

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 17.01 | Dokładny numer (ord-qa04-001, małe litery) otwiera szczegóły bezpośrednio | PASS | [326](../artifacts/mobile-04/326-order-details-exact-search.png) | Status Do kompletacji, WH-AGRO, klient, data zwolnienia 00:39:09, postęp 0/2, 0% |
| 17.02 | Pozycje i historia zgodne z SQL | PASS | [327](../artifacts/mobile-04/327-order-details-items.png), [328](../artifacts/mobile-04/328-order-details-history.png) | AGR-NPK-25 4 (B-2026-AGR-NPK-25), ART-001 5 (LOT-2026-001), Pobrano 0; Historia: 0 operacji = SQL PickingOperations (0) |
| 17.03 | Wstecz Androida w szczegółach zamówienia | FAIL | [329](../artifacts/mobile-04/329-order-details-android-back.png) | BACK zamyka moduł i wraca do Dashboard zamiast do listy zamówień – ten sam defekt co M04-04 (ekran Kompletacja nie był objęty pierwszą poprawką) |
| 17.04 | Odczyt aparatem numeru zamówienia (Code128 ORD-QA04-001) z listy → szczegóły | PASS | [332](../artifacts/mobile-04/332-order-camera-scan-details.png) | Etykieta labels/C128_ORD-QA04-001.png w wirtualnej scenie; aparat zamknięty po 6,0 s, otwarte szczegóły ORD-QA04-001 |

### 3.18 Kompletacja częściowa – FAIL → PASS po naprawie M04-09

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 18.01 | Formularz pobrania ART-001: nagłówek, wymagana partia, pozostało 5 | PASS | [333](../artifacts/mobile-04/333-pick-form-art001.png) | Zamówienie ORD-QA04-001, [TEST] Produkt ART-001, Wymagana partia: LOT-2026-001, Pozostało do pobrania 5 |
| 18.02 | Walidacja palety źródłowej (6 przypadków negatywnych + pusty kod) | PASS | [334](../artifacts/mobile-04/334-pick-pallet-not-found.png), [335](../artifacts/mobile-04/335-pick-pallet-partial-code.png), [336](../artifacts/mobile-04/336-pick-pallet-not-stored.png), [337](../artifacts/mobile-04/337-pick-pallet-other-warehouse.png), [338](../artifacts/mobile-04/338-pick-pallet-no-product.png), [339](../artifacts/mobile-04/339-pick-pallet-wrong-batch.png), [340](../artifacts/mobile-04/340-pick-pallet-empty.png) | LE-BRAK-QA04 i fragment LE-GR → „Nie znaleziono palety.”; LE-GR-00000003-AUTO (Created) → „Pobierać można tylko z odłożonej palety.”; LE-000001 (WH-DEMO) → „Paleta znajduje się w niewłaściwym magazynie lub nieaktywnej lokalizacji.”; LE-AG-0001 (brak ART-001) i LE-GR-00000009-AUTO (ART-001 bez partii) → „Na palecie nie ma wymaganego produktu lub właściwej partii.”; pusty → „Wprowadź lub zeskanuj kod.” |
| 18.03 | Odczyt aparatem palety LE-GR-00000011-AUTO (Code128) | PASS | [341](../artifacts/mobile-04/341-pick-pallet-camera-verified.png) | 4,2 s; „✓ Paleta zweryfikowana”, WH-AGRO, AD-07, Strefa AG-DRY = SQL |
| 18.04 | Weryfikacja produktu: zły kod, zły EAN, pusty, kod małymi literami | PASS | [342](../artifacts/mobile-04/342-pick-product-wrong-code.png), [343](../artifacts/mobile-04/343-pick-product-wrong-ean.png), [347](../artifacts/mobile-04/347-pick-product-empty.png), [348](../artifacts/mobile-04/348-pick-product-code-lowercase-ok.png) | AGR-NPK-25 i 0012345678905 → „Zeskanowany produkt nie odpowiada pozycji zamówienia.”; pusty → „Wprowadź lub zeskanuj kod.”; art-001 → „✓ Produkt zgodny z zamówieniem”, partia LOT-2026-001 wybrana automatycznie (jedyna pasująca), Dostępne 5 |
| 18.05 | Odczyt aparatem EAN-13 5901234123457 jako weryfikacja produktu (po błędnym wpisie) | PASS | [344](../artifacts/mobile-04/344-pick-product-camera-ean-verified.png) | 4,9 s; pole uzupełnione 5901234123457, „✓ Produkt zgodny z zamówieniem” |
| 18.06 | Walidacja ilości przed poprawką: pusta / 0 / 1,2345 / 6 / 2 bez potwierdzenia | FAIL | [349](../artifacts/mobile-04/349-pick-qty-empty.png), [350](../artifacts/mobile-04/350-pick-qty-over-limit.png), [351](../artifacts/mobile-04/351-pick-qty-zero.png) | Przycisk „Potwierdź pobranie” nieaktywny we wszystkich przypadkach (poprawnie), ale komunikat tylko dla 6 („Ilość przekracza dopuszczalny limit.”); dla pustej, 0, 1,2345 i braku zaznaczenia – brak wyjaśnienia. DEFEKT M04-09 (UX, niski) – analogia do M04-05 |
| 18.07 | Przełączenie zakładki (Skaner → Start) w trakcie pobrania | INFO | [346](../artifacts/mobile-04/346-tab-switch-during-pick-resets.png) | Nawigator renderuje jeden ekran naraz – przejście na inną zakładkę odmontowuje moduł; po powrocie Dashboard, niezatwierdzony formularz (zweryfikowana paleta) utracony bez ostrzeżenia. Brak zapisu w bazie, brak utraty danych – obserwacja ergonomiczna, nie poprawiano (zmiana architektury nawigacji) |
| 18.08 | Zatwierdzenie pobrania 2 z 5 (ART-001) i zgodność z SQL | PASS | [356](../artifacts/mobile-04/356-pick-submitting.png), [357](../artifacts/mobile-04/357-pick-partial-result.png), [358](../artifacts/mobile-04/358-pick-partial-items.png) | Powrót do szczegółów: ART-001 Pobrano 2 / Pozostało 3, „Oczekuje na pobranie”, Operacje pobrania 1, postęp 0/2. SQL: PickingOperations Id 17 (RequestId GUID, item 26, LUI 45, LE-GR-00000011-AUTO, LOT-2026-001, AD-07, 2), LogisticUnitItems 45: 5→3, zamówienie Released, Revision 3→4 |
| 18.09 | Wstecz Androida przy otwartym aparacie w formularzu pobrania i na formularzu | PASS | [361](../artifacts/mobile-04/361-pick-camera-open.png), [362](../artifacts/mobile-04/362-pick-form-back-to-details.png) | BACK #1 zamyka tylko aparat (formularz pozostaje, „Skanuj paletę” dostępne); BACK #2 → szczegóły zamówienia (poprawka M04-08) |
| 18.10 | Ilość dziesiętna 2,5 dla jednostki pcs | INFO | — | Akceptowana (maks. 3 miejsca po przecinku dla każdej jednostki, zgodnie z backendem; w danych istnieje już pozycja 12,5 pcs). Brak rozróżnienia jednostek niepodzielnych – obserwacja dziedzinowa |

### 3.19 Kompletacja całkowita – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 19.01 | Pobranie pozostałych 3 szt. ART-001 przyciskiem „Pobierz maksymalną ilość” | PASS | [363](../artifacts/mobile-04/363-pick-full-art001-ready.png), [364](../artifacts/mobile-04/364-pick-full-art001-done.png) | Maksymalnie 3 = min(Dostępne na palecie 3, Pozostało 3); po zatwierdzeniu ART-001 5/5 „✓ Skompletowano”, brak przycisku pobrania, postęp 1/2 50% |
| 19.02 | AGR-NPK-25 4 szt. z innej palety – odczyt aparatem palety LE-AG-0001 i kodu produktu (Code128) | PASS | [365](../artifacts/mobile-04/365-pick-npk-camera-pallet-product.png), [366](../artifacts/mobile-04/366-pick-npk-ready.png) | Paleta 4,5 s (WH-AGRO, AD-01, AG-DRY), produkt 4,3 s; partia B-2026-AGR-NPK-25 wybrana automatycznie, Dostępne 115, Maksymalnie 4 |
| 19.03 | Automatyczne zakończenie zamówienia po pobraniu ostatniej pozycji – SQL | PASS | [367](../artifacts/mobile-04/367-pick-all-lines-done.png) | WarehouseOrders 19: Completed, CompletedAtUtc 00:07:16 UTC, Revision 6; LogisticUnitItems 9: 115→111, 45: 3→0, 46 bez zmian (12,5); 3 operacje PickingOperations (17, 18, 19) |

### 3.20 Podsumowanie kompletacji – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 20.01 | Panel „Kompletacja zakończona”: 100%, 2/2, 3 operacje, 2 palety źródłowe, czas od zwolnienia, daty, pozycje 4/4 i 5/5 | PASS | [367](../artifacts/mobile-04/367-pick-all-lines-done.png), [368](../artifacts/mobile-04/368-pick-summary-bottom.png), [369](../artifacts/mobile-04/369-pick-summary-actions.png) | 28 min 6 s = 00:39:09→01:07:16 (czas lokalny = UTC+1 z SQL); „Gotowe do dalszego procesu wysyłki… w aplikacji webowej.” |
| 20.02 | Odśwież podsumowanie, Wstecz Androida, ponowne otwarcie zakończonego zamówienia | PASS | [371](../artifacts/mobile-04/371-summary-back-to-list.png), [372](../artifacts/mobile-04/372-list-completed-filter.png) | Odświeżenie bez zmian; BACK → lista „Do kompletacji” Znaleziono 1 (ORD-TEST-003) = SQL Released 1; filtr Skompletowane 6 = SQL, ORD-QA04-001 na górze; ponowne otwarcie pokazuje podsumowanie bez przycisków pobrania |
| 20.03 | Przejdź do kolejnego zamówienia | PASS | [373](../artifacts/mobile-04/373-next-order-list.png) | Lista „Do kompletacji” z ORD-TEST-003 (Znaleziono 1). Uwaga: przycisk otwiera listę, nie kolejne zamówienie – nazwa nieco myląca (INFO) |

### 3.21 Historia pobrań – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 21.01 | Historia w szczegółach (1 operacja) i w podsumowaniu (3 operacje) – zgodność z SQL | PASS | [359](../artifacts/mobile-04/359-pick-history-one-op.png), [360](../artifacts/mobile-04/360-pick-history-expanded.png), [370](../artifacts/mobile-04/370-pick-summary-history.png) | „Pokaż ostatnie pobrania/Ukryj historię”; wpisy od najnowszego: AGR-NPK-25 LE-AG-0001 AD-01 4 01:07:16; ART-001 LE-GR-00000011-AUTO AD-07 LOT-2026-001 3 01:05:02 i 2 01:01:47 = PickingOperations 19/18/17 (UTC+1) |

### 3.22 Fizyczne stany magazynowe – FAIL → PASS po naprawie M04-10

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 22.01 | Otwarcie z kafla Dashboard, domyślna lista i liczba pozycji vs SQL | PASS | [374](../artifacts/mobile-04/374-stock-positions-default.png) | Znaleziono pozycji magazynowych: 38 = SQL 38 (Quantity>0, Stored, aktywne lokalizacje/strefy/magazyny); pierwsza pozycja QA03-P/LE-GR-00000010-AUTO zgodna z ORDER BY Warehouse, Product, LU, Id; pozycja 45 (ilość 0) pominięta |
| 22.02 | Wygaśnięcie sesji podczas pracy w module | PASS | [378](../artifacts/mobile-04/378-session-expired-on-search.png) | O 01:17:37 aplikacja samodzielnie wróciła do logowania z komunikatem "Sesja wygasła. Zaloguj się ponownie."; ponowne logowanie przez stdin → sesja do 01:48:33 |
| 22.03 | Wyszukiwanie zatwierdzane Enter tuż po wpisaniu (czytnik w trybie klawiatury) | FAIL | [375](../artifacts/mobile-04/375-stock-search-npk.png) | M04-10: pole "npk", zastosowany filtr "Wyszukiwanie: n" → 28 pozycji zamiast 4. Seria 6 prób (input text + keyevent 66 w jednym poleceniu): npk→n(28), art→""(38), cal→cal(2), dom→do(19), mag→""(38), pot→""(38) – 5/6 błędnych |
| 22.04 | Wyszukiwanie z pauzą przed Enter (npk, le-ag-0006) | PASS | — | npk → 4 = SQL 4; le-ag-0006 → 4 = SQL 4; wyszukiwanie bez rozróżniania wielkości liter |
| 22.05 | Filtry dodatkowe: partia, lokalizacja, łącznie, brak wyników | PASS | [383](../artifacts/mobile-04/383-stock-extra-filters.png), [384](../artifacts/mobile-04/384-stock-filter-batch.png), [385-stock-filter-batch-location](../artifacts/mobile-04/385-stock-filter-batch-location.png), [385-stock-filter-nomatch](../artifacts/mobile-04/385-stock-filter-nomatch.png), [386](../artifacts/mobile-04/386-stock-filter-location.png), [387](../artifacts/mobile-04/387-stock-filter-nomatch.png) | lokalizacja ad-05 → 3 = SQL; partia b-2026-agr + ad-05 → 1 = SQL; partia b-2026-agr → 16 = SQL; NIEISTNIEJACA → 0 i komunikat "Brak wyników / Nie znaleziono towaru spełniającego wybrane kryteria."; filtry bez rozróżniania wielkości liter; chipy "Zastosowane filtry" zgodne z zapytaniem |
| 22.06 | Wybór magazynu (lista rozwijana) + Zastosuj filtry | PASS | [389](../artifacts/mobile-04/389-stock-warehouse-list.png), [390](../artifacts/mobile-04/390-stock-warehouse-agro.png) | Lista: Wszystkie magazyny + 6 aktywnych magazynów wg kodu; WH-AGRO → 18 = SQL; wybór magazynu wymaga "Zastosuj filtry" (do tego czasu wyniki odpowiadają poprzednio zastosowanym filtrom – zgodnie z chipami) |
| 22.07 | Stronicowanie (20/stronę) | PASS | [391](../artifacts/mobile-04/391-stock-pagination-p1.png), [392](../artifacts/mobile-04/392-stock-pagination-p2.png), [393](../artifacts/mobile-04/393-stock-pagination-p2-end.png), [394](../artifacts/mobile-04/394-stock-pagination-back-p1.png) | 1/2: Wstecz nieaktywne; Dalej → 2/2, pierwsza pozycja ART-001 LE-GR-00000001 70 BATCH-001 = SQL OFFSET 20, ostatnia DOM-WC-075 = SQL; Dalej nieaktywne; Wstecz → 1/2 od QA03-P |
| 22.08 | Odśwież stany magazynowe / Wyczyść wszystkie filtry | PASS | [395](../artifacts/mobile-04/395-stock-refresh-loading.png) | Odświeżenie zachowuje stronę i filtry (38, QA03-P); Wyczyść wszystkie filtry → 38, puste pola, magazyn "Wszystkie magazyny" |
| 22.09 | Aparat – EAN-13 produktu (5901234123457) | PASS | [396](../artifacts/mobile-04/396-stock-cam-ean.png) | Rzeczywisty odczyt kamery: "Rozpoznano produkt: ART-001", Wyszukiwanie: ART-001 → 6 = SQL |
| 22.10 | Aparat – Code128 palety LE-GR-00000011-AUTO | PASS | [397](../artifacts/mobile-04/397-stock-cam-pallet.png) | 1 pozycja (AGR-NPK-25 12,5 B-2026-AGR-NPK-25 AD-07) = SQL; pozycja 45 (ART-001, ilość 0) na tej palecie poprawnie pominięta |
| 22.11 | Aparat – Code128 partii i lokalizacji | PASS | [399](../artifacts/mobile-04/399-stock-cam-batch.png), [400](../artifacts/mobile-04/400-stock-cam-location.png) | Partia B-2026-AGR-NPK-25 → 4 = SQL; lokalizacja AD-01 (etykieta WMS-EAN) → 2 = SQL (AGR-CAL-25, AGR-NPK-25 na LE-AG-0001) |
| 22.12 | Wstecz Androida przy otwartym aparacie i na ekranie | PASS | [401](../artifacts/mobile-04/401-stock-camera-open.png), [402](../artifacts/mobile-04/402-stock-camera-back.png) | 1. Wstecz zamyka tylko aparat (ekran "Fizyczne stany magazynowe" pozostaje); 2. Wstecz → Panel magazynowy |
| 22.13 | Ponowne wygaśnięcie sesji w trakcie skanowania (01:48:33) | PASS | — | Aparat zamknięty, ekran logowania "Sesja wygasła…", e-mail zachowany w polu; po zalogowaniu ponowny skan palety poprawny |

### 3.23 Dostępność i rezerwacje – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 23.01 | Przełączenie zakładki Dostępność, domyślna liczba wierszy magazyn×produkt vs SQL | PASS | [377](../artifacts/mobile-04/377-stock-availability-results.png) | Liczba wyników: 28 = SQL (28 grup magazyn/produkt). |
| 23.02 | Wyszukiwanie zatwierdzane Enter tuż po wpisaniu (retest M04-10 na zakładce Dostępność) | PASS | — | npk 1, art-001 2, agr-c 2, dom-l 3 = SQL; pole = zastosowany filtr. |
| 23.03 | Wartości fizycznie/rezerwacje/wolne dla ART-001 per magazyn vs SQL | PASS | [403](../artifacts/mobile-04/403-availability-art001.png), [404](../artifacts/mobile-04/404-availability-art001-demo.png) | WH-AGRO 15/0/15; WH-DEMO 1 217/10/1 207 (rezerwacja 10 = 11−1 z ORD-TEST-003) = SQL. |
| 23.04 | Aparat – Code128 produktu AGR-NPK-25, rezerwacja z ORD-QA04-002 | PASS | [405](../artifacts/mobile-04/405-availability-cam-npk.png) | 258,5 / rezerwacja 3 / wolne 255,5 = SQL; rezerwacja odpowiada zwolnionemu zamówieniu QA04. |
| 23.05 | Aparat – EAN-13 5901234123457 (rzeczywisty odczyt kamery) | PASS | [406](../artifacts/mobile-04/406-availability-cam-ean.png) | Komunikat „Rozpoznano produkt: ART-001”, pole = ART-001, przy aktywnym filtrze WH-AGRO 1 wynik (15/0/15) = SQL. Pierwsza próba bez odczytu (obraz sceny nie zdążył się podmienić) – powtórzona poprawnie. |
| 23.06 | Filtr magazynu (WH-AGRO) – stosowany automatycznie po wyborze | PASS | [407](../artifacts/mobile-04/407-availability-wh-agro.png) | Liczba wyników: 14 = SQL. Niespójność UX z zakładką Stan fizyczny (tam wymagane „Zastosuj filtry”) – INFO. |
| 23.07 | Symulator dostępności – wszystkie scenariusze (lokalnie, bez zmian w API/SQL) | PASS | [408](../artifacts/mobile-04/408-availability-simulator.png), [409](../artifacts/mobile-04/409-availability-sim-shortage.png) | Zwykły zapas 100/0/100; przykład 100/30/70; Pobranie 10 → 90/20/70; Pełna rezerwacja 30/30/0 „Brak wolnego zapasu”; Niedobór 20/30/−10 „Niedobór: 10 szt.”; Przywróć przykład; Ukryj symulator. |
| 23.08 | Wyczyść filtry / Odśwież dostępność | PASS | [410-availability-cleared-refresh](../artifacts/mobile-04/410-availability-cleared-refresh.png), [410-availability-cleared](../artifacts/mobile-04/410-availability-cleared.png) | Po wyczyszczeniu pole puste, „Wszystkie magazyny”, 28 wyników; odświeżenie zachowuje stronę i dane. |
| 23.09 | Stronicowanie 1/2 ↔ 2/2 (20/stronę) vs SQL OFFSET 20 | PASS | [411](../artifacts/mobile-04/411-availability-page2.png) | Strona 2: 8 pozycji WH-HOME DOM-GLASS-075…DOM-WC-075 w kolejności SQL (magazyn, kod produktu); Dalej nieaktywny na 2/2, Wstecz nieaktywny na 1/2. |
| 23.10 | Wstecz Androida przy otwartym aparacie i na ekranie; Wstecz z Dashboard; ponowne otwarcie aplikacji | PASS | [412-availability-back-camera](../artifacts/mobile-04/412-availability-back-camera.png), [412-availability-camera-open](../artifacts/mobile-04/412-availability-camera-open.png), [413](../artifacts/mobile-04/413-reopen-after-exit.png) | 1. Wstecz zamyka tylko aparat (zakładka Dostępność pozostaje); 2. Wstecz → Dashboard; Wstecz na Dashboard → ekran główny Androida; ponowne uruchomienie z launchera – sesja zachowana, Dashboard. |

### 3.24 Odzyskiwanie oczekujących operacji – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 24.01 | Utrata odpowiedzi po zapisie na serwerze (proxy drop-response), limit 15 s, komunikat w formularzu | PASS | [414](../artifacts/mobile-04/414-recovery-A-processing.png), [415](../artifacts/mobile-04/415-recovery-A-timeout.png) | Op Id 20 zapisana na serwerze (RequestId 0dae7584…). Po \~15–20 s: „Nie udało się potwierdzić zapisu… Nie pobieraj ponownie towaru.” + „Operacja wymaga weryfikacji”. |
| 24.02 | Blokada Wstecz Androida i przycisku Anuluj podczas oczekującej operacji | PASS | [416](../artifacts/mobile-04/416-recovery-A-pending-buttons.png) | Wstecz nie opuszcza formularza; „Anuluj” disabled; „Przejdź do odzyskiwania” enabled. |
| 24.03 | Panel odzyskiwania: zamówienie/pozycja/pozycja palety/ilość/RequestId/data vs SQL | PASS | [417](../artifacts/mobile-04/417-recovery-panel.png), [432](../artifacts/mobile-04/432-owner-recovery-panel-worker.png) | Wartości zgodne z PickingOperations (zam. 22/poz. 28/LUI 46/1) i (zam. 23/poz. 29/LUI 46/1). |
| 24.04 | Weryfikacja przy braku łączności: timeout i odmowa połączenia | PASS | [418](../artifacts/mobile-04/418-recovery-verify-offline.png), [428](../artifacts/mobile-04/428-recovery-C-verify-offline.png) | Drop: „Przekroczono czas oczekiwania na serwer.”; refuse: „Nie udało się połączyć z serwerem. Sprawdź sieć i certyfikat HTTPS.” Wpis oczekujący pozostaje. |
| 24.05 | Weryfikacja po przywróceniu łączności – operacja zapisana (scenariusz A) | PASS | [419](../artifacts/mobile-04/419-recovery-A-resolved.png) | Historia zawiera RequestId → wpis usunięty, powrót do zamówienia 3/1/2; LUI 46 12,5→11,5 = SQL; brak duplikatu. |
| 24.06 | Ubicie procesu + wygaśnięcie sesji + ponowne logowanie → panel trwa (scenariusz B) | PASS | [421](../artifacts/mobile-04/421-recovery-B-relaunch.png), [422](../artifacts/mobile-04/422-recovery-B-panel-after-relaunch.png), [423-after-anr-wait](../artifacts/mobile-04/423-after-anr-wait.png), [423-login-after-relaunch](../artifacts/mobile-04/423-login-after-relaunch.png), [424](../artifacts/mobile-04/424-relaunch-after-anr.png) | force-stop 02:18:09, ponowne uruchomienie po wygaśnięciu → logowanie; po zalogowaniu panel z RequestId 9212f6b1… (SecureStore). |
| 24.07 | Alert potwierdzenia ponowienia: ANULUJ pozostawia panel, PONÓW ŻĄDANIE wysyła | PASS | [425](../artifacts/mobile-04/425-recovery-B-confirm-alert.png) | Alert „Odzyskanie pobrania” z ostrzeżeniem przed ponownym pobraniem towaru. |
| 24.08 | Idempotentne ponowienie operacji już zapisanej na serwerze | PASS | [426](../artifacts/mobile-04/426-recovery-B-retried.png) | Serwer zwrócił istniejącą operację Id 21; liczba operacji zamówienia = 2 (bez duplikatu); LUI 46 = 10,5. |
| 24.09 | Żądanie nie dotarło do serwera (refuse) → weryfikacja „Nie znaleziono…” → ponowienie zapisuje (scenariusz C) | PASS | [427](../artifacts/mobile-04/427-recovery-C-refused.png), [428](../artifacts/mobile-04/428-recovery-C-verify-offline.png), [429](../artifacts/mobile-04/429-recovery-C-not-found.png) | Błąd po 4 s, SQL bez zmian; po przywróceniu: „Nie znaleziono operacji w aktualnej historii…”; ponowienie → op Id 22; ORD-QA04-002 Completed, LUI 46 = 9,5. |
| 24.10 | Podsumowanie zamówienia ukończonego przez odzyskanie operacji | PASS | [430](../artifacts/mobile-04/430-recovery-C-retried.png) | „Kompletacja zakończona” 100%, 1/1 pozycji, 3 operacje, 1 paleta źródłowa = SQL. |
| 24.11 | Wpis innego użytkownika: kierownik widzi blokadę bez akcji weryfikacji/ponowienia | PASS | [431](../artifacts/mobile-04/431-owner-pending-worker.png), [432](../artifacts/mobile-04/432-owner-recovery-panel-worker.png), [433](../artifacts/mobile-04/433-owner-mismatch-manager.png) | Worker: oczekujący wpis 1b9bd1de… (SQL bez zapisu). Kierownik: „Zapisana operacja należy do innego użytkownika… nowe pobrania są niedostępne”; brak przycisków akcji. |
| 24.12 | Powrót właściciela: wylogowanie nie usuwa wpisu; weryfikacja „Nie znaleziono” → ponowienie zapisuje | PASS | [434](../artifacts/mobile-04/434-account-manager-before-scroll.png), [435](../artifacts/mobile-04/435-owner-retry-completed.png) | Op Id 23 (ten sam RequestId, PickedBy worker); ORD-QA04-003 Completed, rev. 3; LUI 46 = 8,5; łącznie 23 operacje. |

### 3.25 Moje konto – PASS, uwaga usunięta po naprawie M04-07

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 25.01 | Dane konta: e-mail, rola Magazynier (= SQL WarehouseWorker), czas ważności sesji = Dashboard | PASS | [250](../artifacts/mobile-04/250-account-top.png) | Treść nieaktualna: „Moduły magazynowe zostaną dodane w kolejnych etapach.” (M04-07) |
| 25.02 | Przyciski „Zmień hasło”, „Wyloguj się”, nawigacja dolna | PASS | [250](../artifacts/mobile-04/250-account-top.png), [251](../artifacts/mobile-04/251-account-bottom.png) |  |

### 3.26 Zmiana hasła – FAIL → PASS po naprawach M04-11, M04-12

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 26.01 | Konto testowe QA04 utworzone przez administratora (API) z hasłem tymczasowym | PASS | SQL, audyt | qa04.haslo.5437@warehouse.test, rola WarehouseWorker; MustChangePassword=1, IsActive=1; audyt UserCreated. Hasła losowe, przechowywane wyłącznie zaszyfrowane DPAPI w %TEMP% i usunięte po teście. |
| 26.02 | Pierwsze logowanie hasłem tymczasowym → wymuszony ekran „Wymagana zmiana hasła” | PASS | [436](../artifacts/mobile-04/436-password-required-screen.png) | Brak dostępu do Dashboardu; widoczny e-mail konta, pola maskowane (password=true), przyciski Pokaż hasła / Zmień hasło / Wyloguj się, brak Anuluj. |
| 26.03 | Wstecz Androida na ekranie wymuszonej zmiany + ponowne otwarcie | PASS | — | BACK przenosi aplikację do tła (launcher); po ponownym uruchomieniu ponownie ekran wymuszonej zmiany – brak obejścia. |
| 26.04 | Walidacja lokalna: puste pola, słabe hasło, lista wymagań na żywo, niezgodne powtórzenie, nowe = aktualne | PASS | [437](../artifacts/mobile-04/437-password-validation-empty.png), [438](../artifacts/mobile-04/438-password-requirements-met.png), [439](../artifacts/mobile-04/439-password-same-as-current.png) | „Wprowadź aktualne hasło.”; abc → ○○✓○○ i „Nowe hasło nie spełnia wszystkich wymagań.”; Abcdefghijk1 → ✓✓✓✓○; pełne → ✓✓✓✓✓; „Nowe hasła nie są identyczne.”; „Nowe hasło musi różnić się od aktualnego.” (wartości fikcyjne). |
| 26.05 | Przełącznik Pokaż hasła / Ukryj hasła | PASS | [440](../artifacts/mobile-04/440-password-toggle-shown-dummy.png) (wartości fikcyjne) | Pokaż → password=false we wszystkich 3 polach, etykieta „Ukryj hasła”; Ukryj → password=true. |
| 26.06 | Błędne aktualne hasło (odrzucenie przez serwer) | PASS | [441](../artifacts/mobile-04/441-password-wrong-current.png), audyt | „Nie udało się zmienić hasła. Sprawdź aktualne hasło oraz wymagania dotyczące nowego hasła.”; pole aktualnego hasła wyczyszczone; MustChangePassword nadal 1; audyt PasswordChangeFailed. |
| 26.07 | Wymuszona zmiana hasła poprawnymi danymi | PASS | [442](../artifacts/mobile-04/442-password-changed-login.png), SQL | Wylogowanie do ekranu logowania; MustChangePassword=0; audyt PasswordChanged „Temporary password replaced. Sessions revoked.”. Brak komunikatu potwierdzenia i pusty e-mail → defekt M04-11. |
| 26.08 | Logowanie starym hasłem po zmianie | PASS | [443](../artifacts/mobile-04/443-login-old-password-rejected.png), audyt | „Logowanie nie powiodło się. Sprawdź dane lub skontaktuj się z administratorem.”, pole hasła wyczyszczone; audyt LoginFailed. |
| 26.09 | Logowanie nowym hasłem | PASS | audyt | Dashboard „Witaj, QA04 Test Zmiany Hasla”, bez ekranu wymuszonej zmiany; audyt LoginSucceeded. |
| 26.10 | Dobrowolna zmiana z Moje konto: opis, przyciski, Anuluj | FAIL | [444](../artifacts/mobile-04/444-password-voluntary-screen.png) | Opis „Wprowadź aktualne i nowe hasło. Po zmianie konieczne będzie ponowne logowanie.”, przycisk Anuluj obecny. Anuluj wraca do Dashboardu zamiast do Moje konto (nawigator odmontowany) → defekt M04-12. |
| 26.11 | Wstecz Androida na ekranie dobrowolnej zmiany hasła | FAIL | [445](../artifacts/mobile-04/445-password-voluntary-back.png) | BACK zamyka aplikację (launcher) zamiast anulować zmianę i wrócić do Moje konto → defekt M04-12. |
| 26.12 | Reset hasła przez administratora przy aktywnej sesji w aplikacji | PASS | [449](../artifacts/mobile-04/449-session-revoked-after-admin-reset.png) | API reset 204; po powrocie aplikacji z tła: ekran logowania „Sesja wygasła lub została unieważniona. Zaloguj się ponownie.”, e-mail wstępnie wypełniony. |
| 26.13 | Przycisk Wyloguj się na formularzu zmiany hasła | PASS | — | Wylogowanie do pustego ekranu logowania bez zmiany hasła. |
| 26.14 | Logowanie dezaktywowanym kontem QA04 | PASS | [451](../artifacts/mobile-04/451-login-deactivated-user.png) | Po dezaktywacji (PUT active=false, 200): „Logowanie nie powiodło się…”; konto pozostawione jako nieaktywne. |
| 26.15 | Klawisz Enter w polach formularza zmiany hasła | INFO | — | Enter chowa klawiaturę, fokus pozostaje w bieżącym polu; brak przejścia do kolejnego pola i brak wysłania formularza (pola bez returnKeyType/onSubmitEditing). Ergonomia – nie blokuje pracy. |

### 3.27 Wylogowanie – PASS

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| 27.01 | „Wyloguj się” → ekran logowania (bez potwierdzenia) | PASS | [270](../artifacts/mobile-04/270-logout.png) | Brak dialogu potwierdzenia (informacyjnie) |
| 27.02 | Po wylogowaniu Back → launcher; zimny start → ekran logowania (sesja usunięta z pamięci) | PASS | [271](../artifacts/mobile-04/271-after-logout-cold-start.png) |  |
| 27.03 | Ponowne logowanie po wylogowaniu → Dashboard, nowa sesja do 00:24:01 | PASS | — |  |

### 3.28 Sesja (przekrojowo) – FAIL → PASS po naprawie M04-02

| ID | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|
| S.01 | Wygaśnięcie JWT (30 min) → ciche wylogowanie bez komunikatu (2×: dashboard 22:26, skaner 22:59) | FAIL | [070](../artifacts/mobile-04/070-session-expired-login.png), [071](../artifacts/mobile-04/071-before-expiry-2259.png), [072](../artifacts/mobile-04/072-after-expiry-2259.png) | UX M04-02 (niski) |
| S.02 | Zimny start (proces zabity) → sesja przywrócona z magazynu, Sesja ważna do bez zmian | PASS | [082](../artifacts/mobile-04/082-cold-start-after-revoke.png) |  |

## 4. Aparat, etykiety i uprawnienia

**Mechanizm.** Emulator udostępnia tylny aparat jako wirtualną scenę 3D:

- obraz etykiety podmieniano poleceniem konsoli emulatora `virtualscene-image` (plakat na ścianie lub stole);
- położenie kamery ustawiano przez gRPC emulatora.

Aplikacja dekodowała obraz z podglądu `expo-camera` tak samo jak z fizycznej kamery. Odczyt potwierdzały źródło „Aparat”, nazwa symboliki i czas odczytu. Od otwarcia aparatu do odczytu mijało zwykle 3,5–6 s, łącznie z ruchem kamery w scenie. Zrzuty 042–046 pokazują próby ustawienia kamery. Wszystkie odczyty z pierwszej serii zapisano w [scanner-camera-results.txt](../artifacts/mobile-04/scanner-camera-results.txt). Po testach przywrócono domyślne plakaty sceny.

| Ekran | Odczytane etykiety | Wiersze |
|---|---|---|
| Skaner | Code128: `LE-000001`, `LE-AG-0001`, `AGR-NPK-25`, `DOM-LAUN-C3`, kody spoza zakresu wyszukiwania, kod ze znakiem TAB. EAN-13: `5901234123457`, `0012345678905` (odczytany jako UPC-A). QR: 100 i 101 znaków | 3.02–3.06, 3.14, 3.18, R.06, R.17–R.19 |
| Produkty | EAN-13 `5901234123457` i `0012345678905` | 4.07, R.04 |
| Palety | `LE-000001`, `LE-GR-00000011-AUTO` | 6.04, 13.04 |
| Przyjęcia i pozycje przyjęcia | `GR-CH-AG-001`, `AGR-NPK-25`, partia `B-2026-AGR-NPK-25` | 8.05, 11.01, 11.02 |
| Odkładanie i przemieszczanie | `LE-GR-00000011-AUTO`, `A-01-02` (inny magazyn), `AD-06`, `AD-07` | 14.05, 14.06, 14.09, 15.03, 15.05, 15.06 |
| Kompletacja | `ORD-QA04-001`, `LE-GR-00000011-AUTO`, `LE-AG-0001`, `AGR-NPK-25`, EAN-13 `5901234123457` | 17.04, 18.03, 18.05, 19.02 |
| Fizyczne stany i dostępność | `5901234123457`, `LE-GR-00000011-AUTO`, `B-2026-AGR-NPK-25`, `AD-01` (etykieta z `mobile/WMS-EAN`), `AGR-NPK-25` | 22.09–22.11, 23.04, 23.05 |

**Uprawnienia i anulowanie.**

| Krok | Wynik | Dowody |
|---|---|---|
| Odebranie uprawnienia, karta „Dostęp do aparatu”, dialog systemowy | PASS | [083](../artifacts/mobile-04/083-scanner-no-permission.png), [084](../artifacts/mobile-04/084-permission-dialog.png), [085](../artifacts/mobile-04/085-system-permission-dialog.png) |
| Pierwsza odmowa → karta z ponowną prośbą; druga odmowa → „Otwórz ustawienia” → informacje o aplikacji | PASS | [086](../artifacts/mobile-04/086-permission-denied-once.png), [087](../artifacts/mobile-04/087-permission-denied-permanently.png), [088](../artifacts/mobile-04/088-open-app-settings.png) |
| Nadanie uprawnienia w Ustawieniach i powrót do aplikacji | FAIL → PASS po M04-03 | Przed naprawą: [090](../artifacts/mobile-04/090-back-in-app-after-grant.png). Po naprawie: [314](../artifacts/mobile-04/314-camera-after-settings-return.png) |
| Powrót z Ustawień bez nadania | PASS | [317](../artifacts/mobile-04/317-settings-return-without-grant.png) |
| Anulowanie: „Zamknij aparat” przy podglądzie i przy karcie uprawnień, Wstecz przy karcie | PASS | [076](../artifacts/mobile-04/076-camera-closed.png), [318](../artifacts/mobile-04/318-camera-cancel-after-denial.png), [319](../artifacts/mobile-04/319-permission-card-back-closes.png) |
| Ponowne nadanie (`pm grant`) i uruchomienie aparatu | PASS | [320](../artifacts/mobile-04/320-camera-after-pm-grant.png) |
| HOME przy otwartym aparacie i powrót | PASS | [093](../artifacts/mobile-04/093-resume-camera-open.png) |
| Latarka | PASS (tylko stan UI) | [074](../artifacts/mobile-04/074-torch-on.png), [075](../artifacts/mobile-04/075-torch-off.png) |

## 5. Sesja, odzyskiwanie operacji i hasło

**Odzyskiwanie oczekujących operacji.** Zakłócenia wprowadzano proxy TCP między `adb reverse 7163` a backendem. Backendu nie zatrzymywano, danych nie podstawiano. Ruch zapisano w [fault-proxy.log](../artifacts/mobile-04/fault-proxy.log).

| Scenariusz | Zakłócenie | Zachowanie aplikacji | SQL |
|---|---|---|---|
| A – utracona odpowiedź | `drop-response` po zapisaniu operacji przez serwer | Po ok. 15–20 s komunikat „Nie udało się potwierdzić zapisu… Nie pobieraj ponownie towaru.”. Wstecz i „Anuluj” zablokowane. Weryfikacja bez sieci: „Przekroczono czas oczekiwania na serwer.”. Po przywróceniu sieci weryfikacja znalazła `RequestId`. | Operacja 20; pozycja 46: 12,5 → 11,5; bez duplikatu |
| B – ubicie procesu i wygaśnięcie sesji | Zapis bez potwierdzenia, `force-stop`, ponowne logowanie | Panel odzyskiwania odtworzony z SecureStore. Przed ponowieniem alert z ostrzeżeniem. Serwer idempotentnie zwrócił istniejącą operację. | Operacja 21; 2 operacje zamówienia; pozycja 46 = 10,5 |
| C – odmowa połączenia | `refuse` | Błąd po 4 s: „Nie udało się połączyć z serwerem. Sprawdź sieć i certyfikat HTTPS.”. Po przywróceniu sieci: „Nie znaleziono operacji…”. Ponowienie zapisało operację. | Operacja 22; `ORD-QA04-002` `Completed`; pozycja 46 = 9,5 |
| Wpis innego użytkownika | Oczekujący wpis pracownika, potem logowanie kierownika | Kierownik widział blokadę nowych pobrań bez przycisków weryfikacji i ponowienia. Po powrocie pracownika ponowienie zapisało operację. | Operacja 23; `ORD-QA04-003` `Completed`; pozycja 46 = 8,5; łącznie 23 operacje |

**Sesja.**

- Token JWT jest ważny 30 minut. Zimny start przywraca sesję z bezpiecznego magazynu (S.02).
- Przed naprawą M04-02 wygaśnięcie powodowało ciche wylogowanie (S.01).
- Po naprawie aplikacja pokazuje „Sesja wygasła. Zaloguj się ponownie.” i zachowuje e-mail. Sprawdzono to w Moje konto (R.14), w Fizycznych stanach (22.02) i w trakcie skanowania (22.13).
- Reset hasła przez administratora przy aktywnej sesji kończy się komunikatem „Sesja wygasła lub została unieważniona. Zaloguj się ponownie.” (26.12).

**Hasło.** Sprawdzono:

- wymuszoną zmianę hasła bez dostępu do pulpitu;
- listę wymagań aktualizowaną na żywo;
- odrzucenie błędnego aktualnego hasła oraz odrzucenie starego hasła po zmianie;
- logowanie nowym hasłem;
- logowanie dezaktywowanym kontem.

Audyt `UserAuditEvents` zawiera zdarzenia `UserCreated`, `PasswordChangeFailed`, `PasswordChanged`, `LoginFailed` i `LoginSucceeded`. Wylogowanie usuwa sesję z urządzenia: po zimnym starcie pojawia się ekran logowania (27.02).

## 6. Logcat, Metro i błędy JavaScript

| Licznik | [logcat-full.txt](../artifacts/mobile-04/logcat-full.txt) | [logcat-full-2.txt](../artifacts/mobile-04/logcat-full-2.txt) |
|---|---:|---:|
| Wiersze | 366 645 | 448 853 |
| `ReactNativeJS` poziom E/W | 0 | 0 |
| `FATAL EXCEPTION` | 0 | 0 |
| `AndroidRuntime` poziom E | 0 | 0 |
| Nieobsłużone odrzucenie promise | 0 | 0 |
| `am_crash` aplikacji | 0 | 0 |
| Wiersze ANR | 0 | 2 (ENV, sekcja 9) |

Wpisy E i W procesu aplikacji pochodzą ze składników platformy lub trybu deweloperskiego; żaden nie jest defektem aplikacji:

- `BufferQueueProducer` (powierzchnia podglądu aparatu);
- `TransportRuntime.CctTransportBackend` (usługa Google bez dostępu do internetu);
- dev launcher: `ClassNotFoundException expo.modules.splashscreen.SplashScreenManager` i „Failed to hide splash screen”, po 5 razy, raz na zimny start. Pakiet `expo-splash-screen` nie jest zależnością projektu; wpis dotyczy tylko buildu z dev clientem.
- „Unable to display loading message because react activity isn't active” (5);
- „Tried to enqueue runnable on already finished thread” (24, poziom W);
- komunikaty cyklu życia `BridgelessReact`;
- „Could not find generated setter”;
- „Introspectable data is missing for DocumentScannerOptions”.

**Metro** (`metro.log`):

- zawiera „env: load .env.local” i kolejne „Android Bundled”, bez błędów wykonania aplikacji;
- jednorazowy błąd `Unable to resolve "./src/styles/App.styles"` powstał podczas zapisywania poprawki M04-12: `App.tsx` zapisano przed utworzeniem pliku stylów;
- następny bundle zbudował się w 73 ms; `/status` zwraca `packager-status:running`.

## 7. Ergonomia i obserwacje (INFO)

Poniższych obserwacji nie poprawiano: nie blokują pracy lub wymagają decyzji projektowej.

| Wiersz | Obserwacja | Zalecenie |
|---|---|---|
| 9.01 | „Utwórz przyjęcie” jest nieaktywne bez wyjaśnienia | Komunikat jak w M04-05 |
| 11.03 | Ręczny numer partii trzeba zatwierdzić Enter; brak przycisku „Szukaj” | Przycisk obok pola lub podpowiedź |
| 13.03 | Kod wygenerowanej palety nie jest klikalny; brak skrótu do odkładania | Link do palety i do odkładania |
| 14.10 | Systemowy dialog potwierdzenia pokazuje przyciski wielkimi literami (ANULUJ / ODŁÓŻ PALETĘ) | Własny dialog w stylu aplikacji |
| 14.11 | Pierwsze odłożenie zapisuje tylko zdarzenie w `LogisticUnitEvents`, bez wiersza `LogisticUnitMovements` | Potwierdzić regułę raportowania ruchów |
| 15.07 | Treści komunikatów sukcesu różnią się między Odkładaniem a Przemieszczaniem | Ujednolicić |
| 18.07 | Zmiana zakładki w trakcie pobrania odmontowuje moduł i bez ostrzeżenia porzuca niezapisany formularz | Ostrzeżenie lub zachowanie stanu modułu |
| 18.10 | Ilości dziesiętne są akceptowane także dla jednostek niepodzielnych (pcs) | Precyzja zależna od jednostki |
| 20.03 | „Przejdź do kolejnego zamówienia” otwiera listę, a nie kolejne zamówienie | Zmienić nazwę lub działanie |
| 23.06 | Filtr magazynu w Dostępności działa od razu, a w Stanach wymaga „Zastosuj filtry” | Ujednolicić |
| 26.15 | Enter w formularzu hasła nie przechodzi do kolejnego pola | `returnKeyType` i łańcuch fokusu |
| 27.01 | Wylogowanie nie wymaga potwierdzenia | Opcjonalny dialog |
| 3.20 | Wstecz na ekranie wyniku Skanera wraca do pulpitu (Skaner jest zakładką główną) | Akceptowalne |
| Moduł 23 | Dostępność pokazuje ilości z kropką dziesiętną („12.5”), a inne ekrany z przecinkiem | Formatowanie `pl-PL` |
| Dane | Nazwy produktów bez polskich znaków, nazwa jednostki „Pieces (pcs)” po angielsku | Poprawić dane słownikowe |
| Build debug | Przycisk menu dev clienta (zębatka) zasłania fragment UI; komunikat sukcesu zmiany hasła używa koloru ostrzeżenia | Nie dotyczy buildu release; rozważyć kolor sukcesu |

## 8. Niezgodności i zalecenia

| ID / priorytet | Jak odtworzyć i co zaobserwowano | Oczekiwany wynik / poprawka |
|---|---|---|
| M04-01 – średni – FAIL → PASS | Etykieta EAN-13 `0012345678905` (produkt `QA04-UPC`) przed aparatem w Skanerze. Aparat zwraca 12-cyfrowy UPC-A `012345678905`. Wyszukiwanie porównywało kody dokładnie i [nie znalazło produktu](../artifacts/mobile-04/064-scan-ean13-leading-zero-product.png) (3.06). Ręczne wpisanie 13 cyfr działało (3.07). | Traktować EAN-13 z zerem wiodącym i UPC-A jako ten sam kod. Dodano `isSameEan` w `barcodeValidation.ts`; funkcję użyto w 6 miejscach porównań. |
| M04-02 – niski – FAIL → PASS | Pozostawić aplikację na 30 minut. Aplikacja [wracała do logowania bez komunikatu](../artifacts/mobile-04/072-after-expiry-2259.png) (S.01, 2 razy). | Komunikat o wygaśnięciu sesji i zachowany e-mail. |
| M04-03 – średni – FAIL → PASS | Trwale odmówić dostępu do aparatu, wybrać „Otwórz ustawienia”, nadać uprawnienie i wrócić. [Nadal widać „Otwórz ustawienia”](../artifacts/mobile-04/090-back-in-app-after-grant.png) (3.17). | Po powrocie aplikacji na pierwszy plan odczytywać stan uprawnienia ponownie (nasłuch `AppState`). |
| M04-04 – średni – FAIL → PASS | W szczegółach produktu, palety lub [przyjęcia](../artifacts/mobile-04/136-receipt-detail-back-before-fix.png), w formularzach przyjęcia albo przy otwartym aparacie nacisnąć Wstecz Androida. Aplikacja przechodziła do pulpitu i traciła wyszukiwanie oraz stronę (4.10, 6.05). | Wstecz najpierw zamyka aparat, potem formularz lub szczegóły; dopiero z listy wraca do pulpitu. Wprowadzono stos przechwytywania w `backInterceptor.ts`. |
| M04-05 – niski – FAIL → PASS | W formularzu pozycji przyjęcia pominąć partię lub wpisać ilość 0, -3 albo abc. [„Dodaj pozycję” było nieaktywne bez wyjaśnienia](../artifacts/mobile-04/149-add-item-qty-validation.png) (10.03). | Pod przyciskiem komunikat o brakującym warunku. |
| M04-06 – niski – FAIL → PASS | W Skanerze wpisać 101 znaków. Pole przyjmowało do 256 znaków, a [dopiero serwer zwracał](../artifacts/mobile-04/068-manual-101-chars.png) „Kod może mieć maksymalnie 100 znaków.” (3.10, 3.11). | Limit 100 znaków zgodny z API dla pola i dla odczytów aparatu. |
| M04-07 – niski – FAIL → PASS | [Moje konto](../artifacts/mobile-04/250-account-top.png) pokazywało nieaktualny tekst „Moduły magazynowe zostaną dodane w kolejnych etapach.” (25.01). | Aktualny opis sesji. |
| M04-08 – średni – FAIL → PASS | W Kompletacji otworzyć szczegóły zamówienia lub formularz pobrania i nacisnąć Wstecz. Aplikacja [wracała do pulpitu](../artifacts/mobile-04/329-order-details-android-back.png) (17.03). | Wstecz prowadzi do listy z zachowanym filtrem. W formularzu działa jak „Anuluj” i jest zablokowany podczas zapisu lub przy niepotwierdzonej operacji. |
| M04-09 – niski – FAIL → PASS | W formularzu pobrania zostawić pustą ilość, wpisać 0 lub 1,2345 albo nie zaznaczyć potwierdzenia. [Przycisk był nieaktywny bez wyjaśnienia](../artifacts/mobile-04/351-pick-qty-zero.png); komunikat pojawiał się tylko po przekroczeniu limitu (18.06). | Komunikat dla każdego warunku blokady. |
| M04-10 – średni – FAIL → PASS | W Fizycznych stanach wpisać `npk` i od razu wysłać Enter, jak czytnik w trybie klawiatury. [Zastosowano filtr „n”](../artifacts/mobile-04/375-stock-search-npk.png) i pokazano 28 zamiast 4 pozycji; błąd wystąpił w 5 z 6 prób (22.03). W Produktach [pole nadpisywała krótsza wartość](../artifacts/mobile-04/380-products-wedge.png), np. `agr-c` → `agr` (4.12). | Zatwierdzać wartość z `event.nativeEvent.text` zamiast stanu z poprzedniego renderowania. Poprawiono 16 procedur `onSubmitEditing` w 12 plikach. |
| M04-11 – niski – FAIL → PASS | Zmienić hasło (wymuszona lub dobrowolna zmiana). Aplikacja [wylogowywała bez potwierdzenia, z pustym polem e-mail](../artifacts/mobile-04/442-password-changed-login.png) (26.07). | Komunikat „Hasło zostało zmienione. Zaloguj się ponownie, używając nowego hasła.” i wypełniony e-mail, jak w wersji web. |
| M04-12 – średni – FAIL → PASS | Z Moje konto otworzyć [„Zmień hasło”](../artifacts/mobile-04/444-password-voluntary-screen.png). „Anuluj” prowadziło do pulpitu, a [Wstecz zamykało aplikację](../artifacts/mobile-04/445-password-voluntary-back.png) (26.10, 26.11). | Wstecz najpierw chowa klawiaturę, potem wraca do Moje konto; „Anuluj” prowadzi do Moje konto. Nawigator pozostaje zamontowany pod ekranem zmiany hasła. |

### Status po naprawach

Zmiany są niezacommitowane i dotyczą wyłącznie katalogu `mobile/`. Backendu, aplikacji web i zależności nie zmieniano.

| Defekt | Zmienione pliki | Re-test |
|---|---|---|
| M04-01 | [barcodeValidation.ts](../../mobile/src/utils/barcodeValidation.ts), [warehouseLookupApi.ts](../../mobile/src/api/warehouseLookupApi.ts), [GoodsReceiptItemForm.tsx](../../mobile/src/components/GoodsReceiptItemForm.tsx), [PickingItemForm.tsx](../../mobile/src/components/PickingItemForm.tsx), [ProductsScreen.tsx](../../mobile/src/screens/ProductsScreen.tsx), [StockAvailabilityScreen.tsx](../../mobile/src/screens/StockAvailabilityScreen.tsx), [StockScreen.tsx](../../mobile/src/screens/StockScreen.tsx) | R.04, R.06 – PASS |
| M04-02 | [useAuthSession.ts](../../mobile/src/auth/useAuthSession.ts), [App.tsx](../../mobile/App.tsx), [LoginScreen.tsx](../../mobile/src/screens/LoginScreen.tsx), [LoginScreen.styles.ts](../../mobile/src/styles/LoginScreen.styles.ts) | R.14, 22.02, 22.13, 26.12 – PASS |
| M04-03 | [BarcodeScanner.tsx](../../mobile/src/components/BarcodeScanner.tsx) | R.19–R.22 – PASS |
| M04-04 | [backInterceptor.ts](../../mobile/src/navigation/backInterceptor.ts) (nowy), [WarehouseNavigator.tsx](../../mobile/src/navigation/WarehouseNavigator.tsx), [ProductsScreen.tsx](../../mobile/src/screens/ProductsScreen.tsx), [LogisticUnitsScreen.tsx](../../mobile/src/screens/LogisticUnitsScreen.tsx), [GoodsReceiptsScreen.tsx](../../mobile/src/screens/GoodsReceiptsScreen.tsx), [GoodsReceiptCreateForm.tsx](../../mobile/src/components/GoodsReceiptCreateForm.tsx), [GoodsReceiptItemForm.tsx](../../mobile/src/components/GoodsReceiptItemForm.tsx), [GoodsReceiptConfirmPanel.tsx](../../mobile/src/components/GoodsReceiptConfirmPanel.tsx), [BarcodeScanner.tsx](../../mobile/src/components/BarcodeScanner.tsx) | R.02, R.03, R.05, R.07–R.11, R.13, R.21, 22.12, 23.10 – PASS |
| M04-05 | [GoodsReceiptItemForm.tsx](../../mobile/src/components/GoodsReceiptItemForm.tsx), [GoodsReceiptItemForm.styles.ts](../../mobile/src/styles/GoodsReceiptItemForm.styles.ts) | R.12 – PASS |
| M04-06 | [barcodeValidation.ts](../../mobile/src/utils/barcodeValidation.ts) (`MAX_BARCODE_LENGTH = 100`) | R.16–R.18 – PASS |
| M04-07 | [SessionScreen.tsx](../../mobile/src/screens/SessionScreen.tsx) | R.01 – PASS |
| M04-08 | [PickingScreen.tsx](../../mobile/src/screens/PickingScreen.tsx), [PickingItemForm.tsx](../../mobile/src/components/PickingItemForm.tsx) | R.23, 18.09 – PASS |
| M04-09 | [PickingItemForm.tsx](../../mobile/src/components/PickingItemForm.tsx), [PickingItemForm.styles.ts](../../mobile/src/styles/PickingItemForm.styles.ts) | R.25 – PASS |
| M04-10 | `LoginScreen`, `ScannerScreen`, `ProductsScreen`, `LogisticUnitsScreen`, `GoodsReceiptsScreen`, `PutawayScreen`, `MovementsScreen`, `PickingScreen`, `StockScreen`, `StockAvailabilityScreen`, `GoodsReceiptItemForm`, `PickingItemForm` | R.26, R.27, 23.02 – PASS |
| M04-11 | [useAuthSession.ts](../../mobile/src/auth/useAuthSession.ts), [App.tsx](../../mobile/App.tsx) | R.28 – PASS |
| M04-12 | [App.tsx](../../mobile/App.tsx), [ChangePasswordScreen.tsx](../../mobile/src/screens/ChangePasswordScreen.tsx), [App.styles.ts](../../mobile/src/styles/App.styles.ts) (nowy) | R.29 – PASS |

Re-testy wykonano na tym samym emulatorze po załadowaniu poprawek przez Metro, z udziałem aparatu, ADB i SQL, tak jak pierwotne testy. Wiersze FAIL w sekcji 3 pozostawiono jako zapis wyniku pierwotnego.

| ID | Obszar | Kontrola | Wynik | Dowody | Uwagi |
|---|---|---|---|---|---|
| R.01 | Poprawki | M04-07: tekst w Moje konto po poprawce | PASS | [281](../artifacts/mobile-04/281-account-text-after-fix.png) | Nowy tekst: „Sesja została zweryfikowana przez serwer. Po jej wygaśnięciu aplikacja poprosi o ponowne zalogowanie.” (hot reload Metro) |
| R.02 | Poprawki | M04-04: Wstecz Androida w szczegółach produktu | PASS | [282](../artifacts/mobile-04/282-product-details-before-back.png), [283](../artifacts/mobile-04/283-product-back-after-fix.png) | Szczegóły QA04-UPC → BACK → lista „Znaleziono: 27” (przed poprawką: Dashboard) |
| R.03 | Poprawki | M04-04: Wstecz Androida przy otwartym aparacie (Produkty) | PASS | [284](../artifacts/mobile-04/284-products-camera-open.png), [285](../artifacts/mobile-04/285-products-camera-back-after-fix.png) | BACK zamyka aparat, ekran Produkty pozostaje |
| R.04 | Poprawki | M04-01: odczyt kamerą EAN-13 z zerem wiodącym w Produktach | PASS | [286](../artifacts/mobile-04/286-products-ean-camera-after-fix.png) | Kamera zwróciła 012345678905 (UPC-A), aplikacja otworzyła szczegóły QA04-UPC (EAN 0012345678905) |
| R.05 | Poprawki | M04-04: Wstecz ze szczegółów otwartych skanem → lista → Dashboard | PASS | [287](../artifacts/mobile-04/287-products-second-back-dashboard.png) | 1. BACK → „Wyniki wyszukiwania, Znaleziono: 1”; 2. BACK → Dashboard |
| R.06 | Poprawki | M04-01: Skaner – rozpoznanie EAN z zerem wiodącym | PASS | [288](../artifacts/mobile-04/288-scanner-ean-leading-zero-after-fix.png) | Odczyt 012345678905, format UPC-A, 4,4 s; „Znaleziono obiektów: 1” – Produkt QA04-UPC (przed poprawką: brak wyników) |
| R.07 | Poprawki | M04-04: Wstecz Androida w szczegółach palety | PASS | [289](../artifacts/mobile-04/289-pallet-details-before-back.png), [290](../artifacts/mobile-04/290-pallet-back-after-fix.png) | LE-000001 → BACK → lista palet „Znaleziono: 27” |
| R.08 | Poprawki | M04-04: Wstecz Androida w szczegółach przyjęcia | PASS | [291](../artifacts/mobile-04/291-receipt-details-before-back.png), [292](../artifacts/mobile-04/292-receipt-details-back-after-fix.png) | GR-CH-AG-002 → BACK → wyniki wyszukiwania (przed poprawką: Dashboard) |
| R.09 | Poprawki | M04-04: Wstecz Androida w formularzu dodawania pozycji | PASS | [293](../artifacts/mobile-04/293-receipt-add-item-hint.png), [294](../artifacts/mobile-04/294-receipt-add-item-back-after-fix.png) | BACK → szczegóły przyjęcia; SQL: GoodsReceiptItems dla Id 6 = 2 (bez zmian) |
| R.10 | Poprawki | M04-04: Wstecz Androida na ekranie potwierdzenia przyjęcia | PASS | [295](../artifacts/mobile-04/295-receipt-confirm-before-back.png), [296](../artifacts/mobile-04/296-receipt-confirm-back-after-fix.png) | BACK → szczegóły; SQL: GR-CH-AG-002 Draft, Revision 0 |
| R.11 | Poprawki | M04-04: Wstecz Androida w formularzu nowego przyjęcia | PASS | [297](../artifacts/mobile-04/297-receipt-create-before-back.png), [298](../artifacts/mobile-04/298-receipt-create-back-after-fix.png) | BACK → lista przyjęć „Znaleziono: 11”; kolejny BACK → Dashboard |
| R.12 | Poprawki | M04-05: komunikaty blokady przycisku „Dodaj pozycję” | PASS | [293](../artifacts/mobile-04/293-receipt-add-item-hint.png), [299](../artifacts/mobile-04/299-item-form-hint-batch.png), [300](../artifacts/mobile-04/300-item-form-hint-qty-empty.png), [301](../artifacts/mobile-04/301-item-form-hint-qty-zero.png), [302](../artifacts/mobile-04/302-item-form-valid-no-hint.png) | Kolejno: „Wybierz produkt…”, „Wybierz partię lub opcję Bez partii. Wpisany numer partii zatwierdź klawiszem Enter.”, „Wprowadź ilość przyjmowaną.”, „Ilość musi być większa od zera…” (0 oraz 1.2345); dla 2 brak komunikatu i przycisk aktywny |
| R.13 | Poprawki | M04-04: Wstecz z wypełnionego formularza pozycji bez zapisu | PASS | — | BACK → szczegóły; SQL: nadal 2 pozycje |
| R.14 | Poprawki | M04-02: naturalne wygaśnięcie sesji – komunikat i powrót do logowania | PASS | [303](../artifacts/mobile-04/303-before-expiry.png), [304](../artifacts/mobile-04/304-session-expired-notice-after-fix.png) | O 00:24:07 ekran Moje konto zastąpiony ekranem logowania z komunikatem „Sesja wygasła. Zaloguj się ponownie.” i wstępnie wypełnionym e-mailem worker@warehouse.test; ponowne logowanie 00:26 → „Sesja ważna do: 00:56:12”, komunikat zniknął |
| R.15 | Narzędzia QA | Pomocnik logowania przy wstępnie wypełnionym e-mailu | INFO | — (zrzut 305 usunięty) | Narzędzie testowe wpisało hasło do pola e-mail (przesunięcie układu); zrzut z jawnym hasłem usunięto natychmiast. Dodatkowo adbd logował polecenia „input text” – 7 wierszy w logcat-full.txt zastąpiono [REDACTED], bufor logcat emulatora wyczyszczono, hasło jest teraz przekazywane przez stdin adb shell, a Invoke-MLogin weryfikuje pole e-mail przed wysłaniem. Nie jest to defekt aplikacji. |
| R.16 | Poprawki | M04-06: Skaner – pole ręczne ograniczone do 100 znaków | PASS | [306](../artifacts/mobile-04/306-scanner-manual-101-capped.png), [307](../artifacts/mobile-04/307-scanner-manual-100-lookup.png) | Wpisywanie porcjami po 20 znaków: 20/40/60/80/100/100 – 101. znak odrzucony przez pole; zatwierdzenie 100 znaków → zwykłe wyszukiwanie „Nie rozpoznano kodu” (przed poprawką: limit 256 i błąd serwera „Kod może mieć maksymalnie 100 znaków.”). Uwaga narzędziowa: jednorazowe adb „input text” ze 101 znakami gubiło znaki (67). |
| R.17 | Poprawki | M04-06: Skaner – odczyt kamerą QR 101 znaków odrzucony po stronie aplikacji | PASS | [308](../artifacts/mobile-04/308-scanner-camera-qr-101-rejected.png) | Etykieta QR_QA04_101chars.png w wirtualnej scenie; po 4 s „Skanowanie zatrzymane.” + „Kod może mieć maksymalnie 100 znaków.” + „Spróbuj ponownie” – bez zapytania do API |
| R.18 | Poprawki | M04-06: Skaner – odczyt kamerą QR 100 znaków (wartość graniczna) | PASS | [309](../artifacts/mobile-04/309-scanner-camera-qr-100-accepted.png) | Format QR, źródło Aparat, 100 znaków, 4,5 s; wyszukiwanie „Nie rozpoznano kodu” |
| R.19 | Poprawki | M04-03: nadanie uprawnienia aparatu w Ustawieniach i powrót do aplikacji | PASS | [310](../artifacts/mobile-04/310-camera-permission-request-ui.png), [312](../artifacts/mobile-04/312-settings-app-info.png), [313](../artifacts/mobile-04/313-settings-camera-allowed.png), [314](../artifacts/mobile-04/314-camera-after-settings-return.png) | pm revoke CAMERA (granted=false) → Skaner → Uruchom aparat: „Dostęp do aparatu” + „Otwórz ustawienia” → App info → Permissions → Camera → „Allow only while using the app” (dumpsys: granted=true, USER_SET) → 3× BACK do aplikacji → podgląd aparatu aktywny bez ponownego otwierania; od razu odczytano QR z wirtualnej sceny (Aparat, 00:34:43). Przed poprawką: nadal „Otwórz ustawienia” (3.17 FAIL). |
| R.20 | Poprawki | M04-03: powrót z Ustawień bez nadania uprawnienia | PASS | [317](../artifacts/mobile-04/317-settings-return-without-grant.png) | Otwórz ustawienia → InstalledAppDetails → BACK → aplikacja; karta „Dostęp do aparatu” + „Otwórz ustawienia” bez błędów (stan odświeżony, nadal odmowa) |
| R.21 | Poprawki | Anulowanie skanowania przy karcie uprawnień (Zamknij aparat oraz Wstecz Androida) | PASS | [318](../artifacts/mobile-04/318-camera-cancel-after-denial.png), [319](../artifacts/mobile-04/319-permission-card-back-closes.png) | „Zamknij aparat” → „Uruchom aparat” + wprowadzanie ręczne; BACK przy karcie uprawnień zamyka aparat, ekran Skaner pozostaje (M04-04) |
| R.22 | Poprawki | Ponowne nadanie uprawnienia (pm grant) → aparat działa | PASS | [320](../artifacts/mobile-04/320-camera-after-pm-grant.png) | granted=true; Uruchom aparat → podgląd z „Włącz latarkę” i „Zamknij aparat”. Uwaga: stan „USER_SET” ustawiony przez pm set-permission-flags nie odtwarza w pełni odmowy z dialogu (Expo zwraca canAskAgain=false) – ścieżkę dialogu systemowego potwierdza 3.16. |
| R.23 | 17 Szczegóły zamówienia | Re-test M04-08: Wstecz Androida w szczegółach zamówienia po poprawce | PASS | [330](../artifacts/mobile-04/330-order-details-before-back.png), [331](../artifacts/mobile-04/331-order-details-back-after-fix.png) | BACK → lista „Zamówienia magazynowe”, „Znaleziono: 2” (filtr zachowany); drugi BACK → Panel magazynowy. Poprawka: useBackInterceptor w PickingScreen (details→returnToList) i PickingItemForm (jak przycisk Anuluj, zablokowany przy busy/niepotwierdzonej operacji) |
| R.24 | 27 Wylogowanie / logowanie | Wylogowanie i ponowne logowanie (worker) z hasłem przekazanym przez stdin adb; brak hasła w Logcat | PASS | [logcat-full-2.txt](../artifacts/mobile-04/logcat-full-2.txt) (liczniki) | Dashboard po 3,5 s, „Sesja ważna do: 01:17:37”. Wystąpienia hasła (jawne/escapowane) w logcat-full-2.txt: 0/0, w logcat-full.txt: 0/0 – poprawka narzędzia QA skuteczna |
| R.25 | 18 Kompletacja częściowa | Re-test M04-09: komunikaty blokady „Potwierdź pobranie” | PASS | [352](../artifacts/mobile-04/352-pick-hint-empty.png), [353](../artifacts/mobile-04/353-pick-hint-zero.png), [354](../artifacts/mobile-04/354-pick-hint-checkbox.png), [355](../artifacts/mobile-04/355-pick-ready-to-confirm.png) | pusta → „Wprowadź ilość pobieraną.”; 0 i 1,2345 → „Ilość musi być większa od zera i mieć maksymalnie trzy miejsca po przecinku.”; 6 → „Ilość przekracza dopuszczalny limit.”; 2 → „Zaznacz potwierdzenie fizycznego pobrania towaru.”; 2 + zaznaczenie → przycisk aktywny, brak komunikatu; zmiana ilości na 3 kasuje zaznaczenie |
| R.26 | Re-test M04-10 | Enter tuż po wpisaniu – Produkty i Stan fizyczny po poprawce | PASS | [381](../artifacts/mobile-04/381-products-wedge-fixed.png), [382](../artifacts/mobile-04/382-stock-wedge-fixed.png) | Produkty: npk 1, dom-l 2, agr-c 2, art 2 = SQL; EAN otwiera ART-001; Stan fizyczny: npk 4, art 7, cal 2, dom 15, mag 1, pot 1 = SQL; pole i zastosowany filtr zawsze identyczne z wpisem |
| R.27 | Re-test M04-10 | Logowanie: hasło + Enter wysłane jednym poleceniem (stdin), oraz przycisk Zaloguj się | PASS | [398](../artifacts/mobile-04/398-login-enter-fixed.png) | Enter → Witaj, sesja do 02:20:31 (onSubmitEditing przekazuje event.nativeEvent.text); przycisk Zaloguj się → sesja do 02:19:36; hasło nie zostało wypisane ani zapisane |
| R.28 | Re-test M04-11 | Komunikat po zmianie hasła – dobrowolna i wymuszona | PASS | [448](../artifacts/mobile-04/448-retest-M04-11-password-changed-notice.png), [450](../artifacts/mobile-04/450-retest-M04-11-forced-change-notice.png) | Po zmianie: „Hasło zostało zmienione. Zaloguj się ponownie, używając nowego hasła.” (zgodnie z wersją web), e-mail wstępnie wypełniony; audyt PasswordChanged; logowanie nowym hasłem OK. |
| R.29 | Re-test M04-12 | Wstecz/Anuluj na ekranie dobrowolnej zmiany hasła | PASS | [446](../artifacts/mobile-04/446-retest-M04-12-back-to-account.png), [447](../artifacts/mobile-04/447-retest-M04-12-cancel-to-account.png) | BACK z otwartą klawiaturą → tylko chowa klawiaturę; BACK → Moje konto; Anuluj → Moje konto; BACK z Moje konto → Dashboard; ponowne otwarcie → puste pola. |

## 9. NOT RUN, ograniczenia i ujawnienia

**NOT RUN:**

- iOS, urządzenia fizyczne i sprzętowe czytniki kodów.
- Build release (`assembleRelease` / EAS) i produkcyjna konfiguracja `network_security_config`. Testowano build debug z dev clientem.
- Pełna macierz ról: administrator nie logował się w aplikacji mobilnej, a kierownik logował się tylko w scenariuszu 24.11.
- Blokada konta po 5 nieudanych logowaniach. Pominięto ją, aby nie blokować kont współdzielonych; sprawdzono tylko licznik po jednej próbie (1.05).
- Komunikaty braku sieci na ekranach list poza kompletacją. Utratę łączności testowano w module 24.
- TalkBack, powiększona czcionka, kontrast, tablety i orientacja pozioma (aplikacja ma zablokowaną orientację pionową).
- Fizyczna latarka (emulator jej nie ma) i Maestro (nie zainstalowano go).

**Granica zakresu:**

- Na ekranach z listami i formularzami używano przewijania, klawiatury ekranowej, przycisków i ponownego wejścia, ale nie każdą kombinację zapisano jako osobny wiersz.
- Moduły 5 i 21 mają po jednym zbiorczym wierszu; ich elementy sprawdzano również w wierszach 3.03, 4.09, 19–20 i 24.10.

**ENV – ANR w scenariuszu B:**

- 18.12.2026 o 02:21:35 system zgłosił ANR (input dispatching timeout) po ponownym uruchomieniu aplikacji.
- [Zrzut ANR](../artifacts/mobile-04/anr-dropbox.txt) pokazuje wątek główny zablokowany w `eglCreateWindowSurface` → `qemu_pipe_read` przy niskiej pamięci emulatora. Jest to zawieszenie GPU emulatora, nie kodu aplikacji.
- Po odczekaniu i ponownym uruchomieniu scenariusz dokończono ([423](../artifacts/mobile-04/423-after-anr-wait.png), [424](../artifacts/mobile-04/424-relaunch-after-anr.png)).

**Ujawnienia:**

- **Zrzut 305:** narzędzie testowe wpisało hasło do pola e-mail. Zrzut z jawnym hasłem usunięto natychmiast (R.15, INFO). Pomocnik logowania w narzędziach QA sprawdza teraz pole e-mail przed wpisaniem hasła.
- **Logcat:** `adbd` zapisywał polecenia `input text`. W `logcat-full.txt` 7 takich wierszy zastąpiono `[REDACTED]`, bufor emulatora wyczyszczono, a hasła przekazywano dalej przez stdin.
- **Skan sekretów:** 0 wystąpień haseł kont testowych w obu plikach Logcat, w `qa/` i w kodzie źródłowym. Wystąpienia znaleziono tylko w lokalnej pamięci podręcznej Visual Studio:
  - katalog `.vs/`, ignorowany przez Git, bez plików śledzonych;
  - pliki z 25.11–11.12.2026, sprzed testów QA.

  Zalecane wyczyszczenie tej pamięci przez właściciela; nie usuwano jej.
- **Zrzut 440:** pokazuje pola hasła z wartościami fikcyjnymi.
- **Czas:** data emulatora to grudzień 2026, a pasek stanu Androida pokazuje zegar 12-godzinny.
- **Uprawnienia:** `pm set-permission-flags` nie odtwarza w pełni odmowy z dialogu. Ścieżkę dialogu potwierdza wiersz 3.16.
- **Narzędzia:**
  - elementy poniżej krawędzi przewijania mają przycięte granice w hierarchii UI, dlatego stuknięcia ograniczono do obszaru nad dolną nawigacją;
  - pierwsza próba w 23.05 nie dała odczytu, bo obraz sceny nie zdążył się podmienić; próbę powtórzono.

**Kontrola końcowa:**

- mobile `npm run typecheck` – PASS;
- izolowany ESLint mobile – FAIL: te same 5 wcześniejszych błędów `react-hooks/set-state-in-effect` co w [raporcie 01](01-build-and-dependencies.md), ze zmienionymi numerami wierszy; poprawki nie dodały nowych naruszeń;
- `git status`:
  - 25 zmienionych plików w `mobile/` (+570/−111);
  - nowe `mobile/src/navigation/backInterceptor.ts` i `mobile/src/styles/App.styles.ts`;
  - nowe skrypty w `qa/scripts/` i ten raport;
  - Git ostrzega o normalizacji LF → CRLF w `App.tsx`, `StockAvailabilityScreen.tsx` i `StockScreen.tsx`.
- Bez commitów, push i aktualizacji zależności.
- Backend QA, web, Metro i emulator pozostawiono uruchomione.
- Przechwytywanie Logcat i proxy błędów zatrzymano, a `adb reverse` wskazuje bezpośrednio porty 7163 i 8081.
