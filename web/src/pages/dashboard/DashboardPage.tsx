
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  formatDate,
  readApiError,
  SessionExpiredError,
  type GoodsReceipt,
  type PagedResult,
} from '../shared/goodsReceiptsApi'
import type { Order } from '../orders/OrdersPage'
import './DashboardPage.css'

type DashboardUser = {
  fullName: string
  roles: string[]
}

type Props = {
  token: string
  user: DashboardUser
  canManageOrders: boolean
  canOperateLogistics: boolean
  onUnauthorized: () => void
}

type DashboardData = {
  draftOrders: PagedResult<Order> | null
  releasedOrders: PagedResult<Order> | null
  completedOrders: PagedResult<Order> | null
  shippedOrders: PagedResult<Order> | null
  draftReceipts: PagedResult<GoodsReceipt> | null
}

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
    throw new Error('Nieprawidłowa odpowiedź API.')
  }

  return result
}

function completedResult<T>(
  result: PromiseSettledResult<PagedResult<T>>,
): PagedResult<T> | null {
  return result.status === 'fulfilled' ? result.value : null
}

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

  const isAdministrator =
    user.roles.includes('Administrator')

  useEffect(() => {
    const controller = new AbortController()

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
            1, 6, token, controller.signal,
          ),
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            2, 5, token, controller.signal,
          ),
          fetchDashboardPage<Order>(
            '/api/warehouse-orders',
            3, 1, token, controller.signal,
          ),
          fetchDashboardPage<GoodsReceipt>(
            '/api/goods-receipts',
            0, 5, token, controller.signal,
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
            `Nie udało się pobrać ${failedCount} z 5 ` +
            'zestawień. Brakujące wartości oznaczono kreską. ' +
            'Możesz ponowić pobieranie.',
          )
        }

        setUpdatedAt(
          new Date().toLocaleTimeString('pl-PL'),
        )
      } catch (err) {
        if (controller.signal.aborted) return

        setWarning(
          err instanceof Error
            ? err.message
            : 'Nie udało się wczytać pulpitu.',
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

  const indicators = [
    {
      title: 'Do kompletacji',
      value: data?.releasedOrders?.totalCount,
      hint: 'Zamówienia ze statusem Released',
      to: '/orders',
    },
    {
      title: 'Skompletowane',
      value: data?.completedOrders?.totalCount,
      hint: 'Zamówienia przed wysłaniem',
      to: '/shipments',
    },
    {
      title: 'Przyjęcia w szkicu',
      value: data?.draftReceipts?.totalCount,
      hint: 'Dokumenty oczekujące na potwierdzenie',
      to: '/receipts',
    },
    {
      title: 'Wysłane zamówienia',
      value: data?.shippedOrders?.totalCount,
      hint: 'Zamówienia ze statusem Shipped',
      to: '/shipments',
    },
    ...(canManageOrders ? [{
      title: 'Zamówienia w szkicu',
      value: data?.draftOrders?.totalCount,
      hint: 'Zamówienia wymagające przygotowania',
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
        <div>
          <span className="eyebrow">
            PULPIT OPERACYJNY WMS
          </span>

          <h1>Witaj, {user.fullName}!</h1>

          <p>
            Aktualny przegląd procesów magazynowych.
            Dane pochodzą z Warehouse API.
          </p>
        </div>

        <div className="dashboard-refresh">
          {updatedAt && (
            <small>
              Ostatni odczyt: {updatedAt}
            </small>
          )}

          <button
            type="button"
            className="button-secondary"
            disabled={loading}
            onClick={() =>
              setReload(current => current + 1)}
          >
            {loading ? 'Pobieranie...' : 'Odśwież dane'}
          </button>
        </div>
      </div>

      {warning && (
        <div className="error-message" role="alert">
          {warning}
        </div>
      )}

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

            <small>{indicator.hint}</small>
          </Link>
        ))}
      </div>

      <div className="dashboard-section-heading">
        <h2>Aktualne operacje</h2>

        <p>
          Najnowsze dokumenty wymagające dalszych działań.
          Kolejność według daty zarejestrowania dokumentu.
        </p>
      </div>

      <div className="dashboard-work-grid">
        <section className="panel dashboard-work-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Zamówienia do kompletacji</h3>

              <p>
                Wszystkie zamówienia Released,
                nie tylko przypisane Tobie.
              </p>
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
              <h3>Skompletowane zamówienia</h3>
              <p>
                Dokumenty Completed wymagające
                obsługi wysyłki.
              </p>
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
                      ? 'Obsłuż'
                      : 'Podejrzyj'}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel dashboard-work-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Przyjęcia w szkicu</h3>
              <p>
                Przyjęcia wymagające dokończenia
                lub potwierdzenia.
              </p>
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
              Brak przyjęć w szkicu.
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

      <div className="dashboard-section-heading">
        <h2>Szybki dostęp</h2>
        <p>Najczęściej używane moduły systemu.</p>
      </div>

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
    </div>
  )
}
