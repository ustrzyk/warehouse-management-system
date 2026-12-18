import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import type { PagedResult } from '../types/common'

import type {
  StorageLocation,
  StorageLocationListQuery,
} from '../types/storageLocations'

// Sprawdzam wymagane warunki w procesie lokalizacji.
function isValidId(id: number): boolean {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  )
}

// Pobieram lokalizację.
export async function getStorageLocations(
  token: string,
  query: StorageLocationListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<StorageLocation>> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const search = query.search?.trim() ?? ''

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    search.length > 100
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowe parametry wyszukiwania lokalizacji.',
    )
  }

  const parameters = [
    `Page=${page}`,
    `PageSize=${pageSize}`,
  ]

  if (search) {
    parameters.push(
      `Search=${encodeURIComponent(search)}`,
    )
  }

  if (query.warehouseId !== undefined) {
    if (!isValidId(query.warehouseId)) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator magazynu.',
      )
    }

    parameters.push(
      `WarehouseId=${query.warehouseId}`,
    )
  }

  if (query.warehouseZoneId !== undefined) {
    if (!isValidId(query.warehouseZoneId)) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator strefy.',
      )
    }

    parameters.push(
      `WarehouseZoneId=${query.warehouseZoneId}`,
    )
  }

  if (query.isActive !== undefined) {
    parameters.push(
      `IsActive=${query.isActive}`,
    )
  }

  const result =
    await apiRequest<PagedResult<StorageLocation>>(
      `/api/storage-locations?${parameters.join('&')}`,
      { token, signal },
    )

  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową listę lokalizacji.',
    )
  }

  return result
}

// Pobieram lokalizację.
export async function getStorageLocation(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<StorageLocation> {
  if (!isValidId(id)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator lokalizacji.',
    )
  }

  const location =
    await apiRequest<StorageLocation>(
      `/api/storage-locations/${id}`,
      { token, signal },
    )

  if (location?.id !== id) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane lokalizacji.',
    )
  }

  return location
}

// Pobieram lokalizację.
export async function findStorageLocationsByCode(
  token: string,
  value: string,
  warehouseId?: number,
  signal?: AbortSignal,
): Promise<StorageLocation[]> {
  const code = normalizeBarcode(value)
  const error = validateBarcode(code)

  if (error || code.length > 100) {
    throw new ApiError(
      'configuration',
      error ?? 'Kod może mieć maksymalnie 100 znaków.',
    )
  }

  return collectPagedResults(
    (page, pageSize) =>
      getStorageLocations(
        token,
        {
          search: code,
          warehouseId,
          isActive: true,
          page,
          pageSize,
        },
        signal,
      ),

    location =>
      location.isActive &&
      typeof location.code === 'string' &&
      location.code.toUpperCase() ===
        code.toUpperCase() &&
      (
        warehouseId === undefined ||
        location.warehouseId === warehouseId
      ),

    signal,
  )
}
