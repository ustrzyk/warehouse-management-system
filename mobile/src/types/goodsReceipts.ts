import type { PaginationQuery } from './common'
import type { LogisticUnit } from './logisticUnits'

export type GoodsReceiptStatus =
  | 'Draft'
  | 'Received'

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

export type GoodsReceiptListQuery =
  PaginationQuery & {
    search?: string
    status?: GoodsReceiptStatus
    warehouseId?: number
  }

export type GoodsReceiptDetails = {
  receipt: GoodsReceipt
  items: GoodsReceiptItem[]
  logisticUnit: LogisticUnit | null
}

export type CreateGoodsReceiptRequest = {
  number: string
  warehouseId: number
  supplierName: string | null
}

export type AddGoodsReceiptItemRequest = {
  productId: number
  productBatchId: number | null
  quantity: number
}
