import type {
  WarehouseOrderItem,
} from './warehouseOrders'

// Opisuję dane i operacje dotyczące kompletacji zamówień.
export type PickingOperation = {
  id: number
  requestId: string

  warehouseOrderId: number
  warehouseOrderItemId: number

  logisticUnitId: number
  logisticUnitItemId: number

  logisticUnitCode: string
  productCode: string
  batchNumber: string | null

  sourceLocationCode: string
  quantity: number
  pickedAtUtc: string
}

// Opisuję dane i operacje dotyczące kompletacji zamówień.
export type PickingItemProgress = {
  item: WarehouseOrderItem
  quantityRequested: number
  quantityPicked: number
  quantityRemaining: number
  percentage: number
  isCompleted: boolean
}

// Opisuję dane i operacje dotyczące kompletacji zamówień.
export type PickingProgress = {
  items: PickingItemProgress[]

  totalItems: number
  completedItems: number
  remainingItems: number

  percentage: number
  isCompleted: boolean
}

// Opisuję dane używane w procesie kompletacji zamówień.
export type CreatePickingRequest = {
  requestId: string
  warehouseOrderItemId: number
  logisticUnitItemId: number
  quantity: number
}
