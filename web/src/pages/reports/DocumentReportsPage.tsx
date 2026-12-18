import ReportNavigation from './ReportNavigation'
import { useScreenView } from '../shared/useScreenView'
import { formatDate as dateLabel, parseUtc } from '../shared/utcDate'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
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
  type ReportCell,
  type TabularReport,
} from './tabularReportExport'
import './StockReportPage.css'
import './DocumentReportsPage.css'
import '../receipts/GoodsReceiptsPage.css'

// Jedna strona obsługuje dwa raporty: przyjęć i wysyłek.
type Kind = 'receipts' | 'shipments'

type Props = {
  kind: Kind
  token: string
  onUnauthorized: () => void
}

type Receipt = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  supplierName: string | null
  status: string
  createdAtUtc: string
  receivedAtUtc: string | null
  logisticUnitId: number | null
}

type Shipment = {
  id: number
  number: string
  warehouseOrderId: number
  warehouseOrderNumber: string
  carrierName: string
  trackingNumber: string | null
  status: string
  createdAtUtc: string
  shippedAtUtc: string | null
  revision: number
}

type DocumentRow = Receipt | Shipment

type Filters = {
  warehouseId: string
  search: string
  status: string
  dateFrom: string
  dateTo: string
}

// Zamrożony wynik raportu razem z filtrami, z którymi go pobrałem.
type Snapshot = {
  rows: DocumentRow[]
  generatedAt: string
  filters: Filters
}

// Limity: maksymalny rozmiar raportu, strona API i liczba wierszy w podglądzie.
const MAX_REPORT_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 5
const emptyFilters: Filters = {
  warehouseId: '', search: '', status: '', dateFrom: '', dateTo: '',
}

// Rozpoznaję przyjęcie po polu warehouseCode, którego wysyłka nie ma.
function isReceipt(row: DocumentRow): row is Receipt {
  return 'warehouseCode' in row
}

// Sprawdzam kształt wiersza z API, zanim wpuszczę go do raportu.
function isValidRow(row: DocumentRow, kind: Kind): boolean {
  if (!row || typeof row !== 'object' ||
    !Number.isSafeInteger(row.id) || row.id <= 0 ||
    typeof row.number !== 'string' || typeof row.status !== 'string' ||
    typeof row.createdAtUtc !== 'string' ||
    !Number.isFinite(parseUtc(row.createdAtUtc))) return false

  if (kind === 'receipts') {
    return isReceipt(row) && typeof row.warehouseCode === 'string'
      && Number.isSafeInteger(row.warehouseId)
  }
  return !isReceipt(row) && 'warehouseOrderNumber' in row
    && typeof row.warehouseOrderNumber === 'string'
    && typeof row.carrierName === 'string'
}

// Tłumaczę status z API na polską etykietę; nieznany zostawiam bez zmian.
function statusLabel(kind: Kind, status: string): string {
  if (kind === 'receipts') {
    if (status === 'Draft') return 'Szkic'
    if (status === 'Received') return 'Przyjęte'
  } else {
    if (status === 'Prepared') return 'Przygotowana'
    if (status === 'Shipped') return 'Wysłana'
  }
  return status
}

// Opcje filtra statusu – wartości liczbowe, bo takich oczekuje API.
function statusOptions(kind: Kind): { value: string; label: string }[] {
  return kind === 'receipts'
    ? [{ value: '0', label: 'Szkic' }, { value: '1', label: 'Przyjęte' }]
    : [{ value: '0', label: 'Przygotowana' }, { value: '1', label: 'Wysłana' }]
}

// Daty filtra traktuję jako lokalne dni kalendarzowe; "do" obejmuje cały wybrany dzień.
function filterByDates<T extends DocumentRow>(rows: T[], filters: Filters): T[] {
  const from = filters.dateFrom
    ? new Date(`${filters.dateFrom}T00:00:00`).getTime() : -Infinity
  let before = Infinity
  if (filters.dateTo) {
    const nextDay = new Date(`${filters.dateTo}T00:00:00`)
    nextDay.setDate(nextDay.getDate() + 1)
    before = nextDay.getTime()
  }
  return rows.filter(row => {
    const timestamp = parseUtc(row.createdAtUtc)
    return timestamp >= from && timestamp < before
  })
}

// Pobieram wszystkie strony dokumentów i pilnuję, żeby lista nie zmieniła się w trakcie.
// Po dacie filtruję dopiero u siebie, bo API tego filtra nie ma.
async function getCompleteDocumentList(
  kind: Kind,
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<DocumentRow[]> {
  const items: DocumentRow[] = []
  const base = kind === 'receipts'
    ? '/api/goods-receipts' : '/api/shipments'
  let expectedCount: number | null = null

  // Idę strona po stronie, aż zbiorę tyle pozycji, ile zgłosił serwer.
  for (let page = 1; ; page += 1) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    const params = new URLSearchParams({
      Page: String(page), PageSize: String(PAGE_SIZE),
    })
    if (filters.warehouseId) params.set('WarehouseId', filters.warehouseId)
    if (filters.search) params.set('Search', filters.search)
    if (filters.status !== '') params.set('Status', filters.status)

    const response = await fetch(`${base}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    })
    if (response.status === 401) throw new SessionExpiredError()
    if (!response.ok) {
      throw new Error(await readApiError(response, 'Błąd pobierania raportu'))
    }

    // Waliduję stronę i limit, zanim dołożę wiersze do wyniku.
    const result = await response.json() as PagedResult<DocumentRow>
    if (!Array.isArray(result.items) ||
      !Number.isSafeInteger(result.totalCount) || result.totalCount < 0 ||
      result.items.length > PAGE_SIZE ||
      !result.items.every(row => isValidRow(row, kind))) {
      throw new Error('Serwer zwrócił nieprawidłowe dane raportu.')
    }
    if (result.totalCount > MAX_REPORT_ROWS) {
      throw new Error(`Liczba dokumentów przekracza limit ${MAX_REPORT_ROWS}. ` +
        'Wybierz magazyn, status lub zawęź wyszukiwanie.')
    }
    if (expectedCount === null) expectedCount = result.totalCount
    if (result.totalCount !== expectedCount) {
      throw new Error('Lista dokumentów zmieniła się podczas pobierania. Odśwież raport.')
    }

    items.push(...result.items)
    if (items.length >= expectedCount) break
    if (!result.items.length) {
      throw new Error('Niekompletna odpowiedź serwera. Spróbuj ponownie.')
    }
  }

  // Na koniec sprawdzam, czy nie ma duplikatów ani brakujących pozycji.
  const uniqueIds = new Set(items.map(item => item.id))
  if (expectedCount !== items.length || uniqueIds.size !== items.length) {
    throw new Error('Dane zmieniły się w trakcie pobierania. Odśwież raport.')
  }

  return filterByDates(items, filters)
}

// Kolumny raportu zależą od rodzaju dokumentu.
function reportColumns(kind: Kind): string[] {
  return kind === 'receipts'
    ? ['Dokument', 'Magazyn', 'Dostawca', 'Status', 'Utworzono', 'Przyjęto', 'Paleta LE (ID)']
    : ['Wysyłka', 'Zamówienie', 'Przewoźnik', 'Numer śledzenia', 'Status', 'Utworzono', 'Wysłano']
}

// Zamieniam dokument na komórki w tej samej kolejności co reportColumns.
function rowCells(row: DocumentRow, kind: Kind): ReportCell[] {
  if (kind === 'receipts' && isReceipt(row)) {
    return [row.number, row.warehouseCode, row.supplierName,
      statusLabel(kind, row.status), dateLabel(row.createdAtUtc),
      dateLabel(row.receivedAtUtc), row.logisticUnitId]
  }
  const shipment = row as Shipment
  return [shipment.number, shipment.warehouseOrderNumber,
    shipment.carrierName, shipment.trackingNumber,
    statusLabel(kind, shipment.status), dateLabel(shipment.createdAtUtc),
    dateLabel(shipment.shippedAtUtc)]
}

// Składam raport do eksportu, a w nagłówku opisuję użyte filtry.
function buildReport(
  kind: Kind,
  snapshot: Snapshot,
  warehouses: Warehouse[],
): TabularReport {
  const warehouse = warehouses.find(item =>
    String(item.id) === snapshot.filters.warehouseId)
  const warehouseLabel = snapshot.filters.warehouseId
    ? warehouse ? `${warehouse.code} — ${warehouse.name}`
      : `ID ${snapshot.filters.warehouseId}`
    : 'Wszystkie magazyny'
  const dates = snapshot.filters.dateFrom || snapshot.filters.dateTo
    ? `${snapshot.filters.dateFrom || 'początek'} – ${snapshot.filters.dateTo || 'teraz'}`
    : 'Dowolny okres'

  return {
    title: kind === 'receipts' ? 'Raport przyjęć towaru' : 'Raport wysyłek',
    filenamePrefix: kind === 'receipts' ? 'raport_przyjec' : 'raport_wysylek',
    generatedAt: dateLabel(snapshot.generatedAt),
    subtitle: [
      `Magazyn: ${warehouseLabel}`,
      `Szukaj: ${snapshot.filters.search || 'brak'}`,
      `Status: ${snapshot.filters.status === '' ? 'Wszystkie'
        : statusOptions(kind).find(x => x.value === snapshot.filters.status)?.label ?? '-'}`,
      `Data utworzenia: ${dates}`,
    ],
    columns: reportColumns(kind),
    rows: snapshot.rows.map(row => rowCells(row, kind)),
  }
}

// Strona raportu przyjęć lub wysyłek: filtry, podgląd wyników i eksport.
export default function DocumentReportsPage({ kind, token, onUnauthorized }: Props) {
  const [view, setView] = useScreenView('filters')
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseError, setWarehouseError] = useState<string | null>(null)
  // form to bieżący stan formularza, a filters to filtry zatwierdzone do pobrania.
  const [form, setForm] = useState<Filters>(emptyFilters)
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [previewPage, setPreviewPage] = useState(1)

  // Pobieram listę magazynów do filtra.
  useEffect(() => {
    const controller = new AbortController()
    async function loadWarehouses() {
      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses', token, controller.signal)
        if (!controller.signal.aborted) setWarehouses(result)
      } catch (err) {
        if (controller.signal.aborted) return
        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }
        setWarehouseError(getUserFacingErrorMessage(err, 'Błąd pobierania magazynów.'))
      }
    }
    void loadWarehouses()
    return () => controller.abort()
  }, [token, onUnauthorized])

  // Pobieram raport od nowa po zmianie filtrów albo kliknięciu Odśwież.
  useEffect(() => {
    const controller = new AbortController()
    async function loadReport() {
      setLoading(true)
      setSnapshot(null)
      setError(null)
      setExportError(null)
      setPreviewPage(1)
      try {
        const rows = await getCompleteDocumentList(
          kind, token, filters, controller.signal)
        if (!controller.signal.aborted) {
          setSnapshot({ rows, filters, generatedAt: new Date().toISOString() })
        }
      } catch (err) {
        if (controller.signal.aborted) return
        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }
        setError(getUserFacingErrorMessage(err, 'Błąd pobierania raportu.'))
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void loadReport()
    return () => controller.abort()
  }, [kind, token, filters, reload, onUnauthorized])

  // Buduję raport do eksportu z ostatniego udanego pobrania.
  const report = useMemo(() => snapshot
    ? buildReport(kind, snapshot, warehouses) : null,
  [kind, snapshot, warehouses])

  // Zatwierdzam filtry, sprawdzam zakres dat i przechodzę do wyników.
  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (form.dateFrom && form.dateTo && form.dateFrom > form.dateTo) {
      setError('Data początkowa nie może być późniejsza niż końcowa.')
      return
    }
    setView('results')
    setFilters({ ...form, search: form.search.trim() })
    setReload(current => current + 1)
  }

  // Czyszczę formularz i od razu pobieram raport bez filtrów.
  function clearFilters() {
    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
    setReload(current => current + 1)
  }

  // Eksport zawsze bierze cały raport, a nie tylko bieżącą stronę podglądu.
  function exportFile(format: 'xlsx' | 'csv' | 'pdf') {
    if (!report || loading) return
    setExportError(null)
    try {
      if (format === 'xlsx') downloadTabularXlsx(report)
      else if (format === 'csv') downloadTabularCsv(report)
      else printTabularReport(report)
    } catch (err) {
      setExportError(getUserFacingErrorMessage(err, 'Błąd eksportu raportu.'))
    }
  }

  const heading = kind === 'receipts' ? 'Raport przyjęć towaru' : 'Raport wysyłek'
  // Tnę wyniki na strony podglądu i liczę dokumenty już zakończone.
  const rows = snapshot?.rows ?? []
  const pages = Math.max(1, Math.ceil(rows.length / PREVIEW_SIZE))
  const visible = rows.slice((previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE)
  const completed = rows.filter(row => row.status ===
    (kind === 'receipts' ? 'Received' : 'Shipped')).length

  return (
    <div className="wms-report-page wms-document-report">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{heading}</h2>
          </div>
          <button type="button" className="button-secondary"
            disabled={loading}
            onClick={() => setReload(current => current + 1)}>
            Odśwież
          </button>
        </div>

        <ReportNavigation active={view} />

        {view === 'filters' && <>
        {warehouseError && <div className="error-message" role="alert">{warehouseError}</div>}
        <form className="wms-document-report-filters" onSubmit={applyFilters}>
          <div className="field">
            <label htmlFor="document-report-warehouse">Magazyn</label>
            <select id="document-report-warehouse" value={form.warehouseId}
              onChange={event => setForm(current => ({ ...current, warehouseId: event.target.value }))}>
              <option value="">Wszystkie magazyny</option>
              {warehouses.map(warehouse => <option key={warehouse.id} value={warehouse.id}>
                {warehouse.code} — {warehouse.name}
              </option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="document-report-search">
              {kind === 'receipts' ? 'Numer dokumentu lub dostawca' : 'Wysyłka, zamówienie, przewoźnik lub numer przesyłki'}
            </label>
            <input id="document-report-search" value={form.search}
              maxLength={100} placeholder="Szukaj..."
              onChange={event => setForm(current => ({ ...current, search: event.target.value }))}/>
          </div>
          <div className="field">
            <label htmlFor="document-report-status">Status</label>
            <select id="document-report-status" value={form.status}
              onChange={event => setForm(current => ({ ...current, status: event.target.value }))}>
              <option value="">Wszystkie</option>
              {statusOptions(kind).map(option => <option value={option.value} key={option.value}>
                {option.label}
              </option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="document-report-date-from">Utworzono od</label>
            <input id="document-report-date-from" type="date" value={form.dateFrom}
              onChange={event => setForm(current => ({ ...current, dateFrom: event.target.value }))}/>
          </div>
          <div className="field">
            <label htmlFor="document-report-date-to">Utworzono do</label>
            <input id="document-report-date-to" type="date" value={form.dateTo}
              onChange={event => setForm(current => ({ ...current, dateTo: event.target.value }))}/>
          </div>
          <div className="wms-document-report-actions">
            <button type="submit" className="button-primary" disabled={loading}>Generuj raport</button>
            <button type="button" className="button-secondary" disabled={loading}
              onClick={clearFilters}>Wyczyść</button>
          </div>
        </form>
        </>}

        {error && <div className="error-message" role="alert">{error}</div>}
        {exportError && <div className="error-message" role="alert">{exportError}</div>}

        {view === 'results' && <>
        <div className="wms-report-summary" aria-live="polite">
          <div><span>Dokumenty</span><strong>{loading ? '…' : rows.length}</strong></div>
          <div><span>{kind === 'receipts' ? 'Przyjęte' : 'Wysłane'}</span>
            <strong>{loading ? '…' : completed}</strong></div>
          <div><span>{kind === 'receipts' ? 'Szkice' : 'Przygotowane'}</span>
            <strong>{loading ? '…' : rows.length - completed}</strong></div>
        </div>

        <div className="wms-report-export">
          <div><strong>Eksport całego raportu</strong>
            <small>Limit przed filtrowaniem po dacie: {MAX_REPORT_ROWS} dokumentów.</small>
          </div>
          <div className="wms-report-export-buttons">
            <button type="button" className="button-secondary" disabled={!report || loading}
              onClick={() => exportFile('xlsx')}>Excel (.xlsx)</button>
            <button type="button" className="button-secondary" disabled={!report || loading}
              onClick={() => exportFile('csv')}>CSV</button>
            <button type="button" className="button-primary" disabled={!report || loading}
              onClick={() => exportFile('pdf')}>Drukuj / PDF</button>
          </div>
        </div>

        {loading && <p className="wms-report-muted">Pobieranie dokumentów...</p>}
        {!loading && !error && rows.length === 0 && (
          <div className="wms-report-empty">Brak dokumentów dla wybranych filtrów.</div>
        )}
        {!loading && !error && rows.length > 0 && (
          <>
            <div className="table-scroll">
              <table className="data-table wms-report-table">
                <thead><tr>{reportColumns(kind).map(label => <th key={label}>{label}</th>)}<th>Podgląd</th></tr></thead>
                <tbody>{visible.map(row => (
                  <tr key={row.id}>
                    {rowCells(row, kind).map((value, i) => <td key={i}>{value ?? '—'}</td>)}
                    <td><Link className="button-secondary receipt-small-button"
                      to={kind === 'receipts' ? `/receipts/${row.id}` : `/shipments/${row.id}`}>
                      Szczegóły
                    </Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            {pages > 1 && <div className="pagination">
              <span>Strona {previewPage} z {pages}</span>
              <div className="pagination-actions">
                <button type="button" className="button-secondary" disabled={previewPage <= 1}
                  onClick={() => setPreviewPage(current => Math.max(1, current - 1))}>Poprzednia</button>
                <button type="button" className="button-secondary" disabled={previewPage >= pages}
                  onClick={() => setPreviewPage(current => Math.min(pages, current + 1))}>Następna</button>
              </div>
            </div>}
          </>
        )}
      </>}
      </section>
    </div>
  )
}
