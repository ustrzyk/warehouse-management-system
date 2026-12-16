import type { PaginationQuery } from './common'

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
