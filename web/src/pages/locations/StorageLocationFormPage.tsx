
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import './StorageLocationsPage.css'

// Opisuję dane dotyczące lokalizacji.
type Zone = {
  id: number
  warehouseId: number
  warehouseCode: string
  code: string
  name: string
  isActive: boolean
}

// Opisuję dane dotyczące lokalizacji.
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

// Opisuję dane przekazywane do widoku lokalizacji.
type Props = {
  mode: 'create' | 'edit'
  token: string
  canEditLocations: boolean
  onUnauthorized: () => void
}

// Obsługuję proces lokalizacji.
function positiveId(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 0
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : 0
}

// Obsługuję lokalizację.
export default function StorageLocationFormPage({
  mode,
  token,
  canEditLocations,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()
  const [params] = useSearchParams()

  const locationId = positiveId(id ?? null)
  const validId = locationId > 0

  const [warehouseId, setWarehouseId] = useState(
    positiveId(params.get('warehouseId')),
  )
  const [zoneId, setZoneId] = useState(
    positiveId(params.get('zoneId')),
  )

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [zones, setZones] = useState<Zone[]>([])
  const [location, setLocation] =
    useState<StorageLocation | null>(null)

  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')

  const [warehousesLoading, setWarehousesLoading] =
    useState(mode === 'create')
  const [zonesLoading, setZonesLoading] = useState(false)
  const [detailsLoading, setDetailsLoading] =
    useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const mutationInProgress = useRef(false)

  // Pobieram dane lokalizacji i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'create' || !canEditLocations) return

    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setWarehousesLoading(true)
      setError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        const active = result.filter(item => item.isActive)

        setWarehouses(active)
        setWarehouseId(current =>
          active.some(item => item.id === current)
            ? current
            : (active[0]?.id ?? 0),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(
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
  }, [mode, canEditLocations, token, reload, onUnauthorized])

  // Pobieram dane lokalizacji i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'create' || !canEditLocations) return

    const controller = new AbortController()

    // Pobieram strefę.
    async function loadZones() {
      setZones([])

      if (warehouseId <= 0) {
        setZonesLoading(false)
        setZoneId(0)
        return
      }

      setZonesLoading(true)

      try {
        const result = await fetchAllPages<Zone>(
          `/api/warehouse-zones?WarehouseId=${warehouseId}`,
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        const active = result.filter(item => item.isActive)

        setZones(active)
        setZoneId(current =>
          active.some(item => item.id === current)
            ? current
            : (active[0]?.id ?? 0),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać stref.'),
        )
      } finally {
        if (!controller.signal.aborted) setZonesLoading(false)
      }
    }

    void loadZones()
    return () => controller.abort()
  }, [
    mode,
    warehouseId,
    canEditLocations,
    token,
    reload,
    onUnauthorized,
  ])

  // Pobieram dane lokalizacji i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'edit' || !validId || !canEditLocations) return

    const controller = new AbortController()

    // Pobieram lokalizację.
    async function loadLocation() {
      setDetailsLoading(true)
      setLocation(null)
      setError(null)

      try {
        const response = await fetch(
          `/api/storage-locations/${locationId}`,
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
          await response.json() as StorageLocation

        if (controller.signal.aborted) return

        setLocation(result)
        setWarehouseId(result.warehouseId)
        setZoneId(result.warehouseZoneId)
        setCode(result.code)
        setDescription(result.description ?? '')
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania lokalizacji.'),
        )
      } finally {
        if (!controller.signal.aborted) setDetailsLoading(false)
      }
    }

    void loadLocation()
    return () => controller.abort()
  }, [
    mode,
    validId,
    locationId,
    canEditLocations,
    token,
    reload,
    onUnauthorized,
  ])

  const selectedWarehouse =
    warehouses.find(item => item.id === warehouseId) ?? null

  const selectedZone =
    zones.find(item => item.id === zoneId) ?? null

  const canCreateHere =
    selectedWarehouse?.isActive === true &&
    selectedZone?.isActive === true

  const loading =
    mode === 'edit'
      ? detailsLoading
      : warehousesLoading || zonesLoading

  const backPath =
    mode === 'edit'
      ? `/warehouses/locations/${locationId}`
      : warehouseId > 0 && zoneId > 0
        ? `/warehouses/locations?warehouseId=${warehouseId}&zoneId=${zoneId}`
        : '/warehouses/locations'

  // Aktualizuję magazyn.
  function changeWarehouse(value: number) {
    setWarehouseId(value)
    setZoneId(0)
    setZones([])
    setError(null)
  }

  // Obsługuję zdarzenie dotyczące lokalizacji.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditLocations ||
      loading ||
      saving ||
      uncertainSave ||
      mutationInProgress.current ||
      (mode === 'edit' && !location)
    ) {
      return
    }

    const normalizedCode = code.trim().toUpperCase()
    const normalizedDescription = description.trim() || null

    if (!normalizedCode || normalizedCode.length > 50) {
      setError('Kod lokalizacji musi mieć od 1 do 50 znaków.')
      return
    }

    if ((normalizedDescription?.length ?? 0) > 250) {
      setError('Opis może mieć maksymalnie 250 znaków.')
      return
    }

    if (mode === 'create' && !canCreateHere) {
      setError('Wybierz aktywny magazyn i aktywną strefę.')
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/storage-locations/${locationId}`
          : '/api/storage-locations',
        {
          method: mode === 'edit' ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(
            mode === 'edit'
              ? {
                  code: normalizedCode,
                  description: normalizedDescription,
                  isActive: location!.isActive,
                }
              : {
                  warehouseZoneId: zoneId,
                  code: normalizedCode,
                  description: normalizedDescription,
                },
          ),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) setUncertainSave(true)

        throw new Error(
          await readApiError(
            response,
            'Nie udało się zapisać lokalizacji',
          ),
        )
      }

      const saved =
        await response.json() as StorageLocation

      navigate(`/warehouses/locations/${saved.id}`, {
        replace: true,
        state: {
          notice: mode === 'edit'
            ? 'Zmiany lokalizacji zostały zapisane.'
            : 'Lokalizacja została utworzona.',
        },
      })
    } catch (err) {
      if (err instanceof TypeError) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Zapis mógł się powieść. ' +
          'Sprawdź dane lokalizacji przed ponowieniem operacji.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania lokalizacji.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  if (!canEditLocations) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>
          Lokalizacjami zarządza administrator lub kierownik.
        </p>
        <Link className="button-secondary" to="/warehouses/locations">
          Wróć do lokalizacji
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator lokalizacji</h2>
        <Link className="button-secondary" to="/warehouses/locations">
          Wróć do lokalizacji
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>
            {mode === 'create'
              ? 'Nowa lokalizacja składowania'
              : `Edycja lokalizacji ${location?.code ?? ''}`}
          </h2>
        </div>

        <Link className="button-secondary" to={backPath}>
          Wróć
        </Link>
      </div>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {loading && (
        <p className="location-form-hint">
          Pobieranie danych...
        </p>
      )}

      {!loading && error && (
        <button
          type="button"
          className="button-secondary"
          onClick={() => setReload(value => value + 1)}
        >
          Ponów pobieranie
        </button>
      )}

      {!loading && mode === 'create' &&
        (!selectedWarehouse || !selectedZone) && (
        <div className="location-notice">
          Do utworzenia lokalizacji wymagane są aktywny magazyn
          i aktywna strefa.
        </div>
      )}

      {!loading && (mode === 'create' || location) && (
        <form
          className="location-form"
          onSubmit={event => void handleSubmit(event)}
        >
          <div className="location-form-grid">
            <div className="location-field">
              <label htmlFor="edit-location-code">
                Kod lokalizacji *
              </label>
              <input
                id="edit-location-code"
                required
                maxLength={50}
                value={code}
                disabled={saving || uncertainSave}
                placeholder="np. A-01-01"
                onChange={event => setCode(event.target.value)}
              />
            </div>

            <div className="location-field">
              <label htmlFor="edit-location-description">
                Opis
              </label>
              <input
                id="edit-location-description"
                maxLength={250}
                value={description}
                disabled={saving || uncertainSave}
                placeholder="np. Regał A1, poziom 1"
                onChange={event =>
                  setDescription(event.target.value)}
              />
            </div>

            <div className="location-field">
              <label htmlFor="edit-location-warehouse">
                Magazyn *
              </label>

              {mode === 'create' ? (
                <select
                  id="edit-location-warehouse"
                  value={warehouseId}
                  disabled={saving || uncertainSave}
                  onChange={event =>
                    changeWarehouse(Number(event.target.value))}
                >
                  <option value={0}>Wybierz magazyn</option>
                  {warehouses.map(warehouse => (
                    <option
                      key={warehouse.id}
                      value={warehouse.id}
                    >
                      {warehouse.code} — {warehouse.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="edit-location-warehouse"
                  value={location?.warehouseCode ?? ''}
                  disabled
                  readOnly
                />
              )}
            </div>

            <div className="location-field">
              <label htmlFor="edit-location-zone">
                Strefa magazynowa *
              </label>

              {mode === 'create' ? (
                <select
                  id="edit-location-zone"
                  value={zoneId}
                  disabled={saving || uncertainSave || zonesLoading}
                  onChange={event =>
                    setZoneId(Number(event.target.value))}
                >
                  <option value={0}>Wybierz strefę</option>
                  {zones.map(zone => (
                    <option key={zone.id} value={zone.id}>
                      {zone.code} — {zone.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="edit-location-zone"
                  value={location?.warehouseZoneCode ?? ''}
                  disabled
                  readOnly
                />
              )}
            </div>
          </div>

          <p className="location-form-hint">
            Kod musi być unikalny w obrębie strefy.
          </p>

          <div className="location-form-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={
                loading ||
                saving ||
                uncertainSave ||
                (mode === 'create' && !canCreateHere)
              }
            >
              {saving
                ? 'Zapisywanie...'
                : mode === 'create'
                  ? 'Utwórz lokalizację'
                  : 'Zapisz zmiany'}
            </button>

            <button
              type="button"
              className="button-secondary"
              disabled={saving}
              onClick={() => navigate(backPath)}
            >
              Anuluj
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
