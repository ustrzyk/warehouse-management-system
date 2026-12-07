
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import {
  readApiError,
  SessionExpiredError,
  type PagedResult,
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

type EventRow = {
  id: number
  logisticUnitId: number
  logisticUnitCode: string
  eventType: string
  occurredAtUtc: string
  performedByUserId: string
  performedByUserName: string | null
  performedByFullName: string | null
  fromStorageLocationId: number | null
  fromLocationCode: string | null
  toStorageLocationId: number | null
  toLocationCode: string | null
  goodsReceiptId: number | null
  goodsReceiptNumber: string | null
  note: string | null
}

type Filters = {
  logisticUnitId: string
  eventType: string
  userId: string
  search: string
  dateFrom: string
  dateTo: string
}

type Snapshot = {
  rows: EventRow[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25

const emptyFilters: Filters = {
  logisticUnitId: '',
  eventType: '',
  userId: '',
  search: '',
  dateFrom: '',
  dateTo: '',
}

const eventTypes = [
  { value: 'Created', label: 'Utworzenie palety' },
  { value: 'Received', label: 'Przyjęcie towaru' },
  { value: 'Stored', label: 'Odłożenie palety' },
  { value: 'Moved', label: 'Przemieszczenie palety' },
  { value: 'Picked', label: 'Pobranie produktu' },
  { value: 'Shipped', label: 'Wysłanie palety' },
]

const columns = [
  'ID zdarzenia',
  'Numer LE',
  'Rodzaj operacji',
  'Data operacji',
  'Pracownik',
  'Login',
  'ID użytkownika',
  'Lokalizacja źródłowa',
  'Lokalizacja docelowa',
  'Dokument przyjęcia',
  'Uwagi',
]

function eventLabel(value: string): string {
  return eventTypes.find(item =>
    item.value === value
  )?.label ?? value
}

function dateLabel(value: string): string {
  const hasOffset =
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)

  const date = new Date(
    hasOffset ? value : `${value}Z`
  )

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('pl-PL')
}

function isPositiveId(value: number): boolean {
  return Number.isSafeInteger(value) &&
    value > 0
}

function isNullableString(value: unknown): boolean {
  return value === null ||
    typeof value === 'string'
}

function isValidRow(row: EventRow): boolean {
  return !!row &&
    isPositiveId(row.id) &&
    isPositiveId(row.logisticUnitId) &&
    typeof row.logisticUnitCode === 'string' &&
    typeof row.eventType === 'string' &&
    typeof row.occurredAtUtc === 'string' &&
    Number.isFinite(Date.parse(row.occurredAtUtc)) &&
    typeof row.performedByUserId === 'string' &&
    row.performedByUserId.length > 0 &&
    isNullableString(row.performedByUserName) &&
    isNullableString(row.performedByFullName) &&
    isNullableString(row.fromLocationCode) &&
    isNullableString(row.toLocationCode) &&
    isNullableString(row.goodsReceiptNumber) &&
    isNullableString(row.note)
}

function workerName(row: EventRow): string {
  return row.performedByFullName?.trim() ||
    row.performedByUserName?.trim() ||
    `Nieznane konto (${row.performedByUserId})`
}

function rowCells(row: EventRow): ReportCell[] {
  return [
    row.id,
    row.logisticUnitCode,
    eventLabel(row.eventType),
    dateLabel(row.occurredAtUtc),
    workerName(row),
    row.performedByUserName,
    row.performedByUserId,
    row.fromLocationCode,
    row.toLocationCode,
    row.goodsReceiptNumber,
    row.note,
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

  if (filters.logisticUnitId) {
    params.set(
      'LogisticUnitId',
      filters.logisticUnitId,
    )
  }

  if (filters.eventType) {
    params.set('EventType', filters.eventType)
  }

  if (filters.userId) {
    params.set('UserId', filters.userId)
  }

  if (filters.search) {
    params.set('Search', filters.search)
  }

  if (filters.dateFrom) {
    const from = new Date(
      `${filters.dateFrom}T00:00:00`,
    )

    params.set('FromUtc', from.toISOString())
  }

  if (filters.dateTo) {
    const to = new Date(
      `${filters.dateTo}T00:00:00`,
    )

    to.setDate(to.getDate() + 1)

    params.set('ToUtc', to.toISOString())
  }

  return params
}

async function loadEvents(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<EventRow[]> {
  const rows: EventRow[] = []

  let expectedCount: number | null = null

  for (let page = 1; ; page += 1) {
    if (signal.aborted) {
      throw new DOMException(
        'Aborted',
        'AbortError',
      )
    }

    const params = buildParams(filters, page)

    const response = await fetch(
      `/api/reports/logistic-unit-events?${params}`,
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

    if (response.status === 403) {
      throw new Error(
        'Nie masz uprawnień do raportu audytowego.',
      )
    }

    if (!response.ok) {
      throw new Error(
        await readApiError(
          response,
          'Błąd pobierania raportu audytowego.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<EventRow>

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
        `Raport przekracza limit ${MAX_ROWS} zdarzeń. ` +
        'Zawęź zakres dat lub wybierz dodatkowe filtry.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (result.totalCount !== expectedCount) {
      throw new Error(
        'Historia zmieniła się podczas pobierania. ' +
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
    new Set(rows.map(row => row.id)).size !==
      rows.length
  ) {
    throw new Error(
      'Niespójne strony raportu. Odśwież dane.',
    )
  }

  return rows
}

function buildReport(
  snapshot: Snapshot,
): TabularReport {
  const filters = snapshot.filters

  return {
    title: 'Raport audytu jednostek logistycznych',
    filenamePrefix: 'raport_audytu_palet',
    generatedAt: snapshot.generatedAt,

    subtitle: [
      `Paleta ID: ${filters.logisticUnitId || 'Wszystkie'}`,
      `Operacja: ${filters.eventType
        ? eventLabel(filters.eventType)
        : 'Wszystkie'}`,
      `Pracownik ID: ${filters.userId || 'Wszyscy'}`,
      `Szukaj: ${filters.search || 'Brak'}`,
      `Data od: ${filters.dateFrom || 'Bez ograniczeń'}`,
      `Data do: ${filters.dateTo || 'Bez ograniczeń'}`,
      `Strefa czasowa: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
      'Raport obejmuje zdarzenia zapisane od wdrożenia audytu.',
    ],

    columns,
    rows: snapshot.rows.map(rowCells),
  }
}

export default function LogisticUnitEventsReportPage({
  token,
  onUnauthorized,
}: Props) {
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

  const [exportError, setExportError] =
    useState<string | null>(null)

  const [reload, setReload] = useState(0)
  const [previewPage, setPreviewPage] = useState(1)

  useEffect(() => {
    const controller = new AbortController()

    async function loadReport() {
      setLoading(true)
      setSnapshot(null)
      setError(null)
      setExportError(null)
      setPreviewPage(1)

      try {
        const rows = await loadEvents(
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
  }, [
    token,
    filters,
    reload,
    onUnauthorized,
  ])

  const rows = snapshot?.rows ?? []

  const palletCount = new Set(
    rows.map(row => row.logisticUnitId),
  ).size

  const workerCount = new Set(
    rows.map(row => row.performedByUserId),
  ).size

  const eventTypeCount = new Set(
    rows.map(row => row.eventType),
  ).size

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

    setFilters({
      ...form,
      search: form.search.trim(),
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

  function selectWorker(userId: string) {
    const next = {
      ...filters,
      userId,
      search: '',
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
      const report = buildReport(snapshot)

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
            <h2>Raport audytu magazynowego</h2>

            <p>
              Historia operacji jednostek logistycznych
              i pracowników.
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
            to="/pallets"
          >
            Palety LE
          </Link>

          <Link
            className="button-secondary"
            to="/reports/logistic-unit-movements"
          >
            Ruchy magazynowe
          </Link>

          <Link
            className="button-secondary"
            to="/reports/picking-workers"
          >
            Aktywność komisjonerów
          </Link>
        </div>

        <p className="wms-report-info">
          Raport obejmuje zdarzenia zarejestrowane
          od momentu wdrożenia audytu.
          Daty prezentowane są w lokalnej strefie
          czasowej. Dane osobowe pracowników
          pochodzą z aktualnego rejestru użytkowników.
        </p>

        <form
          className="wms-document-report-filters"
          onSubmit={applyFilters}
        >
          <div className="field">
            <label htmlFor="audit-search">
              Paleta, pracownik, lokalizacja lub uwagi
            </label>

            <input
              id="audit-search"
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
            <label htmlFor="audit-pallet">
              ID palety
            </label>

            <input
              id="audit-pallet"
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
            <label htmlFor="audit-event-type">
              Rodzaj operacji
            </label>

            <select
              id="audit-event-type"
              value={form.eventType}
              onChange={event => setForm(current => ({
                ...current,
                eventType: event.target.value,
              }))}
            >
              <option value="">
                Wszystkie operacje
              </option>

              {eventTypes.map(item => (
                <option
                  key={item.value}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="audit-user">
              ID pracownika
            </label>

            <input
              id="audit-user"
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
            <label htmlFor="audit-date-from">
              Data od
            </label>

            <input
              id="audit-date-from"
              type="date"
              value={form.dateFrom}
              onChange={event => setForm(current => ({
                ...current,
                dateFrom: event.target.value,
              }))}
            />
          </div>

          <div className="field">
            <label htmlFor="audit-date-to">
              Data do
            </label>

            <input
              id="audit-date-to"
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
            <span>Zdarzenia</span>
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
            <span>Użytkownicy w rejestrze</span>
            <strong>
              {loading ? '…' : snapshot ? workerCount : '—'}
            </strong>
          </div>

          <div>
            <span>Rodzaje operacji</span>
            <strong>
              {loading ? '…' : snapshot ? eventTypeCount : '—'}
            </strong>
          </div>
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport i wydruk</strong>

            <small>
              Limit {MAX_ROWS} zdarzeń.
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
          <p
            className="wms-report-muted"
            role="status"
          >
            Pobieranie raportu audytowego...
          </p>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="wms-report-empty">
            Brak zdarzeń dla wybranych filtrów.
          </div>
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            <p className="wms-report-muted">
              Liczba zdarzeń: {rows.length}.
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

                          <button
                            type="button"
                            className="button-secondary receipt-small-button"
                            onClick={() =>
                              selectWorker(row.performedByUserId)
                            }
                          >
                            Filtruj pracownika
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

      </section>
    </div>
  )
}
