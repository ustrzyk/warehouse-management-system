import type { PaginationQuery } from './common'

export type Product = {
  id: number
  code: string
  name: string
  description: string | null
  ean: string | null

  productCategoryId: number
  productCategoryCode: string
  productCategoryName: string

  unitOfMeasureId: number
  unitOfMeasureCode: string
  unitOfMeasureName: string
  unitOfMeasureSymbol: string

  isActive: boolean
}

export type ProductSortBy =
  | 'code'
  | 'name'
  | 'ean'

export type ProductListQuery =
  PaginationQuery & {
    search?: string
    isActive?: boolean
    productCategoryId?: number
    unitOfMeasureId?: number
    sortBy?: ProductSortBy
    descending?: boolean
  }
