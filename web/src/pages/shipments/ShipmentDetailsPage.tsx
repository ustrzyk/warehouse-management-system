
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import {
  formatDate,
  readApiError,
} from '../shared/goodsReceiptsApi'
import {
  shipmentStatus,
  validShipmentId,
  type Shipment,
} from './shipmentTypes'
import '../receipts/GoodsReceiptsPage.css'

type Props = {
  token: string
  canManageShipments: boolean
  onUnauthorized: () => void
}

export default function ShipmentDetailsPage({
  token,
  canManageShipments,
  onUnauthorized,
}: Props) {
  const { id } = useParams()
  const route = useLocation()
  const shipmentId = validShipmentId(id)

  const notice = (
    route.state as { notice?: string } | null
  )?.notice

  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [dispatching, setDispatching] = useState(false)
  const [uncertainDispatch, setUncertainDispatch] = useState(false)
  const [reload, setReload] = useState(0)

  const mutationInProgress = useRef(false)

  useEffect(() => {
    if (shipmentId <= 0) return

    const controller = new AbortController()

    async function loadShipment() {
      setLoading(true)
      setLoadError(null)
      setShipment(null)

      try {
        const response = await fetch(
          `/api/shipments/${shipmentId}`,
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
              'Nie udało się pobrać wysyłki',
            ),
          )
        }

        const current = await response.json() as Shipment

        if (controller.signal.aborted) return

        setShipment(current)

        // Blokade zdejmujemy dopiero po odczycie znanego statusu z API.
        if (
          current.status === 'Shipped' ||
          current.status === 'Prepared'
        ) {
          setUncertainDispatch(false)
          setActionError(null)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        setLoadError(
          err instanceof Error
            ? err.message
            : 'Błąd pobierania wysyłki.',
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadShipment()
    return () => controller.abort()
  }, [shipmentId, token, reload, onUnauthorized])

  async function dispatchShipment() {
    if (
      !shipment ||
      shipment.status !== 'Prepared' ||
      !canManageShipments ||
      loading ||
      dispatching ||
      uncertainDispatch ||
      loadError ||
      mutationInProgress.current
    ) {
      return
    }

    const confirmed = window.confirm(
      `Potwierdzić wysłanie ${shipment.number}?\n\n` +
      `Zamówienie: ${shipment.warehouseOrderNumber}\n` +
      `Przewoźnik: ${shipment.carrierName}\n\n` +
      'Status wysyłki i zamówienia zmieni się na Shipped.',
    )

    if (!confirmed) return

    mutationInProgress.current = true
    setDispatching(true)
    setActionError(null)
    setSuccess(null)

    try {
      const response = await fetch(
        `/api/shipments/${shipment.id}/dispatch`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        if (response.status >= 500) {
          setUncertainDispatch(true)
        }

        if (response.status === 409) {
          // Możliwe, że inny operator wykonał operację.
          setReload(value => value + 1)
        }

        throw new Error(
          await readApiError(
            response,
            'Nie udało się potwierdzić wysyłki',
          ),
        )
      }

      const updated = await response.json() as Shipment

      if (updated.status !== 'Shipped') {
        setUncertainDispatch(true)

        throw new Error(
          'Nie udało się jednoznacznie potwierdzić ' +
          'końcowego statusu wysyłki.',
        )
      }

      setShipment(updated)
      setSuccess(
        `Wysyłka ${updated.number} została potwierdzona.`,
      )
    } catch (err) {
      if (
        err instanceof TypeError ||
        err instanceof SyntaxError
      ) {
        setUncertainDispatch(true)
        setActionError(
          'Połączenie zostało przerwane lub odpowiedź ' +
          'serwera jest nieczytelna. Operacja mogła ' +
          'się powieść. Sprawdź status dokumentu.',
        )
      } else {
        setActionError(
          err instanceof Error
            ? err.message
            : 'Błąd potwierdzania wysyłki.',
        )
      }
    } finally {
      mutationInProgress.current = false
      setDispatching(false)
    }
  }

  if (shipmentId <= 0) {
    return (
      <section className="panel">
        <h2>Nieprawidłowy identyfikator wysyłki</h2>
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
            <h2>Szczegóły wysyłki</h2>
            <p>
              Dane dokumentu i potwierdzanie wydania towaru.
            </p>
          </div>

          <div className="receipts-heading-actions">
            <Link className="button-secondary" to="/shipments">
              Wróć do listy
            </Link>

            <button
              type="button"
              className="button-secondary"
              disabled={loading || dispatching}
              onClick={() => setReload(value => value + 1)}
            >
              Sprawdź status
            </button>
          </div>
        </div>

        {(success || notice) && (
          <div className="receipt-success" role="status">
            {success || notice}
          </div>
        )}

        {loadError && (
          <div className="error-message" role="alert">
            {loadError}
          </div>
        )}

        {actionError && (
          <div className="error-message" role="alert">
            {actionError}
          </div>
        )}

        {loading && (
          <p>Ładowanie dokumentu wysyłki...</p>
        )}

        {shipment && !loading && !loadError && (
          <>
            <div className="receipt-summary-grid">
              <div className="receipt-summary-card">
                <span>Numer wysyłki</span>
                <strong>{shipment.number}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Status</span>
                <strong>{shipmentStatus(shipment.status)}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Zamówienie</span>
                <strong>{shipment.warehouseOrderNumber}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Przewoźnik</span>
                <strong>{shipment.carrierName}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Numer śledzenia</span>
                <strong>{shipment.trackingNumber || '—'}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Data przygotowania</span>
                <strong>{formatDate(shipment.createdAtUtc)}</strong>
              </div>

              <div className="receipt-summary-card">
                <span>Data wysłania</span>
                <strong>{formatDate(shipment.shippedAtUtc)}</strong>
              </div>
            </div>

            <Link
              className="button-secondary"
              to={`/orders/${shipment.warehouseOrderId}`}
            >
              Szczegóły zamówienia
            </Link>

            {shipment.status === 'Prepared' && (
              <div className="receipt-confirm-section">
                <div>
                  <h3>Potwierdzenie wydania</h3>
                  <p>
                    Po potwierdzeniu dokument wysyłki
                    i zamówienie otrzymają status Shipped.
                    Operacja nie może być wykonana ponownie.
                  </p>
                </div>

                {canManageShipments ? (
                  <button
                    type="button"
                    className="button-primary"
                    disabled={dispatching || uncertainDispatch}
                    onClick={() => void dispatchShipment()}
                  >
                    {dispatching
                      ? 'Potwierdzanie...'
                      : 'Potwierdź wysłanie'}
                  </button>
                ) : (
                  <p className="receipt-hint">
                    Potwierdzenie wymaga roli
                    Administrator lub Manager.
                  </p>
                )}
              </div>
            )}

            {uncertainDispatch && (
              <div className="error-message" role="alert">
                Wynik ostatniej operacji jest niepewny.
                Potwierdzanie zostało zablokowane.
                Sprawdź aktualny status wysyłki przed
                wykonaniem kolejnych działań.
              </div>
            )}

            {shipment.status === 'Shipped' && (
              <div className="receipt-completed">
                <strong>Wysyłka potwierdzona.</strong>
                <p>
                  Zamówienie zostało oznaczone jako wysłane.
                  Historia kompletacji pozostaje zachowana.
                </p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
