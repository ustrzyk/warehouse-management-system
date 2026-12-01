
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type PagedResult,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import './StorageLocationsPage.css'

type Zone = {
  id: number
  warehouseId: number
  warehouseCode: string
  code: string
  name: string
  isActive: boolean
}

type StorageLocation = {
  id: number
  warehouseZoneId: number
  warehouseZoneCode: string
  warehouseId: number
  warehouseCode: string
  code: string
  description: string | null
  isActive: boolean
}

type Props = {
  token: string
  canEditLocations: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 10

function positiveId(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 0
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : 0
}

export default function StorageLocationsPage({
  token,
  canEditLocations,
  onUnauthorized,
}: Props) {
  const [params, setParams] = useSearchParams()
  const routeLocation = useLocation()

  const warehouseId = positiveId(params.get('warehouseId'))
  const zoneId = positiveId(params.get('zoneId'))

  const routeNotice = (
    routeLocation.state as { notice?: string } | null
  )?.notice

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [zones, setZones] = useState<Zone[]>([])

  const [warehousesLoading, setWarehousesLoading] = useState(true)
  const [zonesLoading, setZonesLoading] = useState(false)
  const [lookupError, setLookupError] = useState<string | null>(null)

  const [data, setData] =
    useState<PagedResult<StorageLocation> | null>(null)
  const [loading, setLoading] = useState(false)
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

  const selectedWarehouse =
    warehouses.find(item => item.id === warehouseId) ?? null

  const selectedZone =
    zones.find(item =>
      item.id === zoneId && item.warehouseId === warehouseId,
    ) ?? null

  const canCreateHere =
    selectedWarehouse?.isActive === true &&
    selectedZone?.isActive === true

  function refresh() {
    setReload(current => current + 1)
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setPage(1)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadWarehouses() {
      setWarehousesLoading(true)
      setLookupError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setWarehouses(result)

        if (result.length > 0) {
          setParams(previous => {
            const currentId = positiveId(
              previous.get('warehouseId'),
            )

            if (result.some(item => item.id === currentId)) {
              return previous
            }

            const fallback =
              result.find(item => item.isActive)?.id ??
              result[0].id

            const next = new URLSearchParams()
            next.set('warehouseId', String(fallback))
            return next
          }, { replace: true })
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setLookupError(
          err instanceof Error
            ? err.message
            : 'Nie udało się pobrać magazynów.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setWarehousesLoading(false)
        }
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, setParams, onUnauthorized])

  useEffect(() => {
    const controller = new AbortController()

    async function loadZones() {
      setZones([])

      if (warehouseId <= 0) {
        setZonesLoading(false)
        return
      }

      setZonesLoading(true)
      setLookupError(null)

      try {
        const result = await fetchAllPages<Zone>(
          `/api/warehouse-zones?WarehouseId=${warehouseId}`,
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setZones(result)

        setParams(previous => {
          if (
            positiveId(previous.get('warehouseId')) !== warehouseId
          ) {
            return previous
          }

          const currentZoneId = positiveId(
            previous.get('zoneId'),
          )

          if (result.some(item => item.id === currentZoneId)) {
            return previous
          }

          const next = new URLSearchParams()
          next.set('warehouseId', String(warehouseId))

          const fallback =
            result.find(item => item.isActive)?.id ??
            result[0]?.id

          if (fallback) {
            next.set('zoneId', String(fallback))
          }

          return next
        }, { replace: true })
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setLookupError(
          err instanceof Error
            ? err.message
            : 'Nie udało się pobrać stref.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setZonesLoading(false)
        }
      }
    }

    void loadZones()
    return () => controller.abort()
  }, [warehouseId, token, setParams, onUnauthorized])

  useEffect(() => {
    const controller = new AbortController()

    async function loadLocations() {
      setData(null)
      setListError(null)

      if (!selectedZone) {
        setLoading(false)
        return
      }

      setLoading(true)

      const query = new URLSearchParams({
        WarehouseId: String(warehouseId),
        WarehouseZoneId: String(zoneId),
        Page: String(page),
        PageSize: String(PAGE_SIZE),
      })

      if (search) query.set('Search', search)

      if (status !== 'all') {
        query.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/storage-locations?${query}`,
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
              'Nie udało się pobrać lokalizacji',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<StorageLocation>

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
          err instanceof Error
            ? err.message
            : 'Błąd pobierania lokalizacji.',
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadLocations()
    return () => controller.abort()
  }, [
    token,
    warehouseId,
    zoneId,
    selectedZone,
    page,
    search,
    status,
    reload,
    onUnauthorized,
  ])

  function changeWarehouse(id: number) {
    setParams({ warehouseId: String(id) })
    resetFilters()
    setActionError(null)
    setSuccess(null)
  }

  function changeZone(id: number) {
    setParams({
      warehouseId: String(warehouseId),
      zoneId: String(id),
    })
    resetFilters()
    setActionError(null)
    setSuccess(null)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  async function changeStatus(location: StorageLocation) {
    if (!canEditLocations || mutationInProgress.current) return

    if (!location.isActive && !canCreateHere) {
      setActionError(
        'Nie można aktywować lokalizacji w nieaktywnej strefie lub magazynie.',
      )
      return
    }

    if (
      location.isActive &&
      !window.confirm(
        `Dezaktywować lokalizację ${location.code}?`,
      )
    ) {
      return
    }

    mutationInProgress.current = true
    setBusyId(location.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (location.isActive) {
        response = await fetch(
          `/api/storage-locations/${location.id}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          },
        )
      } else {
        const detailResponse = await fetch(
          `/api/storage-locations/${location.id}`,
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
              'Nie udało się pobrać lokalizacji',
            ),
          )
        }

        const current =
          await detailResponse.json() as StorageLocation

        if (current.isActive) {
          setSuccess(`Lokalizacja ${current.code} jest już aktywna.`)
          return
        }

        response = await fetch(
          `/api/storage-locations/${location.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              code: current.code,
              description: current.description,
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
            'Nie udało się zmienić statusu lokalizacji',
          ),
        )
      }

      setSuccess(
        `Lokalizacja ${location.code} została ${
          location.isActive ? 'dezaktywowana' : 'aktywowana'
        }.`,
      )
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Utracono połączenie. Sprawdź aktualny status lokalizacji przed ponowieniem.'
          : err instanceof Error
            ? err.message
            : 'Błąd zmiany statusu lokalizacji.',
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
          <h2>Lokalizacje składowania</h2>
          <p>Trzeci poziom struktury magazynowej.</p>
        </div>

        <div className="location-heading-actions">
          {canEditLocations && canCreateHere && (
            <Link
              className="button-primary"
              to={`/warehouses/locations/new?warehouseId=${warehouseId}&zoneId=${zoneId}`}
            >
              + Dodaj lokalizację
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading || !selectedZone}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      <div className="location-selection">
        <div className="location-field">
          <label htmlFor="location-warehouse">
            Magazyn
          </label>
          <select
            id="location-warehouse"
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
                {!warehouse.isActive ? ' (nieaktywny)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="location-field">
          <label htmlFor="location-zone">
            Strefa
          </label>
          <select
            id="location-zone"
            value={zoneId}
            disabled={
              zonesLoading ||
              warehouseId === 0 ||
              busyId !== null
            }
            onChange={event =>
              changeZone(Number(event.target.value))}
          >
            {zones.length === 0 && (
              <option value={0}>
                {zonesLoading
                  ? 'Pobieranie stref...'
                  : 'Brak stref'}
              </option>
            )}

            {zones.map(zone => (
              <option key={zone.id} value={zone.id}>
                {zone.code} — {zone.name}
                {!zone.isActive ? ' (nieaktywna)' : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedWarehouse && selectedZone && (
          <div className="location-selection-summary">
            <span>
              Wybrano:
              <strong>
                {' '}{selectedWarehouse.code} / {selectedZone.code}
              </strong>
            </span>

            <span className={
              canCreateHere
                ? 'status-pill active'
                : 'status-pill inactive'
            }>
              {canCreateHere
                ? 'Aktywna struktura'
                : 'Nieaktywna struktura'}
            </span>
          </div>
        )}
      </div>

      {lookupError && (
        <div className="error-message" role="alert">
          {lookupError}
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

      {(success || routeNotice) && (
        <div className="location-success" role="status">
          {success || routeNotice}
        </div>
      )}

      {selectedZone && !canCreateHere && (
        <div className="location-notice">
          Magazyn lub strefa są nieaktywne.
          Dodawanie i aktywacja lokalizacji wymagają aktywnej struktury.
        </div>
      )}

      <form className="location-filters" onSubmit={handleSearch}>
        <div className="location-field location-search">
          <label htmlFor="location-search">
            Szukaj lokalizacji
          </label>
          <input
            id="location-search"
            value={searchInput}
            maxLength={100}
            placeholder="Kod lub opis lokalizacji"
            disabled={!selectedZone}
            onChange={event =>
              setSearchInput(event.target.value)}
          />
        </div>

        <div className="location-field location-status">
          <label htmlFor="location-status">
            Status
          </label>
          <select
            id="location-status"
            value={status}
            disabled={!selectedZone}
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
          disabled={!selectedZone}
        >
          Szukaj
        </button>

        <button
          type="button"
          className="button-secondary"
          disabled={!selectedZone}
          onClick={resetFilters}
        >
          Wyczyść
        </button>
      </form>

      <div className="results-info" aria-live="polite">
        {warehousesLoading
          ? 'Pobieranie magazynów...'
          : zonesLoading
            ? 'Pobieranie stref...'
            : loading
              ? 'Pobieranie lokalizacji...'
              : listError
                ? 'Błąd pobierania lokalizacji.'
                : selectedZone
                  ? `Liczba znalezionych lokalizacji: ${totalCount}`
                  : 'Wybierz magazyn i strefę.'}
      </div>

      {!loading && !listError && selectedZone &&
        data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak lokalizacji</strong>
          <p>
            Nie znaleziono lokalizacji dla wybranych filtrów.
          </p>
        </div>
      )}

      {!loading && !listError && data && data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Magazyn</th>
                <th>Strefa</th>
                <th>Kod lokalizacji</th>
                <th>Opis</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>

            <tbody>
              {data.items.map(location => (
                <tr key={location.id}>
                  <td>{location.id}</td>
                  <td>{location.warehouseCode}</td>
                  <td>{location.warehouseZoneCode}</td>
                  <td><strong>{location.code}</strong></td>
                  <td>{location.description || '—'}</td>
                  <td>
                    <span className={
                      location.isActive
                        ? 'status-pill active'
                        : 'status-pill inactive'
                    }>
                      {location.isActive
                        ? 'Aktywna'
                        : 'Nieaktywna'}
                    </span>
                  </td>
                  <td>
                    <div className="location-row-actions">
                      <Link
                        className="button-secondary location-small-button"
                        to={`/warehouses/locations/${location.id}`}
                      >
                        Szczegóły
                      </Link>

                      {canEditLocations && (
                        <>
                          <Link
                            className="button-secondary location-small-button"
                            to={`/warehouses/locations/${location.id}/edit`}
                          >
                            Edytuj
                          </Link>

                          <button
                            type="button"
                            className={
                              location.isActive
                                ? 'location-danger-button'
                                : 'location-activate-button'
                            }
                            disabled={
                              busyId !== null ||
                              loading ||
                              (!location.isActive && !canCreateHere)
                            }
                            onClick={() =>
                              void changeStatus(location)}
                          >
                            {busyId === location.id
                              ? 'Zapisywanie...'
                              : location.isActive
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
