
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  formatDate,
  SessionExpiredError,
} from '../shared/goodsReceiptsApi'
import type { Order } from '../orders/OrdersPage'
import '../receipts/GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku wysyłek.
type Props = {
  token: string
  canManageShipments: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Obsługuję wysyłkę.
export default function ShipmentsPage({
  token,
  canManageShipments,
  onUnauthorized,
}: Props) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  // Pobieram dane wysyłek i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram zamówienie.
    async function loadOrders() {
      setLoading(true)
      setError(null)
      setOrders([])

      try {
        const statuses =
          filter === 'all' ? [2, 3] : [Number(filter)]

        const results = await Promise.all(
          statuses.map(status => {
            const params = new URLSearchParams({
              Status: String(status),
            })

            if (search) params.set('Search', search)

            return fetchAllPages<Order>(
              `/api/warehouse-orders?${params}`,
              token,
              controller.signal,
            )
          }),
        )

        if (controller.signal.aborted) return

        const sorted = results.flat().sort(
          (a, b) =>
            b.createdAtUtc.localeCompare(a.createdAtUtc) ||
            b.id - a.id,
        )

        setOrders(sorted)
        setPage(current =>
          Math.min(
            current,
            Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)),
          ),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać danych wysyłek.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadOrders()
    return () => controller.abort()
  }, [token, filter, search, reload, onUnauthorized])

  // Obsługuję proces wysyłek.
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  // Obsługuję proces wysyłek.
  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setFilter('all')
    setPage(1)
  }

  const totalPages = Math.max(
    1,
    Math.ceil(orders.length / PAGE_SIZE),
  )

  const visibleOrders = orders.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  )

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Wysyłki</h2>
            <p>Zamówienia skompletowane i wysłane.</p>
          </div>

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() => setReload(value => value + 1)}
          >
            Odśwież
          </button>
        </div>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <form className="receipt-filters" onSubmit={submitSearch}>
          <div className="receipt-field receipt-filter-search">
            <label htmlFor="shipment-search">
              Numer zamówienia lub klient
            </label>
            <input
              id="shipment-search"
              maxLength={100}
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              placeholder="np. ORD-2026-001"
            />
          </div>

          <div className="receipt-field receipt-filter-status">
            <label htmlFor="shipment-filter">
              Status zamówienia
            </label>
            <select
              id="shipment-filter"
              value={filter}
              onChange={event => {
                setFilter(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">Wszystkie</option>
              <option value="2">Skompletowane</option>
              <option value="3">Wysłane</option>
            </select>
          </div>

          <button type="submit" className="button-primary">
            Szukaj
          </button>

          <button
            type="button"
            className="button-secondary"
            onClick={clearFilters}
          >
            Wyczyść
          </button>
        </form>

        <div className="results-info" aria-live="polite">
          {loading
            ? 'Pobieranie danych...'
            : error
              ? 'Błąd pobierania danych.'
              : `Znaleziono: ${orders.length}`}
        </div>

        {!loading && !error && orders.length === 0 && (
          <div className="empty-state">
            <strong>Brak zamówień do wysyłki</strong>
            <p>
              Wysyłkę można przygotować po zakończeniu
              kompletacji zamówienia.
            </p>
          </div>
        )}

        {!loading && !error && visibleOrders.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Numer zamówienia</th>
                  <th>Magazyn</th>
                  <th>Klient</th>
                  <th>Status</th>
                  <th>Utworzono</th>
                  <th>Akcje</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map(order => (
                  <tr key={order.id}>
                    <td><strong>{order.number}</strong></td>
                    <td>{order.warehouseCode}</td>
                    <td>{order.customerName || '—'}</td>
                    <td>
                      <span className={
                        order.status === 'Shipped'
                          ? 'receipt-status receipt-status-received'
                          : 'receipt-status receipt-status-draft'
                      }>
                        {order.status === 'Shipped'
                          ? 'Wysłane'
                          : 'Skompletowane'}
                      </span>
                    </td>
                    <td>{formatDate(order.createdAtUtc)}</td>
                    <td>
                      <Link
                        className="button-secondary receipt-small-button"
                        to={`/shipments/orders/${order.id}`}
                      >
                        {canManageShipments &&
                          order.status === 'Completed'
                          ? 'Obsłuż wysyłkę'
                          : 'Zobacz wysyłkę'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <div className="pagination">
            <span>Strona {page} z {totalPages}</span>

            <div className="pagination-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={page <= 1}
                onClick={() =>
                  setPage(value => Math.max(1, value - 1))}
              >
                Poprzednia
              </button>

              <button
                type="button"
                className="button-secondary"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage(value =>
                    Math.min(totalPages, value + 1))}
              >
                Następna
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
