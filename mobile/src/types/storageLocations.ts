import type { PaginationQuery } from './common'

export type StorageLocation = {
  id: number
  warehouseZoneId: number
  warehouseZoneCode: string
  warehouseId: number
  warehouseCode: string
  code: string
  description: string | null
  isActive: boolean
}

export type StorageLocationListQuery =
  PaginationQuery & {
    warehouseId?: number
    warehouseZoneId?: number
    search?: string
    isActive?: boolean
  }
