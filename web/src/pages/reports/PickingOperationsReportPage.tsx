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
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  onUnauthorized: () => void
}

type PickingOperation = {
  id: number
  warehouseOrderId: number
  warehouseOrderNumber: string
  warehouseId: number
  warehouseCode: string
  productCode: string
  batchNumber: string | null
  logisticUnitCode: string
  sourceLocationCode: string
  quantity: number
  pickedAtUtc: string
}

type Filters = {
  warehouseId: string
  search: string
  productCode: string
  dateFrom: string
  dateTo: string
}

type Snapshot = {
  rows: PickingOperation[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25

const emptyFilters: Filters = {
  warehouseId: '',
  search: '',
  productCode: '',
  dateFrom: '',
  dateTo: '',
}

const columns = [
  'ID operacji',
  'Zamówienie',
  'Magazyn',
  'Produkt',
  'Partia',
  'Paleta źródłowa',
  'Lokalizacja źródłowa',
  'Ilość pobrana',
  'Data kompletacji',
]

function parseUtc(value: string): number {
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)

  return Date.parse(hasOffset ? value : `${value}Z`)
}

function dateLabel(value: string): string {
  const timestamp = parseUtc(value)

  return Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString('pl-PL')
    : '—'
}

function isValidRow(row: PickingOperation): boolean {
  return !!row &&
    Number.isSafeInteger(row.id) &&
    row.id > 0 &&
    Number.isSafeInteger(row.warehouseOrderId) &&
    row.warehouseOrderId > 0 &&
    Number.isSafeInteger(row.warehouseId) &&
    row.warehouseId > 0 &&
    typeof row.warehouseOrderNumber === 'string' &&
    typeof row.warehouseCode === 'string' &&
    typeof row.productCode === 'string' &&
    typeof row.logisticUnitCode === 'string' &&
    typeof row.sourceLocationCode === 'string' &&
    (row.batchNumber === null ||
      typeof row.batchNumber === 'string') &&
    Number.isFinite(row.quantity) &&
    row.quantity > 0 &&
    typeof row.pickedAtUtc === 'string' &&
    Number.isFinite(parseUtc(row.pickedAtUtc))
}

function rowCells(row: PickingOperation): ReportCell[] {
  return [
    row.id,
    row.warehouseOrderNumber,
    row.warehouseCode,
    row.productCode,
    row.batchNumber,
    row.logisticUnitCode,
    row.sourceLocationCode,
    row.quantity,
    dateLabel(row.pickedAtUtc),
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
    params.set('WarehouseId', filters.warehouseId)
  }

  if (filters.search) {
    params.set('Search', filters.search)
  }

  if (filters.productCode) {
    params.set('ProductCode', filters.productCode)
  }

  if (filters.dateFrom) {
    const from = new Date(
      `${filters.dateFrom}T00:00:00`,
    )

    params.set('FromUtc', from.toISOString())
  }

  if (filters.dateTo) {
    const before = new Date(
      `${filters.dateTo}T00:00:00`,
    )

    before.setDate(before.getDate() + 1)

    params.set('ToUtc', before.toISOString())
  }

  return params
}

async function loadOperations(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<PickingOperation[]> {
  const rows: PickingOperation[] = []

  let expectedCount: number | null = null

  for (let page = 1; ; page += 1) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }

    const params = buildParams(filters, page)

    const response = await fetch(
      `/api/reports/picking-operations?${params}`,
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
          'Błąd pobierania operacji kompletacji.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<PickingOperation>

    if (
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
        `Raport przekracza limit ${MAX_ROWS} operacji. ` +
        'Zawęź zakres dat lub wybierz magazyn albo produkt.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (expectedCount !== result.totalCount) {
      throw new Error(
        'Historia kompletacji zmieniła się podczas ' +
        'pobierania. Odśwież raport.',
      )
    }

    rows.push(...result.items)

    if (rows.length >= expectedCount) break

    if (!result.items.length) {
      throw new Error(
        'Niekompletna odpowiedź API.',
      )
    }
  }

  if (
    rows.length !== expectedCount ||
    new Set(rows.map(row => row.id)).size !== rows.length
  ) {
    throw new Error(
      'Niespójne strony raportu. Odśwież dane.',
    )
  }

  return rows
}

function buildReport(
  snapshot: Snapshot,
  warehouses: Warehouse[],
): TabularReport {
  const filters = snapshot.filters

  const warehouse = warehouses.find(
    item => String(item.id) === filters.warehouseId,
  )

  const warehouseLabel = filters.warehouseId
    ? warehouse
      ? `${warehouse.code} — ${warehouse.name}`
      : `ID ${filters.warehouseId}`
    : 'Wszystkie magazyny'

  return {
    title: 'Raport operacji kompletacji',
    filenamePrefix: 'raport_operacji_kompletacji',
    generatedAt: snapshot.generatedAt,
    subtitle: [
      `Magazyn: ${warehouseLabel}`,
      `Produkt: ${filters.productCode || 'Wszystkie'}`,
      `Szukaj: ${filters.search || 'Brak'}`,
      `Data pobrania od: ${filters.dateFrom || 'Bez ograniczeń'}`,
      `Data pobrania do: ${filters.dateTo || 'Bez ograniczeń'}`,
      `Strefa czasowa: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    ],
    columns,
    rows: snapshot.rows.map(rowCells),
  }
}

export default function PickingOperationsReportPage({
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
        const rows = await loadOperations(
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

  const orderCount = new Set(
    rows.map(row => row.warehouseOrderId),
  ).size

  const productCount = new Set(
    rows.map(row => row.productCode),
  ).size

  const palletCount = new Set(
    rows.map(row => row.logisticUnitCode),
  ).size

  const locationCount = new Set(
    rows.map(row => `${row.warehouseId}:${row.sourceLocationCode}`),
  ).size

  const pages = Math.max(
    1,
    Math.ceil(rows.length / PREVIEW_SIZE),
  )

  const visible = rows.slice(
    (previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE,
  )

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      form.dateFrom &&
      form.dateTo &&
      form.dateFrom > form.dateTo
    ) {
      setError(
        'Data początkowa nie może być późniejsza ' +
        'niż data końcowa.',
      )
      return
    }

    setLoading(true)
    setSnapshot(null)

    setFilters({
      ...form,
      search: form.search.trim(),
      productCode: form.productCode.trim(),
    })
  }

  function clearFilters() {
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

  function exportFile(format: 'xlsx' | 'csv' | 'pdf') {
    if (!snapshot || loading || error) return

    setExportError(null)

    try {
      const report = buildReport(snapshot, warehouses)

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
            <h2>Raport operacji kompletacji</h2>
            <p>
              Szczegółowa historia pobrań towaru z magazynu.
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
            to="/reports/stock"
          >
            Raport dostępności
          </Link>

          <Link
            className="button-secondary"
            to="/reports/receipts"
          >
            Raport przyjęć
          </Link>

          <Link
            className="button-secondary"
            to="/reports/shipments"
          >
            Raport wysyłek
          </Link>

          <Link
            className="button-secondary"
            to="/reports/picking"
          >
            Raport kompletacji
          </Link>
        </div>

        <p className="wms-report-info">
          Każdy wiersz reprezentuje rzeczywistą operację
          pobrania produktu z palety magazynowej.
          Daty dotyczą momentu pobrania w lokalnej
          strefie czasowej.
          Raport nie zmienia stanów magazynowych.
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
            <label htmlFor="picks-report-warehouse">
              Magazyn
            </label>

            <select
              id="picks-report-warehouse"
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
            <label htmlFor="picks-report-product">
              Kod produktu
            </label>

            <input
              id="picks-report-product"
              value={form.productCode}
              maxLength={100}
              placeholder="Kod produktu..."
              onChange={event => setForm(current => ({
                ...current,
                productCode: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="picks-report-search">
              Zamówienie, partia, paleta lub lokalizacja
            </label>

            <input
              id="picks-report-search"
              value={form.search}
              maxLength={100}
              placeholder="Szukaj..."
              onChange={event => setForm(current => ({
                ...current,
                search: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="picks-report-from">
              Data pobrania od
            </label>

            <input
              id="picks-report-from"
              type="date"
              value={form.dateFrom}
              onChange={event => setForm(current => ({
                ...current,
                dateFrom: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="picks-report-to">
              Data pobrania do
            </label>

            <input
              id="picks-report-to"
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

        <div className="wms-report-summary" aria-live="polite">
          <div>
            <span>Operacje pobrania</span>
            <strong>{loading ? '…' : rows.length}</strong>
          </div>

          <div>
            <span>Różne zamówienia</span>
            <strong>{loading ? '…' : orderCount}</strong>
          </div>

          <div>
            <span>Różne produkty</span>
            <strong>{loading ? '…' : productCount}</strong>
          </div>

          <div>
            <span>Palety źródłowe</span>
            <strong>{loading ? '…' : palletCount}</strong>
          </div>

          <div>
            <span>Lokalizacje źródłowe</span>
            <strong>{loading ? '…' : locationCount}</strong>
          </div>
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport i wydruk</strong>
            <small>
              Limit {MAX_ROWS} operacji.
              Eksport obejmuje wszystkie znalezione wiersze.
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
            Pobieranie historii kompletacji...
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="wms-report-empty">
            Brak operacji dla wybranych filtrów.
          </div>
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            <p className="wms-report-muted">
              Liczba operacji: {rows.length}.
              Strona {previewPage} z {pages}.
            </p>

            <div className="table-scroll">
              <table className="data-table wms-report-table">
                <thead>
                  <tr>
                    {columns.map(column => (
                      <th key={column}>{column}</th>
                    ))}

                    <th>Podgląd</th>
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
                        <Link
                          className="button-secondary receipt-small-button"
                          to={`/orders/${row.warehouseOrderId}`}
                        >
                          Zamówienie
                        </Link>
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
