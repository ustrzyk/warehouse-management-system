# 01 – Kontrola techniczna: kompilacja, testy i zależności

| Pole | Wartość |
|---|---|
| Projekt | Warehouse Management System (`C:\git\warehouse-management-system`) |
| Commit bazowy | `26824c6` (gałąź robocza, brak zmian w kodzie produkcyjnym) |
| Data wykonania | 17.12.2026, 19:53 – 20:30 (czas lokalny, UTC+01:00) |
| Środowisko | Windows 11 Pro 10.0.26300 (x64), backend QA → `WarehouseDb_QA` (raport `00-environment.md`) |
| Zakres | backend .NET, web (React/Vite), mobile (Expo SDK 58), kompilacja Androida, HTTPS i łączność komponentów |
| Statusy | PASS / FAIL / BLOCKED / NOT RUN; **INFO** – kontrola wykonana, wynik informacyjny bez kryterium akceptacji |
| Narzędzia QA | `qa/scripts/Invoke-QaBuildChecks.ps1`, `qa/scripts/Test-QaConnectivity.ps1`, `qa/tools/eslint-mobile` |

Ścieżki dowodów podano względem katalogu `qa/`. Katalog `artifacts/` jest ignorowany przez Git (`qa/.gitignore`), ponieważ może zawierać dane biznesowe.

---

## 1. Podsumowanie

| Obszar | Kontroli | PASS | FAIL | INFO | BLOCKED | NOT RUN |
|---|---:|---:|---:|---:|---:|---:|
| Backend (.NET, NuGet, EF Core) | 13 | 9 | 2 | 2 | 0 | 0 |
| Web (React, Vite) | 6 | 5 | 0 | 1 | 0 | 0 |
| Mobile (Expo, npm, ESLint) | 11 | 8 | 2 | 1 | 0 | 0 |
| Android (Gradle, APK) | 11 | 7 | 3 | 1 | 0 | 0 |
| HTTPS i łączność | 17 | 14 | 1 | 2 | 0 | 0 |
| **Razem** | **58** | **43** | **8** | **7** | **0** | **0** |

**Najważniejsze wnioski**

1. **Kompilacja przechodzi wszędzie.**
   - Backend: 0 ostrzeżeń, 0 błędów.
   - Web: `build` i `lint` bez błędów.
   - Mobile: `tsc --noEmit` bez błędów, `expo-doctor` 20/20.
   - Android: działają `assembleDebug` i `assembleRelease`.
2. **Testy backendu: 275 / 275 PASS.** Pokrycie linii bez migracji EF wynosi **52,3%**. 16 kontrolerów i 9 serwisów ma pokrycie 0%.
3. **Podatności (FAIL).**
   - Zależności NuGet: `Microsoft.Bcl.Cryptography` 10.0.2 (High), `Microsoft.AspNetCore.Identity.EntityFrameworkCore` 10.0.14 (Moderate), `Microsoft.Extensions.Identity.Core` 10.0.14 (Moderate + High).
   - Zainstalowany runtime .NET 10.0.14, na którym działa backend.
   - Poprawka: linia **10.0.16**.
4. **Mobile nie ma odtwarzalnego ESLint (FAIL).** Wcześniej raportowane „5 błędów ESLint” pochodziło z pakietów, które nie są zadeklarowane w `package.json`. Uruchomienie ESLint na izolowanym narzędziu QA potwierdza 5 błędów reguły `react-hooks/set-state-in-effect`.
5. **APK release nie nadaje się do dystrybucji (FAIL).**
   - Jest podpisany kluczem debug.
   - Ma wbudowany adres API `https://localhost:7163`.
   - Zawiera zbędne uprawnienia.
   - Projekt nie ma `eas.json`.
6. **Backend akceptuje TLS 1.0 i 1.1 (FAIL),** co potwierdzono dwoma niezależnymi narzędziami. Brak nagłówka HSTS (INFO). Pozostałe połączenia działają, m.in. web → proxy → API, emulator → Metro i aplikacja mobilna → API.

---

## 2. Wersje narzędzi

| Narzędzie | Wersja | Źródło |
|---|---|---|
| .NET SDK | 10.0.403 (commit 5a2162bea6), MSBuild 18.9.15 | `artifacts/build/backend/01-dotnet-info.log` |
| .NET runtime (Microsoft.NETCore.App / AspNetCore.App) | 10.0.14 (oraz 9.0.22, 8.0.33/8.0.34, 6.0.36, 3.1.8, 3.1.32) | j.w. |
| dotnet-ef (narzędzie lokalne) | 10.0.14 | `artifacts/build/backend/11-tool-restore.log` |
| Node.js / npm | v24.14.0 / 11.9.0 | `artifacts/build/mobile/01-node-version.log`, `02-npm-version.log` |
| Expo SDK / React Native / React | expo ~58.1.4 / 0.88.2 / 19.3.0 | `mobile/package.json` |
| Vite / ESLint (web) | 8.3.8 / 10.15.0 | `artifacts/build/web/03-build.log`, `07-ls-all.log` |
| Java | 17.0.12 LTS (Oracle) | `artifacts/build/android/01-java-version.log` |
| Gradle | 9.4.1 (Kotlin DSL 2.3.0, Groovy 4.0.29) | `artifacts/build/android/02-gradle-version.log` |
| Android | build-tools 37.0.0, compileSdk 37, targetSdk 36, minSdk 24, Kotlin plugin 2.2.10 | log `assembleDebug`, `05-apk-analysis.txt` |
| OpenSSL (kontrola TLS) | 3.2.1 (z Git for Windows) | `artifacts/connectivity/openssl-tls-matrix-20261217-202925.txt` |

---

## 3. Backend (.NET 10, EF Core, SQL Server)

Katalog roboczy: `backend/`. Wszystkie polecenia uruchomiono z `Invoke-QaBuildChecks.ps1 -Part Backend`.

### 3.1. Wyniki poleceń

| ID | Polecenie | Exit | Czas | Wynik | Status |
|---|---|---:|---:|---|---|
| B-01 | `dotnet --info` | 0 | 0,7 s | SDK 10.0.403, runtime 10.0.14 | PASS |
| B-02 | `dotnet restore Warehouse.sln` | 0 | 2,4 s | `All projects are up-to-date for restore.` | PASS |
| B-03 | `dotnet build Warehouse.sln -c Release` | 0 | 15,5 s | `Build succeeded.` `0 Warning(s)` `0 Error(s)` `Time Elapsed 00:00:14.97` | PASS |
| B-04 | `dotnet build Warehouse.sln -c Release --no-incremental` | 0 | 9,5 s | `Build succeeded.` `0 Warning(s)` `0 Error(s)` `Time Elapsed 00:00:09.02` | PASS |
| B-05 | `dotnet test Warehouse.sln -c Release --logger "trx;…"` | 0 | 92,1 s | 275 / 275 PASS (szczegóły 3.2) | PASS |
| B-06 | `dotnet test … --no-build --collect:"XPlat Code Coverage"` + ReportGenerator | 0 | 81,5 s | pokrycie zebrane (szczegóły 3.3) | PASS |
| B-07 | `dotnet list package --vulnerable --include-transitive` | 0 | 12,2 s | 3 pakiety, 3 biuletyny | **FAIL** |
| B-08 | Runtime .NET a biuletyny bezpieczeństwa | — | — | runtime 10.0.14 objęty biuletynami | **FAIL** |
| B-09 | `dotnet list package --deprecated --include-transitive` | 0 | 17,3 s | xunit 2.9.3 oznaczony jako `Legacy` | INFO |
| B-10 | `dotnet list package --outdated` (oraz `--include-transitive --format json`) | 0 | 5,4 s | 12 pakietów bezpośrednich ma nowsze wersje | INFO |
| B-11 | `dotnet ef migrations list` (→ `WarehouseDb_QA`) | 0 | 7 s | 19 migracji, wszystkie zastosowane | PASS |
| B-12 | `dotnet ef migrations has-pending-model-changes` | 0 | 5,5 s | `No changes have been made to the model since the last migration.` | PASS |
| B-13 | `dotnet ef migrations script --idempotent` | 0 | 8,3 s | skrypt 42 459 B, 1 269 wierszy, 19 wpisów `__EFMigrationsHistory` | PASS |

Logi: `artifacts/build/backend/01-…19-*.log`, podsumowanie `artifacts/build/backend/summary.json`.

### 3.2. Testy (B-05)

Wynik z logu `04-test-release.log`:

```
Passed!  - Failed:     0, Passed:   275, Skipped:     0, Total:   275, Duration: 1 m 24 s - Warehouse.Tests.dll (net10.0)
```

TRX (`artifacts/build/backend/TestResults/tests-release.trx`):
- `outcome=Completed`, `total=275 executed=275 passed=275`.
- Start 19:53:40, koniec 19:55:07.

Platforma: VSTest z xUnit v2 (`Microsoft.NET.Test.Sdk` 17.14.1, `xunit.runner.visualstudio` 3.1.4).

| Klasa testowa | Testy | PASS | Suma czasów |
|---|---:|---:|---:|
| ApiSecurityIntegrationTests | 47 | 47 | 4,7 s |
| LogisticUnitServiceTests | 40 | 40 | 0,2 s |
| WarehouseOrderServiceTests | 23 | 23 | 0,1 s |
| LogisticUnitItemServiceTests | 23 | 23 | 0,3 s |
| GoodsReceiptServiceTests | 22 | 22 | 0,1 s |
| ShipmentServiceTests | 22 | 22 | 0,1 s |
| PickingServiceTests | 19 | 19 | 0,1 s |
| SqlServerShipmentIntegrationTests | 13 | 13 | 84,8 s |
| SqlServerPickingIntegrationTests | 11 | 11 | 80,7 s |
| SqlServerGoodsReceiptIntegrationTests | 9 | 9 | 70,9 s |
| SqlServerUserAuditIntegrationTests | 8 | 8 | 60,0 s |
| ProductServiceTests | 7 | 7 | 0,2 s |
| WarehouseRolesTests | 7 | 7 | 0,0 s |
| SqlServerLogisticUnitRepositoryTests | 5 | 5 | 48,1 s |
| LogisticUnitsControllerTests | 3 | 3 | 0,2 s |
| SqlServerWarehouseReleaseConcurrencyTests | 3 | 3 | 39,5 s |
| UserAuditReportServiceTests | 3 | 3 | 0,2 s |
| SqlServerStockAvailabilityIntegrationTests | 2 | 2 | 30,6 s |
| PickingWorkerReportTests | 2 | 2 | 0,2 s |
| PickingReportTests | 2 | 2 | 0,2 s |
| SqlServerStockPositionsIntegrationTests | 2 | 2 | 26,1 s |
| LogisticUnitMovementReportTests | 2 | 2 | 0,2 s |
| **22 klasy** | **275** | **275** | |

Uwagi:
- „Suma czasów” jest większa niż czas całego przebiegu, bo testy wykonują się równolegle.
- Testy `SqlServer*` tworzą własne bazy LocalDB i nie korzystają z `WarehouseDb` ani `WarehouseDb_QA`.

### 3.3. Pokrycie kodu (B-06, Coverlet `XPlat Code Coverage`)

Raport: `artifacts/build/backend/coverage-report/` (HTML i `Summary.txt`) oraz `coverage-report-no-migrations/Summary.txt`. Źródło: `coverage/08ff1ce7-…/coverage.cobertura.xml`.

| Zakres | Klasy | Pokrycie linii | Pokrycie gałęzi | Pokrycie metod |
|---|---:|---|---|---|
| Pełny raport | 230 | **86,6%** (23 024 / 26 581) | 32,3% (449 / 1 388) | 54,1% (659 / 1 218) |
| Bez migracji EF (`-classfilters:-*.Migrations.*`) | 210 | **52,3%** (3 755 / 7 179) | 32,3% (449 / 1 388) | 53,4% (620 / 1 160) |

Pełny raport zawyżają wygenerowane klasy migracji EF (`Warehouse.Infrastructure.Persistence.Migrations`): odpowiadają za 19 402 z 26 581 linii do pokrycia. Miarodajny jest wynik bez migracji.

Pokrycie linii bez migracji, według zestawu:

| Zestaw | Pokrycie linii |
|---|---|
| Warehouse.Api | 27,8% |
| Warehouse.Application | 59,2% |
| Warehouse.Domain | 91,1% |
| Warehouse.Infrastructure | 61% |

Klasy z pokryciem 0% (76, bez artefaktu kompilatora `System.Runtime.CompilerServices`):

| Grupa | Liczba | Klasy |
|---|---:|---|
| Kontrolery | 16 | GoodsReceipts, LogisticUnitItems, PickingOperations, ProductBatches, ProductCategories, Reports, Shipments, StockAvailability, StockPositions, StorageLocations, UnitsOfMeasure, UserAuditReports, Users, WarehouseOrders, Warehouses, WarehouseZones |
| Serwisy | 9 | ProductBatchService, ProductCategoryService, StockAvailabilityService, StockPositionsService, StorageLocationService, UnitOfMeasureService, WarehouseService, WarehouseZoneService, UserSecurityAuditService |
| Repozytoria | 8 | LogisticUnitItem, ProductBatch, ProductCategory, Product, StorageLocation, UnitOfMeasure, Warehouse, WarehouseZone |
| Wyjątki domenowe | 11 | m.in. ConcurrentWarehouseOrderModificationException, Duplicate*CodeException, Invalid*Exception |
| DTO / zapytania | 32 | m.in. `UserDto`, `CreateUserRequest`, `WarehouseDto`, `StorageLocationDto` |

Dlaczego kontrolery mają 0%, mimo 47 testów `ApiSecurityIntegrationTests`:
- Test używa `WebApplicationFactory` z serwisami zastąpionymi mockami (Moq).
- 22 z 40 asercji kodu HTTP to `401` lub `403`. Takie żądania kończą się w potoku uwierzytelniania i autoryzacji, zanim dotrą do akcji kontrolera.
- W efekcie niezerowe pokrycie mają tylko 3 z 19 kontrolerów: `AuthController` (95,7%), `ProductsController` (39,5%) i `LogisticUnitsController` (14,4%, wyłącznie z 3 testów `LogisticUnitsControllerTests`, które tworzą kontroler bezpośrednio).

Status B-06 = PASS: pokrycie zebrano poprawnie. Projekt nie definiuje progu pokrycia, więc wynik 52,3% to obserwacja (rekomendacje w sekcji 8).

### 3.4. Podatności pakietów NuGet (B-07 – FAIL)

Wynik `06-list-vulnerable.log` (fragment):

```
Project `Warehouse.Api` has the following vulnerable packages
   Transitive Package                                       Resolved   Severity   Advisory URL
   > Microsoft.AspNetCore.Identity.EntityFrameworkCore      10.0.14    Moderate   https://github.com/advisories/GHSA-47j5-f64q-w7xc
   > Microsoft.Bcl.Cryptography                             10.0.2     High       https://github.com/advisories/GHSA-jhxf-6qff-p2jg
Project `Warehouse.Infrastructure` has the following vulnerable packages
   Top-level Package                                        Requested   Resolved   Severity   Advisory URL
   > Microsoft.AspNetCore.Identity.EntityFrameworkCore      10.0.14     10.0.14    Moderate   https://github.com/advisories/GHSA-47j5-f64q-w7xc
Project `Warehouse.Tests` has the following vulnerable packages
   > Microsoft.AspNetCore.Identity.EntityFrameworkCore      10.0.14    Moderate   https://github.com/advisories/GHSA-47j5-f64q-w7xc
   > Microsoft.Bcl.Cryptography                             10.0.2     High       https://github.com/advisories/GHSA-jhxf-6qff-p2jg
   > Microsoft.Extensions.Identity.Core                     10.0.14    Moderate   https://github.com/advisories/GHSA-47j5-f64q-w7xc
                                                                       High       https://github.com/advisories/GHSA-fq9x-gv3c-8fxr
```

| Pakiet | Wersja | Projekty | Sposób odwołania | Biuletyn | Ważność | Wersja naprawiona |
|---|---|---|---|---|---|---|
| Microsoft.AspNetCore.Identity.EntityFrameworkCore | 10.0.14 | Infrastructure (bezpośrednio), Api, Tests (przechodnio) | `Warehouse.Infrastructure.csproj` | GHSA-47j5-f64q-w7xc – DoS w obsłudze passkey | Moderate | 10.0.16 |
| Microsoft.Bcl.Cryptography | 10.0.2 | Api, Tests | przechodnio przez `Microsoft.IdentityModel.Tokens` 8.19.2 | GHSA-jhxf-6qff-p2jg – DoS przy parsowaniu JSON/CBOR | **High** | 10.0.16 |
| Microsoft.Extensions.Identity.Core | 10.0.14 | Tests | przechodnio | GHSA-47j5-f64q-w7xc oraz GHSA-fq9x-gv3c-8fxr – DoS przy normalizacji Unicode | Moderate + **High** | 10.0.16 |

Uwagi:
- W `Warehouse.Infrastructure` pakiet `Microsoft.Bcl.Cryptography` jest rozwiązywany do 9.0.18 (wymaganie `Microsoft.Data.SqlClient` 7.1.1) i nie jest zgłaszany.
- `Microsoft.Extensions.Identity.Core` w Api i Infrastructure jest przycinany przez `FrameworkReference Microsoft.AspNetCore.App`, dlatego zgłasza go tylko projekt Tests.

**Sugerowane rozwiązanie** (wykonuje zespół; QA niczego nie aktualizował):
1. Podnieść `Microsoft.AspNetCore.Identity.EntityFrameworkCore` do 10.0.16. Dla spójności podnieść też pozostałe pakiety Microsoft 10.0.14 (JwtBearer, OpenApi, EF Core, Mvc.Testing).
2. Dodać jawną referencję `Microsoft.Bcl.Cryptography` 10.0.16 w `Warehouse.Api` albo włączyć Central Package Management z `CentralPackageTransitivePinningEnabled`.
3. Ponowić `dotnet list Warehouse.sln package --vulnerable --include-transitive` i oczekiwać braku wyników.

### 3.5. Runtime .NET (B-08 – FAIL)

- Backend QA (PID 36508) działa na **Microsoft.NETCore.App / Microsoft.AspNetCore.App 10.0.14**, jedynym zainstalowanym runtime linii 10.
- Biuletyny GHSA-47j5-f64q-w7xc, GHSA-jhxf-6qff-p2jg i GHSA-fq9x-gv3c-8fxr obejmują wspólne biblioteki runtime w wersjach do 10.0.15 włącznie. Aktualizacja samych pakietów NuGet nie usuwa podatności z runtime.

**Sugerowane rozwiązanie:**
- Zainstalować SDK lub runtime .NET z runtime **10.0.16** lub nowszym, na stacji deweloperskiej i na serwerach docelowych.
- Rozważyć odinstalowanie nieobsługiwanych runtime 3.1.8, 3.1.32 i 6.0.36. Projekt ich nie używa, ale pozostają na stacji.

### 3.6. Pakiety przestarzałe i nieaktualne (B-09, B-10 – INFO)

**Przestarzałe (`08-list-deprecated.log`):**

| Projekt | Pakiet | Wersja | Powód | Alternatywa |
|---|---|---|---|---|
| Warehouse.Tests | xunit (bezpośrednio) | 2.9.3 | Legacy | xunit.v3 |
| Warehouse.Tests | xunit.assert, xunit.core, xunit.extensibility.core, xunit.extensibility.execution (przechodnio) | 2.9.3 | Legacy | xunit.v3.* |

**Nieaktualne (`09-list-outdated.log`):**

| Projekt | Pakiet | Zainstalowana | Najnowsza |
|---|---|---|---|
| Api | Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.14 | 11.0.1 |
| Api | Microsoft.AspNetCore.OpenApi | 10.0.14 | 11.0.1 |
| Api | Microsoft.EntityFrameworkCore.Design | 10.0.14 | 11.0.1 |
| Infrastructure | Microsoft.AspNetCore.Identity.EntityFrameworkCore | 10.0.14 | 11.0.1 |
| Infrastructure | Microsoft.Data.SqlClient | 7.1.1 | 8.0.0 |
| Infrastructure | Microsoft.EntityFrameworkCore.SqlServer | 10.0.14 | 11.0.1 |
| Infrastructure | Microsoft.EntityFrameworkCore.Tools | 10.0.14 | 11.0.1 |
| Infrastructure | System.Security.Cryptography.Pkcs | 9.0.21 | 11.0.1 |
| Tests | coverlet.collector | 6.0.4 | 10.1.1 |
| Tests | Microsoft.AspNetCore.Mvc.Testing | 10.0.14 | 11.0.1 |
| Tests | Microsoft.NET.Test.Sdk | 17.14.1 | 18.13.0 |
| Tests | xunit.runner.visualstudio | 3.1.4 | 4.0.2 |

Obserwacje:
- Wersje 11.x należą do następnej głównej linii .NET; przejście na nią wymaga osobnej decyzji. W obecnej linii zalecana jest wersja 10.0.16 (sekcja 3.4).
- `System.Security.Cryptography.Pkcs` 9.0.21 to referencja z linii 9 w projekcie `net10.0`. Warto sprawdzić, czy jest jeszcze potrzebna, czy wystarczy wersja dostarczana przez framework.
- Migracja xunit v2 → xunit.v3 wymaga zmian w projekcie testowym i jest zadaniem na osobny etap.

### 3.7. Migracje EF Core (B-11 – B-13 – PASS)

`dotnet ef migrations list` na `WarehouseDb_QA` (połączenie Windows, bez haseł) zwróciło 19 migracji, od `20261111125754_InitialWarehouseStructure` do `20261207162843_AddUserAuditEvents`. Żadna nie jest oznaczona jako oczekująca (`(Pending)`). Zrzut `has-pending-model-changes`:

```
No changes have been made to the model since the last migration.
```

Skrypt idempotentny `artifacts/build/backend/migrations-idempotent.sql` wygenerowano bez błędów: 42 459 B, 1 269 wierszy, 19 instrukcji `INSERT INTO [__EFMigrationsHistory]`.

---

## 4. Web (React, TypeScript, Vite)

Katalog: `web/`. Na czas `npm ci` zatrzymano serwer Vite, a następnie uruchomiono go ponownie (PID 32084, port 5173).

| ID | Polecenie | Exit | Czas | Wynik | Status |
|---|---|---:|---:|---|---|
| W-01 | `npm ci` | 0 | 13,1 s | `added 164 packages, and audited 165 packages in 13s` / `found 0 vulnerabilities` | PASS |
| W-02 | `npm run build` (`tsc -b && vite build`) | 0 | 10,9 s | `✓ 117 modules transformed.` `✓ built in 495ms` – jedno ostrzeżenie o rozmiarze paczki | PASS |
| W-03 | `npm run lint` (`eslint .`) | 0 | 18,4 s | brak komunikatów (0 problemów) | PASS |
| W-04 | `npm audit` / `npm audit --json` | 0 | 3,5 s | `found 0 vulnerabilities`; zależności: prod 9, dev 188, optional 34, razem 196 | PASS |
| W-05 | `npm ls --all` | 0 | 1,1 s | wyłącznie `UNMET OPTIONAL DEPENDENCY` (opcjonalne pluginy Vite/Rolldown) | PASS |
| W-06 | `npm outdated` | 1 | 2,1 s | 9 pakietów z nowszymi wersjami | INFO |

Ostrzeżenie z kompilacji (W-02):

```
dist/assets/index-U45LLBpe.js   658.07 kB │ gzip: 149.04 kB
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
```

Sugestia: podzielić kod według tras (`React.lazy` i `import()` dla ekranów z `react-router`) albo świadomie ustawić `build.chunkSizeWarningLimit`.

`npm outdated` (W-06):

| Pakiet | Bieżąca | Dozwolona | Najnowsza |
|---|---|---|---|
| @types/node | 24.19.2 | 24.19.5 | 26.6.12 |
| @types/react | 19.3.0 | 19.3.4 | 19.3.4 |
| @vitejs/plugin-react | 6.3.0 | 6.3.1 | 6.3.1 |
| eslint | 10.15.0 | 10.17.0 | 10.17.0 |
| globals | 17.14.0 | 17.15.0 | 17.15.0 |
| react-router | 7.18.7 | 7.18.8 | 8.5.5 |
| typescript | 6.0.3 | 6.0.3 | 7.0.2 |
| typescript-eslint | 8.74.0 | 8.76.0 | 8.76.0 |
| vite | 8.3.8 | 8.4.4 | 8.4.4 |

Wersje w zakresie `Wanted` są bezpieczne do aktualizacji przez `npm update`. `react-router` 8 i `typescript` 7 to zmiany główne, wymagające oceny.

---

## 5. Mobile (Expo SDK 58, React Native 0.88)

Katalog: `mobile/`. Na czas `npm ci` zatrzymano Metro, a następnie uruchomiono go ponownie (PID 76604, port 8081).

| ID | Polecenie | Exit | Czas | Wynik | Status |
|---|---|---:|---:|---|---|
| M-01 | `npm ci` | 0 | 38,4 s | `added 485 packages, and audited 486 packages in 38s` / `found 0 vulnerabilities` | PASS |
| M-02 | `npm run typecheck` (`tsc --noEmit`) | 0 | 4,4 s | brak błędów | PASS |
| M-03 | `npm audit` / `npm audit --json` | 0 | 2 s | `found 0 vulnerabilities`; prod 483, optional 23, razem 505 | PASS |
| M-04 | `npx expo-doctor` | 0 | 13,4 s | `Running 20 checks on your project...` / `20/20 checks passed. No issues detected!` | PASS |
| M-05 | `npx expo install --check` | 0 | 2,3 s | `Dependencies are up to date` | PASS |
| M-06 | `npm ls --all` | 0 | 1,7 s | wyłącznie `UNMET OPTIONAL DEPENDENCY`; `minimatch@11.0.12 overridden` zgodnie z `overrides` w `package.json` | PASS |
| M-07 | Dostępność lokalnego ESLint | 1 | 1,2 s | ESLint niezainstalowany, brak konfiguracji i skryptu | **FAIL** |
| M-08 | ESLint uzupełniający (izolowane narzędzie QA) | 1 | 15,2 s | `✖ 5 problems (5 errors, 0 warnings)` | **FAIL** |
| M-09 | `npm outdated` | 1 | 1,7 s | 3 pakiety | INFO |
| M-10 | `npx expo config --type public` / `--type introspect` | 0 | 1,6 s / 1,7 s | konfiguracja rozwiązana, pluginy załadowane | PASS |
| M-11 | `npx expo export --platform android` | 0 | 14,8 s | `Android Bundled 7605ms index.ts (711 modules)`, paczka `.hbc` 2 MB | PASS |

### 5.1. ESLint – dostępność (M-07 – FAIL)

```
> npx --no-install eslint --version
npm error npx canceled due to missing packages and no YES option: ["eslint@10.17.0"]

> npm ls eslint eslint-config-expo
mobile@0.1.0 C:\git\warehouse-management-system\mobile
`-- (empty)
```

- `mobile/package.json` nie zawiera `eslint` ani `eslint-config-expo` w `devDependencies` i nie ma skryptu `lint`.
- W katalogu `mobile/` nie ma pliku `eslint.config.*`.
- **Przed** `npm ci` w `node_modules` istniały niezadeklarowane pakiety `eslint` 9.39.5 i `eslint-config-expo` (`artifacts/build/mobile/pre-ci-node_modules.json`: `"EslintPresent": true`, `"EslintVersion": "9.39.5"`).
- Wcześniejsze wyniki ESLint („5 błędów w całej aplikacji”) pochodziły więc z instalacji, której nie da się odtworzyć z repozytorium; `npm ci` ją usunął.

**Sugerowane rozwiązanie:**
1. Programista uruchamia `npx expo lint`. Polecenie dodaje `eslint` i `eslint-config-expo` przez `expo install`, tworzy `eslint.config.js` i skrypt `lint`.
2. Zmiany trafiają do commita.
3. QA nie wykonał tego polecenia, bo modyfikuje repozytorium.

### 5.2. ESLint uzupełniający (M-08 – FAIL)

Aby wykonać lint bez zmian w `mobile/`, w `qa/tools/eslint-mobile/` zainstalowano izolowane narzędzia: `eslint` 9.39.5, `eslint-config-expo` 58.0.4 (najnowsza z linii SDK 58) i `typescript` 6.0.3. Konfiguracja `qa/tools/eslint-mobile/eslint.config.js` odpowiada tej, którą generuje `npx expo lint`, i ignoruje `android/`, `ios/`, `.expo/`, `dist/`, `node_modules/` oraz `WMS-EAN/`.

Polecenie, uruchomione w `mobile/`, tylko do odczytu, bez `--fix` i bez cache:

```powershell
node ..\qa\tools\eslint-mobile\node_modules\eslint\bin\eslint.js -c ..\qa\tools\eslint-mobile\eslint.config.js --format stylish .
```

Wynik: 117 plików, **5 błędów, 0 ostrzeżeń, 0 możliwych do automatycznej poprawy**. Exit 1, 15,2 s. Stan `git status --ignored` katalogu `mobile/` przed i po: identyczny (`mobile tree unchanged: True`).

| Plik | Wiersz | Reguła | Kod |
|---|---:|---|---|
| `src/auth/useAuthSession.ts` | 324 | `react-hooks/set-state-in-effect` | `void restoreSession()` w `useEffect` |
| `src/components/WarehouseLookupPanel.tsx` | 77 | `react-hooks/set-state-in-effect` | `setState({ status: 'loading' })` w `useEffect` |
| `src/navigation/WarehouseNavigator.tsx` | 163 | `react-hooks/set-state-in-effect` | `setLookupTarget(null)` w `useEffect` |
| `src/screens/LogisticUnitsScreen.tsx` | 270 | `react-hooks/set-state-in-effect` | `setSearch(initialCode)` w `useEffect` |
| `src/screens/ProductsScreen.tsx` | 278 | `react-hooks/set-state-in-effect` | `setSearch(initialCode)` w `useEffect` |

Komunikat reguły: `Calling setState synchronously within an effect can trigger cascading renders`.

Ocena:
- Wyniki zgadzają się z wcześniej zgłoszonymi „5 błędami ESLint”.
- To problem jakości i wydajności (dodatkowe renderowanie), nie błąd funkcjonalny; testy funkcjonalne z poprzednich etapów przechodziły.
- Narzędzie zgłosiło, że `eslint@9.39.5` jest wycofany z obsługi (`npm warn deprecated eslint@9.39.5: This version is no longer supported.`), co trzeba uwzględnić przy wyborze wersji w M-07.

Sugestie poprawek (decyzja zespołu):
- Stan zależny od parametrów (`initialCode`, `initialId`) resetować przez `key` komponentu albo wyliczać podczas renderowania.
- Stan „loading” ustawiać w procedurze obsługi zdarzenia lub w wartości początkowej `useState`.
- `restoreSession` uruchamiać tak, aby `setState` wykonywało się dopiero w callbacku asynchronicznym.

Dowody: `artifacts/build/mobile/16-eslint-qa-install.log`, `17-eslint-qa.log`, `17-eslint-qa.json`.

### 5.3. Pakiety nieaktualne (M-09 – INFO)

| Pakiet | Bieżąca | Dozwolona | Najnowsza |
|---|---|---|---|
| react | 19.3.0 | 19.3.0 | 19.3.1 |
| react-native | 0.88.2 | 0.88.2 | 0.89.1 |
| typescript | 6.0.3 | 6.0.3 | 7.0.2 |

`react` i `react-native` są przypięte do wersji wymaganych przez Expo SDK 58 (`expo install --check` = aktualne). Nie należy ich aktualizować ręcznie poza `npx expo install --fix` lub aktualizacją SDK.

### 5.4. Konfiguracja aplikacji

- `mobile/src/config/apiConfig.ts`:
  - czyta `EXPO_PUBLIC_API_URL` (wiersz 2);
  - odrzuca adresy inne niż `https:` oraz adresy z danymi logowania, zapytaniem lub ścieżką (wiersze 23–29);
  - timeout wynosi 15 000 ms (wiersz 8). PASS.
- `.env.local` jest ignorowany przez Git (`mobile/.gitignore`); śledzony jest tylko `.env.example`.
- `app.json` zawiera pluginy:
  - `expo-dev-client`;
  - `./plugins/withAndroidNetworkSecurity`;
  - `expo-secure-store` (`configureAndroidBackup: true`);
  - `expo-camera` (`recordAudioAndroid: false`, `barcodeScannerEnabled: true`).

  Wskazane zasoby graficzne istnieją. `blockedPermissions` zawiera wyłącznie `android.permission.RECORD_AUDIO`.
- Brak `eas.json`, czyli profili kompilacji, zmiennych środowiskowych dla produkcji i konfiguracji podpisu (sekcja 6.3).

---

## 6. Android – kompilacja i analiza APK

Katalog `mobile/android/` jest wygenerowany przez prebuild (CNG) i ignorowany przez Git. Manifest (17:17) jest nowszy niż `app.json` (17:14), więc prebuild odpowiada bieżącej konfiguracji.

| ID | Kontrola | Exit | Czas | Wynik | Status |
|---|---|---:|---:|---|---|
| A-01 | Toolchain: Java, Gradle, SDK | 0 | 1,7 s | Java 17.0.12, Gradle 9.4.1, build-tools 37.0.0, compileSdk 37 / targetSdk 36 / minSdk 24 | PASS |
| A-02 | Zgodność prebuild i konfiguracji `app.json` | — | — | manifest nowszy niż `app.json`; pluginy i zasoby obecne | PASS |
| A-03 | `gradlew.bat assembleDebug` | 0 | 380 s | `BUILD SUCCESSFUL in 6m 19s`, `458 actionable tasks: 417 executed, 41 up-to-date` | PASS |
| A-04 | `gradlew.bat assembleRelease` (R8 włączony) | 0 | 366,1 s | `BUILD SUCCESSFUL in 6m 5s`, `577 actionable tasks: 527 executed, 50 up-to-date` | PASS |
| A-05 | Ostrzeżenia kompilacji (AGP, Gradle, Kotlin) | — | — | wycofywane opcje i API, niezgodność z Gradle 10 | INFO |
| A-06 | Blokada `RECORD_AUDIO` | — | — | uprawnienie nieobecne w obu APK | PASS |
| A-07 | Minimalny zestaw uprawnień w release | — | — | `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE` w release | **FAIL** |
| A-08 | Network Security Config (debug / release) | — | — | zgodna z pluginem `withAndroidNetworkSecurity` | PASS |
| A-09 | Podpis APK release | — | — | podpisany kluczem `CN=Android Debug` | **FAIL** |
| A-10 | Adres API w paczce release | — | — | `https://localhost:7163` wbudowany w `index.android.bundle` | **FAIL** |
| A-11 | Kopia zapasowa a SecureStore | — | — | `allowBackup=true` z regułami `secure_store_backup_rules` i `secure_store_data_extraction_rules` | PASS |

Dowody: `artifacts/build/android/01–04-*.log`, `summary.json`, `05-apk-analysis.txt` (aapt2 37.0.0 i apksigner).

### 6.1. Ostrzeżenia kompilacji (A-05 – INFO)

Oba warianty:

```
[ExpoRootProject] The Kotlin Gradle plugin used by this build is 2.2.10, but the version catalog declares 2.2.0. Using the plugin version.
WARNING: The option setting 'android.builtInKotlin=false' is deprecated.
WARNING: The option setting 'android.newDsl=false' is deprecated.
WARNING: API 'applicationVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
WARNING: API 'testVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
WARNING: API 'unitTestVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
WARNING: API 'libraryVariants' is obsolete and has been replaced with 'AndroidComponentsExtension'.
Deprecated Gradle features were used in this build, making it incompatible with Gradle 10.
```

- **Ostrzeżenia Kotlin (`w:`):** debug 51, release 41.
  - Wszystkie oprócz jednego dotyczą `node_modules` (expo-modules-core, expo, expo-dev-launcher, expo-manifests, expo-dev-menu, @expo/dom-webview).
  - Wyjątek to wygenerowany `MainActivity.kt:36`: `'constructor(activity: ReactActivity, mainComponentName: String, fabricEnabled: Boolean): DefaultReactActivityDelegate' is deprecated.`
- **Scalanie manifestu** – komunikaty informacyjne:
  - `meta-data#com.facebook.soloader.enabled … was tagged … to replace other declarations but no other declaration present`;
  - `uses-permission#android.permission.RECORD_AUDIO was tagged … to remove other declarations but no other declaration present`;
  - `provider#expo.modules.filesystem.FileSystemFileProvider@android:authorities … no other declaration present`.
- **Źródło ostrzeżeń:**
  - `gradle.properties` (wiersze 75–76: `android.builtInKotlin=false`, `android.newDsl=false`);
  - szablon Expo i `MainActivity.kt`, generowane przez prebuild.

Sugestia: nie edytować `android/` ręcznie. Ostrzeżenia znikną wraz z aktualizacją Expo SDK lub szablonu prebuild. Przed przejściem na Gradle 10 i AGP 10 trzeba zweryfikować kompilację z `--warning-mode all`.

### 6.2. Uprawnienia (A-06 PASS, A-07 FAIL)

Wynik `aapt2 dump badging`:

| Uprawnienie | Debug | Release |
|---|:---:|:---:|
| CAMERA, INTERNET, VIBRATE, ACCESS_NETWORK_STATE | ✓ | ✓ |
| USE_BIOMETRIC, USE_FINGERPRINT | ✓ | ✓ |
| `pl.warehouse.mobile.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | ✓ | ✓ |
| **SYSTEM_ALERT_WINDOW** | ✓ | **✓** |
| **READ_EXTERNAL_STORAGE** (`maxSdkVersion=32`) | ✓ | **✓** |
| **WRITE_EXTERNAL_STORAGE** (`maxSdkVersion=32`) | ✓ | **✓** |
| CHANGE_WIFI_MULTICAST_STATE, ACCESS_LOCAL_NETWORK | ✓ | — |
| RECORD_AUDIO | — | — |

A-07:
- Aplikacja nie potrzebuje nakładek systemowych ani dostępu do pamięci współdzielonej.
- Uprawnienia te pochodzą z domyślnego szablonu Expo.
- Na urządzeniach z Androidem ≤ 12 aplikacja poprosi o dostęp do pamięci, mimo że go nie potrzebuje.

Sugestia:
1. Dodać `android.permission.SYSTEM_ALERT_WINDOW`, `android.permission.READ_EXTERNAL_STORAGE` i `android.permission.WRITE_EXTERNAL_STORAGE` do `android.blockedPermissions` w `app.json`.
2. Wykonać `npx expo prebuild --clean`.
3. Sprawdzić, czy wariant debug (menu dev-client) nadal działa, i ponowić `aapt2 dump badging`.

### 6.3. Podpis i konfiguracja produkcyjna (A-09, A-10 – FAIL)

`apksigner verify --print-certs` (oba APK):

```
Verified using v2 scheme (APK Signature Scheme v2): true
Number of signers: 1
V2 Signer: certificate DN: CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US
V2 Signer: certificate SHA-256 digest: fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c
```

- **A-09 – podpis.** `mobile/android/app/build.gradle` (plik wygenerowany) ustawia `signingConfig signingConfigs.debug` dla wariantu release (wiersz 115). Nie ma `eas.json` ani innej konfiguracji podpisu produkcyjnego.
- **A-10 – adres API.**
  - Plik `assets/index.android.bundle` (1 602 288 B) w `app-release.apk` zawiera `https://localhost:7163` ×1 (z `mobile/.env.local`) oraz `http://localhost:8081` ×1.
  - NSC wariantu release ufa wyłącznie certyfikatom systemowym (6.4).
  - Zbudowane lokalnie APK release nie połączy się więc z żadnym backendem: `localhost` na telefonie to sam telefon, a lokalne CA nie jest zaufane.
- **APK:**
  - debug: 179 299 635 B (171 MB), `application-debuggable`;
  - release: 89 803 803 B (85,6 MB);
  - oba mają `versionCode=1`, `versionName=0.1.0` i ABI `arm64-v8a armeabi-v7a x86 x86_64`.

Sugestie:
1. Dodać `eas.json` z profilami `development`, `preview` i `production`.
2. Podpisywać wydania poświadczeniami EAS: `npx eas-cli@latest build --profile production --platform android`.
3. Adres API dla każdego profilu ustawiać przez zmienne środowiskowe EAS (`EXPO_PUBLIC_API_URL`), aby wydania nie korzystały z `.env.local`.
4. Rozważyć podział na ABI lub AAB, co zmniejszy rozmiar paczki dla użytkownika.

### 6.4. Network Security Config (A-08 – PASS)

| Wariant | Zasób | Zawartość |
|---|---|---|
| debug | `res/xml/network_security_config.xml` | `base-config cleartextTrafficPermitted=false` + `certificates src="system"`; `domain-config cleartextTrafficPermitted=true` dla `localhost` i `127.0.0.1` (`includeSubdomains=false`); `debug-overrides` → `certificates src="user"` |
| release | `res/8G.xml` (nazwa zaciemniona przez R8 i optymalizację zasobów) | `base-config cleartextTrafficPermitted=false` + `certificates src="system"` |

- Zawartość jest zgodna z `mobile/plugins/withAndroidNetworkSecurity.js`.
- Manifest debug ma dodatkowo `usesCleartextTraffic=true`. Gdy NSC jest obecny, Android używa reguł NSC, więc ruch nieszyfrowany jest dozwolony tylko do `localhost` i `127.0.0.1`.
- Oba manifesty wskazują `networkSecurityConfig`, `fullBackupContent` i `dataExtractionRules` (A-11).

---

## 7. HTTPS i łączność komponentów

Skrypt `qa/scripts/Test-QaConnectivity.ps1 -Role worker`. Wynik `artifacts/connectivity/connectivity-20261217-200616.json` (17.12.2026 20:06:43), nagłówki w `headers-7163-20261217-200616.txt`. Weryfikacja TLS: OpenSSL (`openssl-tls-matrix-20261217-202925.txt`). Diagnostyka w aplikacji: zrzut `artifacts/screenshots/build-01-connection-diagnostics.png`.

| ID | Kontrola | Oczekiwano | Wynik | Status |
|---|---|---|---|---|
| NET-01 | Uzgodnienie TLS `https://localhost:7163` | handshake OK, brak błędów polityki | `Tls13, Aes256 256, policy errors: None` | PASS |
| NET-02 | Certyfikat serwera | SAN `localhost`, ważny > 30 dni, zaufany łańcuch | `CN=localhost` ← `CN=Warehouse Development CA`, RSA 2048, sha256RSA, ważny do 2027-12-15 (363 dni), `ChainValidNoRevocation=true`, `RevocationStatusOnline=RevocationStatusUnknown` | PASS |
| NET-03 | Macierz protokołów TLS | TLS 1.0/1.1 odrzucone, 1.2/1.3 przyjęte | `Tls=accepted`, `Tls11=accepted`, `Tls12=accepted`, `Tls13=accepted` | **FAIL** |
| NET-04 | HTTP 5065 → HTTPS | `307` → `https://localhost:7163/api/auth/me` | `307 -> https://localhost:7163/api/auth/me` | PASS |
| NET-05 | `curl` (Schannel) bez `--ssl-no-revoke` | informacyjnie | `exit 35: … CRYPT_E_NO_REVOCATION_CHECK (0x80092012)` | INFO |
| NET-06 | `GET /openapi/v1.json` | 200 JSON | `200 application/json;charset=utf-8` | PASS |
| NET-07 | `GET /api/auth/me` bez tokenu | 401 + `WWW-Authenticate: Bearer` | `401 WWW-Authenticate: Bearer`; `Server: Kestrel` | PASS |
| NET-08 | Vite `GET http://localhost:5173/` | 200 HTML | `200 text/html` | PASS |
| NET-09 | Proxy Vite `/api/auth/me` bez tokenu | 401 z backendu | `401` | PASS |
| NET-10 | Logowanie i `/api/auth/me` przez proxy (konto worker) | 200 / 200 + rola | `login 200, me 200, email worker@warehouse.test, role(s) WarehouseWorker` | PASS |
| NET-11 | Backend → SQL Server | tylko `WarehouseDb_QA` | `PID 36508: WarehouseDb_QA` | PASS |
| NET-12 | Metro `http://localhost:8081/status` (host) | `packager-status:running` | `packager-status:running` | PASS |
| NET-13 | `adb reverse` | `tcp:7163` i `tcp:8081` | `host-10 tcp:8081 tcp:8081`, `host-10 tcp:7163 tcp:7163` | PASS |
| NET-14 | Metro z emulatora (`localhost:8081` przez reverse) | `packager-status:running` | `packager-status:running` | PASS |
| NET-15 | TCP 7163 z emulatora | rekord TLS (0x15/0x16) | `15 03 01 00 02` (alert TLS na niepoprawne powitanie) | PASS |
| NET-16 | Diagnostyka połączenia w aplikacji mobilnej (emulator) | „Połączono z API” | Metro: `Android Bundled 4045ms index.ts (832 modules)`; ekran: `Połączono z API`, `Serwer: Warehouse.Api \| v1`, `Wersja: 1.0.0`, adres `https://localhost:7163` | PASS |
| NET-17 | Nagłówek HSTS | informacyjnie | `HSTS: absent`; w `Program.cs` jest `app.UseHttpsRedirection()` (wiersz 219), brak `UseHsts`/`AddHsts` | INFO |

### 7.1. TLS 1.0 i 1.1 akceptowane (NET-03 – FAIL)

Wynik potwierdzony niezależnym narzędziem:

```
# OpenSSL 3.2.1 30 Jan 2024 (Library: OpenSSL 3.2.1 30 Jan 2024)
-tls1    ACCEPTED  Protocol version: TLSv1; Ciphersuite: ECDHE-RSA-AES256-SHA
-tls1_1  ACCEPTED  Protocol version: TLSv1.1; Ciphersuite: ECDHE-RSA-AES256-SHA
-tls1_2  ACCEPTED  Protocol version: TLSv1.2; Ciphersuite: ECDHE-RSA-AES256-GCM-SHA384
-tls1_3  ACCEPTED  Protocol version: TLSv1.3; Ciphersuite: TLS_AES_256_GCM_SHA384
```

Przyczyna:
- Kestrel nie ma jawnie ustawionych protokołów. W `backend/` nie występują `ConfigureHttpsDefaults`, `SslProtocols` ani `ConfigureKestrel`.
- Kestrel korzysta więc z ustawień Schannel systemu operacyjnego.
- Na tej stacji nie ma kluczy rejestru wyłączających TLS 1.0/1.1 po stronie serwera.

Sugestia:
- W `Program.cs` ustawić `builder.WebHost.ConfigureKestrel(k => k.ConfigureHttpsDefaults(o => o.SslProtocols = SslProtocols.Tls12 | SslProtocols.Tls13));`.
- Albo wymusić te protokoły na serwerze docelowym lub reverse proxy.
- Poza środowiskiem `Development` dodać `app.UseHsts()` (NET-17).

### 7.2. Uwagi do certyfikatu (NET-02, NET-05 – informacyjnie)

- Certyfikat deweloperski CA nie ma punktów CRL/AIA, dlatego sprawdzenie odwołania online zwraca `RevocationStatusUnknown`, a `curl.exe` wymaga `--ssl-no-revoke`. Jest to oczekiwane dla lokalnego CA.
- Certyfikat i hasło Kestrel są przechowywane w user-secrets (`Kestrel:Certificates:Default:Path` i `…:Password`; wartości nie są cytowane). `appsettings.json` zawiera tylko `Logging` i `AllowedHosts`.

---

## 8. Wykryte problemy i rekomendacje

| # | ID | Problem | Ważność | Sugerowane rozwiązanie |
|---|---|---|---|---|
| 1 | B-07 | Podatne pakiety NuGet: `Microsoft.Bcl.Cryptography` 10.0.2 (High), `Microsoft.AspNetCore.Identity.EntityFrameworkCore` 10.0.14 (Moderate), `Microsoft.Extensions.Identity.Core` 10.0.14 (Moderate + High) | Wysoka | Pakiety Microsoft → 10.0.16; jawne przypięcie `Microsoft.Bcl.Cryptography` 10.0.16; ponowić skan |
| 2 | B-08 | Runtime .NET 10.0.14 objęty tymi samymi biuletynami | Wysoka | Zainstalować runtime/SDK z 10.0.16+, także na serwerach |
| 3 | A-09 | APK release podpisany kluczem debug, brak `eas.json` | Wysoka (blokuje dystrybucję) | Profile EAS i poświadczenia EAS do podpisu |
| 4 | A-10 | Paczka release ma wbudowany `https://localhost:7163` | Wysoka (blokuje dystrybucję) | `EXPO_PUBLIC_API_URL` dla każdego profilu przez zmienne środowiskowe EAS |
| 5 | NET-03 | Kestrel akceptuje TLS 1.0 i 1.1 | Średnia | `SslProtocols = Tls12 \| Tls13` w `ConfigureHttpsDefaults` lub polityka serwera; HSTS poza Development |
| 6 | M-07 | Brak odtwarzalnego ESLint w mobile (niezadeklarowane pakiety w `node_modules`) | Średnia | `npx expo lint` przez programistę i commit konfiguracji |
| 7 | M-08 | 5 × `react-hooks/set-state-in-effect` | Niska / średnia | Refaktoryzacja efektów (sekcja 5.2) |
| 8 | A-07 | Zbędne uprawnienia w release (`SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE`) | Niska | `android.blockedPermissions` w `app.json`, prebuild, weryfikacja |
| 9 | B-06 | Pokrycie linii 52,3% (Api 27,8%); 16 kontrolerów i 9 serwisów z 0% | Obserwacja | Testy integracyjne ścieżek pozytywnych kontrolerów; testy serwisów katalogowych (magazyny, strefy, lokalizacje, partie, JM, kategorie) i `UserSecurityAuditService`; ewentualnie próg pokrycia w CI |
| 10 | B-09 | xunit 2.9.3 oznaczony jako Legacy | Obserwacja | Zaplanować migrację do xunit.v3 |
| 11 | W-02 | Paczka JS web 658 kB (> 500 kB) | Obserwacja | Dzielenie kodu według tras |
| 12 | A-05 | Ostrzeżenia AGP i Gradle 10, niezgodność wersji Kotlin 2.2.10 / 2.2.0 | Obserwacja | Rozwiązać przez aktualizację Expo SDK lub szablonu; nie edytować `android/` ręcznie |
| 13 | — | Wszystkie konta testowe mają to samo hasło, przekazane w rozmowie | Obserwacja bezpieczeństwa | Po zakończeniu QA zmienić hasła (osobne dla każdego konta) i odświeżyć magazyn DPAPI (`Set-QaCredential.ps1 -Verify`) |

Zgodnie z zasadami etapu QA nie aktualizował pakietów ani nie poprawiał kodu.

---

## 9. Wpływ na środowisko QA i zgodność z zasadami

- **Kod produkcyjny bez zmian:** `git diff --stat -- . ':(exclude)qa'` zwraca pusty wynik, a poza `qa/` nie ma nieśledzonych plików.
- **Nowe pliki w `qa/`:**
  - `scripts/Invoke-QaBuildChecks.ps1`
  - `scripts/Test-QaConnectivity.ps1`
  - `tools/eslint-mobile/package.json`, `tools/eslint-mobile/eslint.config.js` (`node_modules/` jest ignorowany przez Git)
  - ten raport; w `00-environment.md` zaktualizowano statusy ENV-13 i ENV-14, PID-y usług oraz ryzyka R1, R7 i R10.
- **Artefakty wygenerowane poza `qa/`**, w katalogach ignorowanych przez Git:
  - `web/node_modules`, `mobile/node_modules` (odtworzone przez `npm ci`);
  - `backend/**/bin|obj` (Release);
  - `mobile/android/app/build` (APK debug i release).
- **Usługi:**
  - Vite i Metro zatrzymano na czas `npm ci`, a potem uruchomiono ponownie: web PID 32084, Metro PID 76604.
  - Backend QA (PID 36508, `WarehouseDb_QA`) działał bez przerwy.
  - Aplikację na emulatorze uruchomiono ponownie, aby połączyła się z nową instancją Metro.
- **Dane:**
  - Zapisy, czyli zdarzenia logowania z NET-10 i weryfikacji kont, trafiły wyłącznie do `WarehouseDb_QA`.
  - `dotnet ef migrations list` tylko odczytuje `__EFMigrationsHistory`.
  - Testy jednostkowe i integracyjne używają LocalDB.
- **Sekrety:**
  - Raport i artefakty nie zawierają haseł, tokenów ani wartości user-secrets.
  - Odpowiedzi API przechodzą przez `Protect-QaText`.
  - Hasła kont są przechowywane wyłącznie w magazynie DPAPI poza repozytorium.

---

## 10. Dowody

| Plik (względem `qa/`) | Zawartość |
|---|---|
| `artifacts/build/backend/01…19-*.log`, `summary.json` | wyniki poleceń backendu (polecenie, start, exit, czas) |
| `artifacts/build/backend/TestResults/tests-release.trx` | wyniki 275 testów |
| `artifacts/build/backend/coverage/08ff1ce7-…/coverage.cobertura.xml` | surowe pokrycie Coverlet |
| `artifacts/build/backend/coverage-report/index.html`, `Summary.txt` | raport pokrycia (pełny) |
| `artifacts/build/backend/coverage-report-no-migrations/Summary.txt` | raport pokrycia bez migracji EF (krok 19; krok 16 miał błędny filtr i został zastąpiony) |
| `artifacts/build/backend/migrations-idempotent.sql` | skrypt migracji idempotentny |
| `artifacts/build/web/01…08-*.log`, `summary.json` | wyniki poleceń web |
| `artifacts/build/mobile/01…15-*.log`, `summary.json` | wyniki poleceń mobile |
| `artifacts/build/mobile/pre-ci-node_modules.json` | stan `node_modules` przed `npm ci` (niezadeklarowany ESLint 9.39.5) |
| `artifacts/build/mobile/16-eslint-qa-install.log`, `17-eslint-qa.log`, `17-eslint-qa.json` | izolowany ESLint QA |
| `artifacts/build/mobile/export-android/` | eksport paczki JS Android (`.hbc`) |
| `artifacts/build/android/01…04-*.log`, `summary.json` | toolchain, `assembleDebug`, `assembleRelease` |
| `artifacts/build/android/05-apk-analysis.txt` | uprawnienia, atrybuty manifestu, podpis, NSC, adresy URL w paczce |
| `artifacts/connectivity/connectivity-20261217-200616.json`, `headers-7163-20261217-200616.txt` | kontrole NET-01 – NET-15 |
| `artifacts/connectivity/openssl-tls-matrix-20261217-202925.txt` | weryfikacja protokołów TLS przez OpenSSL |
| `artifacts/screenshots/build-01-connection-diagnostics.png` | diagnostyka połączenia w aplikacji mobilnej (NET-16) |
| `artifacts/api/credential-check-20261217-195053.json` | weryfikacja logowania kont admin, manager, worker |
