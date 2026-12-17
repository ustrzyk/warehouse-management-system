import type { PaginationQuery } from './common'

export type StockPosition = {
  warehouseId: number
  warehouseCode: string
  zoneCode: string
  locationCode: string

  logisticUnitId: number
  logisticUnitCode: string

  productId: number
  productCode: string
  productName: string

  unitSymbol: string

  productBatchId: number | null
  batchNumber: string | null
  expirationDate: string | null

  quantity: number
}

export type StockPositionQuery =
  PaginationQuery & {
    warehouseId?: number
    search?: string
    batchNumber?: string
    locationCode?: string
  }

export type StockAvailability = {
  warehouseId: number
  warehouseCode: string

  productId: number
  productCode: string
  productName: string

  unitSymbol: string

  physicalQuantity: number
  outstandingQuantity: number
  freeQuantity: number
}

export type StockAvailabilityQuery =
  PaginationQuery & {
    warehouseId?: number
    search?: string
  }
