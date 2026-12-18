
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import './WarehousesPage.css'

// Obsługuję część aplikacji odpowiedzialną za magazynów.
type Warehouse = {
  id: number
  code: string
  name: string
  isActive: boolean
}

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  mode: 'create' | 'edit'
  token: string
  canEditWarehouses: boolean
  onUnauthorized: () => void
}

// Obsługuję magazyn.
export default function WarehouseFormPage({
  mode,
  token,
  canEditWarehouses,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()
  const warehouseId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(warehouseId) &&
    warehouseId > 0

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')

  const [loading, setLoading] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const mutationInProgress = useRef(false)

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    if (mode !== 'edit' || !validId || !canEditWarehouses) return

    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouse() {
      setLoading(true)
      setWarehouse(null)
      setError(null)

      try {
        const response = await fetch(
          `/api/warehouses/${warehouseId}`,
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
              'Nie udało się pobrać magazynu',
            ),
          )
        }

        const result = await response.json() as Warehouse

        if (controller.signal.aborted) return

        setWarehouse(result)
        setCode(result.code)
        setName(result.name)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania magazynu.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadWarehouse()
    return () => controller.abort()
  }, [
    mode,
    validId,
    warehouseId,
    canEditWarehouses,
    token,
    reload,
    onUnauthorized,
  ])

  // Obsługuję zdarzenie dotyczące: magazynów.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditWarehouses ||
      saving ||
      uncertainSave ||
      mutationInProgress.current ||
      (mode === 'edit' && !warehouse)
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

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/warehouses/${warehouseId}`
          : '/api/warehouses',
        {
          method: mode === 'edit' ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            code: normalizedCode,
            name: normalizedName,
            ...(mode === 'edit'
              ? { isActive: warehouse!.isActive }
              : {}),
          }),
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
            'Nie udało się zapisać magazynu',
          ),
        )
      }

      const saved = await response.json() as Warehouse

      navigate(`/warehouses/${saved.id}`, {
        replace: true,
        state: {
          notice: mode === 'edit'
            ? 'Zmiany magazynu zostały zapisane.'
            : 'Dodano magazyn.',
        },
      })
    } catch (err) {
      if (err instanceof TypeError) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Zapis mógł się powieść. ' +
          'Sprawdź dane magazynu przed ponowieniem operacji.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania magazynu.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  if (!canEditWarehouses) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Magazynami zarządza administrator lub kierownik.</p>
        <Link className="button-secondary" to="/warehouses">
          Wróć do magazynów
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator magazynu</h2>
        <Link className="button-secondary" to="/warehouses">
          Wróć do magazynów
        </Link>
      </section>
    )
  }

  const backPath =
    mode === 'edit' ? `/warehouses/${warehouseId}` : '/warehouses'

  if (mode === 'edit' && (loading || !warehouse)) {
    return (
      <section className="panel">
        <h2>Edycja magazynu</h2>

        {loading && <p>Ładowanie danych...</p>}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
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

        <Link className="button-secondary" to="/warehouses">
          Wróć do listy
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
              ? 'Nowy magazyn'
              : `Edytuj magazyn ${warehouse?.code}`}
          </h2>
        </div>

        <Link className="button-secondary" to={backPath}>
          Wróć
        </Link>
      </div>

      <form
        className="warehouse-form"
        onSubmit={event => void handleSubmit(event)}
      >
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <div className="warehouse-form-grid">
          <div className="warehouse-field">
            <label htmlFor="warehouse-code">
              Kod magazynu *
            </label>
            <input
              id="warehouse-code"
              required
              maxLength={30}
              value={code}
              disabled={saving || uncertainSave}
              placeholder="np. WH-001"
              onChange={event => setCode(event.target.value)}
            />
          </div>

          <div className="warehouse-field">
            <label htmlFor="warehouse-name">
              Nazwa magazynu *
            </label>
            <input
              id="warehouse-name"
              required
              maxLength={150}
              value={name}
              disabled={saving || uncertainSave}
              placeholder="np. Magazyn główny"
              onChange={event => setName(event.target.value)}
            />
          </div>
        </div>

        <p className="warehouse-form-hint">
          Kod magazynu musi być unikalny.
        </p>

        <div className="warehouse-form-actions">
          <button
            type="submit"
            className="button-primary"
            disabled={saving || uncertainSave}
          >
            {saving
              ? 'Zapisywanie...'
              : mode === 'create'
                ? 'Utwórz magazyn'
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
    </section>
  )
}
