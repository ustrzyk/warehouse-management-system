import type { PaginationQuery } from './common'
import type { PickingOperation } from './picking'

export type WarehouseOrderStatus =
  | 'Draft'
  | 'Released'
  | 'Completed'
  | 'Shipped'

export type WarehouseOrder = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  customerName: string | null
  status: WarehouseOrderStatus
  createdAtUtc: string
  revision: number
  releasedAtUtc: string | null
  completedAtUtc: string | null
  shippedAtUtc: string | null
}

export type WarehouseOrderItem = {
  id: number
  warehouseOrderId: number
  productId: number
  productCode: string
  productName: string
  productBatchId: number | null
  batchNumber: string | null
  quantityRequested: number
}

export type WarehouseOrderListQuery =
  PaginationQuery & {
    search?: string
    warehouseId?: number
    status?: WarehouseOrderStatus
  }

export type WarehouseOrderDetails = {
  order: WarehouseOrder
  items: WarehouseOrderItem[]
  picks: PickingOperation[]
}
