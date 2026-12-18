import ReportNavigation from './ReportNavigation'
import { useScreenView } from '../shared/useScreenView'
import { formatDate as dateLabel, parseUtc } from '../shared/utcDate'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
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
import '../receipts/GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku obsługi palet.
type Props = {
  token: string
  onUnauthorized: () => void
}

// Opisuję dane dotyczące obsługi palet.
type MovementRow = {
  id: number
  logisticUnitId: number
  logisticUnitCode: string
  warehouseId: number
  warehouseCode: string
  fromStorageLocationId: number
  fromZoneCode: string
  fromLocationCode: string
  toStorageLocationId: number
  toZoneCode: string
  toLocationCode: string
  movedAtUtc: string
  note: string | null
}

// Opisuję filtry dostępne w tym raporcie.
type Filters = {
  warehouseId: string
  logisticUnitId: string
  search: string
  dateFrom: string
  dateTo: string
}

// Przechowuję dane raportu używane przy eksporcie.
type Snapshot = {
  rows: MovementRow[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 5

const emptyFilters: Filters = {
  warehouseId: '',
  logisticUnitId: '',
  search: '',
  dateFrom: '',
  dateTo: '',
}

const columns = [
  'ID ruchu',
  'Numer LE',
  'Magazyn',
  'Strefa źródłowa',
  'Lokalizacja źródłowa',
  'Strefa docelowa',
  'Lokalizacja docelowa',
  'Data ruchu',
  'Uwagi',
]

// Sprawdzam wymagane warunki w procesie obsługi palet.
function isPositiveId(value: number): boolean {
  return Number.isSafeInteger(value) &&
    value > 0
}

// Sprawdzam wymagane warunki w procesie obsługi palet.
function isValidRow(row: MovementRow): boolean {
  return !!row &&
    isPositiveId(row.id) &&
    isPositiveId(row.logisticUnitId) &&
    isPositiveId(row.warehouseId) &&
    isPositiveId(row.fromStorageLocationId) &&
    isPositiveId(row.toStorageLocationId) &&
    typeof row.logisticUnitCode === 'string' &&
    typeof row.warehouseCode === 'string' &&
    typeof row.fromZoneCode === 'string' &&
    typeof row.fromLocationCode === 'string' &&
    typeof row.toZoneCode === 'string' &&
    typeof row.toLocationCode === 'string' &&
    typeof row.movedAtUtc === 'string' &&
    Number.isFinite(parseUtc(row.movedAtUtc)) &&
    (row.note === null ||
      typeof row.note === 'string')
}

// Obsługuję proces obsługi palet.
function rowCells(row: MovementRow): ReportCell[] {
  return [
    row.id,
    row.logisticUnitCode,
    row.warehouseCode,
    row.fromZoneCode,
    row.fromLocationCode,
    row.toZoneCode,
    row.toLocationCode,
    dateLabel(row.movedAtUtc),
    row.note,
  ]
}

// Przygotowuję dane do procesu obsługi palet.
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

  if (filters.logisticUnitId) {
    params.set(
      'LogisticUnitId',
      filters.logisticUnitId,
    )
  }

  if (filters.search) {
    params.set('Search', filters.search)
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

// Pobieram dane dotyczące obsługi palet.
async function loadMovements(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<MovementRow[]> {
  const rows: MovementRow[] = []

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
      `/api/reports/logistic-unit-movements?${params}`,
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
          'Błąd pobierania historii ruchów.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<MovementRow>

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
        `Raport przekracza limit ${MAX_ROWS} ruchów. ` +
        'Zawęź zakres dat lub wybierz magazyn albo paletę.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (result.totalCount !== expectedCount) {
      throw new Error(
        'Historia ruchów zmieniła się podczas ' +
        'pobierania. Odśwież raport.',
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
    new Set(rows.map(row => row.id)).size !==
      rows.length
  ) {
    throw new Error(
      'Niespójne strony raportu. Odśwież dane.',
    )
  }

  return rows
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
    title: 'Historia ruchów magazynowych',
    filenamePrefix: 'raport_ruchow_magazynowych',
    generatedAt: snapshot.generatedAt,
    subtitle: [
      `Magazyn: ${warehouseLabel}`,
      `Paleta ID: ${filters.logisticUnitId || 'Wszystkie'}`,
      `Szukaj: ${filters.search || 'Brak'}`,
      `Data od: ${filters.dateFrom || 'Bez ograniczeń'}`,
      `Data do: ${filters.dateTo || 'Bez ograniczeń'}`,
      `Strefa czasowa: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
      'Raport obejmuje przemieszczenia palet między lokalizacjami.',
    ],
    columns,
    rows: snapshot.rows.map(rowCells),
  }
}

// Obsługuję paletę.
export default function LogisticUnitMovementsReportPage({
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

  // Pobieram dane obsługi palet i przerywam żądanie po opuszczeniu widoku.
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

  // Pobieram dane obsługi palet i przerywam żądanie po opuszczeniu widoku.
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
        const rows = await loadMovements(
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

  const palletCount = new Set(
    rows.map(row => row.logisticUnitId),
  ).size

  const warehouseCount = new Set(
    rows.map(row => row.warehouseId),
  ).size

  const locationCount = new Set(
    rows.flatMap(row => [
      row.fromStorageLocationId,
      row.toStorageLocationId,
    ]),
  ).size

  const pages = Math.max(
    1,
    Math.ceil(rows.length / PREVIEW_SIZE),
  )

  const visible = rows.slice(
    (previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE,
  )

  // Obsługuję proces obsługi palet.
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

    if (
      form.logisticUnitId &&
      (
        !/^\d+$/.test(form.logisticUnitId) ||
        !isPositiveId(Number(form.logisticUnitId)) ||
        Number(form.logisticUnitId) > 2147483647
      )
    ) {
      setFilterError(
        'Nieprawidłowy identyfikator palety.',
      )
      return
    }

    setFilterError(null)
    setLoading(true)
    setSnapshot(null)

    setView('results')
    setFilters({
      ...form,
      search: form.search.trim(),
    })
  }

  // Obsługuję proces obsługi palet.
  function clearFilters() {
    setFilterError(null)
    setLoading(true)
    setSnapshot(null)
    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
  }

  // Odświeżam dane dotyczące obsługi palet.
  function refresh() {
    setLoading(true)
    setSnapshot(null)
    setReload(current => current + 1)
  }

  // Pobieram dane dotyczące obsługi palet.
  function selectPallet(logisticUnitId: number) {
    const next = {
      ...filters,
      logisticUnitId: String(logisticUnitId),
      search: '',
    }

    setFilterError(null)
    setLoading(true)
    setSnapshot(null)
    setForm(next)
    setFilters({ ...next })
  }

  // Eksportuję dane dotyczące obsługi palet.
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
            <h2>Przesunięcia palet</h2>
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

        <ReportNavigation active={view} />

        {view === 'filters' && <>
        <p className="wms-report-info">
          Raport pomija pierwsze odłożenie palety po przyjęciu.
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
            <label htmlFor="movements-report-warehouse">
              Magazyn
            </label>

            <select
              id="movements-report-warehouse"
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
            <label htmlFor="movements-report-search">
              Numer LE, lokalizacja, strefa lub uwagi
            </label>

            <input
              id="movements-report-search"
              maxLength={100}
              value={form.search}
              placeholder="Szukaj..."
              onChange={event => setForm(current => ({
                ...current,
                search: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="movements-report-pallet">
              ID palety
            </label>

            <input
              id="movements-report-pallet"
              type="number"
              min={1}
              max={2147483647}
              step={1}
              value={form.logisticUnitId}
              placeholder="Wszystkie palety"
              onChange={event => setForm(current => ({
                ...current,
                logisticUnitId: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="movements-report-from">
              Data ruchu od
            </label>

            <input
              id="movements-report-from"
              type="date"
              value={form.dateFrom}
              onChange={event => setForm(current => ({
                ...current,
                dateFrom: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="movements-report-to">
              Data ruchu do
            </label>

            <input
              id="movements-report-to"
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

        {view === 'results' && <>
        <div
          className="wms-report-summary"
          aria-live="polite"
        >
          <div>
            <span>Przemieszczenia</span>
            <strong>
              {loading ? '…' : snapshot ? rows.length : '—'}
            </strong>
          </div>

          <div>
            <span>Różne palety</span>
            <strong>
              {loading ? '…' : snapshot ? palletCount : '—'}
            </strong>
          </div>

          <div>
            <span>Lokalizacje</span>
            <strong>
              {loading ? '…' : snapshot ? locationCount : '—'}
            </strong>
          </div>

          <div>
            <span>Magazyny</span>
            <strong>
              {loading ? '…' : snapshot ? warehouseCount : '—'}
            </strong>
          </div>
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport całego raportu</strong>

            <small>
              Limit: {MAX_ROWS} przesunięć.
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
            Pobieranie historii ruchów...
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="wms-report-empty">
            Brak przemieszczeń dla wybranych filtrów.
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
                    <tr key={row.id}>
                      {rowCells(row).map((value, index) => (
                        <td key={index}>
                          {value ?? '—'}
                        </td>
                      ))}

                      <td>
                        <div className="wms-document-report-actions">
                          <Link
                            className="button-secondary receipt-small-button"
                            to={`/pallets/${row.logisticUnitId}`}
                          >
                            Szczegóły palety
                          </Link>

                          <button
                            type="button"
                            className="button-secondary receipt-small-button"
                            onClick={() =>
                              selectPallet(row.logisticUnitId)
                            }
                          >
                            Filtruj LE
                          </button>
                        </div>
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
