
import {
  useEffect,
  useState,
  type FormEvent,
} from 'react'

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

type AuditRow = {
  id: number
  eventType: number | string
  occurredAtUtc: string
  performedByUserId: string
  performedByEmail: string | null
  targetUserId: string
  targetUserEmail: string
  targetUserFullName: string
  previousValue: string | null
  newValue: string | null
  note: string | null
}

type Filters = {
  eventType: string
  search: string
  targetUserId: string
  performedByUserId: string
  dateFrom: string
  dateTo: string
}

type Snapshot = {
  rows: AuditRow[]
  filters: Filters
  generatedAt: string
}

const MAX_ROWS = 5000
const PAGE_SIZE = 100
const PREVIEW_SIZE = 25

const emptyFilters: Filters = {
  eventType: '',
  search: '',
  targetUserId: '',
  performedByUserId: '',
  dateFrom: '',
  dateTo: '',
}

const eventTypes = [
  {
    id: 1,
    value: 'UserCreated',
    label: 'Utworzenie użytkownika',
  },
  {
    id: 2,
    value: 'RoleChanged',
    label: 'Zmiana roli',
  },
  {
    id: 3,
    value: 'AccountActivated',
    label: 'Aktywacja konta',
  },
  {
    id: 4,
    value: 'AccountDeactivated',
    label: 'Dezaktywacja konta',
  },
  {
    id: 5,
    value: 'PasswordReset',
    label: 'Reset hasła',
  },
  {
    id: 6,
    value: 'AccountUnlocked',
    label: 'Odblokowanie konta',
  },
  {
    id: 7,
    value: 'SessionsRevoked',
    label: 'Unieważnienie sesji',
  },
  {
    id: 8,
    value: 'LoginSucceeded',
    label: 'Poprawne logowanie',
  },
  {
    id: 9,
    value: 'LoginFailed',
    label: 'Nieudane logowanie',
  },
  {
    id: 10,
    value: 'LoginBlocked',
    label: 'Zablokowana próba logowania',
  },
  {
    id: 11,
    value: 'AccountLocked',
    label: 'Automatyczna blokada konta',
  },
  {
    id: 12,
    value: 'PasswordChanged',
    label: 'Zmiana własnego hasła',
  },
  {
    id: 13,
    value: 'PasswordChangeFailed',
    label: 'Nieudana zmiana hasła',
  },
]

const columns = [
  'ID zdarzenia',
  'Data operacji',
  'Rodzaj zdarzenia',
  'Wykonawca',
  'ID wykonawcy',
  'Użytkownik',
  'E-mail użytkownika',
  'ID użytkownika',
  'Poprzednia wartość',
  'Nowa wartość',
  'Uwagi',
]

function eventCode(
  value: number | string,
): string {
  return eventTypes.find(item =>
    item.id === Number(value) ||
    item.value === value
  )?.value ?? String(value)
}

function eventLabel(
  value: number | string,
): string {
  const code = eventCode(value)

  return eventTypes.find(item =>
    item.value === code
  )?.label ?? code
}

function dateLabel(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('pl-PL')
}

function isNullableString(
  value: unknown,
): boolean {
  return value === null ||
    typeof value === 'string'
}

function isValidRow(row: AuditRow): boolean {
  return !!row &&
    Number.isSafeInteger(row.id) &&
    row.id > 0 &&
    eventTypes.some(item =>
      item.value === eventCode(row.eventType)
    ) &&
    typeof row.occurredAtUtc === 'string' &&
    Number.isFinite(
      Date.parse(row.occurredAtUtc)
    ) &&
    typeof row.performedByUserId === 'string' &&
    isNullableString(row.performedByEmail) &&
    typeof row.targetUserId === 'string' &&
    typeof row.targetUserEmail === 'string' &&
    typeof row.targetUserFullName === 'string' &&
    isNullableString(row.previousValue) &&
    isNullableString(row.newValue) &&
    isNullableString(row.note)
}

function actorLabel(row: AuditRow): string {
  return row.performedByEmail ||
    row.performedByUserId ||
    'Nieuwierzytelniony'
}

function targetLabel(row: AuditRow): string {
  return row.targetUserFullName ||
    row.targetUserEmail ||
    row.targetUserId ||
    'Nieznane konto'
}

function rowCells(row: AuditRow): ReportCell[] {
  return [
    String(row.id),
    dateLabel(row.occurredAtUtc),
    eventLabel(row.eventType),
    actorLabel(row),
    row.performedByUserId || null,
    targetLabel(row),
    row.targetUserEmail || null,
    row.targetUserId || null,
    row.previousValue,
    row.newValue,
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

  if (filters.eventType) {
    params.set(
      'EventType',
      filters.eventType,
    )
  }

  if (filters.search) {
    params.set(
      'Search',
      filters.search,
    )
  }

  if (filters.targetUserId) {
    params.set(
      'TargetUserId',
      filters.targetUserId,
    )
  }

  if (filters.performedByUserId) {
    params.set(
      'PerformedByUserId',
      filters.performedByUserId,
    )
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
    const to = new Date(
      `${filters.dateTo}T00:00:00`,
    )

    to.setDate(to.getDate() + 1)

    params.set(
      'ToUtc',
      to.toISOString(),
    )
  }

  return params
}

async function loadAuditEvents(
  token: string,
  filters: Filters,
  signal: AbortSignal,
): Promise<AuditRow[]> {
  const rows: AuditRow[] = []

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
      `/api/reports/user-audit-events?${params}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
        signal,
      },
    )

    if (response.status === 401) {
      throw new SessionExpiredError()
    }

    if (response.status === 403) {
      throw new Error(
        'Raport jest dostępny wyłącznie ' +
        'dla uprawnionego Administratora.',
      )
    }

    if (!response.ok) {
      throw new Error(
        await readApiError(
          response,
          'Nie udało się pobrać raportu.',
        ),
      )
    }

    const result =
      await response.json() as PagedResult<AuditRow>

    if (
      !result ||
      !Array.isArray(result.items) ||
      !Number.isSafeInteger(result.totalCount) ||
      result.totalCount < 0 ||
      result.page !== page ||
      result.pageSize !== PAGE_SIZE ||
      result.items.length > PAGE_SIZE ||
      !result.items.every(isValidRow)
    ) {
      throw new Error(
        'API zwróciło nieprawidłowe dane.',
      )
    }

    if (result.totalCount > MAX_ROWS) {
      throw new Error(
        `Raport przekracza limit ${MAX_ROWS} zdarzeń. ` +
        'Zawęź zakres dat lub zastosuj filtry.',
      )
    }

    if (expectedCount === null) {
      expectedCount = result.totalCount
    }

    if (expectedCount !== result.totalCount) {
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
      'Niespójne dane raportu. Odśwież wyniki.',
    )
  }

  return rows
}

function buildReport(
  snapshot: Snapshot,
): TabularReport {
  const filters = snapshot.filters

  return {
    title: 'Raport administracyjny i bezpieczeństwa',

    filenamePrefix: 'raport_bezpieczenstwa',

    generatedAt: snapshot.generatedAt,

    subtitle: [
      'Poufne – do użytku Administratora.',

      `Rodzaj zdarzenia: ${
        filters.eventType
          ? eventLabel(filters.eventType)
          : 'Wszystkie'
      }`,

      `Szukana fraza: ${
        filters.search || 'Brak'
      }`,

      `ID użytkownika: ${
        filters.targetUserId || 'Wszyscy'
      }`,

      `ID wykonawcy: ${
        filters.performedByUserId || 'Wszyscy'
      }`,

      `Data od: ${
        filters.dateFrom || 'Bez ograniczenia'
      }`,

      `Data do: ${
        filters.dateTo || 'Bez ograniczenia'
      }`,

      'Daty zdarzeń w lokalnej strefie czasowej.',
    ],

    columns,

    rows: snapshot.rows.map(rowCells),
  }
}

export default function UserAuditReportPage({
  token,
  onUnauthorized,
}: Props) {
  const [form, setForm] =
    useState<Filters>({ ...emptyFilters })

  const [filters, setFilters] =
    useState<Filters>({ ...emptyFilters })

  const [snapshot, setSnapshot] =
    useState<Snapshot | null>(null)

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [filterError, setFilterError] =
    useState<string | null>(null)

  const [exportError, setExportError] =
    useState<string | null>(null)

  const [reload, setReload] =
    useState(0)

  const [previewPage, setPreviewPage] =
    useState(1)

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setSnapshot(null)
      setError(null)
      setExportError(null)

      try {
        const rows = await loadAuditEvents(
          token,
          filters,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setSnapshot({
          rows,
          filters: { ...filters },
          generatedAt: new Date().toISOString(),
        })

        setPreviewPage(1)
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

    void load()

    return () => controller.abort()
  }, [
    token,
    filters,
    reload,
    onUnauthorized,
  ])

  const rows = snapshot?.rows ?? []

  const successfulLogins = rows.filter(row =>
    eventCode(row.eventType) ===
      'LoginSucceeded'
  ).length

  const failedLogins = rows.filter(row =>
    eventCode(row.eventType) ===
      'LoginFailed'
  ).length

  const blockedEvents = rows.filter(row =>
    [
      'AccountLocked',
      'LoginBlocked',
    ].includes(eventCode(row.eventType))
  ).length

  const administrativeEvents = rows.filter(row =>
    eventTypes.some(type =>
      type.id <= 7 &&
      type.value === eventCode(row.eventType)
    )
  ).length

  const targetUserCount = new Set(
    rows
      .map(row => row.targetUserId)
      .filter(Boolean),
  ).size

  const pages = Math.max(
    1,
    Math.ceil(rows.length / PREVIEW_SIZE),
  )

  const visible = rows.slice(
    (previewPage - 1) * PREVIEW_SIZE,
    previewPage * PREVIEW_SIZE,
  )

  function updateField(
    key: keyof Filters,
    value: string,
  ) {
    setForm(current => ({
      ...current,
      [key]: value,
    }))
  }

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
        'Data końcowa nie może być ' +
        'wcześniejsza od początkowej.',
      )

      return
    }

    setFilterError(null)
    setSnapshot(null)
    setLoading(true)

    setFilters({
      ...form,
      search: form.search.trim(),
      targetUserId:
        form.targetUserId.trim(),
      performedByUserId:
        form.performedByUserId.trim(),
    })
  }

  function clearFilters() {
    setFilterError(null)
    setSnapshot(null)
    setLoading(true)

    setForm({ ...emptyFilters })
    setFilters({ ...emptyFilters })
  }

  function refresh() {
    setSnapshot(null)
    setLoading(true)

    setReload(current => current + 1)
  }

  function filterByUser(userId: string) {
    const next = {
      ...filters,
      targetUserId: userId,
      search: '',
    }

    setFilterError(null)
    setSnapshot(null)
    setLoading(true)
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

  const summary = [
    {
      label: 'Wszystkie zdarzenia',
      value: rows.length,
    },
    {
      label: 'Operacje administracyjne',
      value: administrativeEvents,
    },
    {
      label: 'Poprawne logowania',
      value: successfulLogins,
    },
    {
      label: 'Nieudane logowania',
      value: failedLogins,
    },
    {
      label: 'Zdarzenia blokady',
      value: blockedEvents,
    },
    {
      label: 'Różne konta docelowe',
      value: targetUserCount,
    },
  ]

  return (
    <div className="wms-report-page wms-document-report">
      <section className="panel">

        <div className="panel-heading">
          <div>
            <h2>
              Raport administracyjny
              i bezpieczeństwa
            </h2>

            <p>
              Historia zarządzania użytkownikami,
              logowania i bezpieczeństwa kont.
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
            to="/users"
          >
            Użytkownicy
          </Link>

          <Link
            className="button-secondary"
            to="/reports/logistic-unit-events"
          >
            Audyt magazynowy
          </Link>
        </div>

        <p className="wms-report-info">
          Raport zawiera poufne informacje
          administracyjne. Dostęp jest ograniczony
          do Administratora. Daty prezentowane
          są w lokalnej strefie czasowej.
        </p>

        <form
          className="wms-document-report-filters"
          onSubmit={applyFilters}
        >
          <div className="field">
            <label htmlFor="security-search">
              Szukaj
            </label>

            <input
              id="security-search"
              maxLength={100}
              value={form.search}
              placeholder="E-mail, nazwisko, uwagi..."
              onChange={event =>
                updateField(
                  'search',
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="security-type">
              Rodzaj zdarzenia
            </label>

            <select
              id="security-type"
              value={form.eventType}
              onChange={event =>
                updateField(
                  'eventType',
                  event.target.value,
                )
              }
            >
              <option value="">
                Wszystkie zdarzenia
              </option>

              {eventTypes.map(item => (
                <option
                  key={item.id}
                  value={item.value}
                >
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="security-target">
              ID użytkownika
            </label>

            <input
              id="security-target"
              maxLength={450}
              value={form.targetUserId}
              placeholder="Wszyscy użytkownicy"
              onChange={event =>
                updateField(
                  'targetUserId',
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="security-actor">
              ID wykonawcy
            </label>

            <input
              id="security-actor"
              maxLength={450}
              value={form.performedByUserId}
              placeholder="Wszyscy wykonawcy"
              onChange={event =>
                updateField(
                  'performedByUserId',
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="security-from">
              Data od
            </label>

            <input
              id="security-from"
              type="date"
              value={form.dateFrom}
              onChange={event =>
                updateField(
                  'dateFrom',
                  event.target.value,
                )
              }
            />
          </div>

          <div className="field">
            <label htmlFor="security-to">
              Data do
            </label>

            <input
              id="security-to"
              type="date"
              value={form.dateTo}
              onChange={event =>
                updateField(
                  'dateTo',
                  event.target.value,
                )
              }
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

        {[filterError, error, exportError]
          .filter(Boolean)
          .map((message, index) => (
            <div
              key={index}
              className="error-message"
              role="alert"
            >
              {message}
            </div>
          ))}

        <div
          className="wms-report-summary"
          aria-live="polite"
        >
          {summary.map(item => (
            <div key={item.label}>
              <span>{item.label}</span>

              <strong>
                {loading
                  ? '…'
                  : snapshot
                    ? item.value
                    : '—'}
              </strong>
            </div>
          ))}
        </div>

        <div className="wms-report-export">
          <div>
            <strong>Eksport i wydruk</strong>

            <small>
              Limit {MAX_ROWS} zdarzeń.
              Eksport obejmuje wszystkie
              pobrane wyniki raportu,
              nie tylko bieżącą stronę.
            </small>
          </div>

          <div className="wms-report-export-buttons">
            <button
              type="button"
              className="button-secondary"
              disabled={
                !snapshot ||
                loading ||
                !!error ||
                rows.length === 0
              }
              onClick={() => exportFile('xlsx')}
            >
              Excel (.xlsx)
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={
                !snapshot ||
                loading ||
                !!error ||
                rows.length === 0
              }
              onClick={() => exportFile('csv')}
            >
              CSV
            </button>

            <button
              type="button"
              className="button-primary"
              disabled={
                !snapshot ||
                loading ||
                !!error ||
                rows.length === 0
              }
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
            Pobieranie raportu bezpieczeństwa...
          </p>
        )}

        {!loading && snapshot &&
          rows.length === 0 && (
            <div className="wms-report-empty">
              Brak zdarzeń dla wybranych filtrów.
            </div>
          )}

        {!loading && snapshot &&
          rows.length > 0 && (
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
                        <th key={column}>
                          {column}
                        </th>
                      ))}

                      <th>Akcje</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visible.map(row => (
                      <tr key={row.id}>
                        {rowCells(row).map(
                          (value, index) => (
                            <td key={index}>
                              {value ?? '—'}
                            </td>
                          ),
                        )}

                        <td>
                          {row.targetUserId && (
                            <div className="wms-document-report-actions">
                              <Link
                                className="button-secondary receipt-small-button"
                                to={`/users/${encodeURIComponent(row.targetUserId)}`}
                              >
                                Konto
                              </Link>

                              <button
                                type="button"
                                className="button-secondary receipt-small-button"
                                onClick={() =>
                                  filterByUser(
                                    row.targetUserId,
                                  )
                                }
                              >
                                Historia konta
                              </button>
                            </div>
                          )}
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
                        setPreviewPage(
                          value => value - 1,
                        )
                      }
                    >
                      Poprzednia
                    </button>

                    <button
                      type="button"
                      className="button-secondary"
                      disabled={previewPage >= pages}
                      onClick={() =>
                        setPreviewPage(
                          value => value + 1,
                        )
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
