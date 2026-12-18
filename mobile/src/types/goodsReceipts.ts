import type { PaginationQuery } from './common'
import type { LogisticUnit } from './logisticUnits'

// Opisuję dane i operacje dotyczące przyjęć towaru.
export type GoodsReceiptStatus =
  | 'Draft'
  | 'Received'

// Opisuję dane i operacje dotyczące przyjęć towaru.
export type GoodsReceipt = {
  id: number
  number: string
  warehouseId: number
  warehouseCode: string
  supplierName: string | null
  status: GoodsReceiptStatus
  createdAtUtc: string
  receivedAtUtc: string | null
  logisticUnitId: number | null
}

// Opisuję dane i operacje dotyczące przyjęć towaru.
export type GoodsReceiptItem = {
  id: number
  goodsReceiptId: number
  productId: number
  productCode: string
  productName: string
  productBatchId: number | null
  batchNumber: string | null
  quantity: number
}

// Opisuję dane i operacje dotyczące przyjęć towaru.
export type GoodsReceiptListQuery =
  PaginationQuery & {
    search?: string
    status?: GoodsReceiptStatus
    warehouseId?: number
  }

// Opisuję dane i operacje dotyczące przyjęć towaru.
export type GoodsReceiptDetails = {
  receipt: GoodsReceipt
  items: GoodsReceiptItem[]
  logisticUnit: LogisticUnit | null
}

// Opisuję dane używane w procesie przyjęć towaru.
export type CreateGoodsReceiptRequest = {
  number: string
  warehouseId: number
  supplierName: string | null
}

// Opisuję dane używane w procesie przyjęć towaru.
export type AddGoodsReceiptItemRequest = {
  productId: number
  productBatchId: number | null
  quantity: number
}
