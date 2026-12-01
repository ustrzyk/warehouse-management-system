
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { readApiError } from '../shared/goodsReceiptsApi'
import type { Order } from '../orders/OrdersPage'
import { validShipmentId, type Shipment } from './shipmentTypes'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  canManageShipments: boolean
  onUnauthorized: () => void
}

export default function ShipmentOrderPage({
  token,
  canManageShipments,
  onUnauthorized,
}: Props) {
  const { orderId: rawId } = useParams()
  const orderId = validShipmentId(rawId)
  const navigate = useNavigate()

  const [order, setOrder] = useState<Order | null>(null)
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  const [carrier, setCarrier] = useState('')
  const [tracking, setTracking] = useState('')
  const [creating, setCreating] = useState(false)
  const [uncertainCreate, setUncertainCreate] = useState(false)
  const mutationInProgress = useRef(false)

  useEffect(() => {
    if (orderId === 0) return

    const controller = new AbortController()

    async function load() {
      setLoading(true)
      setError(null)
      setOrder(null)
      setShipment(null)

      const options = {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      }

      try {
        const orderResponse = await fetch(
          `/api/warehouse-orders/${orderId}`,
          options,
        )

        if (controller.signal.aborted) return

        if (orderResponse.status === 401) {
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

        const currentOrder =
          await orderResponse.json() as Order

        const shipmentResponse = await fetch(
          `/api/shipments/by-order/${orderId}`,
          options,
        )

        if (controller.signal.aborted) return

        if (shipmentResponse.status === 401) {
          onUnauthorized()
          return
        }

        let currentShipment: Shipment | null = null

        if (shipmentResponse.ok) {
          currentShipment =
            await shipmentResponse.json() as Shipment
        } else if (shipmentResponse.status !== 404) {
          throw new Error(
            await readApiError(
              shipmentResponse,
              'Nie udało się sprawdzić wysyłki',
            ),
          )
        }

        if (controller.signal.aborted) return

        setOrder(currentOrder)
        setShipment(currentShipment)

        // Udany odczyt potwierdza istnienie wysylki lub jej brak (404).
        setUncertainCreate(false)
        setSaveError(null)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Błąd pobierania danych.',
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void load()
    return () => controller.abort()
  }, [orderId, token, reload, onUnauthorized])

  async function createShipment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      !canManageShipments ||
      !order ||
      order.status !== 'Completed' ||
      shipment ||
      loading ||
      error ||
      creating ||
      uncertainCreate ||
      mutationInProgress.current
    ) {
      return
    }

    const carrierName = carrier.trim()
    const trackingNumber = tracking.trim()

    if (
      !carrierName ||
      carrierName.length > 100 ||
      trackingNumber.length > 100
    ) {
      setSaveError('Sprawdź przewoźnika i numer śledzenia.')
      return
    }

    mutationInProgress.current = true
    setCreating(true)
    setSaveError(null)

    try {
      const response = await fetch('/api/shipments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          warehouseOrderId: order.id,
          carrierName,
          trackingNumber: trackingNumber || null,
        }),
      })

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) setUncertainCreate(true)

        throw new Error(
          await readApiError(
            response,
            'Nie udało się przygotować wysyłki',
          ),
        )
      }

      const created = await response.json() as Shipment

      if (!Number.isSafeInteger(created.id) || created.id <= 0) {
        setUncertainCreate(true)
        throw new Error(
          'Zapis mógł się powieść, ale serwer nie zwrócił ' +
          'prawidłowego identyfikatora wysyłki.',
        )
      }

      navigate(`/shipments/${created.id}`, {
        replace: true,
        state: {
          notice:
            `Utworzono wysyłkę ${created.number}. ` +
            'Możesz potwierdzić jej wydanie.',
        },
      })
    } catch (err) {
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainCreate(true)
        setSaveError(
          'Nie można potwierdzić wyniku zapisu. ' +
          'Wysyłka mogła zostać utworzona. ' +
          'Sprawdź dokument przed ponowieniem operacji.',
        )
      } else {
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Błąd tworzenia wysyłki.',
        )
      }
    } finally {
      mutationInProgress.current = false
      setCreating(false)
    }
  }

  if (orderId === 0) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator zamówienia</h2>
        <Link className="button-secondary" to="/shipments">
          Wróć do wysyłek
        </Link>
      </section>
    )
  }

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Obsługa wysyłki</h2>
            <p>Dokument powiązany z zamówieniem magazynowym.</p>
          </div>

          <div className="receipts-heading-actions">
            <Link className="button-secondary" to="/shipments">
              Wróć do listy
            </Link>

            <button
              type="button"
              className="button-secondary"
              disabled={loading || creating}
              onClick={() => setReload(value => value + 1)}
            >
              Sprawdź stan
            </button>
          </div>
        </div>

        {loading && <p>Pobieranie danych zamówienia...</p>}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {saveError && (
          <div className="error-message" role="alert">
            {saveError}
          </div>
        )}

        {order && !loading && !error && (
          <>
            <div className="receipt-summary-grid">
              <div className="receipt-summary-card">
                <span>Numer zamówienia</span>
                <strong>{order.number}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Status zamówienia</span>
                <strong>
                  {order.status === 'Completed'
                    ? 'Skompletowane'
                    : order.status === 'Shipped'
                      ? 'Wysłane'
                      : order.status}
                </strong>
              </div>

              <div className="receipt-summary-card">
                <span>Magazyn</span>
                <strong>{order.warehouseCode}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Klient</span>
                <strong>{order.customerName || '—'}</strong>
              </div>
            </div>

            <Link
              className="button-secondary"
              to={`/orders/${order.id}`}
            >
              Zobacz zamówienie
            </Link>

            {shipment && (
              <div className="receipt-confirm-section">
                <div>
                  <h3>Dokument wysyłki już istnieje</h3>
                  <p>
                    Numer: {shipment.number}.
                    Status: {shipment.status === 'Shipped'
                      ? ' wysłana'
                      : ' przygotowana'}.
                  </p>
                </div>

                <Link
                  className="button-primary"
                  to={`/shipments/${shipment.id}`}
                >
                  Otwórz wysyłkę
                </Link>
              </div>
            )}

            {!shipment && order.status !== 'Completed' && (
              <div className="receipt-empty-items">
                Nie można utworzyć wysyłki.
                Zamówienie nie ma statusu Skompletowane.
              </div>
            )}

            {!shipment &&
              order.status === 'Completed' &&
              !canManageShipments && (
              <p className="receipt-hint">
                Przygotowanie wysyłki wymaga roli
                Administrator lub Manager.
              </p>
            )}

            {!shipment &&
              order.status === 'Completed' &&
              canManageShipments && (
              <form
                className="receipt-editor"
                onSubmit={event => void createShipment(event)}
              >
                <h3>Przygotuj wysyłkę</h3>

                <p className="receipt-hint">
                  Numer wysyłki zostanie nadany automatycznie.
                  Dla zamówienia może istnieć tylko jedna wysyłka.
                </p>

                <div className="receipt-fields-grid">
                  <div className="receipt-field">
                    <label htmlFor="shipment-carrier">
                      Przewoźnik *
                    </label>
                    <input
                      id="shipment-carrier"
                      required
                      maxLength={100}
                      value={carrier}
                      disabled={creating || uncertainCreate}
                      placeholder="np. Przewoźnik krajowy"
                      onChange={event =>
                        setCarrier(event.target.value)}
                    />
                  </div>

                  <div className="receipt-field">
                    <label htmlFor="shipment-tracking">
                      Numer śledzenia (opcjonalnie)
                    </label>
                    <input
                      id="shipment-tracking"
                      maxLength={100}
                      value={tracking}
                      disabled={creating || uncertainCreate}
                      onChange={event =>
                        setTracking(event.target.value)}
                    />
                  </div>
                </div>

                {uncertainCreate && (
                  <p className="receipt-hint" role="status">
                    Zapis jest zablokowany do czasu wyjaśnienia
                    wyniku poprzedniego żądania.
                    Użyj przycisku „Sprawdź stan”.
                  </p>
                )}

                <div className="receipt-actions">
                  <button
                    type="submit"
                    className="button-primary"
                    disabled={creating || uncertainCreate}
                  >
                    {creating
                      ? 'Zapisywanie...'
                      : 'Przygotuj wysyłkę'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  )
}
