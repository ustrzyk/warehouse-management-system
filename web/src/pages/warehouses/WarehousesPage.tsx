
import { NavLink, useLocation } from 'react-router'
import WarehousesListPage from './WarehousesListPage'
import WarehouseZonesPage from '../zones/WarehouseZonesPage'
import StorageLocationsPage from '../locations/StorageLocationsPage'
import '../zones/WarehouseZonesPage.css'

// Opisuję dane przekazywane do widoku magazynów.
type Props = {
  token: string
  canEditWarehouses: boolean
  onUnauthorized: () => void
}

// Obsługuję magazyn.
export default function WarehousesPage({
  token,
  canEditWarehouses,
  onUnauthorized,
}: Props) {
  const { pathname } = useLocation()

  const activeTab =
    pathname === '/warehouses/zones'
      ? 'zones'
      : pathname === '/warehouses/locations'
        ? 'locations'
        : 'warehouses'

  return (
    <div className="structure-page">
      <nav className="structure-tabs" aria-label="Struktura magazynowa">
        <NavLink
          to="/warehouses"
          end
          className={({ isActive }) =>
            isActive
              ? 'structure-tab structure-tab-active'
              : 'structure-tab'
          }
        >
          Magazyny
        </NavLink>

        <NavLink
          to="/warehouses/zones"
          className={({ isActive }) =>
            isActive
              ? 'structure-tab structure-tab-active'
              : 'structure-tab'
          }
        >
          Strefy magazynowe
        </NavLink>

        <NavLink
          to="/warehouses/locations"
          className={({ isActive }) =>
            isActive
              ? 'structure-tab structure-tab-active'
              : 'structure-tab'
          }
        >
          Lokalizacje składowania
        </NavLink>
      </nav>

      {activeTab === 'warehouses' ? (
        <WarehousesListPage
          token={token}
          canEditWarehouses={canEditWarehouses}
          onUnauthorized={onUnauthorized}
        />
      ) : activeTab === 'zones' ? (
        <WarehouseZonesPage
          token={token}
          canEditZones={canEditWarehouses}
          onUnauthorized={onUnauthorized}
        />
      ) : (
        <StorageLocationsPage
          token={token}
          canEditLocations={canEditWarehouses}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  )
}
