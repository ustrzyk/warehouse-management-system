import { getUserFacingErrorMessage } from './pages/shared/goodsReceiptsApi'
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import {
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router'
import ChangePasswordPage from './pages/auth/ChangePasswordPage'
import ProductsPage from './pages/products/ProductsPage'
import ProductDetailsPage from './pages/products/ProductDetailsPage'
import ProductFormRoute from './pages/products/ProductFormRoute'
import UnitDetailsPage from './pages/units/UnitDetailsPage'
import ProductCategoriesPage from './pages/categories/ProductCategoriesPage'
import ProductCategoryFormPage from './pages/categories/ProductCategoryFormPage'
import ProductCategoryDetailsPage from './pages/categories/ProductCategoryDetailsPage'
import UnitsOfMeasurePage from './pages/units/UnitsOfMeasurePage'
import UnitFormPage from './pages/units/UnitFormPage'
import ProductBatchesPage from './pages/batches/ProductBatchesPage'
import ProductBatchFormPage from './pages/batches/ProductBatchFormPage'
import ProductBatchDetailsPage from './pages/batches/ProductBatchDetailsPage'
import WarehousesPage from './pages/warehouses/WarehousesPage'
import WarehouseFormPage from './pages/warehouses/WarehouseFormPage'
import WarehouseDetailsPage from './pages/warehouses/WarehouseDetailsPage'
import WarehouseZoneFormPage from './pages/zones/WarehouseZoneFormPage'
import WarehouseZoneDetailsPage from './pages/zones/WarehouseZoneDetailsPage'
import StorageLocationDetailsPage from './pages/locations/StorageLocationDetailsPage'
import StorageLocationFormPage from './pages/locations/StorageLocationFormPage'
import PalletsPage from './pages/pallets/PalletsPage'
import PalletCreateRoute from './pages/pallets/PalletCreateRoute'
import PalletDetailsRoute from './pages/pallets/PalletDetailsRoute'
import StockPage from './pages/stock/StockPage'
import StockReportPage from './pages/reports/StockReportPage'
import DocumentReportsPage from './pages/reports/DocumentReportsPage'
import PickingReportPage from './pages/reports/PickingReportPage'
import PickingOperationsReportPage from './pages/reports/PickingOperationsReportPage'
import PickingWorkersReportPage from './pages/reports/PickingWorkersReportPage'
import LogisticUnitMovementsReportPage from './pages/reports/LogisticUnitMovementsReportPage'
import LogisticUnitEventsReportPage from './pages/reports/LogisticUnitEventsReportPage'
import UserAuditReportPage from './pages/reports/UserAuditReportPage'
import GoodsReceiptsPage from './pages/receipts/GoodsReceiptsPage'
import GoodsReceiptCreatePage from './pages/receipts/GoodsReceiptCreatePage'
import GoodsReceiptDetailsRoute from './pages/receipts/GoodsReceiptDetailsRoute'
import OrdersPage from './pages/orders/OrdersPage'
import OrderCreatePage from './pages/orders/OrderCreatePage'
import OrderDetailsRoute from './pages/orders/OrderDetailsRoute'
import OrderPickingRoute from './pages/orders/OrderPickingRoute'
import ShipmentsPage from './pages/shipments/ShipmentsPage'
import ShipmentOrderPage from './pages/shipments/ShipmentOrderPage'
import ShipmentDetailsPage from './pages/shipments/ShipmentDetailsPage'
import UsersPage from './pages/users/UsersPage'
import { roleLabel } from './pages/users/usersApi'
import UserCreatePage from './pages/users/UserCreatePage'
import UserDetailsPage from './pages/users/UserDetailsPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import AppFooter from './AppFooter'
import NavigationIcon, { type IconName } from './NavigationIcon'
import './App.css'
import './ScreenLayout.css'

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type LoginResponse = {
  accessToken: string
  tokenType: string
  expiresAtUtc: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type CurrentUser = {
  id: string
  email: string
  fullName: string
  roles: string[]
  mustChangePassword: boolean
}

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type Session = {
  token: string
  user: CurrentUser
  expiresAtUtc: string
}
// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type PageId =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'units'
  | 'batches'
  | 'warehouses'
  | 'stock'
  | 'pallets'
  | 'receipts'
  | 'orders'
  | 'shipments'
  | 'reports'
  | 'stockReport'
  | 'receiptsReport'
  | 'shipmentsReport'
  | 'pickingReport'
  | 'pickingOperationsReport'
  | 'pickingWorkersReport'
  | 'movementsReport'
  | 'auditReport'
  | 'userAuditReport'
  | 'changePassword'
  | 'users'
// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type MenuItem = {
  id: PageId
  label: string
  icon: IconName
  adminOnly?: boolean
  managerOnly?: boolean
  logisticsOnly?: boolean
}
// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
type MenuGroup = { title: string; items: MenuItem[] }

const pagePaths: Record<PageId, string> = {
  dashboard: '/',
  products: '/products',
  categories: '/categories',
  units: '/units',
  batches: '/batches',
  warehouses: '/warehouses',
  stock: '/stock',
  pallets: '/pallets',
  receipts: '/receipts',
  orders: '/orders',
  shipments: '/shipments',
  reports: '/reports',
  stockReport: '/reports/stock',
  receiptsReport: '/reports/receipts',
  shipmentsReport: '/reports/shipments',
  pickingReport: '/reports/picking',
  pickingOperationsReport: '/reports/picking-operations',
  pickingWorkersReport: '/reports/picking-workers',
  movementsReport: '/reports/logistic-unit-movements',
  auditReport: '/reports/logistic-unit-events',
  userAuditReport: '/reports/user-audit-events',
  changePassword: '/account/change-password',
  users: '/users',
}

const navigation: MenuGroup[] = [
  { title: '', items: [{ id: 'dashboard', label: 'Pulpit', icon: 'dashboard' }] },
  { title: 'Magazyn', items: [
    { id: 'products', label: 'Produkty', icon: 'product' },
    {
      id: 'categories',
      label: 'Kategorie produktów',
      icon: 'folder',
    },
    {
      id: 'units',
      label: 'Jednostki miary',
      icon: 'measure',
    },
    {
      id: 'batches',
      label: 'Partie produktów',
      icon: 'batch',
    },
    { id: 'warehouses', label: 'Magazyny i lokalizacje', icon: 'warehouse' },
    { id: 'stock', label: 'Stany magazynowe', icon: 'stock' },
    { id: 'pallets', label: 'Palety LE', icon: 'pallet' },
  ] },
  { title: 'Operacje', items: [
    { id: 'receipts', label: 'Przyjęcia towaru', icon: 'receipt' },
    { id: 'orders', label: 'Zamówienia i kompletacja', icon: 'order' },
    { id: 'shipments', label: 'Wysyłki', icon: 'shipment' },
    { id: 'reports', label: 'Raporty', icon: 'reports' },
  ] },
  { title: 'System', items: [
    { id: 'users', label: 'Użytkownicy', icon: 'users', adminOnly: true },
    { id: 'changePassword', label: 'Zmień hasło', icon: 'lock' },
  ] },
]

const reports: MenuItem[] = [
  { id: 'stockReport', label: 'Dostępność towaru', icon: 'stock' },
  { id: 'receiptsReport', label: 'Przyjęcia towaru', icon: 'receipt' },
  { id: 'shipmentsReport', label: 'Wysyłki', icon: 'shipment' },
  { id: 'pickingReport', label: 'Kompletacja zamówień', icon: 'check' },
  { id: 'pickingOperationsReport', label: 'Pobrania z palet', icon: 'order' },
  { id: 'pickingWorkersReport', label: 'Pobrania według pracowników', icon: 'users', managerOnly: true },
  { id: 'movementsReport', label: 'Przesunięcia palet', icon: 'move', logisticsOnly: true },
  { id: 'auditReport', label: 'Historia palet', icon: 'history', managerOnly: true },
  { id: 'userAuditReport', label: 'Logowania i zmiany na kontach', icon: 'lock', adminOnly: true },
]

const pageTitles: Record<PageId, string> = {
  dashboard: 'Pulpit',
  products: 'Produkty',
  categories: 'Kategorie produktów',
  units: 'Jednostki miary',
  batches: 'Partie produktów',
  warehouses: 'Magazyny i lokalizacje',
  stock: 'Stany magazynowe',
  pallets: 'Palety LE',
  receipts: 'Przyjęcia towaru',
  orders: 'Zamówienia i kompletacja',
  shipments: 'Wysyłki',
  reports: 'Raporty',
  stockReport: 'Dostępność towaru',
  receiptsReport: 'Raport przyjęć towaru',
  shipmentsReport: 'Raport wysyłek',
  pickingReport: 'Kompletacja zamówień',
  pickingOperationsReport: 'Pobrania z palet',
  pickingWorkersReport: 'Pobrania według pracowników',
  movementsReport: 'Przesunięcia palet',
  auditReport: 'Historia palet',
  userAuditReport: 'Logowania i zmiany na kontach',
  changePassword: 'Zmiana hasła',
  users: 'Użytkownicy',
}

// Obsługuję systemu magazynowego.
function App() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const activePage =
    (Object.keys(pagePaths) as PageId[])
      .sort((a, b) => pagePaths[b].length - pagePaths[a].length)
      .find(page => {
      const path = pagePaths[page]

      return path === '/'
        ? pathname === '/'
        : pathname === path || pathname.startsWith(`${path}/`)
    }) ?? 'dashboard'

  const currentTitle =
    pathname === '/products/new'
      ? 'Dodaj produkt'
      : /^\/products\/\d+\/edit$/.test(pathname)
        ? 'Edytuj produkt'
        : /^\/products\/\d+$/.test(pathname)
          ? 'Szczegóły produktu'
          : pathname === '/categories/new'
            ? 'Dodaj kategorię'
            : /^\/categories\/\d+\/edit$/.test(pathname)
              ? 'Edytuj kategorię'
              : /^\/categories\/\d+$/.test(pathname)
                ? 'Szczegóły kategorii'
                : pathname === '/receipts/new'
                  ? 'Nowe przyjęcie towaru'
                  : /^\/receipts\/\d+$/.test(pathname)
                    ? 'Szczegóły przyjęcia'
                    : /^\/orders\/\d+\/picking$/.test(pathname)
                      ? 'Kompletacja zamówienia'
                      : /^\/orders\/\d+$/.test(pathname)
                        ? 'Szczegóły zamówienia'
                        : pageTitles[activePage]

  const warehouseTitle =
    pathname === '/warehouses/new'
      ? 'Dodaj magazyn'
      : /^\/warehouses\/\d+\/edit$/.test(pathname)
        ? 'Edytuj magazyn'
        : /^\/warehouses\/\d+$/.test(pathname)
          ? 'Szczegóły magazynu'
          : null

  const zoneTitle =
    pathname === '/warehouses/zones/new'
      ? 'Dodaj strefę'
      : /^\/warehouses\/zones\/\d+\/edit$/.test(pathname)
        ? 'Edytuj strefę'
        : /^\/warehouses\/zones\/\d+$/.test(pathname)
          ? 'Szczegóły strefy'
          : pathname === '/warehouses/zones'
            ? 'Strefy magazynowe'
            : pathname === '/warehouses/locations'
              ? 'Lokalizacje składowania'
              : null

  const locationTitle =
    pathname === '/warehouses/locations/new'
      ? 'Dodaj lokalizację'
      : /^\/warehouses\/locations\/\d+\/edit$/.test(pathname)
        ? 'Edytuj lokalizację'
        : /^\/warehouses\/locations\/\d+$/.test(pathname)
          ? 'Szczegóły lokalizacji'
          : null

  const palletTitle =
    pathname === '/pallets/new'
      ? 'Nowa paleta LE'
      : /^\/pallets\/\d+$/.test(pathname)
          ? 'Szczegóły palety LE'
          : null

  const orderTitle =
    pathname === '/orders/new'
      ? 'Nowe zamówienie'
      : null

  const shipmentTitle =
    /^\/shipments\/orders\/\d+$/.test(pathname)
      ? 'Przygotowanie wysyłki'
      : /^\/shipments\/\d+$/.test(pathname)
        ? 'Szczegóły wysyłki'
        : null

  const batchTitle =
    pathname === '/batches/new'
      ? 'Nowa partia'
      : /^\/batches\/\d+\/edit$/.test(pathname)
        ? 'Edycja partii'
        : /^\/batches\/\d+$/.test(pathname)
          ? 'Szczegóły partii'
          : null

  const userTitle =
    pathname === '/users/new'
      ? 'Nowy użytkownik'
      : /^\/users\/[^/]+\/edit$/.test(pathname)
        ? 'Zarządzanie użytkownikiem'
        : /^\/users\/[^/]+$/.test(pathname)
          ? 'Szczegóły użytkownika'
          : null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loginNotice, setLoginNotice] =
    useState<string | null>(null)

  const handleLogout = useCallback(() => {
    setSession(null)
    setPassword('')
    setError(null)
    setLoginNotice(null)
    navigate('/', { replace: true })
    setMobileMenuOpen(false)
  }, [navigate])

  const handleUnauthorized = useCallback(() => {
    setSession(null)
    setPassword('')
    setLoginNotice(null)
    navigate('/', { replace: true })
    setMobileMenuOpen(false)
    setError('Sesja wygasła. Zaloguj się ponownie.')
  }, [navigate])

  const handlePasswordChanged = useCallback(() => {
    setSession(null)
    setPassword('')
    setError(null)
    setMobileMenuOpen(false)

    setLoginNotice(
      'Hasło zostało zmienione. ' +
      'Zaloguj się ponownie, używając nowego hasła.',
    )

    navigate('/', { replace: true })
  }, [navigate])

  // Odświeżam dane po zmianie parametrów widoku.
  useEffect(() => {
    if (!session) return

    const expiresAt = Date.parse(session.expiresAtUtc)

    // Obsługuję sesję.
    function checkSessionExpiration() {
      if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
        handleUnauthorized()
      }
    }

    // Wygasły lub nieczytelny token: wylogowanie od razu (delay 0).
    // W przeciwnym razie zapas 1 s po wygaśnięciu JWT.
    const remaining = expiresAt - Date.now()
    const timeout = window.setTimeout(
      checkSessionExpiration,
      Number.isFinite(remaining) && remaining > 0 ? remaining + 1000 : 0,
    )

    // Po powrocie do karty również sprawdzamy token.
    // Przeglądarka może opóźniać timery nieaktywnych kart.
    window.addEventListener('focus', checkSessionExpiration)

    document.addEventListener(
      'visibilitychange',
      checkSessionExpiration,
    )

    return () => {
      window.clearTimeout(timeout)

      window.removeEventListener(
        'focus',
        checkSessionExpiration,
      )

      document.removeEventListener(
        'visibilitychange',
        checkSessionExpiration,
      )
    }
  }, [session, handleUnauthorized])

  // Obsługuję zdarzenie dotyczące: systemu magazynowego.
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoginNotice(null)
    setIsLoading(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })
      if (response.status === 401) throw new Error('Nieprawidłowy e-mail lub hasło.')
      if (!response.ok) throw new Error(`Błąd logowania (HTTP ${response.status}).`)
      const login = (await response.json()) as LoginResponse
      if (!login.accessToken) throw new Error('Serwer nie zwrócił danych logowania.')
      const meResponse = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${login.accessToken}` },
      })
      if (!meResponse.ok) throw new Error('Nie udało się zweryfikować użytkownika.')
      const user = (await meResponse.json()) as CurrentUser
      if (typeof user.mustChangePassword !== 'boolean') {
        throw new Error(
          'Serwer nie zwrócił informacji o statusie hasła.',
        )
      }
      setSession({
        token: login.accessToken,
        user,
        expiresAtUtc: login.expiresAtUtc,
      })
      setPassword('')
    } catch (err) {
      setError(getUserFacingErrorMessage(err, 'Nieznany błąd logowania.'))
    } finally {
      setIsLoading(false)
    }
  }

  if (!session) {
    return (
      <div className="login-page">
        <title>Logowanie · Magazyn</title>
        <main className="login-card">
          <div className="login-brand">
            <img src="/favicon.svg" alt="" width="36" height="36" /> Magazyn
          </div>
          <h1>Logowanie</h1>
          <form onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="email">Adres e-mail</label>
              <input id="email" type="email" autoComplete="username" required
                value={email} onChange={event => setEmail(event.target.value)}
                disabled={isLoading} placeholder="E-mail użytkownika" />
            </div>
            <div className="field">
              <label htmlFor="password">Hasło</label>
              <input id="password" type="password" autoComplete="current-password" required
                value={password} onChange={event => setPassword(event.target.value)}
                disabled={isLoading} placeholder="Wprowadź hasło" />
            </div>
              {loginNotice && (
                <div className="receipt-success" role="status">
                  {loginNotice}
                </div>
              )}
            {error && <div className="error-message" role="alert">{error}</div>}
            <button type="submit" className="button-primary login-submit"
              disabled={isLoading}>{isLoading ? 'Logowanie...' : 'Zaloguj się'}</button>
          </form>
        </main>
      </div>
    )
  }

  const user = session.user

  if (user.mustChangePassword) {
    return (
      <div className="login-page">
        <title>Zmiana hasła · Magazyn</title>
        <ChangePasswordPage
          key={session.token}
          token={session.token}
          fullName={user.fullName}
          required={true}
          onUnauthorized={handleUnauthorized}
          onSuccess={handlePasswordChanged}
          onCancel={handleLogout}
        />
      </div>
    )
  }

  const isAdministrator = user.roles.includes('Administrator')
  const canEditStructure = isAdministrator || user.roles.includes('Manager')
  const canOperateLogistics =
    isAdministrator ||
    user.roles.includes('Manager') ||
    user.roles.includes('WarehouseWorker')
  const canManageOrders = isAdministrator || user.roles.includes('Manager')
  const unitTitle = pathname === '/units/new' ? 'Nowa jednostka miary'
    : /^\/units\/\d+\/edit$/.test(pathname) ? 'Edycja jednostki miary'
    : /^\/units\/\d+$/.test(pathname) ? 'Szczegóły jednostki miary' : null
  const pageTitle = userTitle ?? unitTitle ?? batchTitle ?? shipmentTitle ?? orderTitle ??
    palletTitle ?? locationTitle ?? zoneTitle ?? warehouseTitle ?? currentTitle

  // Sprawdzam warunki dla: systemu magazynowego.
  function canAccess(item: MenuItem) {
    return (!item.adminOnly || isAdministrator) &&
      (!item.managerOnly || canManageOrders) &&
      (!item.logisticsOnly || canOperateLogistics)
  }

  return (
    <div className="app-shell">
      <title>{`${pageTitle} · Magazyn`}</title>
      {mobileMenuOpen && (
        <button type="button" className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)} aria-label="Zamknij menu" />
      )}
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}
        id="main-navigation" aria-label="Nawigacja magazynowa">
        <Link className="sidebar-brand" to="/" onClick={() => setMobileMenuOpen(false)}>
          <img src="/favicon.svg" alt="" width="32" height="32" />
          <strong>Magazyn</strong>
        </Link>
        <nav>
          {navigation.map(group => (
            <div className="nav-group" key={group.title}>
              {group.title && <div className="nav-group-label">{group.title}</div>}
              {group.items.filter(canAccess)
                .map(item => (
                  <NavLink
                    key={item.id}
                    to={pagePaths[item.id]}
                    end={item.id === 'dashboard'}
                    className={({ isActive }) =>
                      isActive
                        ? 'nav-link nav-link-active'
                        : 'nav-link'
                    }
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <NavigationIcon name={item.icon} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
      </aside>
      <div className="app-workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="menu-toggle" aria-label="Otwórz menu"
              aria-controls="main-navigation" aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(current => !current)}>
              <NavigationIcon name="menu" />
            </button>
            <strong className="mobile-title">{pageTitle}</strong>
            <nav className="quick-actions" aria-label="Szybkie akcje">
              {canOperateLogistics && (
                <Link to="/receipts/new"><NavigationIcon name="receipt" />Nowe przyjęcie</Link>
              )}
              {canManageOrders && (
                <Link to="/orders/new"><NavigationIcon name="order" />Nowe zamówienie</Link>
              )}
              {canOperateLogistics && (
                <Link to="/pallets/new"><NavigationIcon name="pallet" />Nowa paleta</Link>
              )}
              <Link to="/stock"><NavigationIcon name="stock" />Stany magazynowe</Link>
              <Link to="/reports"><NavigationIcon name="reports" />Raporty</Link>
            </nav>
          </div>
          <div className="topbar-right">
            <div className="topbar-user">
              <span className="user-avatar">{user.fullName.charAt(0).toUpperCase()}</span>
              <div>
                <strong>{user.fullName}</strong>
                <small>{user.roles.map(roleLabel).join(', ') || 'Użytkownik'}</small>
              </div>
            </div>
            <button type="button" className="button-secondary logout-button"
              onClick={handleLogout}><NavigationIcon name="logout" />Wyloguj</button>
          </div>
        </header>
        <main className="page-content">
          <Routes>
            <Route path="/units/:id" element={
              <UnitDetailsPage token={session.token} canEditUnits={canEditStructure}
                onUnauthorized={handleUnauthorized} />
            } />
            <Route
              path="/reports"
              element={
                <section className="panel">
                  <div className="panel-heading"><h2>Raporty</h2></div>
                  <div className="report-catalog">
                    {reports.filter(canAccess)
                      .map(item => (
                        <Link key={item.id} to={pagePaths[item.id]}>
                          <NavigationIcon name={item.icon} />
                          <strong>{item.label}</strong>
                          <span aria-hidden="true">→</span>
                        </Link>
                      ))}
                  </div>
                </section>
              }
            />
            <Route
              path="/"
              element={
                <DashboardPage
                  token={session.token}
                  user={user}
                  canManageOrders={canManageOrders}
                  canOperateLogistics={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/products"
              element={
                <ProductsPage
                  token={session.token}
                  canEditProducts={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/products/new"
              element={
                <ProductFormRoute
                  mode="create"
                  token={session.token}
                  canEditProducts={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/products/:id"
              element={
                <ProductDetailsPage
                  token={session.token}
                  canEditProducts={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/products/:id/edit"
              element={
                <ProductFormRoute
                  mode="edit"
                  token={session.token}
                  canEditProducts={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/categories"
              element={
                <ProductCategoriesPage
                  token={session.token}
                  canEditCategories={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/categories/new"
              element={
                <ProductCategoryFormPage
                  mode="create"
                  token={session.token}
                  canEditCategories={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/categories/:id"
              element={
                <ProductCategoryDetailsPage
                  token={session.token}
                  canEditCategories={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/categories/:id/edit"
              element={
                <ProductCategoryFormPage
                  mode="edit"
                  token={session.token}
                  canEditCategories={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/units"
              element={
                <UnitsOfMeasurePage
                  token={session.token}
                  canEditUnits={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/units/new"
              element={
                <UnitFormPage
                  mode="create"
                  token={session.token}
                  canEditUnits={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/units/:id/edit"
              element={
                <UnitFormPage
                  mode="edit"
                  token={session.token}
                  canEditUnits={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/batches"
              element={
                <ProductBatchesPage
                  token={session.token}
                  canEditBatches={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/batches/new"
              element={
                <ProductBatchFormPage
                  mode="create"
                  token={session.token}
                  canEditBatches={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/batches/:id"
              element={
                <ProductBatchDetailsPage
                  token={session.token}
                  canEditBatches={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/batches/:id/edit"
              element={
                <ProductBatchFormPage
                  mode="edit"
                  token={session.token}
                  canEditBatches={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses"
              element={
                <WarehousesPage
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/new"
              element={
                <WarehouseFormPage
                  mode="create"
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/:id"
              element={
                <WarehouseDetailsPage
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/:id/edit"
              element={
                <WarehouseFormPage
                  mode="edit"
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/zones"
              element={
                <WarehousesPage
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/locations"
              element={
                <WarehousesPage
                  token={session.token}
                  canEditWarehouses={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/locations/new"
              element={
                <StorageLocationFormPage
                  mode="create"
                  token={session.token}
                  canEditLocations={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/locations/:id/edit"
              element={
                <StorageLocationFormPage
                  mode="edit"
                  token={session.token}
                  canEditLocations={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/locations/:id"
              element={
                <StorageLocationDetailsPage
                  token={session.token}
                  canEditLocations={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/zones/new"
              element={
                <WarehouseZoneFormPage
                  mode="create"
                  token={session.token}
                  canEditZones={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/zones/:id"
              element={
                <WarehouseZoneDetailsPage
                  token={session.token}
                  canEditZones={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/warehouses/zones/:id/edit"
              element={
                <WarehouseZoneFormPage
                  mode="edit"
                  token={session.token}
                  canEditZones={canEditStructure}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/stock"
              element={
                <StockPage
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/pallets"
              element={
                <PalletsPage
                  view="list"
                  token={session.token}
                  canCreatePallets={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/pallets/new"
              element={
                <PalletCreateRoute
                  token={session.token}
                  canCreatePallets={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/pallets/:id"
              element={
                <PalletDetailsRoute
                  token={session.token}
                  canCreatePallets={canOperateLogistics}
                  canViewPalletAudit={canManageOrders}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/receipts"
              element={
                <GoodsReceiptsPage
                  token={session.token}
                  canOperateLogistics={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/receipts/new"
              element={
                <GoodsReceiptCreatePage
                  token={session.token}
                  canOperateLogistics={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/receipts/:id"
              element={
                <GoodsReceiptDetailsRoute
                  token={session.token}
                  canOperateLogistics={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/orders"
              element={
                <OrdersPage
                  token={session.token}
                  canManageOrders={canManageOrders}
                  canPick={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/orders/new"
              element={
                <OrderCreatePage
                  token={session.token}
                  canManageOrders={canManageOrders}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/orders/:id"
              element={
                <OrderDetailsRoute
                  token={session.token}
                  canManageOrders={canManageOrders}
                  canPick={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/orders/:id/picking"
              element={
                <OrderPickingRoute
                  token={session.token}
                  canPick={canOperateLogistics}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/shipments"
              element={
                <ShipmentsPage
                  token={session.token}
                  canManageShipments={canManageOrders}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/shipments/orders/:orderId"
              element={
                <ShipmentOrderPage
                  token={session.token}
                  canManageShipments={canManageOrders}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/shipments/:id"
              element={
                <ShipmentDetailsPage
                  token={session.token}
                  canManageShipments={canManageOrders}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/stock"
              element={
                <StockReportPage
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/receipts"
              element={
                <DocumentReportsPage
                  kind="receipts"
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/shipments"
              element={
                <DocumentReportsPage
                  kind="shipments"
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/picking"
              element={
                <PickingReportPage
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/picking-operations"
              element={
                <PickingOperationsReportPage
                  token={session.token}
                  onUnauthorized={handleUnauthorized}
                />
              }
            />

            <Route
              path="/reports/picking-workers"
              element={
                canManageOrders ? (
                  <PickingWorkersReportPage
                    token={session.token}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/reports/logistic-unit-movements"
              element={
                canOperateLogistics ? (
                  <LogisticUnitMovementsReportPage
                    token={session.token}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/reports/logistic-unit-events"
              element={
                canManageOrders ? (
                  <LogisticUnitEventsReportPage
                    token={session.token}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/users"
              element={
                isAdministrator ? (
                  <UsersPage
                    token={session.token}
                    currentUserId={user.id}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/users/new"
              element={
                isAdministrator ? (
                  <UserCreatePage
                    token={session.token}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/users/:id"
              element={
                isAdministrator ? (
                  <UserDetailsPage
                    mode="view"
                    token={session.token}
                    currentUserId={user.id}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/users/:id/edit"
              element={
                isAdministrator ? (
                  <UserDetailsPage
                    mode="edit"
                    token={session.token}
                    currentUserId={user.id}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="/account/change-password"
              element={
                <ChangePasswordPage
                  key={session.token}
                  token={session.token}
                  fullName={user.fullName}
                  required={false}
                  onUnauthorized={handleUnauthorized}
                  onSuccess={handlePasswordChanged}
                  onCancel={() => navigate('/')}
                />
              }
            />

            <Route
              path="/reports/user-audit-events"
              element={
                isAdministrator ? (
                  <UserAuditReportPage
                    token={session.token}
                    onUnauthorized={handleUnauthorized}
                  />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Routes>
        </main>
        <AppFooter expiresAtUtc={session.expiresAtUtc} />
      </div>
    </div>
  )
}

export default App
