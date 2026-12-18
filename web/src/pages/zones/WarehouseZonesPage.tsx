
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type Warehouse,
  type PagedResult,
} from '../shared/goodsReceiptsApi'
import './WarehouseZonesPage.css'

// Opisuję dane dotyczące magazynów.
type Zone = {
  id: number
  warehouseId: number
  warehouseCode: string
  code: string
  name: string
  isActive: boolean
}

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  token: string
  canEditZones: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Obsługuję magazyn.
export default function WarehouseZonesPage({
  token,
  canEditZones,
  onUnauthorized,
}: Props) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()

  const rawId = Number(params.get('warehouseId') ?? 0)
  const warehouseId =
    Number.isSafeInteger(rawId) && rawId > 0 ? rawId : 0

  const routeNotice = (
    location.state as { notice?: string } | null
  )?.notice

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehousesLoading, setWarehousesLoading] = useState(true)
  const [warehousesError, setWarehousesError] =
    useState<string | null>(null)

  const [data, setData] = useState<PagedResult<Zone> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [busyId, setBusyId] = useState<number | null>(null)
  const mutationInProgress = useRef(false)

  const selectedWarehouse =
    warehouses.find(item => item.id === warehouseId) ?? null

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setWarehousesLoading(true)
      setWarehousesError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setWarehouses(result)

        if (
          result.length > 0 &&
          !result.some(item => item.id === warehouseId)
        ) {
          const fallback =
            result.find(item => item.isActive)?.id ??
            result[0].id

          setParams({ warehouseId: String(fallback) }, {
            replace: true,
          })
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setWarehousesError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać magazynów.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setWarehousesLoading(false)
        }
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, warehouseId, setParams, onUnauthorized])

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram strefę.
    async function loadZones() {
      setData(null)
      setError(null)

      if (warehouseId <= 0) {
        setLoading(false)
        return
      }

      setLoading(true)

      const query = new URLSearchParams({
        WarehouseId: String(warehouseId),
        Page: String(page),
        PageSize: String(PAGE_SIZE),
      })

      if (search) query.set('Search', search)

      if (status !== 'all') {
        query.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/warehouse-zones?${query}`,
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
              'Nie udało się pobrać stref',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<Zone>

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
          getUserFacingErrorMessage(err, 'Błąd pobierania stref.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadZones()
    return () => controller.abort()
  }, [
    token,
    warehouseId,
    page,
    search,
    status,
    reload,
    onUnauthorized,
  ])

  // Aktualizuję magazyn.
  function changeWarehouse(id: number) {
    setParams({ warehouseId: String(id) })
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setPage(1)
    setSuccess(null)
    setActionError(null)
  }

  // Odświeżam dane dotyczące magazynów.
  function refresh() {
    setReload(value => value + 1)
  }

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
  async function changeStatus(zone: Zone) {
    if (!canEditZones || mutationInProgress.current) return

    if (!zone.isActive && !selectedWarehouse?.isActive) {
      setActionError('Nie można aktywować strefy w nieaktywnym magazynie.')
      return
    }

    if (
      zone.isActive &&
      !window.confirm(
        `Dezaktywować strefę ${zone.code} — ${zone.name}?`,
      )
    ) {
      return
    }

    mutationInProgress.current = true
    setBusyId(zone.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (zone.isActive) {
        response = await fetch(
          `/api/warehouse-zones/${zone.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          },
        )
      } else {
        const detailResponse = await fetch(
          `/api/warehouse-zones/${zone.id}`,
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
              'Nie udało się pobrać strefy',
            ),
          )
        }

        const current = await detailResponse.json() as Zone

        if (current.isActive) {
          setSuccess(`Strefa ${current.code} jest już aktywna.`)
          return
        }

        response = await fetch(
          `/api/warehouse-zones/${zone.id}`,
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
            'Nie udało się zmienić statusu strefy',
          ),
        )
      }

      setSuccess(
        `Strefa ${zone.code} została ${
          zone.isActive ? 'dezaktywowana' : 'aktywowana'
        }.`,
      )
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Utracono połączenie. Sprawdź aktualny status przed ponowieniem.'
          : getUserFacingErrorMessage(err, 'Błąd zmiany statusu strefy.'),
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
          <h2>Strefy magazynowe</h2>
        </div>

        <div className="zones-heading-actions">
          {canEditZones && selectedWarehouse?.isActive && (
            <Link
              className="button-primary"
              to={`/warehouses/zones/new?warehouseId=${warehouseId}`}
            >
              + Dodaj strefę
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading || warehouseId === 0}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      <div className="zones-warehouse-picker">
        <label htmlFor="zones-warehouse">
          Wybierz magazyn
        </label>

        <select
          id="zones-warehouse"
          value={warehouseId}
          disabled={warehousesLoading || busyId !== null}
          onChange={event =>
            changeWarehouse(Number(event.target.value))}
        >
          {warehouses.length === 0 && (
            <option value={0}>
              {warehousesLoading
                ? 'Pobieranie magazynów...'
                : 'Brak magazynów'}
            </option>
          )}

          {warehouses.map(warehouse => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.code} — {warehouse.name}
              {warehouse.isActive ? '' : ' (nieaktywny)'}
            </option>
          ))}
        </select>
      </div>

      {selectedWarehouse && !selectedWarehouse.isActive && (
        <div className="zones-notice">
          Ten magazyn jest nieaktywny.
          Nie można w nim dodawać nowych stref.
        </div>
      )}

      {warehousesError && (
        <div className="error-message" role="alert">
          {warehousesError}
        </div>
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      {(success || routeNotice) && (
        <div className="zones-success" role="status">
          {success || routeNotice}
        </div>
      )}

      <form className="zones-filters" onSubmit={handleSearch}>
        <div className="zones-field zones-search">
          <label htmlFor="zones-search">Szukaj strefy</label>
          <input
            id="zones-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod lub nazwa strefy"
            disabled={!selectedWarehouse}
            onChange={event =>
              setSearchInput(event.target.value)}
          />
        </div>

        <div className="zones-field zones-status-filter">
          <label htmlFor="zones-status">Status</label>
          <select
            id="zones-status"
            value={status}
            disabled={!selectedWarehouse}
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

        <button
          type="submit"
          className="button-primary"
          disabled={!selectedWarehouse}
        >
          Szukaj
        </button>

        <button
          type="button"
          className="button-secondary"
          disabled={!selectedWarehouse}
          onClick={clearFilters}
        >
          Wyczyść
        </button>
      </form>

      <div className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie stref...'
          : error
            ? 'Błąd pobierania stref.'
            : selectedWarehouse
              ? `Znaleziono: ${totalCount}`
              : 'Wybierz magazyn.'}
      </div>

      {!loading && !error && selectedWarehouse &&
        data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak stref</strong>
          <p>Nie znaleziono stref dla wybranych filtrów.</p>
        </div>
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Magazyn</th>
                <th>Kod</th>
                <th>Nazwa</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map(zone => (
                <tr key={zone.id}>
                  <td>{zone.id}</td>
                  <td>{zone.warehouseCode}</td>
                  <td><strong>{zone.code}</strong></td>
                  <td>{zone.name}</td>
                  <td>
                    <span className={
                      zone.isActive
                        ? 'status-pill active'
                        : 'status-pill inactive'
                    }>
                      {zone.isActive ? 'Aktywna' : 'Nieaktywna'}
                    </span>
                  </td>
                  <td>
                    <div className="zones-row-actions">
                      <Link
                        className="button-secondary zones-small-button"
                        to={`/warehouses/zones/${zone.id}`}
                      >
                        Szczegóły
                      </Link>

                      {canEditZones && (
                        <>
                          <Link
                            className="button-secondary zones-small-button"
                            to={`/warehouses/zones/${zone.id}/edit`}
                          >
                            Edytuj
                          </Link>

                          <button
                            type="button"
                            className={
                              zone.isActive
                                ? 'zones-danger-button'
                                : 'zones-activate-button'
                            }
                            disabled={
                              busyId !== null ||
                              loading ||
                              (!zone.isActive &&
                                !selectedWarehouse?.isActive)
                            }
                            onClick={() =>
                              void changeStatus(zone)}
                          >
                            {busyId === zone.id
                              ? 'Zapisywanie...'
                              : zone.isActive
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

      {!loading && !error && data && totalCount > 0 && (
        <div className="pagination">
          <span>Strona {page} z {totalPages}</span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || loading || busyId !== null}
              onClick={() =>
                setPage(value => Math.max(1, value - 1))}
            >
              Poprzednia
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={
                page >= totalPages ||
                loading ||
                busyId !== null
              }
              onClick={() =>
                setPage(value =>
                  Math.min(totalPages, value + 1))}
            >
              Następna
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
