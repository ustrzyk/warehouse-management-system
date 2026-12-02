import { useEffect, useState, type FormEvent } from 'react'
import {
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type PagedResult,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import {
  downloadStockCsv,
  downloadStockXlsx,
  formatReportQuantity,
  printStockReport,
  type AvailabilityRow,
  type ReportInfo,
} from './stockReportExport'
import './StockReportPage.css'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  onUnauthorized: () => void
}

type Filters = {
  warehouseId: string
  search: string
}

type ReportSnapshot = {
  rows: AvailabilityRow[]
  info: ReportInfo
}

const emptyFilters: Filters = { warehouseId: '', search: '' }
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25
const MAX_REPORT_ROWS = 5000

function validRow(item: AvailabilityRow): boolean {
  return (
    Number.isSafeInteger(item.warehouseId) &&
    item.warehouseId > 0 &&
    Number.isSafeInteger(item.productId) &&
    item.productId > 0 &&
    typeof item.warehouseCode === 'string' &&
    typeof item.productCode === 'string' &&
    typeof item.productName === 'string' &&
    typeof item.unitSymbol === 'string' &&
    Number.isFinite(item.physicalQuantity) &&
    Number.isFinite(item.outstandingQuantity) &&
    Number.isFinite(item.freeQuantity)
  )
}

async function fetchCompleteReport(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<AvailabilityRow[]> {
  const resultRows: AvailabilityRow[] = []
  let expectedCount: number | null = null

  for (let page = 1; ; page += 1) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')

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

    const response = await fetch(
      `/api/stock/availability?${params}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      },
    )

    if (response.status === 401) throw new SessionExpiredError()

    if (!response.ok) {
      throw new Error(
        await readApiError(response, 'Błąd pobierania raportu'),
      )
    }

    const body = await response.json() as PagedResult<AvailabilityRow>

    if (
      !Array.isArray(body.items) ||
      !Number.isSafeInteger(body.totalCount) ||
      body.totalCount < 0 ||
      body.items.length > PAGE_SIZE ||
      !body.items.every(validRow)
    ) {
      throw new Error('API zwróciło nieprawidłowe dane raportu.')
    }

    if (body.totalCount > MAX_REPORT_ROWS) {
      throw new Error(
        `Raport zawiera ${body.totalCount} pozycji. ` +
        `Limit wynosi ${MAX_REPORT_ROWS}. Zawęź filtry raportu.`,
      )
    }

    if (expectedCount === null) expectedCount = body.totalCount

    if (expectedCount !== body.totalCount) {
      throw new Error(
        'Stan magazynowy zmienił się podczas pobierania raportu. ' +
        'Odśwież zestawienie.',
      )
    }

    resultRows.push(...body.items)

    if (resultRows.length >= expectedCount) break

    if (body.items.length === 0) {
      throw new Error('Serwer zwrócił niekompletne dane raportu.')
    }
  }

  const unique = new Set(
    resultRows.map(row => `${row.warehouseId}:${row.productId}`),
  )

  if (
    expectedCount !== resultRows.length ||
    unique.size !== resultRows.length
  ) {
    throw new Error(
      'Raport nie jest spójny między stronami API. ' +
      'Odśwież zestawienie.',
    )
  }

  return resultRows
}

export default function StockReportPage({
  token,
  onUnauthorized,
}: Props) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseError, setWarehouseError] = useState<string | null>(null)
  const [form, setForm] = useState<Filters>(emptyFilters)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [snapshot, setSnapshot] = useState<ReportSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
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
          setWarehouses(result.filter(warehouse => warehouse.isActive))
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
            : 'Nie udało się pobrać magazynów.',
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
      setError(null)
      setExportError(null)
      setSnapshot(null)
      setPreviewPage(1)

      try {
        const rows = await fetchCompleteReport(
          token,
          filters,
          controller.signal,
        )

        if (controller.signal.aborted) return

        const warehouse = warehouses.find(
          item => String(item.id) === filters.warehouseId,
        )

        setSnapshot({
          rows,
          info: {
            generatedAt: new Date().toISOString(),
            warehouseLabel: filters.warehouseId
              ? warehouse
                ? `${warehouse.code} — ${warehouse.name}`
                : `ID ${filters.warehouseId}`
              : 'Wszystkie aktywne magazyny',
            search: filters.search,
          },
        })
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
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadReport()
    return () => controller.abort()
  }, [token, filters, warehouses, reload, onUnauthorized])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters({
      warehouseId: form.warehouseId,
      search: form.search.trim(),
    })
    setReload(current => current + 1)
  }

  function clearFilters() {
    setForm(emptyFilters)
    setFilters(emptyFilters)
    setReload(current => current + 1)
  }

  function printReport() {
    if (!snapshot || loading) return
    setExportError(null)

    try {
      printStockReport(snapshot.rows, snapshot.info)
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Błąd wydruku.',
      )
    }
  }

  function exportFile(format: 'xlsx' | 'csv') {
    if (!snapshot || loading || exporting) return
    setExportError(null)
    setExporting(true)

    try {
      if (format === 'xlsx') {
        downloadStockXlsx(snapshot.rows, snapshot.info)
      } else {
        downloadStockCsv(snapshot.rows, snapshot.info)
      }
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Nie udało się wyeksportować raportu.',
      )
    } finally {
      setExporting(false)
    }
  }

  const rows = snapshot?.rows ?? []
  const totalPages = Math.max(1, Math.ceil(rows.length / PREVIEW_SIZE))
  const previewRows = rows.slice(
    (previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE,
  )
  const shortages = rows.filter(row => row.freeQuantity < 0).length
  const withReservations = rows.filter(
    row => row.outstandingQuantity > 0,
  ).length

  return (
    <div className="wms-report-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Raport dostępności magazynowej</h2>
            <p>
              Aktualny stan fizyczny, niezrealizowane zapotrzebowanie
              i wolny zapas według magazynu i artykułu.
            </p>
          </div>

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() => setReload(value => value + 1)}
          >
            Odśwież raport
          </button>
        </div>

        <p className="wms-report-info">
          Zestawienie obejmuje stan palet odłożonych w aktywnych
          lokalizacjach. Zapotrzebowanie to niezrealizowane ilości
          zamówień o statusie Released. Wolny zapas może być ujemny.
          Nie sumujemy ilości produktów o różnych jednostkach miary.
        </p>

        {warehouseError && (
          <div role="alert" className="error-message">
            {warehouseError}
          </div>
        )}

        <form className="wms-report-filters" onSubmit={applyFilters}>
          <div className="field">
            <label htmlFor="report-warehouse">Magazyn</label>
            <select
              id="report-warehouse"
              value={form.warehouseId}
              onChange={event => setForm(current => ({
                ...current,
                warehouseId: event.target.value,
              }))}
            >
              <option value="">Wszystkie aktywne magazyny</option>
              {warehouses.map(warehouse => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.code} — {warehouse.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="report-search">Produkt (kod lub nazwa)</label>
            <input
              id="report-search"
              value={form.search}
              maxLength={100}
              placeholder="np. ART-001"
              onChange={event => setForm(current => ({
                ...current,
                search: event.target.value,
              }))}
            />
          </div>

          <div className="wms-report-filter-buttons">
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
          <div role="alert" className="error-message">{error}</div>
        )}
        {exportError && (
          <div role="alert" className="error-message">{exportError}</div>
        )}

        {loading && <p>Generowanie raportu z Warehouse API...</p>}

        {!loading && snapshot && (
          <>
            <div className="wms-report-summary">
              <div>
                <span>Pozycje</span>
                <strong>{rows.length}</strong>
              </div>
              <div>
                <span>Pozycje z rezerwacjami</span>
                <strong>{withReservations}</strong>
              </div>
              <div>
                <span>Pozycje z niedoborem</span>
                <strong>{shortages}</strong>
              </div>
            </div>

            <div className="wms-report-export">
              <div>
                <strong>Raport gotowy do eksportu</strong>
                <small>
                  Odczyt: {new Date(snapshot.info.generatedAt)
                    .toLocaleString('pl-PL')}
                  {' · '}
                  {snapshot.info.warehouseLabel}
                  {snapshot.info.search
                    ? ` · ${snapshot.info.search}`
                    : ''}
                </small>
              </div>
              <div className="wms-report-export-buttons">
                <button
                  type="button"
                  className="button-primary"
                  disabled={exporting}
                  onClick={() => exportFile('xlsx')}
                >
                  Eksport Excel (.xlsx)
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={exporting}
                  onClick={() => exportFile('csv')}
                >
                  CSV
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={exporting}
                  onClick={printReport}
                >
                  Drukuj / Zapisz PDF
                </button>
              </div>
            </div>

            <p className="wms-report-muted">
              Eksport obejmuje wszystkie {rows.length} pozycji.
              Tabela poniżej jest podzielona na strony wyłącznie
              dla wygodniejszego przeglądania.
              PDF zapiszesz przez opcję „Zapisz jako PDF” w oknie drukowania.
            </p>

            {rows.length === 0 ? (
              <p className="wms-report-empty">
                Brak danych pasujących do wybranych filtrów.
              </p>
            ) : (
              <div className="table-scroll">
                <table className="data-table wms-report-table">
                  <thead>
                    <tr>
                      <th>Magazyn</th>
                      <th>Artykuł</th>
                      <th>J.m.</th>
                      <th>Fizycznie</th>
                      <th>Zapotrzebowanie</th>
                      <th>Wolny zapas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map(row => (
                      <tr key={`${row.warehouseId}-${row.productId}`}>
                        <td>{row.warehouseCode}</td>
                        <td>
                          <strong>{row.productCode}</strong>
                          <small>{row.productName}</small>
                        </td>
                        <td>{row.unitSymbol}</td>
                        <td className="wms-report-num">
                          {formatReportQuantity(row.physicalQuantity)}
                        </td>
                        <td className="wms-report-num">
                          {formatReportQuantity(row.outstandingQuantity)}
                        </td>
                        <td className={`wms-report-num ${
                          row.freeQuantity < 0
                            ? 'wms-report-negative'
                            : ''
                        }`}>
                          {formatReportQuantity(row.freeQuantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {rows.length > PREVIEW_SIZE && (
              <div className="pagination">
                <span>Strona {previewPage} z {totalPages}</span>
                <div className="pagination-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage(value => value - 1)}
                  >
                    Poprzednia
                  </button>
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={previewPage >= totalPages}
                    onClick={() => setPreviewPage(value => value + 1)}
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
