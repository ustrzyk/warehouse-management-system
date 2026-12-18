import type { PaginationQuery } from './common'
import type { PickingOperation } from './picking'

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseOrderStatus =
  | 'Draft'
  | 'Released'
  | 'Completed'
  | 'Shipped'

// Opisuję dane i operacje dotyczące magazynów.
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

// Opisuję dane i operacje dotyczące magazynów.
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

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseOrderListQuery =
  PaginationQuery & {
    search?: string
    warehouseId?: number
    status?: WarehouseOrderStatus
  }

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseOrderDetails = {
  order: WarehouseOrder
  items: WarehouseOrderItem[]
  picks: PickingOperation[]
}
