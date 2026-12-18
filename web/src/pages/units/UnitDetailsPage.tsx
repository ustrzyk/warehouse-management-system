import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'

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

// Obsługuję jednostkę miary.
export default function UnitDetailsPage({ token, canEditUnits, onUnauthorized }: Props) {
  const { id } = useParams()
  const location = useLocation()
  const unitId = Number(id)
  const validId = typeof id === 'string' && /^\d+$/.test(id) &&
    Number.isSafeInteger(unitId) && unitId > 0
  const [unit, setUnit] = useState<Unit | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const notice = (location.state as { notice?: string } | null)?.notice

  // Pobieram dane jednostek miary i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (!validId) return
    const controller = new AbortController()
    // Pobieram dane dotyczące jednostek miary.
    async function load() {
      setLoading(true)
      setError(null)
      setUnit(null)
      try {
        const response = await fetch(`/api/units-of-measure/${unitId}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          onUnauthorized()
          return
        }
        if (!response.ok) {
          throw new Error(await readApiError(response, 'Nie udało się pobrać jednostki'))
        }
        const result = await response.json() as Unit
        if (!controller.signal.aborted) setUnit(result)
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(getUserFacingErrorMessage(err, 'Błąd pobierania jednostki.'))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [unitId, validId, token, reload, onUnauthorized])

  if (!validId) {
    return <section className="panel">
      <h2>Nieprawidłowy identyfikator jednostki</h2>
      <Link to="/units">Wróć do jednostek</Link>
    </section>
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Szczegóły jednostki miary</h2>
        <div className="panel-heading-actions">
          <Link className="button-secondary" to="/units">Wróć do listy</Link>
          {canEditUnits && unit && (
            <Link className="button-primary" to={`/units/${unit.id}/edit`}>Edytuj jednostkę</Link>
          )}
        </div>
      </div>
      {notice && <div className="product-success" role="status">{notice}</div>}
      {loading && <p>Ładowanie jednostki...</p>}
      {error && <>
        <div className="error-message" role="alert">{error}</div>
        <button type="button" className="button-secondary" onClick={() => setReload(value => value + 1)}>
          Spróbuj ponownie
        </button>
      </>}
      {!loading && !error && unit && (
        <div className="product-details-grid">
          <div className="product-details-field"><span>Kod</span><strong>{unit.code}</strong></div>
          <div className="product-details-field"><span>Nazwa</span><strong>{unit.name}</strong></div>
          <div className="product-details-field"><span>Symbol</span><strong>{unit.symbol}</strong></div>
          <div className="product-details-field"><span>Status</span><strong>{unit.isActive ? 'Aktywna' : 'Nieaktywna'}</strong></div>
        </div>
      )}
    </section>
  )
}
