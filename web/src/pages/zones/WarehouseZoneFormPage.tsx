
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
  mode: 'create' | 'edit'
  token: string
  canEditZones: boolean
  onUnauthorized: () => void
}

// Obsługuję magazyn.
export default function WarehouseZoneFormPage({
  mode,
  token,
  canEditZones,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()
  const [params] = useSearchParams()

  const zoneId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(zoneId) &&
    zoneId > 0

  const requestedWarehouseId =
    Number(params.get('warehouseId') ?? 0)

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState(
    Number.isSafeInteger(requestedWarehouseId) &&
    requestedWarehouseId > 0
      ? requestedWarehouseId
      : 0,
  )

  const [zone, setZone] = useState<Zone | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')

  const [loading, setLoading] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const mutationInProgress = useRef(false)

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'create' || !canEditZones) return

    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setLoading(true)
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
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [mode, canEditZones, token, reload, onUnauthorized])

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (mode !== 'edit' || !validId || !canEditZones) return

    const controller = new AbortController()

    // Pobieram strefę.
    async function loadZone() {
      setLoading(true)
      setError(null)
      setZone(null)

      try {
        const response = await fetch(
          `/api/warehouse-zones/${zoneId}`,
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
              'Nie udało się pobrać strefy',
            ),
          )
        }

        const result = await response.json() as Zone

        if (controller.signal.aborted) return

        setZone(result)
        setCode(result.code)
        setName(result.name)
        setWarehouseId(result.warehouseId)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania strefy.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadZone()
    return () => controller.abort()
  }, [
    mode,
    validId,
    zoneId,
    canEditZones,
    token,
    reload,
    onUnauthorized,
  ])

  // Obsługuję zdarzenie dotyczące magazynów.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditZones ||
      loading ||
      saving ||
      uncertainSave ||
      mutationInProgress.current ||
      (mode === 'edit' && !zone)
    ) {
      return
    }

    const normalizedCode = code.trim().toUpperCase()
    const normalizedName = name.trim()

    if (
      !normalizedCode ||
      normalizedCode.length > 30 ||
      !normalizedName ||
      normalizedName.length > 150
    ) {
      setError('Kod: 1–30 znaków, nazwa: 1–150 znaków.')
      return
    }

    if (
      mode === 'create' &&
      !warehouses.some(item => item.id === warehouseId)
    ) {
      setError('Wybierz aktywny magazyn.')
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/warehouse-zones/${zoneId}`
          : '/api/warehouse-zones',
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
                  name: normalizedName,
                  isActive: zone!.isActive,
                }
              : {
                  warehouseId,
                  code: normalizedCode,
                  name: normalizedName,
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
            'Nie udało się zapisać strefy',
          ),
        )
      }

      const saved = await response.json() as Zone

      navigate(`/warehouses/zones/${saved.id}`, {
        replace: true,
        state: {
          notice: mode === 'edit'
            ? 'Zmiany strefy zostały zapisane.'
            : 'Strefa została utworzona.',
        },
      })
    } catch (err) {
      if (err instanceof TypeError) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Zapis mógł się powieść. ' +
          'Sprawdź dane strefy przed ponowieniem.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania strefy.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  const backPath =
    mode === 'edit'
      ? `/warehouses/zones/${zoneId}`
      : `/warehouses/zones?warehouseId=${warehouseId}`

  if (!canEditZones) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Strefami zarządza administrator lub kierownik.</p>
        <Link className="button-secondary" to="/warehouses/zones">
          Wróć do stref
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator strefy</h2>
        <Link className="button-secondary" to="/warehouses/zones">
          Wróć do stref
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
              ? 'Nowa strefa magazynowa'
              : `Edycja strefy ${zone?.code ?? ''}`}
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
        <p className="zones-hint">Pobieranie danych...</p>
      )}

      {!loading &&
        mode === 'edit' &&
        !zone &&
        error && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(value => value + 1)}
          >
            Ponów pobieranie
          </button>
        )}

      {!loading &&
        mode === 'create' &&
        warehouses.length === 0 &&
        error && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(value => value + 1)}
          >
            Ponów pobieranie magazynów
          </button>
        )}

      {!loading && (mode === 'create' || zone) && (
        <form
          className="zones-form"
          onSubmit={event => void handleSubmit(event)}
        >
          <div className="zones-form-grid">
            <div className="zones-field">
              <label htmlFor="zone-code">
                Kod strefy *
              </label>
              <input
                id="zone-code"
                required
                maxLength={30}
                value={code}
                disabled={saving || uncertainSave}
                placeholder="np. A"
                onChange={event => setCode(event.target.value)}
              />
            </div>

            <div className="zones-field">
              <label htmlFor="zone-name">
                Nazwa strefy *
              </label>
              <input
                id="zone-name"
                required
                maxLength={150}
                value={name}
                disabled={saving || uncertainSave}
                placeholder="np. Regały wysokiego składowania"
                onChange={event => setName(event.target.value)}
              />
            </div>

            <div className="zones-field">
              <label htmlFor="zone-warehouse">
                Magazyn *
              </label>

              {mode === 'create' ? (
                <select
                  id="zone-warehouse"
                  value={warehouseId}
                  required
                  disabled={saving || uncertainSave}
                  onChange={event =>
                    setWarehouseId(Number(event.target.value))}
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
                  id="zone-warehouse"
                  value={zone?.warehouseCode ?? ''}
                  disabled
                  readOnly
                />
              )}
            </div>
          </div>

          <p className="zones-hint">
            Kod strefy musi być unikalny w obrębie magazynu.
          </p>

          <div className="zones-form-actions">
            <button
              type="submit"
              className="button-primary"
              disabled={
                saving ||
                uncertainSave ||
                (mode === 'create' &&
                  !warehouses.some(item => item.id === warehouseId))
              }
            >
              {saving
                ? 'Zapisywanie...'
                : mode === 'create'
                  ? 'Utwórz strefę'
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
