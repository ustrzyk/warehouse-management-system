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

type Order = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  customerName: string | null
  status: string
  releasedAtUtc: string | null
  completedAtUtc: string | null
}

type Filters = {
  warehouseId: string
  status: string
  search: string
  dateFrom: string
  dateTo: string
}

type Snapshot = {
  orders: Order[]
  report: TabularReport
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25

const emptyFilters: Filters = {
  warehouseId: '',
  status: '',
  search: '',
  dateFrom: '',
  dateTo: '',
}

function statusLabel(status: string): string {
  switch (status) {
    case 'Draft': return 'Szkic'
    case 'Released': return 'W kompletacji'
    case 'Completed': return 'Skompletowane'
    case 'Shipped': return 'Wysłane'
    default: return status
  }
}

function dateLabel(value: string | null): string {
  if (!value) return '—'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('pl-PL')
}

function durationMinutes(order: Order): number | null {
  if (!order.releasedAtUtc || !order.completedAtUtc) {
    return null
  }

  const duration =
    Date.parse(order.completedAtUtc) -
    Date.parse(order.releasedAtUtc)

  if (!Number.isFinite(duration) || duration < 0) {
    return null
  }

  return Math.round(duration / 60000 * 100) / 100
}

function isCompleted(order: Order): boolean {
  return order.status === 'Completed' ||
    order.status === 'Shipped'
}

function isValidOrder(order: Order): boolean {
  return !!order &&
    Number.isSafeInteger(order.id) &&
    order.id > 0 &&
    typeof order.number === 'string' &&
    typeof order.warehouseCode === 'string' &&
    typeof order.status === 'string'
}

async function loadOrders(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<Order[]> {
  const orders: Order[] = []

  let expectedCount: number | null = null

  for (let page = 1; ; page += 1) {
    const params = new URLSearchParams({
      Page: String(page),
      PageSize: String(PAGE_SIZE),
    })

    if (filters.warehouseId) {
      params.set('WarehouseId', filters.warehouseId)
    }

    if (filters.status !== '') {
      params.set('Status', filters.status)
    }

    if (filters.search.trim()) {
      params.set('Search', filters.search.trim())
    }

    const response = await fetch(
      `/api/warehouse-orders?${params}`,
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
          'Błąd pobierania zamówień.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<Order>

    if (
      !Array.isArray(result.items) ||
      !Number.isSafeInteger(result.totalCount) ||
      result.totalCount < 0 ||
      result.items.length > PAGE_SIZE ||
      !result.items.every(isValidOrder)
    ) {
      throw new Error(
        'API zwróciło nieprawidłowe dane raportu.',
      )
    }

    if (result.totalCount > MAX_ROWS) {
      throw new Error(
        `Przekroczono limit ${MAX_ROWS} zamówień. ` +
        'Wybierz magazyn, status lub zawęź wyszukiwanie.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (expectedCount !== result.totalCount) {
      throw new Error(
        'Lista zamówień zmieniła się. Odśwież raport.',
      )
    }

    orders.push(...result.items)

    if (orders.length >= expectedCount) break

    if (!result.items.length) {
      throw new Error('Niekompletna odpowiedź API.')
    }
  }

  if (
    orders.length !== expectedCount ||
    new Set(orders.map(order => order.id)).size !==
      orders.length
  ) {
    throw new Error('Niespójne strony API.')
  }

  const from = filters.dateFrom
    ? new Date(`${filters.dateFrom}T00:00:00`).getTime()
    : -Infinity

  let before = Infinity

  if (filters.dateTo) {
    const nextDay =
      new Date(`${filters.dateTo}T00:00:00`)

    nextDay.setDate(nextDay.getDate() + 1)
    before = nextDay.getTime()
  }

  return orders.filter(order => {
    if (!order.releasedAtUtc) return false
    if (order.status === 'Draft') return false

    const released = Date.parse(order.releasedAtUtc)

    return released >= from && released < before
  })
}

const columns = [
  'Zamówienie',
  'Magazyn',
  'Klient',
  'Status',
  'Zwolniono do kompletacji',
  'Zakończono kompletację',
  'Czas realizacji (min)',
]

function rowCells(order: Order): ReportCell[] {
  return [
    order.number,
    order.warehouseCode,
    order.customerName,
    statusLabel(order.status),
    dateLabel(order.releasedAtUtc),
    dateLabel(order.completedAtUtc),
    durationMinutes(order),
  ]
}

export default function PickingReportPage({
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
  const [error, setError] = useState<string | null>(null)

  const [warehouseError, setWarehouseError] =
    useState<string | null>(null)

  const [exportError, setExportError] =
    useState<string | null>(null)

  const [reload, setReload] = useState(0)
  const [previewPage, setPreviewPage] = useState(1)

  useEffect(() => {
    const controller = new AbortController()

    async function loadWarehouses() {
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
        const orders = await loadOrders(
          token,
          filters,
          controller.signal,
        )

        const report: TabularReport = {
          title: 'Raport kompletacji zamówień',
          filenamePrefix: 'raport_kompletacji',
          generatedAt: new Date().toISOString(),
          subtitle: [
            `Magazyn ID: ${filters.warehouseId || 'Wszystkie'}`,
            `Szukaj: ${filters.search || 'Brak'}`,
            `Status: ${
              filters.status === '1' ? 'W kompletacji'
                : filters.status === '2' ? 'Skompletowane'
                : filters.status === '3' ? 'Wysłane'
                : 'Wszystkie zwolnione'
            }`,
            `Data zwolnienia: ${
              filters.dateFrom || 'Początek'
            } – ${filters.dateTo || 'Teraz'}`,
          ],
          columns,
          rows: orders.map(rowCells),
        }

        if (!controller.signal.aborted) {
          setSnapshot({ orders, report })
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

  const orders = snapshot?.orders ?? []

  const completed = orders.filter(isCompleted).length

  const active = orders.filter(
    order => order.status === 'Released',
  ).length

  const durations = orders
    .map(durationMinutes)
    .filter((value): value is number => value !== null)

  const average = durations.length
    ? durations.reduce((sum, value) => sum + value, 0) /
      durations.length
    : null

  const completionRate = orders.length
    ? completed / orders.length * 100
    : null

  const pages = Math.max(
    1,
    Math.ceil(orders.length / PREVIEW_SIZE),
  )

  const visible = orders.slice(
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
      setError('Nieprawidłowy zakres dat.')
      return
    }

    setFilters({
      ...form,
      search: form.search.trim(),
    })
  }

  function clearFilters() {
    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
  }

  function exportFile(format: 'xlsx' | 'csv' | 'pdf') {
    if (!snapshot || loading || error) return

    setExportError(null)

    try {
      if (format === 'xlsx') {
        downloadTabularXlsx(snapshot.report)
      } else if (format === 'csv') {
        downloadTabularCsv(snapshot.report)
      } else {
        printTabularReport(snapshot.report)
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
            <h2>Raport kompletacji zamówień</h2>
            <p>
              Analiza realizacji zamówień magazynowych.
            </p>
          </div>

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() => setReload(value => value + 1)}
          >
            Odśwież
          </button>
        </div>

        <div className="wms-document-report-links">
          <Link className="button-secondary" to="/reports/stock">
            Raport dostępności
          </Link>

          <Link className="button-secondary" to="/reports/receipts">
            Raport przyjęć
          </Link>

          <Link className="button-secondary" to="/reports/shipments">
            Raport wysyłek
          </Link>

          <Link
            className="button-secondary"
            to="/reports/picking-operations"
          >
            Operacje kompletacji
          </Link>
        </div>

        <p className="wms-report-info">
          Raport obejmuje zamówienia zwolnione do kompletacji.
          Daty filtrują moment zwolnienia zamówienia.
          Czas realizacji oznacza okres od zwolnienia
          zamówienia do zakończenia kompletacji,
          a nie aktywny czas pracy komisjonera.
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
            <label htmlFor="picking-report-warehouse">
              Magazyn
            </label>

            <select
              id="picking-report-warehouse"
              value={form.warehouseId}
              onChange={event => setForm(current => ({
                ...current,
                warehouseId: event.target.value,
              }))}
            >
              <option value="">Wszystkie magazyny</option>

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
            <label htmlFor="picking-report-search">
              Zamówienie lub klient
            </label>

            <input
              id="picking-report-search"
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
            <label htmlFor="picking-report-status">
              Status
            </label>

            <select
              id="picking-report-status"
              value={form.status}
              onChange={event => setForm(current => ({
                ...current,
                status: event.target.value,
              }))}
            >
              <option value="">Wszystkie zwolnione</option>
              <option value="1">W kompletacji</option>
              <option value="2">Skompletowane</option>
              <option value="3">Wysłane</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="picking-report-from">
              Zwolniono od
            </label>

            <input
              id="picking-report-from"
              type="date"
              value={form.dateFrom}
              onChange={event => setForm(current => ({
                ...current,
                dateFrom: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="picking-report-to">
              Zwolniono do
            </label>

            <input
              id="picking-report-to"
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
            <span>Zamówienia</span>
            <strong>{loading ? '…' : orders.length}</strong>
          </div>

          <div>
            <span>W kompletacji</span>
            <strong>{loading ? '…' : active}</strong>
          </div>

          <div>
            <span>Zakończone</span>
            <strong>{loading ? '…' : completed}</strong>
          </div>

          <div>
            <span>Odsetek zakończonych</span>
            <strong>
              {loading ? '…' : completionRate === null
                ? '—'
                : `${completionRate.toFixed(1)}%`}
            </strong>
          </div>

          <div>
            <span>Średni czas realizacji</span>
            <strong>
              {loading ? '…' : average === null
                ? '—'
                : `${average.toFixed(1)} min`}
            </strong>
          </div>
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport i wydruk</strong>
            <small>
              Limit: {MAX_ROWS} zamówień przed filtrem dat.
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
            Pobieranie zamówień z API...
          </p>
        )}

        {!loading && !error && orders.length === 0 && (
          <div className="wms-report-empty">
            Brak zamówień dla wybranych filtrów.
          </div>
        )}

        {!loading && !error && orders.length > 0 && (
          <>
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
                  {visible.map(order => (
                    <tr key={order.id}>
                      {rowCells(order).map((value, index) => (
                        <td key={index}>{value ?? '—'}</td>
                      ))}

                      <td>
                        <Link
                          className="button-secondary"
                          to={`/orders/${order.id}`}
                        >
                          Szczegóły
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pages > 1 && (
              <div className="pagination">
                <span>Strona {previewPage} z {pages}</span>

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
