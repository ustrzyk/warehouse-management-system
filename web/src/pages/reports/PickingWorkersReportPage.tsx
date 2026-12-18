import ReportNavigation from './ReportNavigation'
import { useScreenView } from '../shared/useScreenView'
import { formatDate as dateLabel, parseUtc } from '../shared/utcDate'
import { useEffect, useState, type FormEvent } from 'react'
import { getUserFacingErrorMessage,
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type PagedResult,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import {
  downloadTabularCsv,
  downloadTabularXlsx,
  printTabularReport,
  type TabularReport,
  type ReportCell,
} from './tabularReportExport'

import './StockReportPage.css'
import './DocumentReportsPage.css'
import './PickingWorkersReportPage.css'
import '../receipts/GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku kompletacji zamówień.
type Props = {
  token: string
  onUnauthorized: () => void
}

// Opisuję dane dotyczące kompletacji zamówień.
type WorkerRow = {
  userId: string
  userName: string | null
  fullName: string | null
  operationCount: number
  orderCount: number
  productCount: number
  firstPickedAtUtc: string
  lastPickedAtUtc: string
}

// Opisuję filtry dostępne w tym raporcie.
type Filters = {
  warehouseId: string
  userId: string
  dateFrom: string
  dateTo: string
}

// Przechowuję dane raportu używane przy eksporcie.
type Snapshot = {
  rows: WorkerRow[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 5
const CHART_SIZE = 10

const emptyFilters: Filters = {
  warehouseId: '',
  userId: '',
  dateFrom: '',
  dateTo: '',
}

const columns = [
  'Pracownik',
  'Login',
  'ID użytkownika',
  'Operacje kompletacji',
  'Obsłużone zamówienia',
  'Różne produkty',
  'Pierwsze pobranie',
  'Ostatnie pobranie',
]

// Obsługuję proces kompletacji zamówień.
function workerName(row: WorkerRow): string {
  return row.fullName?.trim() ||
    row.userName?.trim() ||
    `Nieznane konto (${row.userId})`
}

// Sprawdzam wymagane warunki w procesie kompletacji zamówień.
function isValidRow(row: WorkerRow): boolean {
  return !!row &&
    typeof row.userId === 'string' &&
    row.userId.length > 0 &&
    (row.userName === null ||
      typeof row.userName === 'string') &&
    (row.fullName === null ||
      typeof row.fullName === 'string') &&
    Number.isSafeInteger(row.operationCount) &&
    row.operationCount > 0 &&
    Number.isSafeInteger(row.orderCount) &&
    row.orderCount > 0 &&
    row.orderCount <= row.operationCount &&
    Number.isSafeInteger(row.productCount) &&
    row.productCount > 0 &&
    row.productCount <= row.operationCount &&
    typeof row.firstPickedAtUtc === 'string' &&
    typeof row.lastPickedAtUtc === 'string' &&
    Number.isFinite(parseUtc(row.firstPickedAtUtc)) &&
    Number.isFinite(parseUtc(row.lastPickedAtUtc)) &&
    parseUtc(row.firstPickedAtUtc) <=
      parseUtc(row.lastPickedAtUtc)
}

// Obsługuję proces kompletacji zamówień.
function rowCells(row: WorkerRow): ReportCell[] {
  return [
    workerName(row),
    row.userName,
    row.userId,
    row.operationCount,
    row.orderCount,
    row.productCount,
    dateLabel(row.firstPickedAtUtc),
    dateLabel(row.lastPickedAtUtc),
  ]
}

// Przygotowuję dane do procesu kompletacji zamówień.
function buildParams(
  filters: Filters,
  page: number,
): URLSearchParams {
  const params = new URLSearchParams({
    Page: String(page),
    PageSize: String(PAGE_SIZE),
  })

  if (filters.warehouseId) {
    params.set(
      'WarehouseId',
      filters.warehouseId,
    )
  }

  if (filters.userId) {
    params.set('UserId', filters.userId)
  }

  if (filters.dateFrom) {
    const from = new Date(
      `${filters.dateFrom}T00:00:00`,
    )

    params.set(
      'FromUtc',
      from.toISOString(),
    )
  }

  if (filters.dateTo) {
    const before = new Date(
      `${filters.dateTo}T00:00:00`,
    )

    before.setDate(before.getDate() + 1)

    params.set(
      'ToUtc',
      before.toISOString(),
    )
  }

  return params
}

// Pobieram dane dotyczące kompletacji zamówień.
async function loadWorkers(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<WorkerRow[]> {
  const rows: WorkerRow[] = []

  let expectedCount: number | null = null

  for (let page = 1; ; page += 1) {
    if (signal.aborted) {
      throw new DOMException(
        'Aborted',
        'AbortError',
      )
    }

    const params = buildParams(
      filters,
      page,
    )

    const response = await fetch(
      `/api/reports/picking-workers?${params}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal,
      },
    )

    if (response.status === 401) {
      throw new SessionExpiredError()
    }

    if (!response.ok) {
      throw new Error(
        await readApiError(
          response,
          'Błąd pobierania raportu pracowników.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<WorkerRow>

    if (
      !result ||
      !Array.isArray(result.items) ||
      !Number.isSafeInteger(result.totalCount) ||
      result.totalCount < 0 ||
      result.items.length > PAGE_SIZE ||
      result.page !== page ||
      result.pageSize !== PAGE_SIZE ||
      !result.items.every(isValidRow)
    ) {
      throw new Error(
        'Serwer zwrócił nieprawidłowe dane raportu.',
      )
    }

    if (result.totalCount > MAX_ROWS) {
      throw new Error(
        `Przekroczono limit ${MAX_ROWS} pracowników. ` +
        'Zawęź zakres raportu.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (expectedCount !== result.totalCount) {
      throw new Error(
        'Dane zmieniły się podczas pobierania. ' +
        'Odśwież raport.',
      )
    }

    rows.push(...result.items)

    if (rows.length >= expectedCount) {
      break
    }

    if (result.items.length === 0) {
      throw new Error(
        'Niekompletna odpowiedź serwera.',
      )
    }
  }

  if (
    rows.length !== expectedCount ||
    new Set(rows.map(row => row.userId)).size !==
      rows.length
  ) {
    throw new Error(
      'Niespójne strony raportu. Odśwież dane.',
    )
  }

  return rows.sort(
    (a, b) =>
      b.operationCount - a.operationCount ||
      a.userId.localeCompare(b.userId),
  )
}

// Przygotowuję raport.
function buildReport(
  snapshot: Snapshot,
  warehouses: Warehouse[],
): TabularReport {
  const filters = snapshot.filters

  const warehouse = warehouses.find(
    item =>
      String(item.id) === filters.warehouseId,
  )

  const warehouseLabel = filters.warehouseId
    ? warehouse
      ? `${warehouse.code} — ${warehouse.name}`
      : `ID ${filters.warehouseId}`
    : 'Wszystkie magazyny'

  return {
    title: 'Pobrania według pracowników',
    filenamePrefix: 'raport_aktywnosci_komisjonerow',
    generatedAt: snapshot.generatedAt,
    subtitle: [
      `Magazyn: ${warehouseLabel}`,
      `Pracownik ID: ${filters.userId || 'Wszyscy'}`,
      `Data od: ${filters.dateFrom || 'Bez ograniczeń'}`,
      `Data do: ${filters.dateTo || 'Bez ograniczeń'}`,
      `Strefa czasowa: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
      'Raport obejmuje operacje z przypisanym wykonawcą.',
    ],
    columns,
    rows: snapshot.rows.map(rowCells),
  }
}

// Obsługuję widok kompletacji zamówień.
export default function PickingWorkersReportPage({
  token,
  onUnauthorized,
}: Props) {
  const [view, setView] = useScreenView('filters')
  const [warehouses, setWarehouses] =
    useState<Warehouse[]>([])

  const [form, setForm] =
    useState<Filters>({ ...emptyFilters })

  const [filters, setFilters] =
    useState<Filters>({ ...emptyFilters })

  const [snapshot, setSnapshot] =
    useState<Snapshot | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [filterError, setFilterError] =
    useState<string | null>(null)

  const [warehouseError, setWarehouseError] =
    useState<string | null>(null)

  const [exportError, setExportError] =
    useState<string | null>(null)

  const [reload, setReload] = useState(0)
  const [previewPage, setPreviewPage] = useState(1)

  // Pobieram dane kompletacji zamówień i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setWarehouseError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setWarehouses(result)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setWarehouseError(
          getUserFacingErrorMessage(err, 'Błąd pobierania magazynów.'),
        )
      }
    }

    void loadWarehouses()

    return () => controller.abort()
  }, [token, onUnauthorized])

  // Pobieram dane kompletacji zamówień i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram raport.
    async function loadReport() {
      setLoading(true)
      setSnapshot(null)
      setError(null)
      setExportError(null)
      setPreviewPage(1)

      try {
        const rows = await loadWorkers(
          token,
          filters,
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setSnapshot({
            rows,
            filters,
            generatedAt: new Date().toISOString(),
          })
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania raportu.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadReport()

    return () => controller.abort()
  }, [token, filters, reload, onUnauthorized])

  const rows = snapshot?.rows ?? []

  const operationCount = rows.reduce(
    (sum, row) => sum + row.operationCount,
    0,
  )

  const average = rows.length > 0
    ? operationCount / rows.length
    : null

  const chartRows = rows.slice(
    0,
    CHART_SIZE,
  )

  const chartMaximum = Math.max(
    1,
    ...chartRows.map(row => row.operationCount),
  )

  const pages = Math.max(
    1,
    Math.ceil(rows.length / PREVIEW_SIZE),
  )

  const visible = rows.slice(
    (previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE,
  )

  // Obsługuję proces kompletacji zamówień.
  function applyFilters(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (
      form.dateFrom &&
      form.dateTo &&
      form.dateFrom > form.dateTo
    ) {
      setFilterError(
        'Data początkowa nie może być późniejsza ' +
        'niż data końcowa.',
      )
      return
    }

    setFilterError(null)
    setLoading(true)
    setSnapshot(null)

    setView('results')
    setFilters({
      ...form,
      userId: form.userId.trim(),
    })
  }

  // Obsługuję proces kompletacji zamówień.
  function clearFilters() {
    setFilterError(null)
    setLoading(true)
    setSnapshot(null)
    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
  }

  // Odświeżam dane dotyczące kompletacji zamówień.
  function refresh() {
    setLoading(true)
    setSnapshot(null)
    setReload(current => current + 1)
  }

  // Pobieram dane dotyczące kompletacji zamówień.
  function selectWorker(userId: string) {
    const next = {
      ...filters,
      userId,
    }

    setFilterError(null)
    setLoading(true)
    setSnapshot(null)
    setForm(next)
    setFilters({ ...next })
  }

  // Eksportuję dane dotyczące kompletacji zamówień.
  function exportFile(
    format: 'xlsx' | 'csv' | 'pdf',
  ) {
    if (!snapshot || loading || error) return

    setExportError(null)

    try {
      const report = buildReport(
        snapshot,
        warehouses,
      )

      if (format === 'xlsx') {
        downloadTabularXlsx(report)
      } else if (format === 'csv') {
        downloadTabularCsv(report)
      } else {
        printTabularReport(report)
      }
    } catch (err) {
      setExportError(
        getUserFacingErrorMessage(err, 'Błąd eksportu raportu.'),
      )
    }
  }

  return (
    <div className="wms-report-page wms-document-report">
      <section className="panel">

        <div className="panel-heading">
          <div>
            <h2>Pobrania według pracowników</h2>
          </div>

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>

        <ReportNavigation active={view} chart />

        {view === 'filters' && <>
        <p className="wms-report-info">
          Raport pomija pobrania bez przypisanego pracownika.
        </p>

        {warehouseError && (
          <div className="error-message" role="alert">
            {warehouseError}
          </div>
        )}

        <form
          className="wms-document-report-filters"
          onSubmit={applyFilters}
        >
          <div className="field">
            <label htmlFor="workers-report-warehouse">
              Magazyn
            </label>

            <select
              id="workers-report-warehouse"
              value={form.warehouseId}
              onChange={event => setForm(current => ({
                ...current,
                warehouseId: event.target.value,
              }))}
            >
              <option value="">
                Wszystkie magazyny
              </option>

              {warehouses.map(warehouse => (
                <option
                  key={warehouse.id}
                  value={warehouse.id}
                >
                  {warehouse.code} — {warehouse.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="workers-report-user">
              ID pracownika
            </label>

            <input
              id="workers-report-user"
              maxLength={450}
              value={form.userId}
              placeholder="Wszyscy pracownicy"
              onChange={event => setForm(current => ({
                ...current,
                userId: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="workers-report-from">
              Data od
            </label>

            <input
              id="workers-report-from"
              type="date"
              value={form.dateFrom}
              onChange={event => setForm(current => ({
                ...current,
                dateFrom: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="workers-report-to">
              Data do
            </label>

            <input
              id="workers-report-to"
              type="date"
              value={form.dateTo}
              onChange={event => setForm(current => ({
                ...current,
                dateTo: event.target.value,
              }))}
            />
          </div>

          <div className="wms-document-report-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={loading}
            >
              Generuj raport
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={loading}
              onClick={clearFilters}
            >
              Wyczyść
            </button>
          </div>
        </form>
        </>}

        {filterError && (
          <div className="error-message" role="alert">
            {filterError}
          </div>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {exportError && (
          <div className="error-message" role="alert">
            {exportError}
          </div>
        )}

        {view === 'chart' && !loading && !error && chartRows.length === 0 && (
          <p className="wms-report-empty">Brak danych dla wybranych filtrów.</p>
        )}
        {view === 'chart' && !loading && !error && chartRows.length > 0 && (
          <section className="wms-workers-chart">
            <h3>Liczba pobrań</h3>
            {rows.length > CHART_SIZE && (
              <p className="wms-report-muted">
                Na wykresie widać {CHART_SIZE} pracowników z największą liczbą pobrań.
              </p>
            )}

            {chartRows.map(row => (
              <div
                key={row.userId}
                className="wms-workers-chart-row"
              >
                <div className="wms-workers-chart-label">
                  <span>{workerName(row)}</span>

                  <strong>
                    {row.operationCount}
                  </strong>
                </div>

                <div
                  className="wms-workers-chart-track"
                  aria-hidden="true"
                >
                  <div
                    className="wms-workers-chart-bar"
                    style={{
                      width: `${
                        row.operationCount /
                        chartMaximum * 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </section>
        )}
        {view === 'results' && <>
        <div
          className="wms-report-summary"
          aria-live="polite"
        >
          <div>
            <span>Pracownicy</span>
            <strong>
              {loading ? '…' : snapshot ? rows.length : '—'}
            </strong>
          </div>

          <div>
            <span>Pobrania</span>
            <strong>
              {loading ? '…' : snapshot ? operationCount : '—'}
            </strong>
          </div>

          <div>
            <span>Średnia liczba pobrań na pracownika</span>
            <strong>
              {loading ? '…' : average === null
                ? '—'
                : average.toLocaleString('pl-PL', {
                    maximumFractionDigits: 1,
                  })}
            </strong>
          </div>
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport całego raportu</strong>
          </div>

          <div className="wms-report-export-buttons">
            <button
              type="button"
              className="button-secondary"
              disabled={!snapshot || loading || !!error}
              onClick={() => exportFile('xlsx')}
            >
              Excel (.xlsx)
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={!snapshot || loading || !!error}
              onClick={() => exportFile('csv')}
            >
              CSV
            </button>

            <button
              type="button"
              className="button-primary"
              disabled={!snapshot || loading || !!error}
              onClick={() => exportFile('pdf')}
            >
              Drukuj / PDF
            </button>
          </div>
        </div>

        {loading && (
          <p className="wms-report-muted">
            Pobieranie statystyk pracowników...
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="wms-report-empty">
            Brak zarejestrowanych operacji pracowników
            dla wybranych filtrów.
          </div>
        )}

        {!loading && !error && rows.length > 0 && (
          <>

            <div className="table-scroll">
              <table className="data-table wms-report-table">
                <thead>
                  <tr>
                    {columns.map(column => (
                      <th key={column}>{column}</th>
                    ))}

                    <th>Akcje</th>
                  </tr>
                </thead>

                <tbody>
                  {visible.map(row => (
                    <tr key={row.userId}>
                      {rowCells(row).map((value, index) => (
                        <td key={index}>
                          {value ?? '—'}
                        </td>
                      ))}

                      <td>
                        <button
                          type="button"
                          className="button-secondary receipt-small-button"
                          disabled={loading}
                          onClick={() =>
                            selectWorker(row.userId)
                          }
                        >
                          Filtruj
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pages > 1 && (
              <div className="pagination">
                <span>
                  Strona {previewPage} z {pages}
                </span>

                <div className="pagination-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={previewPage <= 1}
                    onClick={() =>
                      setPreviewPage(value => value - 1)
                    }
                  >
                    Poprzednia
                  </button>

                  <button
                    type="button"
                    className="button-secondary"
                    disabled={previewPage >= pages}
                    onClick={() =>
                      setPreviewPage(value => value + 1)
                    }
                  >
                    Następna
                  </button>
                </div>
              </div>
            )}
          </>
        )}

      </>}
      </section>
    </div>
  )
}
