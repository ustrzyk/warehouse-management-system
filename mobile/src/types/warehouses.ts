import type { PaginationQuery } from './common'

export type Warehouse = {
  id: number
  code: string
  name: string
  isActive: boolean
}

export type WarehouseListQuery =
  PaginationQuery & {
    search?: string
    isActive?: boolean
  }
