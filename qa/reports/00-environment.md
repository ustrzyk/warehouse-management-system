# 00 – Środowisko testowe

| Pole | Wartość |
|---|---|
| Projekt | Warehouse Management System |
| Repozytorium | `C:\git\warehouse-management-system` |
| Wersja kodu | `main` @ `699ef4e` – *feat: persist pending mobile picking operations and implement safe recovery* |
| Data wykonania | 2026-12-17; katalog `qa/` utworzono o 19:12:57, ostatnie pomiary o 19:36 (CET, UTC+01:00) |
| Zakres | Inwentaryzacja środowiska lokalnego, izolacja danych testowych, uruchomienie usług, łączność emulatora, dostęp do kont testowych |
| Statusy | PASS / FAIL / BLOCKED / NOT RUN |

Raport nie zawiera haseł, tokenów ani innych sekretów. Wszystkie operacje zapisu wykonano wyłącznie na bazie `WarehouseDb_QA`.

---

## 1. Podsumowanie

| ID | Sprawdzenie | Status | Dowód |
|---|---|---|---|
| ENV-01 | Wersje narzędzi lokalnych | PASS | `artifacts/logs/tool-versions.txt` |
| ENV-02 | Stan repozytorium Git | PASS | sekcja 3 |
| ENV-03 | SQL Server: dostępność, wersja, migracje | PASS | `artifacts/sql/sql-server-info.json` |
| ENV-04 | Utworzenie izolowanej bazy `WarehouseDb_QA` | PASS | `artifacts/sql/qa-database-created.json` |
| ENV-05 | Izolacja zapisów backendu (próba zapisu) | PASS | `artifacts/api/isolation-probe-20261217-192409.json`, `…-193353.json` |
| ENV-06 | Backend QA (https 7163 / http 5065) | PASS | `artifacts/logs/backend.log`, sekcja 6 |
| ENV-07 | Aplikacja web (Vite 5173, proxy `/api`) | PASS | `artifacts/logs/web.log`, `artifacts/screenshots/00-web-login.png` |
| ENV-08 | Metro bundler (8081) | PASS | `artifacts/logs/metro.log` |
| ENV-09 | Emulator Pixel 9 (`emulator-5554`) | PASS | `artifacts/logs/emulator-state.txt` |
| ENV-10 | `adb reverse` tcp:7163 i tcp:8081 | PASS | `artifacts/logs/emulator-state.txt` |
| ENV-11 | Aplikacja mobilna → API przez HTTPS (diagnostyka w aplikacji) | PASS | `artifacts/screenshots/00-emulator-api-diagnostics.png` |
| ENV-12 | Certyfikaty TLS i zaufanie CA | PASS | `artifacts/logs/tls-info.txt` |
| ENV-13 | Zapis haseł kont testowych w magazynie DPAPI | PASS | sekcja 11 (aktualizacja 19:50) |
| ENV-14 | Logowanie kont admin / manager / worker do backendu QA | PASS | `artifacts/api/credential-check-20261217-195053.json` |
| ENV-15 | Playwright | NOT RUN | niezainstalowany – instalacja odrzucona decyzją właściciela projektu |
| ENV-16 | Maestro | NOT RUN | niezainstalowany – instalacja odrzucona decyzją właściciela projektu |
| ENV-17 | Zamiennik E2E web: zintegrowana przeglądarka (Chromium) | PASS | `artifacts/screenshots/00-web-login.png` |
| ENV-18 | Zamiennik E2E mobile: `qa/scripts/QaAndroidUi.psm1` (adb + uiautomator) | PASS | `artifacts/screenshots/00-emulator-api-diagnostics.png` |

**Wynik:** 16 × PASS, 0 × FAIL, 0 × BLOCKED, 2 × NOT RUN (stan po aktualizacji z 17.12.2026, 19:50; pierwotnie 14 × PASS, 1 × BLOCKED, 3 × NOT RUN).

Środowisko jest gotowe do testów, również wymagających logowania. Hasła kont testowych zapisano i zweryfikowano o 19:50 (sekcja 11).

---

## 2. Wersje narzędzi

| Narzędzie | Wersja / stan |
|---|---|
| System | Windows 11 Pro 10.0.26300 (build 26300) |
| PowerShell | 5.1.26100.10248 (PowerShell 7 niezainstalowany) |
| Node.js / npm | v24.14.0 / 11.9.0 (Bun niezainstalowany) |
| .NET SDK | 10.0.403 |
| dotnet-ef | 10.0.14 (narzędzie globalne) |
| Git | 2.44.0.windows.1 |
| Java | Oracle JDK 17.0.12 (`C:\Program Files\Java\jdk-17`) |
| Android SDK | `C:\Users\tomek\AppData\Local\Android\Sdk` |
| adb | 1.0.41 / platform-tools 36.0.2 |
| Android Emulator | 37.3.10.0 |
| SQL Server | 2022 Developer Edition 16.0.1230.4 RTM |
| sqlcmd | 16.0.1000.6 |
| Python | 3.10.12 |
| Przeglądarki | Chrome 159, Edge 159 |
| Mobile | Expo 58.1.4, React Native 0.88.2, TypeScript 6.0.3 |
| Web | Vite 8.3.8, React 19.3.1, TypeScript 6.0.3 |

Uwagi:
- Zmienne `JAVA_HOME` i `ANDROID_HOME` są puste, a `adb` nie jest w `PATH`. Skrypty QA wywołują `adb.exe` pełną ścieżką.
- Android Studio używa własnego JBR. Build Androida działa (potwierdzone wcześniejszym `npx expo run:android`).

---

## 3. Repozytorium Git

| Pole | Wartość |
|---|---|
| Gałąź | `main` |
| HEAD | `699ef4e` (2026-12-17 18:32:50 +0100) |
| Względem `origin/main` | 0 za / 0 przed |
| Zmiany w kodzie aplikacji | brak |
| Pliki nieśledzone | wyłącznie katalog `qa/` |
| Stash | brak |

Wynik `git status --short --branch`:

```
## main...origin/main
?? qa/
```

Nie wykonano commitów ani push. Katalog `qa/artifacts/` oraz pliki `qa/.env.*` (poza `.env.example`) są ignorowane przez `qa/.gitignore`.

---

## 4. SQL Server

| Pole | Wartość |
|---|---|
| Instancja | `MSSQLSERVER` (domyślna), serwer `Laptop-Tomek-Legion` |
| Wersja | 16.0.1230.4 RTM, Developer Edition (64-bit) |
| Collation | `Polish_CI_AS` |
| Uwierzytelnianie | wyłącznie Windows (`LAPTOP-TOMEK-LE\tomek`, sysadmin) |
| Nasłuch TCP | tylko `127.0.0.1:1434` i `[::1]:1434`; brak nasłuchu na 1433; usługa SQL Browser wyłączona |
| Połączenie `Server=localhost` | działa przez shared memory |
| LocalDB | `MSSQLLocalDB` – używana przez testy integracyjne backendu (bazy `WarehouseIntegration_<guid>`) |

Bazy użytkownika:

| Baza | Model odzyskiwania | Rozmiar | Rola |
|---|---|---|---|
| `WarehouseDb` | FULL | 144 MB | dane właściciela projektu – **tylko odczyt w testach** |
| `WarehouseDb_QA` | SIMPLE | 144 MB | baza testowa – wszystkie zapisy QA |
| `BronAD`, `ProjFakturyTSaran` | FULL | 16 MB | inne projekty – nieużywane |

Migracje EF Core: obie bazy mają 19 migracji (ostatnia `20261207162843_AddUserAuditEvents`), a w kodzie także jest ich 19.

Konta w `WarehouseDb_QA` (kopia stanu z `WarehouseDb`):

| E-mail | Aktywne | Wymaga zmiany hasła | Rola |
|---|---|---|---|
| admin@warehouse.test | tak | nie | Administrator |
| manager@warehouse.test | tak | nie | Manager |
| worker@warehouse.test | tak | nie | WarehouseWorker |
| security-test-20261207163437@warehouse.test | tak | **tak** | WarehouseWorker |
| users-ui-1796150897602@warehouse.test | **nie** | nie | WarehouseWorker |

Żadne konto nie jest zablokowane (`LockoutEnd` puste, `AccessFailedCount` = 0).

---

## 5. Izolowane środowisko danych

### 5.1 Jak działa izolacja

1. `qa/scripts/New-QaDatabase.ps1` wykonuje kopię `COPY_ONLY` bazy `WarehouseDb`. Kopia nie narusza łańcucha kopii zapasowych właściciela. Następnie odtwarza ją jako `WarehouseDb_QA` z nowymi plikami `WarehouseDb_QA.mdf` i `WarehouseDb_QA_log.ldf` oraz ustawia model SIMPLE.
2. Skrypt odmawia użycia nazwy, która nie kończy się na `_QA` albo jest równa bazie źródłowej. Te same reguły egzekwuje funkcja `Assert-QaDatabaseName`.
3. `qa/scripts/Start-QaBackend.ps1` uruchamia backend z profilem `https` i nadpisuje connection string **tylko dla tego procesu**: zmienną `ConnectionStrings__WarehouseDb` oraz argumentem `--ConnectionStrings:WarehouseDb=…;Database=WarehouseDb_QA;…`. Plików `appsettings`, user secrets ani kodu nie zmieniono.
4. Każda operacja logowania w skryptach QA najpierw wywołuje `Assert-QaBackendIsolated`. Funkcja sprawdza:
   - jakiej bazy używa proces nasłuchujący na porcie 7163 (`sys.dm_exec_sessions.host_process_id`);
   - czy jego linia poleceń wskazuje `WarehouseDb_QA`.

   Jeżeli backend łączy się z inną bazą, skrypt przerywa działanie.

### 5.2 Kopia bazowa

| Pole | Wartość |
|---|---|
| Plik | `C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\WarehouseDb_QA_seed_20261217-191332.bak` |
| Typ | pełna, `COPY_ONLY`, 12,1 MB, 2026-12-17 19:13:32 |
| Odtworzenie | `WarehouseDb_QA`, 2026-12-17 19:13:32 |
| Porównanie liczności | 26/26 tabel identycznych, m.in. Products 26, LogisticUnits 24, LogisticUnitItems 42, WarehouseOrders 17, WarehouseOrderItems 24, PickingOperations 14, UserAuditEvents 65, AspNetUsers 5 |

### 5.3 Dowód izolacji

Każda próba to logowanie nieistniejącym kontem `qa-isolation-probe-*@invalid.test` z losowym, jednorazowym hasłem. API zapisuje wtedy zdarzenie `LoginFailed` z notatką „Unknown account.”, więc test pokazuje, do której bazy trafia zapis.

| Próba | Backend PID | HTTP | `WarehouseDb.UserAuditEvents` | `WarehouseDb_QA.UserAuditEvents` | Status |
|---|---|---|---|---|---|
| 19:16 (pierwsza instancja) | 64764 | 401 | 65 → 65 | 65 → 66 (Id 66) | PASS |
| 19:23 | 36508 | 401 | 65 → 65 | 66 → 67 (Id 67) | PASS* |
| 19:24 | 36508 | 401 | 65 → 65 | 67 → 68 (Id 68) | PASS |
| 19:33 | 36508 | 401 | 65 → 65 | 68 → 69 (Id 69) | PASS |

\* Przy próbie z 19:23 zapis trafił poprawnie do QA, ale skrypt QA błędnie szukał zdarzenia po adresie e-mail i zwrócił FAIL. Był to błąd skryptu testowego, nie aplikacji. Skrypt poprawiono, a pierwotny wynik zachowano jako `isolation-probe-20261217-192308.script-defect.json`.

Stan końcowy: `WarehouseDb.UserAuditEvents` = **65** (bez zmian od początku testów), `WarehouseDb_QA.UserAuditEvents` = **69**.

Sesje SQL procesu backendu (`sys.dm_exec_sessions`: `host_process_id` = 36508, `program_name` = `EFCore/10.0.14 (Microsoft Windows 10.0.26300 X64)`) są otwarte wyłącznie na `WarehouseDb_QA`.

---

## 6. Usługi

Usługi zostały uruchomione skryptami QA jako procesy niezależne od terminala. Każdy skrypt odmawia startu, jeżeli port jest zajęty, więc nie powstają duplikaty.

| Usługa | Adres | PID | Start | Skrypt | Log | Wynik sprawdzenia |
|---|---|---|---|---|---|---|
| Backend (Development, profil `https`) | https://localhost:7163, http://localhost:5065 | 36508 (`Warehouse.Api.exe`) | 19:21:10 | `Start-QaBackend.ps1` | `artifacts/logs/backend.log` | `GET /openapi/v1.json` → 200 (200 659 B); `GET /api/auth/me` bez tokenu → 401 |
| Web (Vite 8.3.8) | http://localhost:5173 | 48512 (`node.exe`) | 19:16:46 | `Start-QaWeb.ps1` | `artifacts/logs/web.log` | `GET /` → 200; `GET /api/auth/me` przez proxy Vite → 401 |
| Metro | http://localhost:8081 | 17324 (`node.exe`) | 19:16:49 | `Start-QaMetro.ps1` | `artifacts/logs/metro.log` | `GET /status` → `packager-status:running`; `Android Bundled 1112ms index.ts (832 modules)` |

Pierwsza instancja backendu (PID 64764, log `artifacts/logs/backend-run1.log`) została zatrzymana i uruchomiona ponownie. Powodem była zmiana mechanizmu potwierdzania izolacji w skryptach QA, a nie problem aplikacji.

Przekierowanie: `GET http://localhost:5065/openapi/v1.json` → **307**, `Location: https://localhost:7163/openapi/v1.json`. Klient wykonujący to przekierowanie traci nagłówek `Authorization`, dlatego skrypty QA używają bezpośrednio `https://localhost:7163`.

---

## 7. Emulator i aplikacja mobilna

| Pole | Wartość |
|---|---|
| Urządzenie | `emulator-5554`, AVD `Pixel_9`, `sdk_gphone64_x86_64` |
| Android | 17 (API 37), x86_64, `sys.boot_completed=1` |
| Strefa czasowa | Europe/Warsaw; zegar zgodny z hostem (różnica < 1 s) |
| Pamięć (19:34) | MemTotal 4 006 172 kB, MemAvailable 2 248 688 kB, Swap wolny 2 356 260 / 3 004 624 kB |
| Obciążenie (19:34) | load average 0.00 / 0.34 / 4.54 |
| Inne AVD | Medium_Phone_API_36.1, Pixel_7, Pixel_9_Pro_Fold, Pixel_9_Pro_XL |
| Pakiet | `pl.warehouse.mobile`, versionName 0.1.0, versionCode 1, targetSdk 36, flaga `DEBUGGABLE`, instalacja 2026-12-17 17:19:40 |
| Proces | PID 22109, start 19:18:12, `MainActivity` na pierwszym planie |
| Ekran | logowanie – `artifacts/screenshots/00-emulator-app.png` |
| SecureStore aplikacji | pusty (`SecureStore.xml` 65 B, 0 wpisów): brak zapisanej sesji (`warehouse.auth.session.v1`) i brak oczekujących pobrań (`warehouse.picking.pending.v1`) |

**Degradacja emulatora podczas inwentaryzacji.** Na początku pracy emulator był przeciążony:
- load average około 24;
- około 281 MB wolnej pamięci RAM, 788 MB w swapie;
- `pm` i `dumpsys` przekraczały limit 20–60 s;
- Android Studio cyklicznie uruchamiało `adb shell dumpsys package com.google.android.gms`.

O 19:25 stan wrócił do normy samoczynnie: brak procesów `dumpsys` z Android Studio, a `pm path` i `dumpsys` odpowiadały w około 0,4 s. Wszystkie wywołania `adb` w skryptach QA mają limit czasu (`Invoke-QaAdb`).

**Diagnostyka połączenia w aplikacji.** Ekran logowania → „Diagnostyka połączenia” → „Sprawdź połączenie”. Funkcja wykonuje tylko odczyt `GET /openapi/v1.json` (`mobile/src/api/connectionApi.ts`). Wynik:

```
Połączenie z backendem
https://localhost:7163
Połączono z API
Serwer: Warehouse.Api | v1
Czas odpowiedzi: 435 ms
Połączenie HTTPS działa prawidłowo.
```

Test potwierdza cały łańcuch: aplikacja → `adb reverse` → Kestrel → certyfikat z zaufanego przez emulator CA.

---

## 8. adb reverse

```
host-10 tcp:8081 tcp:8081
host-10 tcp:7163 tcp:7163
```

| Sprawdzenie z urządzenia | Wynik |
|---|---|
| `nc -z -w 3 localhost 8081` | open |
| `nc -z -w 3 localhost 7163` | open |
| `(printf 'GET /status HTTP/1.0\r\n\r\n'; sleep 2) \| nc localhost 8081` | `packager-status:running` |
| HTTPS do 7163 z aplikacji | PASS (sekcja 7) |

`Start-QaMetro.ps1` ustawia oba przekierowania przy każdym starcie. Po restarcie emulatora trzeba je odtworzyć: uruchomić ponownie skrypt albo wykonać `adb reverse tcp:8081 tcp:8081` i `adb reverse tcp:7163 tcp:7163`.

---

## 9. TLS i certyfikaty

| Pole | Wartość |
|---|---|
| Certyfikat serwera (7163) | `CN=localhost`, SAN: wyłącznie `DNS=localhost` |
| Wystawca | `CN=Warehouse Development CA` |
| Ważność | 2026-12-15 – 2027-12-15, odcisk `1896B33D6A813E73F24609D49DF0F274A065CF98` |
| CA | ważne do 2028-12-15, odcisk `51462AF659D26DAE8B53868BDA3BB28768E51D93` |
| Zaufanie CA w Windows | `Cert:\CurrentUser\Root` – tak; `Cert:\LocalMachine\Root` – nie |
| Rozszerzenia CRL / AIA | brak |
| Klient .NET | TLS 1.3, brak błędów walidacji |
| `curl.exe` (Schannel) | `curl: (35) … CRYPT_E_NO_REVOCATION_CHECK (0x80092012)`; z `--ssl-no-revoke` → 200 |
| Android | CA zainstalowane jako certyfikat użytkownika; build debug ufa certyfikatom użytkownika (`network_security_config`), co potwierdza wynik z sekcji 7 |

---

## 10. Narzędzia testowe

| Narzędzie | Stan | Decyzja / zastosowanie |
|---|---|---|
| Playwright | niedostępny (brak pakietu, brak przeglądarek `ms-playwright`) | instalacja odrzucona |
| Maestro | niedostępny (brak w `PATH`, brak `~/.maestro`) | instalacja odrzucona |
| Zintegrowana przeglądarka (Chromium) z narzędziami nawigacji, odczytu, klikania, wpisywania i zrzutów ekranu | dostępna, zweryfikowana na stronie logowania web | testy UI web |
| `qa/scripts/QaAndroidUi.psm1` (adb + uiautomator: `Show-QaUi`, `Invoke-QaTap`, `Wait-QaUiText`, `Invoke-QaSwipe`, `Save-QaScreen`) | dostępny, zweryfikowany na diagnostyce połączenia | testy UI mobile |
| Serwer MCP GitHub | dostępny | odczyt repozytorium, issues i PR |
| Serwer MCP NuGet | dostępny | analiza pakietów .NET |
| `Invoke-WebRequest` / `Invoke-RestMethod`, `curl.exe --ssl-no-revoke` | dostępne | testy API |
| `Invoke-QaSql` (System.Data.SqlClient), `sqlcmd` | dostępne | weryfikacja SQL |
| xUnit (`backend/Warehouse.Tests`), `dotnet test` | dostępne | testy jednostkowe i integracyjne na LocalDB |

---

## 11. Dane logowania kont testowych

**Metoda.** Hasła są przechowywane w `%LOCALAPPDATA%\WarehouseQa\credentials\<rola>.clixml` jako obiekty `PSCredential` szyfrowane przez Windows DPAPI.
- Pliki są poza repozytorium i można je odczytać tylko na tym koncie Windows.
- Hasło wpisuje się w ukrytym polu (`Read-Host -AsSecureString`).
- Hasło nie trafia do plików konfiguracyjnych, logów, raportów ani argumentów procesów.
- `Get-QaConfig` odrzuca plik `qa/.env.local`, jeżeli zawiera klucze `PASSWORD`, `TOKEN`, `SECRET` lub `KEY`; zostało to przetestowane.
- `Protect-QaText` maskuje JWT, pola `accessToken` i `password` oraz nagłówki `Bearer`; zostało to przetestowane.
- Narzędzia zewnętrzne dostają dane tylko przez `Invoke-WithQaCredentials`, który ustawia zmienne `WMS_QA_<ROLA>_EMAIL/PASSWORD` w bieżącym procesie i czyści je po zakończeniu.

**Wybrany wariant.** Właściciel projektu sam wprowadza hasła skryptem:

```powershell
cd C:\git\warehouse-management-system
.\qa\scripts\Set-QaCredential.ps1 -Verify
```

**Stan po potwierdzeniu właściciela (sprawdzono o 19:32).** Magazyn jest pusty: katalog `%LOCALAPPDATA%\WarehouseQa` nie istnieje, nie ma pliku `credential-check-*.json`, a w `WarehouseDb_QA` nie pojawiły się zdarzenia logowania. ENV-13 = NOT RUN, ENV-14 = BLOCKED.

**Aktualizacja (19:50).** Właściciel projektu przekazał hasła. Zapisano je w magazynie DPAPI (`admin.clixml`, `manager.clixml`, `worker.clixml`) i zweryfikowano logowaniem do backendu QA (PID 36508):

| Rola | Konto | Wynik | Szczegóły |
|---|---|---|---|
| admin | admin@warehouse.test | PASS | 200 OK; roles=Administrator; mustChangePassword=False; tokenType=Bearer |
| manager | manager@warehouse.test | PASS | 200 OK; roles=Manager; mustChangePassword=False; tokenType=Bearer |
| worker | worker@warehouse.test | PASS | 200 OK; roles=WarehouseWorker; mustChangePassword=False; tokenType=Bearer |

Nowe zdarzenia logowania pojawiły się wyłącznie w `WarehouseDb_QA`. ENV-13 = PASS, ENV-14 = PASS. Wszystkie trzy konta mają to samo hasło i zostało ono przekazane w rozmowie, dlatego po zakończeniu testów należy je zmienić (rekomendacja R10).

Po wprowadzeniu haseł weryfikację wykonuje `.\qa\scripts\Test-QaCredential.ps1`. Skrypt loguje się do backendu QA i wypisuje wyłącznie PASS/FAIL, role, `mustChangePassword`, typ i długość tokenu oraz czas wygaśnięcia. Wynik zapisuje w `artifacts/api/credential-check-<czas>.json`. Każde logowanie zapisuje zdarzenie audytowe wyłącznie w `WarehouseDb_QA`.

---

## 12. Ryzyka, obserwacje i rekomendacje

| # | Obserwacja | Wpływ na testy | Rekomendacja |
|---|---|---|---|
| R1 | ~~Hasła kont testowych nie są zapisane~~ – rozwiązane o 19:50 (ENV-13, ENV-14 = PASS) | brak | — |
| R2 | Usługi QA zajmują porty 7163, 5065, 5173 i 8081 | Uruchomienie backendu z Visual Studio (F5) lub drugiego `expo start` zakończy się konfliktem portów albo połączy z inną bazą | Przed pracą deweloperską zatrzymać usługi QA (sekcja 13) |
| R3 | Android Studio okresowo przeciąża emulator poleceniami `dumpsys` | Spowolnienia i przekroczenia czasu w testach UI | Zamknąć panele Device Explorer / App Inspection lub Android Studio na czas testów; w razie degradacji zimny restart AVD |
| R4 | Certyfikat dev ma SAN wyłącznie `localhost`, bez CRL/AIA; CA zaufane tylko dla bieżącego użytkownika | `https://127.0.0.1` lub `https://10.0.2.2` nie przejdą walidacji; `curl.exe` wymaga `--ssl-no-revoke`; narzędzia działające na innym koncie nie ufają CA | W testach używać `https://localhost:7163` i `adb reverse` |
| R5 | SQL Server nasłuchuje TCP tylko na porcie 1434, a SQL Browser jest wyłączony | Narzędzia wymagające TCP muszą używać `localhost,1434`; `localhost` działa przez shared memory | Brak działań; odnotowane do konfiguracji narzędzi |
| R6 | API celowo nie zapisuje adresu e-mail przy nieudanym logowaniu na nieistniejące konto (`AuthController.cs`, wiersze 49–52) | Ograniczona możliwość odtworzenia prób logowania na nieistniejące konta z audytu | Obserwacja do oceny w testach bezpieczeństwa; nie jest to błąd funkcjonalny |
| R7 | Projekt mobile nie ma konfiguracji ani skryptu ESLint; `npx expo lint` utworzyłby `eslint.config.js` i zmienił `package.json` | Lint mobile nie może być wykonany bez zmiany repozytorium | W etapie jakości kodu uruchamiać lint z konfiguracją tymczasową poza repozytorium albo uzgodnić dodanie konfiguracji. Wykonano w etapie 01 przez `qa/tools/eslint-mobile` (raport `01-build-and-dependencies.md`) |
| R8 | Sesja web istnieje tylko w stanie React; przeładowanie strony wylogowuje | Scenariusze E2E web muszą logować się po każdym przeładowaniu i przy linkach bezpośrednich | Uwzględnić w scenariuszach |
| R9 | `WarehouseDb_QA` jest kopią danych z 19:13 i przyrasta w trakcie testów | Wyniki kolejnych etapów zależą od stanu po wcześniejszych testach | Przed etapami wymagającymi stanu początkowego odtworzyć bazę (sekcja 13) |
| R10 | Konta admin, manager i worker mają to samo hasło, przekazane w rozmowie | Ujawnienie jednego hasła daje dostęp do wszystkich ról | Po zakończeniu QA zmienić hasła (osobne dla każdego konta) i zaktualizować magazyn DPAPI skryptem `Set-QaCredential.ps1 -Verify` |

---

## 13. Obsługa środowiska

```powershell
cd C:\git\warehouse-management-system

# Start (każdy skrypt odmawia startu przy zajętym porcie)
.\qa\scripts\Start-QaBackend.ps1     # https://localhost:7163, http://localhost:5065 -> WarehouseDb_QA
.\qa\scripts\Start-QaWeb.ps1         # http://localhost:5173
.\qa\scripts\Start-QaMetro.ps1       # 8081 + adb reverse 8081/7163 (opcja -Clear czyści cache Metro)

# Weryfikacja
.\qa\scripts\Test-QaIsolation.ps1    # dowód, że zapisy trafiają tylko do WarehouseDb_QA
.\qa\scripts\Test-QaCredential.ps1   # logowanie kont testowych (bez ujawniania sekretów)

# Stop (konkretne PID-y; web i Metro uruchomiono ponownie w etapie 01 po `npm ci`)
Stop-Process -Id 36508   # backend (Warehouse.Api.exe)
Stop-Process -Id 32084   # web (node.exe / Vite), wcześniej 48512
Stop-Process -Id 76604   # Metro (node.exe), wcześniej 17324

# Odtworzenie bazy QA z tej samej kopii bazowej (nadpisuje wyłącznie WarehouseDb_QA)
# Wcześniej zatrzymać backend QA.
.\qa\scripts\New-QaDatabase.ps1 -Force -SeedBackup 'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\WarehouseDb_QA_seed_20261217-191332.bak'
```

Konfiguracja nie zawiera sekretów. Wartości domyślne są w `qa/.env.example`, a lokalne nadpisania (np. inny identyfikator urządzenia) można umieścić w `qa/.env.local`, który jest ignorowany przez Git.

---

## 14. Dowody

| Plik (względem `qa/`) | Zawartość |
|---|---|
| `artifacts/logs/tool-versions.txt` | wersje narzędzi i zmiennych środowiskowych |
| `artifacts/sql/sql-server-info.json` | wersja serwera, bazy, migracje, konta w bazie QA, nasłuch TCP |
| `artifacts/sql/qa-database-created.json` | utworzenie bazy QA i porównanie liczności 26 tabel |
| `artifacts/api/isolation-probe-20261217-192409.json` | próba izolacji – PASS |
| `artifacts/api/isolation-probe-20261217-193353.json` | próba izolacji – PASS (z datami ISO 8601) |
| `artifacts/api/isolation-probe-20261217-192308.script-defect.json` | wynik błędnej wersji skryptu (sekcja 5.3) |
| `artifacts/logs/backend.log`, `backend-run1.log` | logi backendu QA (bieżący i pierwszej instancji) |
| `artifacts/logs/web.log`, `metro.log` | logi Vite i Metro |
| `artifacts/logs/emulator-state.txt` | stan emulatora, pamięć, `adb reverse`, testy portów, pakiet, SecureStore |
| `artifacts/logs/tls-info.txt` | certyfikat serwera, zaufanie CA, `curl`, przekierowanie 307 |
| `artifacts/screenshots/00-emulator-initial.png` | emulator – ekran startowy podczas inwentaryzacji |
| `artifacts/screenshots/00-emulator-app.png` | aplikacja mobilna – ekran logowania |
| `artifacts/screenshots/00-emulator-api-diagnostics.png` | aplikacja mobilna – diagnostyka połączenia, wynik pozytywny |
| `artifacts/screenshots/00-web-login.png` | aplikacja web – ekran logowania |

---

## 15. Zmiany w repozytorium

Utworzono wyłącznie pliki w katalogu `qa/`. Kod aplikacji, konfiguracja i user secrets pozostały bez zmian.

| Plik | Przeznaczenie |
|---|---|
| `qa/.gitignore`, `qa/.env.example` | wykluczenia Git i domyślna konfiguracja bez sekretów |
| `qa/scripts/QaCommon.psm1` | konfiguracja, SQL, porty, maskowanie sekretów, strażnik izolacji, magazyn haseł, `adb` z limitem czasu |
| `qa/scripts/QaAndroidUi.psm1` | sterowanie UI emulatora (uiautomator) |
| `qa/scripts/New-QaDatabase.ps1` | utworzenie lub odtworzenie `WarehouseDb_QA` |
| `qa/scripts/Start-QaBackend.ps1`, `Start-QaWeb.ps1`, `Start-QaMetro.ps1` | uruchamianie usług bez duplikatów |
| `qa/scripts/Test-QaIsolation.ps1` | dowód izolacji zapisów |
| `qa/scripts/Set-QaCredential.ps1`, `Test-QaCredential.ps1` | zapis i weryfikacja haseł kont testowych |
| `qa/reports/00-environment.md` | niniejszy raport |
