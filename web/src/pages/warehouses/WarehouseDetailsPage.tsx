
import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { getUserFacingErrorMessage, readApiError } from '../shared/goodsReceiptsApi'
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

// Obsługuję magazyn.
export default function WarehouseDetailsPage({
  token,
  canEditWarehouses,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const location = useLocation()
  const warehouseId = Number(id)

  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(warehouseId) &&
    warehouseId > 0

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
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

    // Pobieram magazyn.
    async function loadWarehouse() {
      setLoading(true)
      setError(null)
      setWarehouse(null)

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

        if (!controller.signal.aborted) setWarehouse(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania szczegółów magazynu.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadWarehouse()
    return () => controller.abort()
  }, [validId, warehouseId, token, reload, onUnauthorized])

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator magazynu</h2>
        <Link className="button-secondary" to="/warehouses">
          Wróć do magazynów
        </Link>
      </section>
    )
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Szczegóły magazynu</h2>
        </div>

        <div className="warehouse-heading-actions">
          <Link className="button-secondary" to="/warehouses">
            Wróć do listy
          </Link>

          {canEditWarehouses && warehouse && (
            <Link
              className="button-primary"
              to={`/warehouses/${warehouse.id}/edit`}
            >
              Edytuj magazyn
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="warehouse-success" role="status">
          {notice}
        </div>
      )}

      {loading && <p>Ładowanie szczegółów magazynu...</p>}

      {error && (
        <>
          <div className="error-message" role="alert">
            {error}
          </div>

          <button
            type="button"
            className="button-secondary"
            onClick={() => setReload(current => current + 1)}
          >
            Spróbuj ponownie
          </button>
        </>
      )}

      {!loading && !error && warehouse && (
        <div className="warehouse-details-grid">
          <div className="warehouse-details-card">
            <span>Identyfikator</span>
            <strong>{warehouse.id}</strong>
          </div>

          <div className="warehouse-details-card">
            <span>Kod magazynu</span>
            <strong>{warehouse.code}</strong>
          </div>

          <div className="warehouse-details-card">
            <span>Nazwa magazynu</span>
            <strong>{warehouse.name}</strong>
          </div>

          <div className="warehouse-details-card">
            <span>Status</span>
            <span className={
              warehouse.isActive
                ? 'status-pill active'
                : 'status-pill inactive'
            }>
              {warehouse.isActive ? 'Aktywny' : 'Nieaktywny'}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
