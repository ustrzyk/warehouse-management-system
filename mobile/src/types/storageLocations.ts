import type { PaginationQuery } from './common'

// Opisuję dane i operacje dotyczące lokalizacji.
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

// Opisuję dane i operacje dotyczące lokalizacji.
export type StorageLocationListQuery =
  PaginationQuery & {
    warehouseId?: number
    warehouseZoneId?: number
    search?: string
    isActive?: boolean
  }
