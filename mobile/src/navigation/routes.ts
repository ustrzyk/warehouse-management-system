// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
export type WarehouseRoute =
  | 'dashboard'
  | 'scanner'
  | 'receipts'
  | 'putaway'
  | 'movements'
  | 'picking'
  | 'logistic-units'
  | 'products'
  | 'stock'
  | 'account'

// Obsługuję część aplikacji odpowiedzialną za systemu magazynowego.
export type WarehouseModule = {
  route: WarehouseRoute
  title: string
  description: string
  icon: string
  color: string
}

// Ustawiam kolejność i opisy modułów magazynowych.
export const warehouseModules:
  readonly WarehouseModule[] = [
  {
    route: 'picking',
    title: 'Kompletacja',
    description: 'Kompletacja zamówień',
    icon: '✓',
    color: '#d97706',
  },
  {
    route: 'receipts',
    title: 'Przyjęcia',
    description: 'Przyjmowanie towaru',
    icon: '↓',
    color: '#2563eb',
  },
  {
    route: 'putaway',
    title: 'Odkładanie',
    description: 'Odkładanie palet',
    icon: '▦',
    color: '#0d9488',
  },
  {
    route: 'movements',
    title: 'Przemieszczanie',
    description: 'Zmiana lokalizacji',
    icon: '↔',
    color: '#7c3aed',
  },
  {
    route: 'logistic-units',
    title: 'Palety',
    description: 'Podgląd jednostek',
    icon: '▤',
    color: '#2563eb',
  },
  {
    route: 'products',
    title: 'Produkty',
    description: 'Wyszukiwanie produktów',
    icon: '□',
    color: '#0d9488',
  },
  {
    route: 'stock',
    title: 'Stany magazynowe',
    description: 'Dostępność towaru',
    icon: '≡',
    color: '#475569',
  },
  {
    route: 'account',
    title: 'Moje konto',
    description: 'Profil i bezpieczeństwo',
    icon: '●',
    color: '#475569',
  },
]

// Przypisuję polskie nazwy do tras nawigacji.
export const routeTitles:
  Record<WarehouseRoute, string> = {
  dashboard: 'Panel magazynowy',
  scanner: 'Skaner kodów',
  receipts: 'Przyjęcia towaru',
  putaway: 'Odkładanie palet',
  movements: 'Przemieszczanie palet',
  picking: 'Kompletacja zamówień',
  'logistic-units': 'Palety',
  products: 'Produkty',
  stock: 'Stany magazynowe',
  account: 'Moje konto',
}

// Sprawdzam warunki dla: magazyn.
export function canAccessWarehouse(
  roles: string[],
): boolean {
  return roles.some(role =>
    role === 'Administrator' ||
    role === 'Manager' ||
    role === 'WarehouseWorker',
  )
}
