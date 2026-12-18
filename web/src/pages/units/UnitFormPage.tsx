
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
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
  mode: 'create' | 'edit'
  token: string
  canEditUnits: boolean
  onUnauthorized: () => void
}

// Obsługuję jednostkę miary.
export default function UnitFormPage({
  mode,
  token,
  canEditUnits,
  onUnauthorized,
}: Props) {
  const navigate = useNavigate()
  const { id } = useParams()

  const unitId = Number(id)
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(unitId) &&
    unitId > 0

  const [unit, setUnit] = useState<Unit | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [loading, setLoading] = useState(mode === 'edit')
  const [saving, setSaving] = useState(false)
  const [uncertainSave, setUncertainSave] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const mutationInProgress = useRef(false)

  // Pobieram dane jednostek miary i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (
      mode !== 'edit' ||
      !validId ||
      !canEditUnits
    ) {
      return
    }

    const controller = new AbortController()

    // Pobieram jednostkę miary.
    async function loadUnit() {
      setLoading(true)
      setError(null)
      setUnit(null)

      try {
        const response = await fetch(
          `/api/units-of-measure/${unitId}`,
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
              'Nie udało się pobrać jednostki',
            ),
          )
        }

        const result = await response.json() as Unit

        if (controller.signal.aborted) return

        setUnit(result)
        setCode(result.code)
        setName(result.name)
        setSymbol(result.symbol)
        setIsActive(result.isActive)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania jednostki.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadUnit()
    return () => controller.abort()
  }, [
    mode, unitId, validId,
    token, canEditUnits, reload, onUnauthorized,
  ])

  // Obsługuję zdarzenie dotyczące jednostek miary.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canEditUnits ||
      loading ||
      saving ||
      uncertainSave ||
      mutationInProgress.current ||
      (mode === 'edit' && (!validId || !unit))
    ) {
      return
    }

    const normalizedCode = code.trim().toUpperCase()
    const normalizedName = name.trim()
    const normalizedSymbol = symbol.trim()

    if (
      !normalizedCode ||
      normalizedCode.length > 20 ||
      !normalizedName ||
      normalizedName.length > 100 ||
      !normalizedSymbol ||
      normalizedSymbol.length > 20
    ) {
      setError(
        'Kod: 1–20 znaków, nazwa: 1–100, ' +
        'symbol: 1–20 znaków.',
      )
      return
    }

    mutationInProgress.current = true
    setSaving(true)
    setError(null)

    try {
      const response = await fetch(
        mode === 'edit'
          ? `/api/units-of-measure/${unitId}`
          : '/api/units-of-measure',
        {
          method: mode === 'edit' ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            code: normalizedCode,
            name: normalizedName,
            symbol: normalizedSymbol,
            ...(mode === 'edit' ? { isActive } : {}),
          }),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) {
          setUncertainSave(true)
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się zapisać jednostki',
          ),
        )
      }

      const saved = await response.json() as Unit

      if (!Number.isSafeInteger(saved.id) || saved.id <= 0) {
        setUncertainSave(true)
        throw new Error(
          'Zapis mógł się powieść, ale serwer nie ' +
          'zwrócił poprawnego identyfikatora.',
        )
      }

      navigate(`/units/${saved.id}`, {
        replace: true,
        state: {
          notice:
            mode === 'create'
              ? `Dodano jednostkę ${saved.code}.`
              : `Zapisano zmiany jednostki ${saved.code}.`,
        },
      })
    } catch (err) {
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainSave(true)
        setError(
          'Połączenie zostało przerwane. Zapis mógł się powieść. ' +
          'Sprawdź jednostkę na liście przed ponowieniem.',
        )
      } else {
        setError(
          getUserFacingErrorMessage(err, 'Błąd zapisywania jednostki.'),
        )
      }
    } finally {
      mutationInProgress.current = false
      setSaving(false)
    }
  }

  if (!canEditUnits) {
    return (
      <section className="panel">
        <h2>Brak uprawnień</h2>
        <p>Jednostki miary może zmieniać tylko administrator lub kierownik.</p>
        <Link className="button-secondary" to="/units">
          Wróć do listy
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && !validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator</h2>
        <Link className="button-secondary" to="/units">
          Wróć do listy
        </Link>
      </section>
    )
  }

  if (mode === 'edit' && (loading || !unit)) {
    return (
      <section className="panel">
        <h2>Edycja jednostki miary</h2>

        {loading && <p>Pobieranie danych...</p>}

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

        <Link className="button-secondary" to="/units">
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
              ? 'Nowa jednostka miary'
              : `Edycja jednostki ${unit?.code}`}
          </h2>
        </div>

        <Link className="button-secondary" to="/units">
          Wróć
        </Link>
      </div>

      <div className="product-editor">
        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={event => void handleSubmit(event)}>
          <div className="product-editor-grid">
            <div className="field">
              <label htmlFor="unit-code">Kod *</label>

              <input
                id="unit-code"
                required
                maxLength={20}
                value={code}
                disabled={saving || uncertainSave}
                placeholder="np. PCS"
                onChange={event =>
                  setCode(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="unit-name">Nazwa *</label>

              <input
                id="unit-name"
                required
                maxLength={100}
                value={name}
                disabled={saving || uncertainSave}
                placeholder="np. Sztuka"
                onChange={event =>
                  setName(event.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="unit-symbol">Symbol *</label>

              <input
                id="unit-symbol"
                required
                maxLength={20}
                value={symbol}
                disabled={saving || uncertainSave}
                placeholder="np. szt."
                onChange={event =>
                  setSymbol(event.target.value)}
              />
            </div>

            {mode === 'edit' && (
              <div className="field">
                <label htmlFor="unit-active">Status</label>

                <select
                  id="unit-active"
                  value={isActive ? 'active' : 'inactive'}
                  disabled={saving || uncertainSave}
                  onChange={event =>
                    setIsActive(
                      event.target.value === 'active',
                    )}
                >
                  <option value="active">Aktywna</option>
                  <option value="inactive">Nieaktywna</option>
                </select>
              </div>
            )}
          </div>

          <div className="product-editor-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={saving}
              onClick={() => navigate('/units')}
            >
              Anuluj
            </button>

            <button
              type="submit"
              className="button-primary"
              disabled={saving || uncertainSave}
            >
              {saving
                ? 'Zapisywanie...'
                : mode === 'create'
                  ? 'Dodaj jednostkę'
                  : 'Zapisz zmiany'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
