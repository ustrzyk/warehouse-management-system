import type { PaginationQuery } from './common'

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnitStatus =
  | 'Created'
  | 'Stored'
  | 'Picking'
  | 'Shipped'

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnit = {
  id: number
  code: string
  status: LogisticUnitStatus
  storageLocationId: number | null
  storageLocationCode: string | null
  createdAtUtc: string
  isGeneratedByGoodsReceipt: boolean
  sourceWarehouseId: number | null
}

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnitItem = {
  id: number
  logisticUnitId: number
  productId: number
  productCode: string
  productName: string
  productBatchId: number | null
  batchNumber: string | null
  quantity: number
}

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnitListQuery =
  PaginationQuery & {
    search?: string
  }

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnitDetails = {
  unit: LogisticUnit
  items: LogisticUnitItem[]
}

// Opisuję dane używane w procesie obsługi palet.
export type StoreLogisticUnitRequest = {
  storageLocationId: number
}
