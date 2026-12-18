
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import NavigationIcon, { type IconName } from '../../NavigationIcon'
import ScreenTabs from '../shared/ScreenTabs'
import { useScreenView } from '../shared/useScreenView'
import { getUserFacingErrorMessage,
  formatDate,
  readApiError,
  SessionExpiredError,
  type GoodsReceipt,
  type PagedResult,
} from '../shared/goodsReceiptsApi'
import type { Order } from '../orders/OrdersPage'
import './DashboardPage.css'

// Opisuję dane dotyczące systemu magazynowego.
type DashboardUser = {
  roles: string[]
}

// Opisuję dane przekazywane do widoku systemu magazynowego.
type Props = {
  token: string
  user: DashboardUser
  canManageOrders: boolean
  canOperateLogistics: boolean
  onUnauthorized: () => void
}

// Opisuję dane dotyczące systemu magazynowego.
type DashboardData = {
  draftOrders: PagedResult<Order> | null
  releasedOrders: PagedResult<Order> | null
  completedOrders: PagedResult<Order> | null
  shippedOrders: PagedResult<Order> | null
  draftReceipts: PagedResult<GoodsReceipt> | null
}

// Pobieram dane dotyczące systemu magazynowego.
async function fetchDashboardPage<T>(
  path: string,
  status: number,
  pageSize: number,
  token: string,
  signal: AbortSignal,
): Promise<PagedResult<T>> {
  const params = new URLSearchParams({
    Status: String(status),
    Page: '1',
    PageSize: String(pageSize),
  })

  const response = await fetch(`${path}?${params}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    signal,
  })

  if (response.status === 401) {
    throw new SessionExpiredError()
  }

  if (!response.ok) {
    throw new Error(
      await readApiError(
        response,
        'Nie udało się pobrać danych pulpitu',
      ),
    )
  }

  const result = await response.json() as PagedResult<T>

  if (
    !Array.isArray(result.items) ||
    !Number.isSafeInteger(result.totalCount) ||
    result.totalCount < 0
  ) {
    throw new Error('Nieprawidłowa odpowiedź serwera.')
  }

  return result
}

// Obsługuję proces systemu magazynowego.
function completedResult<T>(
  result: PromiseSettledResult<PagedResult<T>>,
): PagedResult<T> | null {
  return result.status === 'fulfilled' ? result.value : null
}

// Obsługuję proces systemu magazynowego.
export default function DashboardPage({
  token,
  user,
  canManageOrders,
  canOperateLogistics,
  onUnauthorized,
}: Props) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [warning, setWarning] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [view] = useScreenView('overview')

  const isAdministrator =
    user.roles.includes('Administrator')

  // Pobieram dane systemu magazynowego i przerywam żądanie po opuszczeniu widoku.
  useEffect(() => {
    const controller = new AbortController()

    // Pobieram dane dotyczące systemu magazynowego.
    async function loadDashboard() {
      setLoading(true)
      setWarning(null)
      setData(null)

      try {
        // Statusy zamówień:
        // Draft = 0, Released = 1,
        // Completed = 2, Shipped = 3.
        //
        // Statusy przyjęć:
        // Draft = 0, Received = 1.

        const results = await Promise.allSettled([
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            0, 1, token, controller.signal,
          ),
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            1, 3, token, controller.signal,
          ),
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            2, 3, token, controller.signal,
          ),
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            3, 1, token, controller.signal,
          ),
          fetchDashboardPage<GoodsReceipt>(
            '/api/goods-receipts',
            0, 3, token, controller.signal,
          ),
        ] as const)

        if (controller.signal.aborted) return

        const expired = results.some(
          result =>
            result.status === 'rejected' &&
            result.reason instanceof SessionExpiredError,
        )

        if (expired) {
          onUnauthorized()
          return
        }

        const failedCount = results.filter(
          result => result.status === 'rejected',
        ).length

        setData({
          draftOrders: completedResult(results[0]),
          releasedOrders: completedResult(results[1]),
          completedOrders: completedResult(results[2]),
          shippedOrders: completedResult(results[3]),
          draftReceipts: completedResult(results[4]),
        })

        if (failedCount > 0) {
          setWarning(
            `Nie udało się pobrać części danych (${failedCount} z 5). ` +
            'Spróbuj odświeżyć.',
          )
        }

        setUpdatedAt(
          new Date().toLocaleTimeString('pl-PL'),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        setWarning(
          getUserFacingErrorMessage(err, 'Nie udało się wczytać pulpitu.'),
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadDashboard()

    return () => controller.abort()
  }, [token, reload, onUnauthorized])

  const indicators: { title: string; value?: number; icon: IconName; to: string }[] = [
    {
      title: 'Do kompletacji',
      value: data?.releasedOrders?.totalCount,
      icon: 'order',
      to: '/orders',
    },
    {
      title: 'Do wysyłki',
      value: data?.completedOrders?.totalCount,
      icon: 'check',
      to: '/shipments',
    },
    {
      title: 'Szkice przyjęć',
      value: data?.draftReceipts?.totalCount,
      icon: 'receipt',
      to: '/receipts',
    },
    {
      title: 'Wysłane zamówienia',
      value: data?.shippedOrders?.totalCount,
      icon: 'shipment',
      to: '/shipments',
    },
    ...(canManageOrders ? [{
      title: 'Szkice zamówień',
      value: data?.draftOrders?.totalCount,
      icon: 'folder' as const,
      to: '/orders',
    }] : []),
  ]

  const shortcuts = [
    { label: 'Stany magazynowe', to: '/stock' },
    { label: 'Palety LE', to: '/pallets' },
    { label: 'Zamówienia', to: '/orders' },
    { label: 'Przyjęcia towaru', to: '/receipts' },
    { label: 'Wysyłki', to: '/shipments' },
    ...(canOperateLogistics
      ? [{ label: 'Nowa paleta LE', to: '/pallets/new' }]
      : []),
    ...(canManageOrders
      ? [{ label: 'Nowe zamówienie', to: '/orders/new' }]
      : []),
    ...(isAdministrator
      ? [{ label: 'Użytkownicy', to: '/users' }]
      : []),
  ]

  return (
    <div className="dashboard-board">
      <div className="welcome-section">
        <h1>Pulpit</h1>

        <div className="dashboard-refresh">
          {updatedAt && (
            <small>
              Stan na {updatedAt}
            </small>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() =>
              setReload(current => current + 1)}
          >
            {loading ? 'Pobieranie...' : 'Odśwież'}
          </button>
        </div>
      </div>

      {warning && (
        <div className="error-message" role="alert">
          {warning}
        </div>
      )}

      <ScreenTabs active={view} tabs={[
        { id: 'overview', label: 'Przegląd' },
        { id: 'shortcuts', label: 'Szybki dostęp' },
      ]} />
      {view === 'overview' && <>
      <div className="dashboard-kpi-grid">
        {indicators.map(indicator => (
          <Link
            key={indicator.title}
            to={indicator.to}
            className="dashboard-kpi"
          >
            <span>{indicator.title}</span>

            <strong>
              {loading
                ? '…'
                : indicator.value === undefined
                  ? '—'
                  : indicator.value.toLocaleString('pl-PL')}
            </strong>

            <NavigationIcon name={indicator.icon} />
          </Link>
        ))}
      </div>

      <div className="dashboard-section-heading">
        <h2>Ostatnie dokumenty</h2>
      </div>

      <div className="dashboard-work-grid">
        <section className="panel dashboard-work-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Zamówienia do kompletacji</h3>
            </div>

            <Link to="/orders">
              Wszystkie
            </Link>
          </div>

          {loading ? (
            <p className="dashboard-muted">
              Pobieranie zamówień...
            </p>
          ) : !data?.releasedOrders ? (
            <p className="dashboard-muted">
              Nie udało się pobrać zamówień.
            </p>
          ) : data.releasedOrders.items.length === 0 ? (
            <p className="dashboard-muted">
              Brak zamówień do kompletacji.
            </p>
          ) : (
            <div className="dashboard-work-list">
              {data.releasedOrders.items.map(order => (
                <div
                  className="dashboard-work-item"
                  key={order.id}
                >
                  <div>
                    <strong>{order.number}</strong>

                    <small>
                      {order.warehouseCode}
                      {' · '}
                      {order.customerName || 'Bez klienta'}
                    </small>

                    <small>
                      Zwolniono: {formatDate(order.releasedAtUtc)}
                    </small>
                  </div>

                  <Link
                    className="button-primary"
                    to={
                      canOperateLogistics
                        ? `/orders/${order.id}/picking`
                        : `/orders/${order.id}`
                    }
                  >
                    {canOperateLogistics
                      ? 'Kompletuj'
                      : 'Szczegóły'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel dashboard-work-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Zamówienia do wysyłki</h3>
            </div>

            <Link to="/shipments">
              Wszystkie
            </Link>
          </div>

          {loading ? (
            <p className="dashboard-muted">
              Pobieranie zamówień...
            </p>
          ) : !data?.completedOrders ? (
            <p className="dashboard-muted">
              Nie udało się pobrać zamówień.
            </p>
          ) : data.completedOrders.items.length === 0 ? (
            <p className="dashboard-muted">
              Brak skompletowanych zamówień.
            </p>
          ) : (
            <div className="dashboard-work-list">
              {data.completedOrders.items.map(order => (
                <div
                  className="dashboard-work-item"
                  key={order.id}
                >
                  <div>
                    <strong>{order.number}</strong>

                    <small>
                      {order.warehouseCode}
                      {' · '}
                      {order.customerName || 'Bez klienta'}
                    </small>

                    <small>
                      Skompletowano: {formatDate(order.completedAtUtc)}
                    </small>
                  </div>

                  <Link
                    className="button-secondary"
                    to={`/shipments/orders/${order.id}`}
                  >
                    {canManageOrders
                      ? 'Przygotuj wysyłkę'
                      : 'Szczegóły'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel dashboard-work-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Szkice przyjęć</h3>
            </div>

            <Link to="/receipts">
              Wszystkie
            </Link>
          </div>

          {loading ? (
            <p className="dashboard-muted">
              Pobieranie przyjęć...
            </p>
          ) : !data?.draftReceipts ? (
            <p className="dashboard-muted">
              Nie udało się pobrać przyjęć.
            </p>
          ) : data.draftReceipts.items.length === 0 ? (
            <p className="dashboard-muted">
              Brak szkiców przyjęć.
            </p>
          ) : (
            <div className="dashboard-work-list">
              {data.draftReceipts.items.map(receipt => (
                <div
                  className="dashboard-work-item"
                  key={receipt.id}
                >
                  <div>
                    <strong>{receipt.number}</strong>

                    <small>
                      {receipt.warehouseCode}
                      {' · '}
                      {receipt.supplierName || 'Bez dostawcy'}
                    </small>

                    <small>
                      Utworzono: {formatDate(receipt.createdAtUtc)}
                    </small>
                  </div>

                  <Link
                    className="button-secondary"
                    to={`/receipts/${receipt.id}`}
                  >
                    Szczegóły
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      </>}

      {view === 'shortcuts' && <>
      <nav
        className="dashboard-shortcuts"
        aria-label="Szybki dostęp do modułów"
      >
        {shortcuts.map(shortcut => (
          <Link key={shortcut.to} to={shortcut.to}>
            {shortcut.label}
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </nav>
      </>}
    </div>
  )
}
