import type { PaginationQuery } from './common'

// Opisuję dane i operacje dotyczące magazynów.
export type Warehouse = {
  id: number
  code: string
  name: string
  isActive: boolean
}

// Opisuję dane i operacje dotyczące magazynów.
export type WarehouseListQuery =
  PaginationQuery & {
    search?: string
    isActive?: boolean
  }
