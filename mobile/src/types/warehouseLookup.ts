import type { LogisticUnit } from './logisticUnits'
import type { Product } from './products'

export type WarehouseLookupResult = {
  code: string
  logisticUnits: LogisticUnit[]
  products: Product[]
}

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
