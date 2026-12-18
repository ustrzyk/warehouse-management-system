import type { PaginationQuery } from './common'

// Opisuję dane i operacje dotyczące produktów i partii.
export type ProductBatch = {
  id: number
  productId: number
  productCode: string
  productName: string
  batchNumber: string
  productionDate: string | null
  expirationDate: string | null
  isActive: boolean
}

// Opisuję dane i operacje dotyczące produktów i partii.
export type ProductBatchListQuery =
  PaginationQuery & {
    search?: string
    productId?: number
    isActive?: boolean
    sortBy?:
      | 'batchNumber'
      | 'productionDate'
      | 'expirationDate'
    descending?: boolean
  }
