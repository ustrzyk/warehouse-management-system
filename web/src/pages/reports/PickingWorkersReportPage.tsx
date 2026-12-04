import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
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

type Props = {
  token: string
  onUnauthorized: () => void
}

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

type Filters = {
  warehouseId: string
  userId: string
  dateFrom: string
  dateTo: string
}

type Snapshot = {
  rows: WorkerRow[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25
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

function parseUtc(value: string): number {
  const hasOffset =
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)

  return Date.parse(
    hasOffset ? value : `${value}Z`,
  )
}

function dateLabel(value: string): string {
  const timestamp = parseUtc(value)

  return Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString('pl-PL')
    : '—'
}

function workerName(row: WorkerRow): string {
  return row.fullName?.trim() ||
    row.userName?.trim() ||
    `Nieznane konto (${row.userId})`
}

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
        'API zwróciło nieprawidłowe dane raportu.',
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
        'Niekompletna odpowiedź API.',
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
    title: 'Raport aktywności komisjonerów',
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

export default function PickingWorkersReportPage({
  token,
  onUnauthorized,
}: Props) {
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

  useEffect(() => {
    const controller = new AbortController()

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
          err instanceof Error
            ? err.message
            : 'Błąd pobierania magazynów.',
        )
      }
    }

    void loadWarehouses()

    return () => controller.abort()
  }, [token, onUnauthorized])

  useEffect(() => {
    const controller = new AbortController()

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
          err instanceof Error
            ? err.message
            : 'Błąd pobierania raportu.',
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

    setFilters({
      ...form,
      userId: form.userId.trim(),
    })
  }

  function clearFilters() {
    setFilterError(null)
    setLoading(true)
    setSnapshot(null)
    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
  }

  function refresh() {
    setLoading(true)
    setSnapshot(null)
    setReload(current => current + 1)
  }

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
        err instanceof Error
          ? err.message
          : 'Błąd eksportu raportu.',
      )
    }
  }

  return (
    <div className="wms-report-page wms-document-report">
      <section className="panel">

        <div className="panel-heading">
          <div>
            <h2>Raport aktywności komisjonerów</h2>
            <p>
              Analiza operacji kompletacji
              według użytkowników.
            </p>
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

        <div className="wms-document-report-links">
          <Link
            className="button-secondary"
            to="/reports/picking"
          >
            Raport kompletacji
          </Link>

          <Link
            className="button-secondary"
            to="/reports/picking-operations"
          >
            Operacje kompletacji
          </Link>
        </div>

        <p className="wms-report-info">
          Raport obejmuje użytkowników posiadających
          zarejestrowane operacje kompletacji.
          Starsze operacje bez przypisanego wykonawcy
          nie są uwzględniane.
          Liczba pobrań nie jest równoznaczna
          z rzeczywistym czasem pracy ani oceną
          wydajności pracownika.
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

        <div
          className="wms-report-summary"
          aria-live="polite"
        >
          <div>
            <span>Pracownicy z operacjami</span>
            <strong>
              {loading ? '…' : snapshot ? rows.length : '—'}
            </strong>
          </div>

          <div>
            <span>Operacje kompletacji</span>
            <strong>
              {loading ? '…' : snapshot ? operationCount : '—'}
            </strong>
          </div>

          <div>
            <span>Średnia operacji na pracownika</span>
            <strong>
              {loading ? '…' : average === null
                ? '—'
                : average.toLocaleString('pl-PL', {
                    maximumFractionDigits: 1,
                  })}
            </strong>
          </div>
        </div>

        {!loading && !error && chartRows.length > 0 && (
          <section className="wms-workers-chart">
            <h3>Liczba operacji według pracownika</h3>

            <p className="wms-report-muted">
              Maksymalnie {CHART_SIZE} użytkowników
              z największą liczbą operacji.
            </p>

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

        <div className="wms-report-export">
          <div>
            <strong>Eksport i wydruk</strong>
            <small>
              Eksport obejmuje wszystkie
              znalezione wiersze raportu.
            </small>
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
            <p className="wms-report-muted">
              Liczba użytkowników: {rows.length}.
              Strona {previewPage} z {pages}.
            </p>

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

      </section>
    </div>
  )
}
