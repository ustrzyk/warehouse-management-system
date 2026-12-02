
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import {
  fetchAllPages,
  readApiError,
  SessionExpiredError,
  type PagedResult,
} from '../shared/goodsReceiptsApi'
import {
  formatBatchDate,
  type BatchProduct,
  type BatchSortBy,
  type ProductBatch,
} from './batchTypes'
import '../products/ProductsPage.css'
import '../products/ProductCreateForm.css'

type Props = {
  token: string
  canEditBatches: boolean
  onUnauthorized: () => void
}

const PAGE_SIZE = 10

export default function ProductBatchesPage({
  token,
  canEditBatches,
  onUnauthorized,
}: Props) {
  const location = useLocation()
  const notice = (
    location.state as { notice?: string } | null
  )?.notice

  const [data, setData] =
    useState<PagedResult<ProductBatch> | null>(null)
  const [products, setProducts] = useState<BatchProduct[]>([])
  const [page, setPage] = useState(1)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [productId, setProductId] = useState(0)
  const [status, setStatus] = useState('all')
  const [sortBy, setSortBy] =
    useState<BatchSortBy>('batchNumber')
  const [descending, setDescending] = useState(false)
  const [reload, setReload] = useState(0)

  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [productError, setProductError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const mutationPending = useRef(false)

  function refresh() {
    setReload(current => current + 1)
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      setProductError(null)

      try {
        const items = await fetchAllPages<BatchProduct>(
          '/api/products',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setProducts(
          items.sort((a, b) =>
            a.code.localeCompare(b.code, 'pl-PL')),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }

        setProductError(
          'Nie udało się pobrać produktów do filtrowania.',
        )
      }
    }

    void loadProducts()
    return () => controller.abort()
  }, [token, onUnauthorized])

  useEffect(() => {
    const controller = new AbortController()

    async function loadBatches() {
      setLoading(true)
      setListError(null)
      setData(null)

      const params = new URLSearchParams({
        Page: String(page),
        PageSize: String(PAGE_SIZE),
        SortBy: sortBy,
        Descending: String(descending),
      })

      if (search) params.set('Search', search)

      if (productId > 0) {
        params.set('ProductId', String(productId))
      }

      if (status !== 'all') {
        params.set('IsActive', String(status === 'active'))
      }

      try {
        const response = await fetch(
          `/api/product-batches?${params}`,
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
              'Nie udało się pobrać partii',
            ),
          )
        }

        const result =
          await response.json() as PagedResult<ProductBatch>

        if (controller.signal.aborted) return

        if (
          !Array.isArray(result.items) ||
          !Number.isSafeInteger(result.totalCount) ||
          result.totalCount < 0
        ) {
          throw new Error('Nieprawidłowa odpowiedź API.')
        }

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

        setListError(
          err instanceof Error
            ? err.message
            : 'Błąd pobierania partii.',
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadBatches()
    return () => controller.abort()
  }, [
    token, onUnauthorized, page, search, productId,
    status, sortBy, descending, reload,
  ])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setProductId(0)
    setStatus('all')
    setSortBy('batchNumber')
    setDescending(false)
    setPage(1)
  }

  async function toggleActive(batch: ProductBatch) {
    if (
      !canEditBatches ||
      mutationPending.current ||
      busyId !== null
    ) {
      return
    }

    const action = batch.isActive
      ? 'Dezaktywować'
      : 'Aktywować'

    if (!window.confirm(
      `${action} partię ${batch.batchNumber} ` +
      `produktu ${batch.productCode}?`,
    )) {
      return
    }

    mutationPending.current = true
    setBusyId(batch.id)
    setActionError(null)
    setSuccess(null)

    try {
      let response: Response

      if (batch.isActive) {
        response = await fetch(
          `/api/product-batches/${batch.id}`,
          {
            method: 'DELETE',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )
      } else {
        const currentResponse = await fetch(
          `/api/product-batches/${batch.id}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )

        if (currentResponse.status === 401) {
          onUnauthorized()
          return
        }

        if (!currentResponse.ok) {
          throw new Error(
            await readApiError(
              currentResponse,
              'Nie udało się sprawdzić partii',
            ),
          )
        }

        const current =
          await currentResponse.json() as ProductBatch

        response = await fetch(
          `/api/product-batches/${batch.id}`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              batchNumber: current.batchNumber,
              productionDate: current.productionDate,
              expirationDate: current.expirationDate,
              isActive: true,
            }),
          },
        )
      }

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(
          await readApiError(
            response,
            'Nie udało się zmienić statusu partii',
          ),
        )
      }

      setSuccess(
        `Partia ${batch.batchNumber} została ` +
        (batch.isActive
          ? 'dezaktywowana.'
          : 'aktywowana.'),
      )
    } catch (err) {
      setActionError(
        err instanceof TypeError
          ? 'Połączenie zostało przerwane. ' +
            'Sprawdź status partii przed ponowieniem.'
          : err instanceof Error
            ? err.message
            : 'Błąd zmiany statusu partii.',
      )
    } finally {
      mutationPending.current = false
      setBusyId(null)
      refresh()
    }
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / PAGE_SIZE),
  )

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Partie produktów</h2>
          <p>
            Ewidencja partii, dat produkcji i ważności.
          </p>
        </div>

        <div className="panel-heading-actions">
          {canEditBatches && (
            <Link
              className="button-primary"
              to="/batches/new"
            >
              + Dodaj partię
            </Link>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading || busyId !== null}
            onClick={refresh}
          >
            Odśwież
          </button>
        </div>
      </div>

      {(success || notice) && (
        <div className="product-success" role="status">
          {success || notice}
        </div>
      )}

      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      {listError && (
        <div className="error-message" role="alert">
          {listError}
        </div>
      )}

      {productError && (
        <div className="error-message" role="alert">
          {productError}
        </div>
      )}

      <form className="product-filters" onSubmit={submitSearch}>
        <div className="filter-search">
          <label htmlFor="batch-search">Szukaj partii</label>
          <input
            id="batch-search"
            value={searchInput}
            maxLength={100}
            placeholder="Numer partii, produkt, kod"
            onChange={event => setSearchInput(event.target.value)}
          />
        </div>

        <div className="filter-status">
          <label htmlFor="batch-product">Produkt</label>
          <select
            id="batch-product"
            value={productId}
            onChange={event => {
              setProductId(Number(event.target.value))
              setPage(1)
            }}
          >
            <option value={0}>Wszystkie produkty</option>
            {products.map(product => (
              <option key={product.id} value={product.id}>
                {product.code} — {product.name}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-status">
          <label htmlFor="batch-status">Status</label>
          <select
            id="batch-status"
            value={status}
            onChange={event => {
              setStatus(event.target.value)
              setPage(1)
            }}
          >
            <option value="all">Wszystkie</option>
            <option value="active">Aktywne</option>
            <option value="inactive">Nieaktywne</option>
          </select>
        </div>

        <div className="filter-status">
          <label htmlFor="batch-sort">Sortuj według</label>
          <select
            id="batch-sort"
            value={sortBy}
            onChange={event => {
              setSortBy(event.target.value as BatchSortBy)
              setPage(1)
            }}
          >
            <option value="batchNumber">Numer partii</option>
            <option value="productionDate">Data produkcji</option>
            <option value="expirationDate">Data ważności</option>
          </select>
        </div>

        <div className="filter-status">
          <label htmlFor="batch-direction">Kierunek</label>
          <select
            id="batch-direction"
            value={descending ? 'desc' : 'asc'}
            onChange={event => {
              setDescending(event.target.value === 'desc')
              setPage(1)
            }}
          >
            <option value="asc">Rosnąco</option>
            <option value="desc">Malejąco</option>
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

      <p className="results-info" aria-live="polite">
        {loading
          ? 'Pobieranie partii...'
          : listError
            ? 'Błąd pobierania.'
            : `Znaleziono: ${totalCount}`}
      </p>

      {!loading && !listError && data?.items.length === 0 && (
        <div className="empty-state">
          <strong>Brak partii</strong>
          <p>Nie znaleziono partii dla wybranych filtrów.</p>
        </div>
      )}

      {!loading && !listError && data &&
        data.items.length > 0 && (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Numer partii</th>
                <th>Produkt</th>
                <th>Produkcja</th>
                <th>Ważność</th>
                <th>Status</th>
                <th>Akcje</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map(batch => (
                <tr key={batch.id}>
                  <td>
                    <strong>{batch.batchNumber}</strong>
                  </td>
                  <td>
                    {batch.productCode}
                    {' — '}
                    {batch.productName}
                  </td>
                  <td>
                    {formatBatchDate(batch.productionDate)}
                  </td>
                  <td>
                    {formatBatchDate(batch.expirationDate)}
                  </td>
                  <td>
                    <span
                      className={
                        `status-pill ${
                          batch.isActive ? 'active' : 'inactive'
                        }`
                      }
                    >
                      {batch.isActive
                        ? 'Aktywna'
                        : 'Nieaktywna'}
                    </span>
                  </td>
                  <td>
                    <div className="product-row-actions">
                      <Link
                        className={
                          'button-secondary product-small-button'
                        }
                        to={`/batches/${batch.id}`}
                      >
                        Szczegóły
                      </Link>

                      {canEditBatches && (
                        <>
                          <Link
                            className={
                              'button-secondary product-small-button'
                            }
                            to={`/batches/${batch.id}/edit`}
                          >
                            Edytuj
                          </Link>

                          <button
                            type="button"
                            className={
                              batch.isActive
                                ? 'product-danger-button'
                                : 'product-activate-button'
                            }
                            disabled={
                              busyId !== null || loading
                            }
                            onClick={() =>
                              void toggleActive(batch)}
                          >
                            {busyId === batch.id
                              ? 'Zapisywanie...'
                              : batch.isActive
                                ? 'Dezaktywuj'
                                : 'Aktywuj'}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !listError && totalCount > 0 && (
        <div className="pagination">
          <span>
            Strona {page} z {totalPages}
          </span>

          <div className="pagination-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={page <= 1 || loading || busyId !== null}
              onClick={() =>
                setPage(current => Math.max(1, current - 1))}
            >
              Poprzednia
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={
                page >= totalPages || loading || busyId !== null
              }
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
  )
}
