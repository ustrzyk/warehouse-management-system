
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { getUserFacingErrorMessage,
  fetchAllPages,
  formatDate,
  readApiError,
  receiptStatus,
  SessionExpiredError,
  type GoodsReceipt,
  type PagedResult,
  type Warehouse,
} from '../shared/goodsReceiptsApi'
import './GoodsReceiptsPage.css'

// Opisuję dane przekazywane do widoku przyjęć towaru.
type Props = {
  token: string
  canOperateLogistics: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 8

// Obsługuję przyjęcie towaru.
export default function GoodsReceiptsPage({
  token,
  canOperateLogistics,
  onUnauthorized,
}: Props) {
  const location = useLocation()
  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [lookupError, setLookupError] = useState<string | null>(null)

  const [data, setData] =
    useState<PagedResult<GoodsReceipt> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [warehouseId, setWarehouseId] = useState(0)
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)

  // Pobieram dane przyjęć towaru i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram magazyn.
    async function loadWarehouses() {
      setLookupError(null)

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

        setLookupError(
          getUserFacingErrorMessage(err, 'Nie udało się pobrać magazynów.'),
        )
      }
    }

    void loadWarehouses()
    return () => controller.abort()
  }, [token, onUnauthorized])

  // Pobieram dane przyjęć towaru i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram przyjęcie.
    async function loadReceipts() {
      setLoading(true)
      setError(null)
      setData(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
      })

      if (search) params.set('Search', search)

      if (warehouseId > 0) {
        params.set('WarehouseId', String(warehouseId))
      }

      if (status !== 'all') {
        params.set('Status', status)
      }

      try {
        const response = await fetch(
          `/api/goods-receipts?${params}`,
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
              'Nie udało się pobrać przyjęć',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<GoodsReceipt>

        if (controller.signal.aborted) return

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
          getUserFacingErrorMessage(err, 'Błąd pobierania listy przyjęć.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadReceipts()
    return () => controller.abort()
  }, [
    token,
    page,
    search,
    warehouseId,
    status,
    reload,
    onUnauthorized,
  ])

  // Odświeżam dane dotyczące przyjęć towaru.
  function refresh() {
    setReload(value => value + 1)
  }

  // Obsługuję zdarzenie dotyczące przyjęć towaru.
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  // Obsługuję proces przyjęć towaru.
  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('all')
    setWarehouseId(0)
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
            <h2>Przyjęcia towaru</h2>
          </div>

          <div className="receipts-heading-actions">
            {canOperateLogistics && (
              <Link
                className="button-primary"
                to="/receipts/new"
              >
                + Nowe przyjęcie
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

        {notice && (
          <div className="receipt-success" role="status">
            {notice}
          </div>
        )}

        {lookupError && (
          <div className="error-message" role="alert">
            {lookupError}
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
            <label htmlFor="receipt-search">
              Szukaj przyjęcia
            </label>
            <input
              id="receipt-search"
              maxLength={100}
              value={searchInput}
              placeholder="Numer dokumentu lub dostawca"
              onChange={event =>
                setSearchInput(event.target.value)}
            />
          </div>

          <div className="receipt-field receipt-filter-warehouse">
            <label htmlFor="receipt-warehouse-filter">
              Magazyn
            </label>
            <select
              id="receipt-warehouse-filter"
              value={warehouseId}
              onChange={event => {
                setWarehouseId(Number(event.target.value))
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
            <label htmlFor="receipt-status-filter">
              Status
            </label>
            <select
              id="receipt-status-filter"
              value={status}
              onChange={event => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="all">Wszystkie</option>
              <option value="0">Szkic</option>
              <option value="1">Przyjęte</option>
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
            ? 'Pobieranie przyjęć...'
            : error
              ? 'Nie udało się pobrać listy.'
              : `Znaleziono: ${totalCount}`}
        </div>

        {!loading && !error && data?.items.length === 0 && (
          <div className="empty-state">
            <strong>Brak dokumentów</strong>
            <p>
              Zmień filtry lub utwórz nowe przyjęcie.
            </p>
          </div>
        )}

        {!loading && !error && data && data.items.length > 0 && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Numer</th>
                  <th>Magazyn</th>
                  <th>Dostawca</th>
                  <th>Status</th>
                  <th>Utworzono</th>
                  <th>Paleta LE ID</th>
                  <th>Akcje</th>
                </tr>
              </thead>

              <tbody>
                {data.items.map(receipt => (
                  <tr key={receipt.id}>
                    <td>
                      <strong>{receipt.number}</strong>
                    </td>
                    <td>{receipt.warehouseCode}</td>
                    <td>{receipt.supplierName || '—'}</td>
                    <td>
                      <span className={
                        receipt.status === 'Received'
                          ? 'receipt-status receipt-status-received'
                          : 'receipt-status receipt-status-draft'
                      }>
                        {receiptStatus(receipt.status)}
                      </span>
                    </td>
                    <td>{formatDate(receipt.createdAtUtc)}</td>
                    <td>{receipt.logisticUnitId ?? '—'}</td>
                    <td>
                      <Link
                        className="button-secondary receipt-small-button"
                        to={`/receipts/${receipt.id}`}
                      >
                        Szczegóły
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && data && totalCount > 0 && (
          <div className="pagination">
            <span>Strona {page} z {totalPages}</span>

            <div className="pagination-actions">
              <button
                type="button"
                className="button-secondary"
                disabled={page <= 1 || loading}
                onClick={() =>
                  setPage(current => Math.max(1, current - 1))}
              >
                Poprzednia
              </button>

              <button
                type="button"
                className="button-secondary"
                disabled={page >= totalPages || loading}
                onClick={() =>
                  setPage(current =>
                    Math.min(totalPages, current + 1))}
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
