
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { getUserFacingErrorMessage, readApiError, type PagedResult } from '../shared/goodsReceiptsApi'
import './WarehousesPage.css'

// Opisuję dane dotyczące magazynów.
type Warehouse = {
  id: number
  code: string
  name: string
  isActive: boolean
}

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  token: string
  canEditWarehouses: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Obsługuję magazyn.
export default function WarehousesListPage({
  token,
  canEditWarehouses,
  onUnauthorized,
}: Props) {
  const location = useLocation()
  const routeNotice = (
    location.state as { notice?: string } | null
  )?.notice

  const [data, setData] = useState<PagedResult<Warehouse> | null>(null)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [busyId, setBusyId] = useState<number | null>(null)
  const mutationInProgress = useRef(false)

  // Odświeżam dane dotyczące magazynów.
  function refresh() {
    setReload(current => current + 1)
  }

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setLoading(true)
      setListError(null)
      setData(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
      })

      if (search) params.set('Search', search)

      if (status !== 'all') {
        params.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/warehouses?${params}`,
          {
            headers: { Authorization: `Bearer ${token}` },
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
              'Nie udało się pobrać magazynów',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<Warehouse>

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

        setListError(
          getUserFacingErrorMessage(err, 'Błąd pobierania magazynów.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, page, search, status, reload, onUnauthorized])

  // Obsługuję zdarzenie dotyczące magazynów.
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  // Obsługuję proces magazynów.
  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setPage(1)
  }

  // Aktualizuję dane dotyczące magazynów.
  async function changeStatus(warehouse: Warehouse) {
    if (!canEditWarehouses || mutationInProgress.current) return

    if (
      warehouse.isActive &&
      !window.confirm(
        `Dezaktywować magazyn ${warehouse.code} — ${warehouse.name}?`,
      )
    ) {
      return
    }

    mutationInProgress.current = true
    setBusyId(warehouse.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (warehouse.isActive) {
        response = await fetch(
          `/api/warehouses/${warehouse.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          },
        )
      } else {
        const detailResponse = await fetch(
          `/api/warehouses/${warehouse.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        )

        if (detailResponse.status === 401) {
          onUnauthorized()
          return
        }

        if (!detailResponse.ok) {
          throw new Error(
            await readApiError(
              detailResponse,
              'Nie udało się sprawdzić magazynu',
            ),
          )
        }

        const current =
          await detailResponse.json() as Warehouse

        if (current.isActive) {
          setSuccess(`Magazyn ${current.code} jest już aktywny.`)
          return
        }

        response = await fetch(
          `/api/warehouses/${warehouse.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              code: current.code,
              name: current.name,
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
        throw new Error(
          await readApiError(
            response,
            'Nie udało się zmienić statusu magazynu',
          ),
        )
      }

      setSuccess(
        `Magazyn ${warehouse.code} został ${
          warehouse.isActive ? 'dezaktywowany' : 'aktywowany'
        }.`,
      )
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Utracono połączenie. Sprawdź aktualny status magazynu przed ponowieniem operacji.'
          : getUserFacingErrorMessage(err, 'Błąd zmiany statusu magazynu.'),
      )
    } finally {
      mutationInProgress.current = false
      setBusyId(null)
      refresh()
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
          <h2>Magazyny</h2>
        </div>

        <div className="warehouse-heading-actions">
          {canEditWarehouses && (
            <Link className="button-primary" to="/warehouses/new">
              + Dodaj magazyn
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      {(success || routeNotice) && (
        <div className="warehouse-success" role="status">
          {success || routeNotice}
        </div>
      )}

      {listError && (
        <div className="error-message" role="alert">
          {listError}
        </div>
      )}

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      <form className="warehouse-filters" onSubmit={handleSearch}>
        <div className="warehouse-field warehouse-search">
          <label htmlFor="warehouse-search">Szukaj magazynu</label>
          <input
            id="warehouse-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod lub nazwa"
            onChange={event => setSearchInput(event.target.value)}
          />
        </div>

        <div className="warehouse-field warehouse-status">
          <label htmlFor="warehouse-status">Status</label>
          <select
            id="warehouse-status"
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

      <div className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie magazynów...'
          : listError
            ? 'Błąd pobierania listy.'
            : `Znaleziono: ${totalCount}`}
      </div>

      {!loading && !listError && data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak magazynów</strong>
          <p>Nie znaleziono magazynów dla wybranych filtrów.</p>
        </div>
      )}

      {!loading && !listError && data && data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Kod</th>
                <th>Nazwa</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map(warehouse => (
                <tr key={warehouse.id}>
                  <td>{warehouse.id}</td>
                  <td><strong>{warehouse.code}</strong></td>
                  <td>{warehouse.name}</td>
                  <td>
                    <span className={
                      warehouse.isActive
                        ? 'status-pill active'
                        : 'status-pill inactive'
                    }>
                      {warehouse.isActive
                        ? 'Aktywny'
                        : 'Nieaktywny'}
                    </span>
                  </td>

                  <td>
                    <div className="warehouse-row-actions">
                      <Link
                        className="button-secondary warehouse-small-button"
                        to={`/warehouses/${warehouse.id}`}
                      >
                        Szczegóły
                      </Link>

                      {canEditWarehouses && (
                        <>
                          <Link
                            className="button-secondary warehouse-small-button"
                            to={`/warehouses/${warehouse.id}/edit`}
                          >
                            Edytuj
                          </Link>

                          <button
                            type="button"
                            className={
                              warehouse.isActive
                                ? 'warehouse-danger-button'
                                : 'warehouse-activate-button'
                            }
                            disabled={busyId !== null || loading}
                            onClick={() =>
                              void changeStatus(warehouse)}
                          >
                            {busyId === warehouse.id
                              ? 'Zapisywanie...'
                              : warehouse.isActive
                                ? 'Dezaktywuj'
                                : 'Aktywuj'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !listError && data && totalCount > 0 && (
        <div className="pagination">
          <span>Strona {page} z {totalPages}</span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || loading || busyId !== null}
              onClick={() =>
                setPage(current => Math.max(1, current - 1))}
            >
              Poprzednia
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={page >= totalPages || loading || busyId !== null}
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
