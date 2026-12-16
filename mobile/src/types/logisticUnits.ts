import type { PaginationQuery } from './common'

export type LogisticUnitStatus =
  | 'Created'
  | 'Stored'
  | 'Picking'
  | 'Shipped'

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

export type LogisticUnitListQuery =
  PaginationQuery & {
    search?: string
  }

export type LogisticUnitDetails = {
  unit: LogisticUnit
  items: LogisticUnitItem[]
}

export type StoreLogisticUnitRequest = {
  storageLocationId: number
}
