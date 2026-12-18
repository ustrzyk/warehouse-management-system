
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
import '../receipts/GoodsReceiptsPage.css'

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
  token: string
  canEditLocations: boolean
  onUnauthorized: () => void
}

// Obsługuję lokalizację.
export default function StorageLocationDetailsPage({
  token,
  canEditLocations,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const routeLocation = useLocation()
  const locationId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(locationId) &&
    locationId > 0

  const [storageLocation, setStorageLocation] =
    useState<StorageLocation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const notice = (
    routeLocation.state as { notice?: string } | null
  )?.notice

  // Pobieram dane lokalizacji i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    if (!validId) return

    const controller = new AbortController()

    // Pobieram lokalizację.
    async function loadLocation() {
      setLoading(true)
      setError(null)
      setStorageLocation(null)

      try {
        const response = await fetch(
          `/api/storage-locations/${locationId}`,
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
              'Nie udało się pobrać lokalizacji',
            ),
          )
        }

        const result =
          await response.json() as StorageLocation

        if (!controller.signal.aborted) {
          setStorageLocation(result)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania szczegółów lokalizacji.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadLocation()

    return () => controller.abort()
  }, [
    validId,
    locationId,
    token,
    reload,
    onUnauthorized,
  ])

  const backPath = storageLocation
    ? `/warehouses/locations?warehouseId=${storageLocation.warehouseId}&zoneId=${storageLocation.warehouseZoneId}`
    : '/warehouses/locations'

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator lokalizacji</h2>

        <Link
          className="button-secondary"
          to="/warehouses/locations"
        >
          Wróć do lokalizacji
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Szczegóły lokalizacji</h2>
        </div>

        <div className="location-heading-actions">
          <Link className="button-secondary" to={backPath}>
            Wróć do listy
          </Link>

          {canEditLocations && storageLocation && (
            <Link
              className="button-primary"
              to={`/warehouses/locations/${storageLocation.id}/edit`}
            >
              Edytuj lokalizację
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() => setReload(value => value + 1)}
          >
            Odśwież
          </button>
        </div>
      </div>

      {notice && (
        <div className="receipt-success" role="status">
          {notice}
        </div>
      )}

      {loading && (
        <p role="status">Ładowanie lokalizacji...</p>
      )}

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && storageLocation && (
        <>
          <div className="receipt-summary-grid">
            <div className="receipt-summary-card">
              <span>Identyfikator</span>
              <strong>{storageLocation.id}</strong>
            </div>

            <div className="receipt-summary-card">
              <span>Kod lokalizacji</span>
              <strong>{storageLocation.code}</strong>
            </div>

            <div className="receipt-summary-card">
              <span>Status</span>
              <strong>
                {storageLocation.isActive
                  ? 'Aktywna'
                  : 'Nieaktywna'}
              </strong>
            </div>

            <div className="receipt-summary-card">
              <span>Magazyn</span>
              <strong>{storageLocation.warehouseCode}</strong>
            </div>

            <div className="receipt-summary-card">
              <span>Strefa magazynowa</span>
              <strong>{storageLocation.warehouseZoneCode}</strong>
            </div>

            <div className="receipt-summary-card">
              <span>Opis</span>
              <strong>
                {storageLocation.description || 'Brak opisu'}
              </strong>
            </div>
          </div>

          <div className="receipt-actions">
            <Link
              className="button-secondary"
              to={`/warehouses/${storageLocation.warehouseId}`}
            >
              Szczegóły magazynu
            </Link>

            <Link
              className="button-secondary"
              to={`/warehouses/zones/${storageLocation.warehouseZoneId}`}
            >
              Szczegóły strefy
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
