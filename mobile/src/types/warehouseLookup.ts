import type { LogisticUnit } from './logisticUnits'
import type { Product } from './products'

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseLookupResult = {
  code: string
  logisticUnits: LogisticUnit[]
  products: Product[]
}

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseLookupTarget =
  | {
      route: 'logistic-units'
      id: number
      code: string
    }
  | {
      route: 'products'
      id: number
      code: string
    }
