import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type { PagedResult } from '../types/common'

import type {
  StockPosition,
  StockPositionQuery,
  StockAvailability,
  StockAvailabilityQuery,
} from '../types/stock'

// Pobieram stan magazynowy.
export async function getStockPositions(
  token: string,
  query: StockPositionQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<StockPosition>> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20

  const search = query.search?.trim() ?? ''
  const batchNumber = query.batchNumber?.trim() ?? ''
  const locationCode = query.locationCode?.trim() ?? ''

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100 ||
    search.length > 100 ||
    batchNumber.length > 100 ||
    locationCode.length > 50
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowe parametry wyszukiwania stanów.',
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

  if (batchNumber) {
    parameters.push(
      `BatchNumber=${encodeURIComponent(batchNumber)}`,
    )
  }

  if (locationCode) {
    parameters.push(
      `LocationCode=${encodeURIComponent(locationCode)}`,
    )
  }

  if (query.warehouseId !== undefined) {
    if (
      !Number.isInteger(query.warehouseId) ||
      query.warehouseId <= 0 ||
      query.warehouseId > 2147483647
    ) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator magazynu.',
      )
    }

    parameters.push(
      `WarehouseId=${query.warehouseId}`,
    )
  }

  const result =
    await apiRequest<PagedResult<StockPosition>>(
      `/api/stock/positions?${parameters.join('&')}`,
      {
        token,
        signal,
      },
    )

  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize ||
    result.items.some(item =>
      !item ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0 ||
      typeof item.productCode !== 'string' ||
      typeof item.productName !== 'string' ||
      typeof item.logisticUnitCode !== 'string' ||
      typeof item.locationCode !== 'string' ||
      typeof item.warehouseCode !== 'string' ||
      typeof item.unitSymbol !== 'string',
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane stanów magazynowych.',
    )
  }

  return result
}

// Pobieram stan magazynowy.
export async function getStockAvailability(
  token: string,
  query: StockAvailabilityQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<StockAvailability>> {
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
      'Nieprawidłowe parametry dostępności.',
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
    if (
      !Number.isInteger(query.warehouseId) ||
      query.warehouseId <= 0 ||
      query.warehouseId > 2147483647
    ) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator magazynu.',
      )
    }

    parameters.push(
      `WarehouseId=${query.warehouseId}`,
    )
  }

  const result =
    await apiRequest<PagedResult<StockAvailability>>(
      `/api/stock/availability?${parameters.join('&')}`,
      {
        token,
        signal,
      },
    )

  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize ||
    result.items.some(item =>
      !item ||
      !Number.isInteger(item.warehouseId) ||
      item.warehouseId <= 0 ||
      !Number.isInteger(item.productId) ||
      item.productId <= 0 ||
      typeof item.warehouseCode !== 'string' ||
      typeof item.productCode !== 'string' ||
      typeof item.productName !== 'string' ||
      typeof item.unitSymbol !== 'string' ||
      !Number.isFinite(item.physicalQuantity) ||
      !Number.isFinite(item.outstandingQuantity) ||
      !Number.isFinite(item.freeQuantity) ||
      item.physicalQuantity < 0 ||
      item.outstandingQuantity < 0,
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane dostępności.',
    )
  }

  return result
}
