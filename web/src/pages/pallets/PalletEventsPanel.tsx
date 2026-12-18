import { getUserFacingErrorMessage } from '../shared/goodsReceiptsApi'

import { useEffect, useState, type FormEvent } from 'react'
import { formatDate, withUtcOffset } from '../shared/utcDate'
import './PalletEventsPanel.css'

// Wpis audytowy palety: kto, kiedy i co zrobił, z lokalizacjami i dokumentem przyjęcia.
type LogisticUnitEvent = {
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

type PagedResult<T> = {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

type Filters = {
  eventType: string
  userId: string
  from: string
  to: string
}

type Props = {
  token: string
  palletId: number
  palletCode: string
  reloadVersion: number
  onUnauthorized: () => void
}

// Na osi czasu pokazuję jedno zdarzenie na stronę.
const PAGE_SIZE = 1

const EMPTY_FILTERS: Filters = {
  eventType: '',
  userId: '',
  from: '',
  to: '',
}

// Słownik typów zdarzeń z API i ich polskich nazw do filtra i osi czasu.
const EVENT_TYPES = [
  { value: 'Created', label: 'Utworzenie palety' },
  { value: 'Received', label: 'Przyjęcie towaru' },
  { value: 'Stored', label: 'Odłożenie palety' },
  { value: 'Moved', label: 'Przemieszczenie palety' },
  { value: 'Picked', label: 'Pobranie produktu' },
  { value: 'Shipped', label: 'Wysłanie palety' },
]

function eventLabel(value: string): string {
  return EVENT_TYPES.find(item => item.value === value)?.label
    ?? value
}

// Zamieniam lokalną datę z pola na UTC; dla daty "do" biorę początek kolejnego dnia.
function dateToUtc(
  value: string,
  nextDay = false
): string {
  const date = new Date(`${value}T00:00:00`)

  if (nextDay) {
    date.setDate(date.getDate() + 1)
  }

  return date.toISOString()
}

// Historia audytowa palety z filtrami po typie zdarzenia, pracowniku i zakresie dat.
export default function PalletEventsPanel({
  token,
  palletId,
  palletCode,
  reloadVersion,
  onUnauthorized,
}: Props) {
  // W draft trzymam to, co wpisano w formularzu, a w filters to, co faktycznie wysyłam do API.
  const [draft, setDraft] = useState<Filters>({
    ...EMPTY_FILTERS,
  })

  const [filters, setFilters] = useState<Filters>({
    ...EMPTY_FILTERS,
  })

  const [data, setData] =
    useState<PagedResult<LogisticUnitEvent> | null>(null)

  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [filterError, setFilterError] =
    useState<string | null>(null)

  // Pobieram stronę zdarzeń palety z aktualnymi filtrami.
  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError(null)
      setData(null)

      try {
        const params = new URLSearchParams({
          Page: String(page),
          PageSize: String(PAGE_SIZE),
        })

        if (filters.eventType) {
          params.set('EventType', filters.eventType)
        }

        if (filters.userId) {
          params.set('UserId', filters.userId)
        }

        if (filters.from) {
          params.set(
            'FromUtc',
            dateToUtc(filters.from)
          )
        }

        if (filters.to) {
          params.set(
            'ToUtc',
            dateToUtc(filters.to, true)
          )
        }

        const response = await fetch(
          `/api/logistic-units/${palletId}/events?${params}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        )

        if (controller.signal.aborted) return

        if (response.status === 401) {
          onUnauthorized()
          return
        }

        // Dla 403 i 404 pokazuję własne, czytelniejsze komunikaty.
        if (response.status === 403) {
          throw new Error(
            'Nie masz uprawnień do historii audytowej palety.'
          )
        }

        if (response.status === 404) {
          throw new Error(
            'Nie znaleziono wskazanej palety.'
          )
        }

        if (!response.ok) {
          // Próbuję wyciągnąć opis błędu z ProblemDetails, a jak się nie da, podaję kod HTTP.
          const problem = await response
            .json()
            .catch(() => null) as {
              detail?: string
              title?: string
            } | null

          throw new Error(
            problem?.detail ||
            problem?.title ||
            `Błąd pobierania historii (HTTP ${response.status}).`
          )
        }

        const result = (await response.json()) as
          PagedResult<LogisticUnitEvent>

        if (controller.signal.aborted) return

        setData(result)

        // Jeśli po zmianie filtrów strona wypadła poza zakres, przechodzę na ostatnią.
        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE)
        )

        if (page > lastPage) {
          setPage(lastPage)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            getUserFacingErrorMessage(err, 'Nie udało się pobrać historii.')
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    // StrictMode może od razu wycofać pierwszy efekt przed ponownym montażem.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load()
    })

    return () => controller.abort()
  }, [
    token,
    palletId,
    filters,
    page,
    reload,
    reloadVersion,
    onUnauthorized,
  ])

  // Sprawdzam zakres dat i dopiero wtedy przenoszę szkic filtrów do zapytania.
  function applyFilters(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setFilterError(null)

    if (
      draft.from &&
      draft.to &&
      draft.from > draft.to
    ) {
      setFilterError(
        'Data końcowa nie może być wcześniejsza od początkowej.'
      )
      return
    }

    setPage(1)

    setFilters({
      ...draft,
      userId: draft.userId.trim(),
    })
  }

  // Resetuję szkic i aktywne filtry oraz wracam na pierwszą stronę.
  function clearFilters() {
    setDraft({ ...EMPTY_FILTERS })
    setFilters({ ...EMPTY_FILTERS })
    setFilterError(null)
    setPage(1)
  }

  const totalCount = data?.totalCount ?? 0

  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE)
  )

  return (
    <section className="pallet-events">
      <div className="pallet-events-heading">
        <div>
          <h3>Historia palety {palletCode}</h3>
        </div>

        <button
          type="button"
          className="button-secondary"
          disabled={loading}
          onClick={() =>
            setReload(value => value + 1)
          }
        >
          Odśwież
        </button>
      </div>

      <form
        className="pallet-events-filters"
        onSubmit={applyFilters}
      >
        <label>
          Rodzaj zdarzenia

          <select
            value={draft.eventType}
            onChange={event =>
              setDraft(previous => ({
                ...previous,
                eventType: event.target.value,
              }))
            }
          >
            <option value="">
              Wszystkie zdarzenia
            </option>

            {EVENT_TYPES.map(item => (
              <option
                key={item.value}
                value={item.value}
              >
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          ID pracownika

          <input
            value={draft.userId}
            maxLength={450}
            placeholder="Identyfikator użytkownika"
            onChange={event =>
              setDraft(previous => ({
                ...previous,
                userId: event.target.value,
              }))
            }
          />
        </label>

        <label>
          Data od

          <input
            type="date"
            value={draft.from}
            onChange={event =>
              setDraft(previous => ({
                ...previous,
                from: event.target.value,
              }))
            }
          />
        </label>

        <label>
          Data do

          <input
            type="date"
            value={draft.to}
            onChange={event =>
              setDraft(previous => ({
                ...previous,
                to: event.target.value,
              }))
            }
          />
        </label>

        <div className="pallet-events-actions">
          <button
            type="submit"
            className="button-primary"
            disabled={loading}
          >
            Filtruj
          </button>

          <button
            type="button"
            className="button-secondary"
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

      {loading && (
        <p role="status" className="pallet-events-empty">
          Pobieranie historii palety...
        </p>
      )}

      {!loading && !error && data && (
        <>
          <div className="pallet-events-summary">
            Liczba zdarzeń: <strong>{totalCount}</strong>
          </div>

          {data.items.length === 0 ? (
            <div className="pallet-events-empty">
              Brak zdarzeń dla wybranych filtrów.
            </div>
          ) : (
            <ol className="pallet-events-timeline">
              {data.items.map(item => (
                <li
                  key={item.id}
                  className="pallet-event"
                >
                  <span
                    aria-hidden="true"
                    className={
                      `pallet-event-dot pallet-event-dot-${item.eventType.toLowerCase()}`
                    }
                  />

                  <article className="pallet-event-content">
                    <div className="pallet-event-header">
                      <strong>
                        {eventLabel(item.eventType)}
                      </strong>

                      <time dateTime={withUtcOffset(item.occurredAtUtc)}>
                        {formatDate(item.occurredAtUtc)}
                      </time>
                    </div>

                    <div className="pallet-event-user">
                      Pracownik:{' '}

                      <strong>
                        {item.performedByFullName ||
                          item.performedByUserName ||
                          'Użytkownik nieznany'}
                      </strong>

                      {item.performedByUserName &&
                        item.performedByFullName && (
                          <span>
                            {' '}
                            ({item.performedByUserName})
                          </span>
                        )}

                      <button
                        type="button"
                        className="pallet-event-user-filter"
                        onClick={() => {
                          const next = {
                            ...draft,
                            userId: item.performedByUserId,
                          }

                          setDraft(next)
                          setFilters({
                            ...filters,
                            userId: item.performedByUserId,
                          })
                          setFilterError(null)
                          setPage(1)
                        }}
                      >
                        Filtruj pracownika
                      </button>
                    </div>

                    {(item.fromLocationCode ||
                      item.toLocationCode) && (
                      <div className="pallet-event-location">
                        {item.fromLocationCode &&
                          item.toLocationCode ? (
                            <>
                              {item.fromLocationCode}
                              {' → '}
                              {item.toLocationCode}
                            </>
                          ) : item.toLocationCode ? (
                            <>
                              Lokalizacja docelowa:{' '}
                              {item.toLocationCode}
                            </>
                          ) : (
                            <>
                              Lokalizacja źródłowa:{' '}
                              {item.fromLocationCode}
                            </>
                          )}
                      </div>
                    )}

                    {item.goodsReceiptNumber && (
                      <div className="pallet-event-document">
                        Przyjęcie:{' '}
                        {item.goodsReceiptNumber}
                      </div>
                    )}

                    {item.note && (
                      <div className="pallet-event-note">
                        {item.note}
                      </div>
                    )}
                  </article>
                </li>
              ))}
            </ol>
          )}

          <div className="pallet-events-pagination">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || loading}
              onClick={() =>
                setPage(value => value - 1)
              }
            >
              Poprzednia
            </button>

            <span>
              Strona {page} z {totalPages}
            </span>

            <button
              type="button"
              className="button-secondary"
              disabled={page >= totalPages || loading}
              onClick={() =>
                setPage(value => value + 1)
              }
            >
              Następna
            </button>
          </div>
        </>
      )}
    </section>
  )
}
