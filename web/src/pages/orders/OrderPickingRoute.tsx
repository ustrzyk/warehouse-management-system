
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import ScreenTabs from '../shared/ScreenTabs'
import { useScreenView } from '../shared/useScreenView'
import OrderPickingPanel from './OrderPickingPanel'
import { getUserFacingErrorMessage, readApiError, formatDate } from '../shared/goodsReceiptsApi'
import type { Order } from './OrdersPage'
import { orderStatus } from './orderStatus'
import '../receipts/GoodsReceiptsPage.css'

type OrderLine = {
  id: number
  productId: number
  productCode: string
  productName: string
  unitOfMeasureSymbol: string
  productBatchId: number | null
  batchNumber: string | null
  quantityRequested: number
}

type Props = {
  token: string
  canPick: boolean
  onUnauthorized: () => void
}

// Ekran kompletacji zamówienia: pobieram dokument z pozycjami i osadzam panel pobrań.
export default function OrderPickingRoute({
  token,
  canPick,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const [view] = useScreenView('progress')
  const orderId = Number(id)

  // Sprawdzam, czy id z adresu to dodatnia liczba całkowita.
  const validId =
    typeof id === 'string' &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(orderId) &&
    orderId > 0

  const [order, setOrder] = useState<Order | null>(null)
  const [items, setItems] = useState<OrderLine[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [picking, setPicking] = useState(false)

  // Zwiększam licznik, żeby wymusić ponowne pobranie zamówienia i historii.
  function refresh() {
    setRefreshKey(value => value + 1)
  }

  // Pobranie dokumentu oraz pozycji z aktualnego API.
  useEffect(() => {
    if (!validId) return

    const controller = new AbortController()

    async function loadOrder() {
      setLoading(true)

      try {
        const options = {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        }

        // Nagłówek i pozycje pobieram równolegle, żeby skrócić czas ładowania.
        const [orderResponse, itemsResponse] =
          await Promise.all([
            fetch(`/api/warehouse-orders/${orderId}`, options),
            fetch(`/api/warehouse-orders/${orderId}/items`, options),
          ])

        if (controller.signal.aborted) return

        if (
          orderResponse.status === 401 ||
          itemsResponse.status === 401
        ) {
          onUnauthorized()
          return
        }

        if (!orderResponse.ok) {
          throw new Error(
            await readApiError(
              orderResponse,
              'Nie udało się pobrać zamówienia',
            ),
          )
        }

        if (!itemsResponse.ok) {
          throw new Error(
            await readApiError(
              itemsResponse,
              'Nie udało się pobrać pozycji zamówienia',
            ),
          )
        }

        const [updatedOrder, updatedItems] =
          await Promise.all([
            orderResponse.json() as Promise<Order>,
            itemsResponse.json() as Promise<OrderLine[]>,
          ])

        if (controller.signal.aborted) return

        setOrder(updatedOrder)
        setItems(updatedItems)
        setError(null)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Nie udało się odświeżyć zamówienia.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadOrder()
    return () => controller.abort()
  }, [
    validId,
    orderId,
    token,
    refreshKey,
    onUnauthorized,
  ])

  // Automatyczne odświeżanie co 30 sekund.
  // Ukryte karty nie wykonują niepotrzebnych odczytów.
  useEffect(() => {
    if (!validId) return

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        setRefreshKey(value => value + 1)
      }
    }, 30_000)

    // Po powrocie na kartę od razu odświeżam dane, bez czekania na interwał.
    function handleVisibility() {
      if (!document.hidden) {
        setRefreshKey(value => value + 1)
      }
    }

    document.addEventListener(
      'visibilitychange',
      handleVisibility,
    )

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener(
        'visibilitychange',
        handleVisibility,
      )
    }
  }, [validId, orderId])

  if (!validId) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy numer zamówienia</h2>
        <Link className="button-secondary" to="/orders">
          Wróć do zamówień
        </Link>
      </section>
    )
  }

  // Nie pokazujemy dokumentu z poprzedniego adresu URL.
  const currentOrder =
    order?.id === orderId ? order : null

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Kompletacja zamówienia {currentOrder?.number}</h2>
          </div>

          <div className="receipts-heading-actions">
            <Link
              className="button-secondary"
              to={`/orders/${orderId}`}
            >
              Szczegóły zamówienia
            </Link>

            <button
              type="button"
              className="button-secondary"
              disabled={loading}
              onClick={refresh}
            >
              Odśwież
            </button>
          </div>
        </div>

        {loading && (
          <p className="receipt-muted" role="status">
            Aktualizowanie danych...
          </p>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
            {' '}Odśwież dane, zanim zapiszesz kolejne pobranie.
          </div>
        )}

        {currentOrder && (
          <>
            <ScreenTabs active={view} disabled={picking} tabs={[
              { id: 'data', label: 'Dane zamówienia' },
              { id: 'progress', label: 'Postęp' },
              ...(currentOrder.status === 'Released' && canPick
                ? [{ id: 'pick', label: 'Pobierz towar' }] : []),
              { id: 'history', label: 'Historia pobrań' },
            ]} />
            {view === 'data' && (
            <div className="receipt-summary-grid">
              <div className="receipt-summary-card">
                <span>Numer zamówienia</span>
                <strong>{currentOrder.number}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Status</span>
                <strong>
                  {orderStatus(currentOrder.status)}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Magazyn</span>
                <strong>{currentOrder.warehouseCode}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Klient</span>
                <strong>
                  {currentOrder.customerName || '—'}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Data zwolnienia</span>
                <strong>
                  {formatDate(currentOrder.releasedAtUtc)}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Pozycji zamówienia</span>
                <strong>{items.length}</strong>
              </div>
            </div>
            )}

            {currentOrder.status === 'Draft' && (
              <div className="receipt-empty-items">
                Zamówienie nie zostało jeszcze zwolnione do kompletacji.
              </div>
            )}

            {(
              currentOrder.status === 'Released' ||
              currentOrder.status === 'Completed' ||
              currentOrder.status === 'Shipped'
            ) && (
              <OrderPickingPanel
                key={currentOrder.id}
                orderId={currentOrder.id}
                status={currentOrder.status}
                items={items}
                token={token}
                canPick={canPick && !error && !loading}
                refreshKey={refreshKey}
                onUnauthorized={onUnauthorized}
                onChanged={refresh}
                onBusyChange={setPicking}
              />
            )}
          </>
        )}

        {!currentOrder && !loading && !error && (
          <p>Nie znaleziono zamówienia.</p>
        )}

        <p className="receipt-hint">
          Dane odświeżają się co 30 sekund.
        </p>
      </section>
    </div>
  )
}
