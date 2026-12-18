
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import '../receipts/GoodsReceiptsPage.css'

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

// Obsługuję magazyn.
export default function WarehouseZoneDetailsPage({
  token,
  canEditZones,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()
  const zoneId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(zoneId) &&
    zoneId > 0

  const [zone, setZone] = useState<Zone | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  // Pobieram dane magazynów i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (!validId) return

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

        if (!controller.signal.aborted) setZone(result)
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
  }, [validId, zoneId, token, reload, onUnauthorized])

  const backPath = zone
    ? `/warehouses/zones?warehouseId=${zone.warehouseId}`
    : '/warehouses/zones'

  if (!validId) {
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
          <h2>Szczegóły strefy magazynowej</h2>
        </div>

        <div className="zones-heading-actions">
          <Link className="button-secondary" to={backPath}>
            Wróć do listy
          </Link>

          {canEditZones && zone && (
            <Link
              className="button-primary"
              to={`/warehouses/zones/${zone.id}/edit`}
            >
              Edytuj strefę
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="receipt-success" role="status">
          {notice}
        </div>
      )}

      {loading && <p>Ładowanie szczegółów strefy...</p>}

      {error && (
        <>
          <div className="error-message" role="alert">
            {error}
          </div>
          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(value => value + 1)}
          >
            Spróbuj ponownie
          </button>
        </>
      )}

      {!loading && !error && zone && (
        <div className="receipt-summary-grid">
          <div className="receipt-summary-card">
            <span>Identyfikator strefy</span>
            <strong>{zone.id}</strong>
          </div>

          <div className="receipt-summary-card">
            <span>Magazyn</span>
            <strong>{zone.warehouseCode}</strong>
          </div>

          <div className="receipt-summary-card">
            <span>Kod strefy</span>
            <strong>{zone.code}</strong>
          </div>

          <div className="receipt-summary-card">
            <span>Nazwa strefy</span>
            <strong>{zone.name}</strong>
          </div>

          <div className="receipt-summary-card">
            <span>Status</span>
            <strong>
              {zone.isActive ? 'Aktywna' : 'Nieaktywna'}
            </strong>
          </div>

          <div className="receipt-summary-card">
            <span>Magazyn nadrzędny</span>
            <Link
              className="button-secondary"
              to={`/warehouses/${zone.warehouseId}`}
            >
              Zobacz magazyn
            </Link>
          </div>
        </div>
      )}
    </section>
  )
}
