
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { orderStatus } from './orderStatus'
import { getUserFacingErrorMessage,
  fetchAllPages,
  formatDate,
  readApiError,
  SessionExpiredError,
  type PagedResult,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import '../receipts/GoodsReceiptsPage.css'

// Nagłówek zamówienia magazynowego w postaci zwracanej przez API.
export type Order = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  customerName: string | null
  status: string
  createdAtUtc: string
  revision: number
  releasedAtUtc: string | null
  completedAtUtc: string | null
  shippedAtUtc: string | null
}

type Props = {
  token: string
  canManageOrders: boolean
  canPick: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Lista zamówień z wyszukiwaniem, filtrami magazynu i statusu oraz paginacją po stronie API.
export default function OrdersPage({
  token,
  canManageOrders,
  canPick,
  onUnauthorized,
}: Props) {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [data, setData] =
    useState<PagedResult<Order> | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [warehouseError, setWarehouseError] =
    useState<string | null>(null)

  // Trzymam osobno wpisywany tekst i zatwierdzoną frazę, żeby nie pytać API przy każdym znaku.
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterWarehouseId, setFilterWarehouseId] = useState(0)

  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  // Magazyny do filtrowania.
  useEffect(() => {
    const controller = new AbortController()

    async function loadWarehouses() {
      setWarehouseError(null)

      try {
        const result = await fetchAllPages<Warehouse>(
          '/api/warehouses',
          token,
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setWarehouses(result)
        }
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setWarehouseError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać magazynów.'),
        )
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, onUnauthorized])

  // Lista zamówień pobierana z API.
  useEffect(() => {
    const controller = new AbortController()

    async function loadOrders() {
      setLoading(true)
      setError(null)
      setData(null)

      // Składam query string tylko z aktywnych filtrów.
      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
      })

      if (search) {
        params.set('Search', search)
      }

      if (filterWarehouseId > 0) {
        params.set(
          'WarehouseId',
          String(filterWarehouseId),
        )
      }

      if (filterStatus !== 'all') {
        params.set('Status', filterStatus)
      }

      try {
        const response = await fetch(
          `/api/warehouse-orders?${params}`,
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
              'Nie udało się pobrać zamówień',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<Order>

        if (controller.signal.aborted) return

        // Gdy strona wyszła poza zakres (np. po zmianie filtrów), cofam się na ostatnią.
        const lastPage = Math.max(
          1,
          Math.ceil(result.totalCount / PAGE_SIZE),
        )

        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setData(result)
      } catch (err) {
        if (controller.signal.aborted) return

        setError(
          getUserFacingErrorMessage(err, 'Wystąpił błąd pobierania zamówień.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadOrders()
    return () => controller.abort()
  }, [
    token,
    page,
    search,
    filterStatus,
    filterWarehouseId,
    reload,
    onUnauthorized,
  ])

  function refresh() {
    setReload(current => current + 1)
  }

  // Czyszczę wszystkie filtry i wracam na pierwszą stronę.
  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setFilterStatus('all')
    setFilterWarehouseId(0)
    setPage(1)
  }

  // Zatwierdzam frazę wyszukiwania i zaczynam od pierwszej strony.
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  return (
    <div className="receipts-page">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Zamówienia magazynowe</h2>
          </div>

          <div className="receipts-heading-actions">
            {canManageOrders && (
              <Link
                className="button-primary"
                to="/orders/new"
              >
                + Nowe zamówienie
              </Link>
            )}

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

        {warehouseError && (
          <div className="error-message" role="alert">
            {warehouseError}
          </div>
        )}

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        <form
          className="receipt-filters"
          onSubmit={handleSearch}
        >
          <div className="receipt-field receipt-filter-search">
            <label htmlFor="order-search">
              Szukaj zamówienia
            </label>

            <input
              id="order-search"
              maxLength={100}
              value={searchInput}
              placeholder="Numer zamówienia lub klient"
              onChange={event =>
                setSearchInput(event.target.value)}
            />
          </div>

          <div className="receipt-field receipt-filter-warehouse">
            <label htmlFor="order-warehouse-filter">
              Magazyn
            </label>

            <select
              id="order-warehouse-filter"
              value={filterWarehouseId}
              onChange={event => {
                setFilterWarehouseId(Number(event.target.value))
                setPage(1)
              }}
            >
              <option value={0}>Wszystkie</option>

              {warehouses.map(warehouse => (
                <option
                  key={warehouse.id}
                  value={warehouse.id}
                >
                  {warehouse.code}
                </option>
              ))}
            </select>
          </div>

          <div className="receipt-field receipt-filter-status">
            <label htmlFor="order-status-filter">
              Status
            </label>

            <select
              id="order-status-filter"
              value={filterStatus}
              onChange={event => {
                setFilterStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">Wszystkie</option>
              <option value="0">Szkic</option>
              <option value="1">Do kompletacji</option>
              <option value="2">Skompletowane</option>
              <option value="3">Wysłane</option>
            </select>
          </div>

          <button
            className="button-primary"
            type="submit"
          >
            Szukaj
          </button>

          <button
            className="button-secondary"
            type="button"
            onClick={resetFilters}
          >
            Wyczyść
          </button>
        </form>

        <div className="results-info" aria-live="polite">
          {loading
            ? 'Pobieranie zamówień...'
            : error
              ? 'Nie udało się pobrać zamówień.'
              : `Znaleziono: ${totalCount}`}
        </div>

        {!loading && !error && data?.items.length === 0 && (
          <div className="empty-state">
            <strong>Brak zamówień</strong>
            <p>
              Nie znaleziono zamówień dla wybranych filtrów.
            </p>
          </div>
        )}

        {!loading && !error && data &&
          data.items.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Numer</th>
                  <th>Magazyn</th>
                  <th>Klient</th>
                  <th>Status</th>
                  <th>Data utworzenia</th>
                  <th>Akcje</th>
                </tr>
              </thead>

              <tbody>
                {data.items.map(order => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.number}</strong>
                    </td>

                    <td>{order.warehouseCode}</td>

                    <td>{order.customerName || '—'}</td>

                    <td>
                      <span className="receipt-status receipt-status-draft">
                        {orderStatus(order.status)}
                      </span>
                    </td>

                    <td>
                      {formatDate(order.createdAtUtc)}
                    </td>

                    <td>
                      <div className="receipts-heading-actions">
                        <Link
                          className="button-secondary receipt-small-button"
                          to={`/orders/${order.id}`}
                        >
                          Szczegóły
                        </Link>

                        {canPick &&
                          order.status === 'Released' && (
                          <Link
                            className="button-primary receipt-small-button"
                            to={`/orders/${order.id}/picking`}
                          >
                            Kompletuj
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && data &&
          totalCount > 0 && (
          <div className="pagination">
            <span>
              Strona {page} z {totalPages}
            </span>

            <div className="pagination-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={page <= 1 || loading}
                onClick={() =>
                  setPage(value => Math.max(1, value - 1))}
              >
                Poprzednia
              </button>

              <button
                type="button"
                className="button-secondary"
                disabled={
                  page >= totalPages || loading
                }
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
