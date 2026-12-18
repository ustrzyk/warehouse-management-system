
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import ScreenTabs from '../shared/ScreenTabs'
import PageNavigation from '../shared/PageNavigation'
import { useScreenView } from '../shared/useScreenView'
import { usePagination } from '../shared/usePagination'
import { getUserFacingErrorMessage,
  fetchAllPages,
  formatDate,
  readApiError,
  SessionExpiredError,
  type Product,
  type ProductBatch,
} from '../shared/goodsReceiptsApi'
import type { Order } from './OrdersPage'
import { orderStatus } from './orderStatus'

type OrderItem = {
  id: number
  warehouseOrderId: number
  productId: number
  productCode: string
  productName: string
  unitOfMeasureSymbol: string
  productBatchId: number | null
  batchNumber: string | null
  quantityRequested: number
}

type Props = {
  orderId: number
  token: string
  canManageOrders: boolean
  canPick: boolean
  onUnauthorized: () => void
  onClose: () => void
}

// Szczegóły zamówienia: dane, pozycje, dodawanie produktów i zwolnienie do kompletacji.
export default function OrdersDetails({
  orderId, token, canManageOrders, canPick,
  onUnauthorized, onClose,
}: Props) {
  const [order, setOrder] = useState<Order | null>(null)
  const [items, setItems] = useState<OrderItem[]>([])
  const [view, setView] = useScreenView()
  const itemPage = usePagination(items)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [reload, setReload] = useState(0)

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Stan formularza dodawania pozycji: słowniki produktów i partii oraz wybór.
  const [products, setProducts] = useState<Product[]>([])
  const [batches, setBatches] = useState<ProductBatch[]>([])
  const [productId, setProductId] = useState(0)
  const [batchId, setBatchId] = useState(0)
  const [quantity, setQuantity] = useState('1')
  const [productsLoading, setProductsLoading] = useState(false)
  const [batchesLoading, setBatchesLoading] = useState(false)

  // Pozycje dodaję tylko do szkicu i tylko z uprawnieniem do zarządzania zamówieniami.
  const canAdd = order?.status === 'Draft' && canManageOrders

  // Pobieram zamówienie razem z pozycjami po wejściu na szczegóły i po każdej zmianie.
  useEffect(() => {
    const controller = new AbortController()

    async function loadDetails() {
      setLoading(true)
      setError(null)

      try {
        const options = {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        }

        const [orderResponse, itemsResponse] = await Promise.all([
          fetch(`/api/warehouse-orders/${orderId}`, options),
          fetch(`/api/warehouse-orders/${orderId}/items`, options),
        ])

        if (controller.signal.aborted) return

        if (orderResponse.status === 401 || itemsResponse.status === 401) {
          onUnauthorized()
          return
        }

        if (!orderResponse.ok) {
          throw new Error(await readApiError(
            orderResponse, 'Nie udało się pobrać zamówienia',
          ))
        }

        if (!itemsResponse.ok) {
          throw new Error(await readApiError(
            itemsResponse, 'Nie udało się pobrać pozycji',
          ))
        }

        const details = await orderResponse.json() as Order
        const positions = await itemsResponse.json() as OrderItem[]

        if (controller.signal.aborted) return
        setOrder(details)
        setItems(positions)
      } catch (err) {
        if (controller.signal.aborted) return

        setOrder(null)
        setItems([])

        setError(
          getUserFacingErrorMessage(err, 'Błąd pobierania szczegółów.'),
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadDetails()
    return () => controller.abort()
  }, [orderId, token, reload, onUnauthorized])

  // Ładuję aktywne produkty tylko wtedy, gdy formularz dodawania jest dostępny.
  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      if (!canAdd) {
        setProducts([])
        setProductId(0)
        return
      }

      setProductsLoading(true)
      try {
        const result = await fetchAllPages<Product>(
          '/api/products?IsActive=true&SortBy=name',
          token,
          controller.signal,
        )

        if (controller.signal.aborted) return

        setProducts(result)
        setProductId(current =>
          result.some(item => item.id === current)
            ? current : (result[0]?.id ?? 0),
        )
      } catch (err) {
        if (controller.signal.aborted) return
        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }
        setError(getUserFacingErrorMessage(err, 'Błąd pobierania produktów.'))
      } finally {
        if (!controller.signal.aborted) setProductsLoading(false)
      }
    }

    void loadProducts()
    return () => controller.abort()
  }, [canAdd, token, onUnauthorized])

  // Po zmianie produktu czyszczę wybór partii i pobieram jego aktywne partie.
  useEffect(() => {
    const controller = new AbortController()

    async function loadBatches() {
      setBatches([])
      setBatchId(0)

      if (!canAdd || productId === 0) return

      setBatchesLoading(true)

      try {
        const result = await fetchAllPages<ProductBatch>(
          `/api/product-batches?ProductId=${productId}&IsActive=true`,
          token,
          controller.signal,
        )

        if (!controller.signal.aborted) setBatches(result)
      } catch (err) {
        if (controller.signal.aborted) return
        if (err instanceof SessionExpiredError) {
          onUnauthorized()
          return
        }
        setError(getUserFacingErrorMessage(err, 'Błąd pobierania partii.'))
      } finally {
        if (!controller.signal.aborted) setBatchesLoading(false)
      }
    }

    void loadBatches()
    return () => controller.abort()
  }, [canAdd, productId, token, onUnauthorized])

  // Waliduję ilość i duplikaty, a potem dodaję pozycję do zamówienia.
  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      !canAdd ||
      working ||
      loading ||
      productsLoading ||
      batchesLoading
    ) {
      return
    }

    const raw = quantity.trim().replace(',', '.')
    const amount = Number(raw)

    if (!/^\d+(\.\d{1,3})?$/.test(raw) ||
        !Number.isFinite(amount) ||
        amount < 0.001 || amount >= 1_000_000_000_000_000) {
      setError('Podaj dodatnią ilość, maksymalnie 3 miejsca po przecinku.')
      return
    }

    if (productId <= 0) {
      setError('Wybierz produkt.')
      return
    }

    // Tu pilnuję, żeby ta sama para produkt + partia nie trafiła do zamówienia dwa razy.
    if (items.some(item =>
      item.productId === productId &&
      (item.productBatchId ?? 0) === batchId
    )) {
      setError('Ten produkt i partia są już w zamówieniu.')
      return
    }

    setWorking(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch(
        `/api/warehouse-orders/${orderId}/items`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            productId,
            productBatchId: batchId > 0 ? batchId : null,
            quantityRequested: amount,
          }),
        },
      )

      if (response.status === 401) {
        onUnauthorized()
        return
      }

      if (!response.ok) {
        throw new Error(await readApiError(
          response, 'Nie udało się dodać produktu',
        ))
      }

      // Po zapisaniu pozycji przechodzę do sekcji pozycji z komunikatem.
      setSuccess('Produkt został dodany do zamówienia.')
      setView('items')
      setQuantity('1')
      setReload(value => value + 1)
    } catch (err) {
      setError(getUserFacingErrorMessage(err, 'Błąd dodawania produktu.'))
    } finally {
      setWorking(false)
    }
  }

  // Zwalniam szkic do kompletacji po potwierdzeniu; serwer sprawdza wtedy zapas.
  async function releaseOrder() {
    if (
      !order ||
      order.status !== 'Draft' ||
      !canManageOrders ||
      items.length === 0 ||
      working ||
      loading
    ) {
      return
    }

    const confirmed = window.confirm(
      `Zwolnić zamówienie ${order.number} do kompletacji?`,
    )

    if (!confirmed) return

    setWorking(true)
    setError(null)
    setSuccess(null)

    try {
      const response = await fetch(
        `/api/warehouse-orders/${orderId}/release`,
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
        throw new Error(
          await readApiError(
            response,
            'Nie udało się zwolnić zamówienia',
          ),
        )
      }

      const updated = (await response.json()) as Order

      setOrder(updated)
      setView('data')
      setSuccess(
        `Zamówienie ${updated.number} zostało zwolnione do kompletacji.`,
      )

      setReload(value => value + 1)
    } catch (err) {
      setError(
        getUserFacingErrorMessage(err, 'Wystąpił błąd podczas zwalniania zamówienia.'),
      )
    } finally {
      setWorking(false)
    }
  }

  return (
    <section className="panel receipt-details">
      <div className="panel-heading">
        <div>
          <h2>{order?.id === orderId ? `Zamówienie ${order.number}` : 'Szczegóły zamówienia'}</h2>
        </div>
        <button type="button" className="button-secondary"
          onClick={onClose}>
          Wróć do listy
        </button>
      </div>

      {loading && <p className="receipt-muted">Pobieranie danych...</p>}
      {error && <div className="error-message" role="alert">{error}</div>}
      {success && <div className="receipt-success" role="status">{success}</div>}

      {!loading && order && (
        <>
          <ScreenTabs active={view} disabled={working} tabs={[
            { id: 'data', label: 'Dane i realizacja' },
            { id: 'items', label: `Pozycje (${items.length})` },
            ...(canAdd ? [{ id: 'add', label: 'Dodaj pozycję' }] : []),
          ]} />
          {view === 'data' && (
          <div className="receipt-summary-grid">
            <div className="receipt-summary-card">
              <span>Numer</span><strong>{order.number}</strong>
            </div>
            <div className="receipt-summary-card">
              <span>Status</span><strong>{orderStatus(order.status)}</strong>
            </div>
            <div className="receipt-summary-card">
              <span>Magazyn</span><strong>{order.warehouseCode}</strong>
            </div>
            <div className="receipt-summary-card">
              <span>Klient</span><strong>{order.customerName || '—'}</strong>
            </div>
            <div className="receipt-summary-card">
              <span>Utworzono</span><strong>{formatDate(order.createdAtUtc)}</strong>
            </div>
            <div className="receipt-summary-card">
              <span>Pozycji</span><strong>{items.length}</strong>
            </div>
          </div>
          )}

          {view === 'items' && <>
          {items.length === 0 ? (
            <div className="receipt-empty-items">
              Zamówienie nie zawiera jeszcze produktów.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Produkt</th>
                    <th>Nazwa</th>
                    <th>Partia</th>
                    <th>Ilość zamówiona</th>
                  </tr>
                </thead>
                <tbody>
                  {itemPage.rows.map(item => (
                    <tr key={item.id}>
                      <td><strong>{item.productCode}</strong></td>
                      <td>{item.productName}</td>
                      <td>{item.batchNumber || '—'}</td>
                      <td>
                        {item.quantityRequested.toLocaleString('pl-PL', {
                          maximumFractionDigits: 3,
                        })}{' '}{item.unitOfMeasureSymbol}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PageNavigation page={itemPage.page} pages={itemPage.pages} onPage={itemPage.setPage} />
          </>}

          {view === 'add' && canAdd && (
            <form className="receipt-editor" onSubmit={event => void addItem(event)}>
              <h3>Dodaj produkt do zamówienia</h3>

              <div className="receipt-fields-grid">
                <div className="receipt-field receipt-field-full">
                  <label htmlFor="order-product">Produkt *</label>
                  <select id="order-product" value={productId}
                    disabled={working || productsLoading}
                    onChange={event => {
                      setProductId(Number(event.target.value))
                      setBatchId(0)
                    }}>
                    <option value={0}>Wybierz produkt</option>
                    {products.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.code} — {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="receipt-field">
                  <label htmlFor="order-batch">Partia (opcjonalnie)</label>
                  <select id="order-batch" value={batchId}
                    disabled={working || batchesLoading || productId === 0}
                    onChange={event =>
                      setBatchId(Number(event.target.value))}>
                    <option value={0}>Bez konkretnej partii</option>
                    {batches.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.batchNumber}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="receipt-field">
                  <label htmlFor="order-quantity">Ilość *</label>
                  <input id="order-quantity" value={quantity}
                    disabled={working}
                    inputMode="decimal"
                    onChange={event => setQuantity(event.target.value)}
                    placeholder="np. 10 lub 1,250" required />
                </div>
              </div>

              <div className="receipt-actions">
                <button type="submit" className="button-primary"
                  disabled={working || productsLoading ||
                    batchesLoading || productId === 0}>
                  {working ? 'Zapisywanie...' : '+ Dodaj produkt'}
                </button>
              </div>
            </form>
          )}

          {view === 'data' && order.status === 'Draft' && (
            <div className="receipt-confirm-section">
              <div>
                <h3>Zwolnienie do kompletacji</h3>
                <p>
                  System sprawdzi zapas. Po zwolnieniu zamówienia nie dodasz już pozycji.
                </p>
              </div>

              {canManageOrders && (
                <button
                  type="button"
                  className="button-primary"
                  onClick={() => void releaseOrder()}
                  disabled={working || loading || items.length === 0}
                >
                  {working
                    ? 'Sprawdzanie zapasu...'
                    : 'Zwolnij do kompletacji'}
                </button>
              )}
            </div>
          )}

          {view === 'data' && order.status === 'Released' && (
            <div className="receipt-completed">
              <strong>Zamówienie przekazane do kompletacji.</strong>
              <p>Nie można już zmienić pozycji.</p>
            </div>
          )}

          {view === 'data' && (
            order.status === 'Released' ||
            order.status === 'Completed' ||
            order.status === 'Shipped'
          ) && (
            <div className="receipt-confirm-section">
              <Link
                className="button-primary"
                to={`/orders/${order.id}/picking`}
              >
                {order.status === 'Released' && canPick
                  ? 'Przejdź do kompletacji'
                  : 'Zobacz historię kompletacji'}
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  )
}
