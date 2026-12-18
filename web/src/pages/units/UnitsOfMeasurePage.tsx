
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { getUserFacingErrorMessage,
  readApiError,
  type PagedResult,
} from '../shared/goodsReceiptsApi'
import '../products/ProductsPage.css'
import '../products/ProductCreateForm.css'

// Opisuję dane dotyczące jednostek miary.
type Unit = {
  id: number
  code: string
  name: string
  symbol: string
  isActive: boolean
}

// Opisuję dane przekazywane do widoku jednostek miary.
type Props = {
  token: string
  canEditUnits: boolean
  onUnauthorized: () => void
}

// Opisuję dane dotyczące jednostek miary.
type SortBy = 'code' | 'name' | 'symbol'

const PAGE_SIZE = 8

// Obsługuję jednostkę miary.
export default function UnitsOfMeasurePage({
  token,
  canEditUnits,
  onUnauthorized,
}: Props) {
  const location = useLocation()
  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  const [data, setData] = useState<PagedResult<Unit> | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [sortBy, setSortBy] = useState<SortBy>('name')
  const [descending, setDescending] = useState(false)
  const [reload, setReload] = useState(0)

  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const mutationInProgress = useRef(false)

  // Odświeżam dane dotyczące jednostek miary.
  function refresh() {
    setReload(current => current + 1)
  }

  // Pobieram dane jednostek miary i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram jednostkę miary.
    async function loadUnits() {
      setLoading(true)
      setError(null)
      setData(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
        SortBy: sortBy,
        Descending: String(descending),
      })

      if (search) params.set('Search', search)

      if (status !== 'all') {
        params.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/units-of-measure?${params}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          },
        )

        if (controller.signal.aborted) return

        if (response.status === 401) {
          onUnauthorized()
          return
        }

        if (!response.ok) {
          throw new Error(
            await readApiError(
              response,
              'Nie udało się pobrać jednostek miary',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<Unit>

        if (controller.signal.aborted) return

        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE),
        )

        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setData(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania jednostek miary.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadUnits()
    return () => controller.abort()
  }, [
    token, page, search, status,
    sortBy, descending, reload, onUnauthorized,
  ])

  // Obsługuję proces jednostek miary.
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  // Obsługuję proces jednostek miary.
  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setSortBy('name')
    setDescending(false)
    setPage(1)
  }

  // Aktualizuję dane dotyczące jednostek miary.
  async function toggleActive(unit: Unit) {
    if (
      !canEditUnits ||
      mutationInProgress.current ||
      busyId !== null
    ) {
      return
    }

    if (!window.confirm(
      `${unit.isActive ? 'Dezaktywować' : 'Aktywować'} ` +
      `jednostkę ${unit.code} (${unit.symbol})?`,
    )) {
      return
    }

    mutationInProgress.current = true
    setBusyId(unit.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (unit.isActive) {
        // DELETE wykonuje dezaktywację, nie usuwa
        // fizycznie jednostki z bazy danych.
        response = await fetch(
          `/api/units-of-measure/${unit.id}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )
      } else {
        // Przed reaktywacją pobieramy aktualne dane.
        const currentResponse = await fetch(
          `/api/units-of-measure/${unit.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )

        if (currentResponse.status === 401) {
          onUnauthorized()
          return
        }

        if (!currentResponse.ok) {
          throw new Error(
            await readApiError(
              currentResponse,
              'Nie udało się sprawdzić jednostki',
            ),
          )
        }

        const current =
          await currentResponse.json() as Unit

        response = await fetch(
          `/api/units-of-measure/${unit.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              code: current.code,
              name: current.name,
              symbol: current.symbol,
              isActive: true,
            }),
          },
        )
      }

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) {
          throw new Error(
            'Serwer zgłosił błąd. Operacja mogła się ' +
            'powieść. Odśwież listę i sprawdź status.',
          )
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się zmienić statusu jednostki',
          ),
        )
      }

      setSuccess(
        `Jednostka ${unit.code} została ` +
        (unit.isActive ? 'dezaktywowana.' : 'aktywowana.'),
      )

      refresh()
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Połączenie zostało przerwane. ' +
            'Sprawdź status jednostki przed ponowieniem.'
          : getUserFacingErrorMessage(err, 'Błąd zmiany statusu.'),
      )
    } finally {
      mutationInProgress.current = false
      setBusyId(null)
    }
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Jednostki miary</h2>
        </div>

        <div className="panel-heading-actions">
          {canEditUnits && (
            <Link
              className="button-primary"
              to="/units/new"
            >
              + Dodaj jednostkę
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading || busyId !== null}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      {(success || notice) && (
        <div className="product-success" role="status">
          {success || notice}
        </div>
      )}

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <form className="product-filters" onSubmit={submitSearch}>
        <div className="filter-search">
          <label htmlFor="unit-search">Szukaj</label>
          <input
            id="unit-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod, nazwa lub symbol"
            onChange={event => setSearchInput(event.target.value)}
          />
        </div>

        <div className="filter-status">
          <label htmlFor="unit-status">Status</label>
          <select
            id="unit-status"
            value={status}
            onChange={event => {
              setStatus(event.target.value)
              setPage(1)
            }}
          >
            <option value="all">Wszystkie</option>
            <option value="active">Aktywne</option>
            <option value="inactive">Nieaktywne</option>
          </select>
        </div>

        <div className="filter-status">
          <label htmlFor="unit-sort">Sortowanie</label>
          <select
            id="unit-sort"
            value={sortBy}
            onChange={event => {
              setSortBy(event.target.value as SortBy)
              setPage(1)
            }}
          >
            <option value="name">Nazwa</option>
            <option value="code">Kod</option>
            <option value="symbol">Symbol</option>
          </select>
        </div>

        <div className="filter-status">
          <label htmlFor="unit-direction">Kierunek</label>
          <select
            id="unit-direction"
            value={descending ? 'desc' : 'asc'}
            onChange={event => {
              setDescending(event.target.value === 'desc')
              setPage(1)
            }}
          >
            <option value="asc">Rosnąco</option>
            <option value="desc">Malejąco</option>
          </select>
        </div>

        <button type="submit" className="button-primary">
          Szukaj
        </button>

        <button
          type="button"
          className="button-secondary"
          onClick={clearFilters}
        >
          Wyczyść
        </button>
      </form>

      <p className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie jednostek...'
          : error
            ? 'Nie udało się pobrać listy.'
            : `Znaleziono: ${totalCount}`}
      </p>

      {!loading && !error && data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak jednostek miary</strong>
          <p>Nie znaleziono danych dla wybranych filtrów.</p>
        </div>
      )}

      {!loading && !error && data &&
        data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kod</th>
                <th>Nazwa</th>
                <th>Symbol</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map(unit => (
                <tr key={unit.id}>
                  <td><Link to={`/units/${unit.id}`}><strong>{unit.code}</strong></Link></td>
                  <td>{unit.name}</td>
                  <td>{unit.symbol}</td>
                  <td>
                    <span
                      className={
                        `status-pill ${
                          unit.isActive
                            ? 'active'
                            : 'inactive'
                        }`
                      }
                    >
                      {unit.isActive
                        ? 'Aktywna'
                        : 'Nieaktywna'}
                    </span>
                  </td>
                  <td>
                    {canEditUnits ? (
                      <div className="product-row-actions">
                        <Link
                          to={`/units/${unit.id}/edit`}
                          className={
                            'button-secondary product-small-button'
                          }
                        >
                          Edytuj
                        </Link>

                        <button
                          type="button"
                          className={
                            unit.isActive
                              ? 'product-danger-button'
                              : 'product-activate-button'
                          }
                          disabled={
                            busyId !== null || loading
                          }
                          onClick={() =>
                            void toggleActive(unit)}
                        >
                          {busyId === unit.id
                            ? 'Zapisywanie...'
                            : unit.isActive
                              ? 'Dezaktywuj'
                              : 'Aktywuj'}
                        </button>
                      </div>
                    ) : (
                      <Link to={`/units/${unit.id}`} className="button-secondary">Szczegóły</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && totalCount > 0 && (
        <div className="pagination">
          <span>
            Strona {page} z {totalPages}
          </span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || busyId !== null}
              onClick={() =>
                setPage(current => Math.max(1, current - 1))}
            >
              Poprzednia
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={page >= totalPages || busyId !== null}
              onClick={() =>
                setPage(current =>
                  Math.min(totalPages, current + 1))}
            >
              Następna
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
