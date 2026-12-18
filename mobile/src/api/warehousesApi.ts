import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type { PagedResult } from '../types/common'

import type {
  Warehouse,
  WarehouseListQuery,
} from '../types/warehouses'

// Pobieram magazyn.
export async function getWarehouses(
  token: string,
  query: WarehouseListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<Warehouse>> {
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
      'Nieprawidłowe parametry wyszukiwania magazynów.',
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

  if (query.isActive !== undefined) {
    parameters.push(
      `IsActive=${query.isActive}`,
    )
  }

  const result =
    await apiRequest<PagedResult<Warehouse>>(
      `/api/warehouses?${parameters.join('&')}`,
      { token, signal },
    )

  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize ||
    result.items.some(item =>
      !item ||
      !Number.isInteger(item.id) ||
      item.id <= 0 ||
      typeof item.code !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.isActive !== 'boolean',
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową listę magazynów.',
    )
  }

  return result
}

// Pobieram magazyn.
export async function getActiveWarehouses(
  token: string,
  signal?: AbortSignal,
): Promise<Warehouse[]> {
  const pageSize = 100
  const warehouses = new Map<number, Warehouse>()

  for (let page = 1; page <= 20; page += 1) {
    if (signal?.aborted) {
      throw new ApiError(
        'cancelled',
        'Pobieranie magazynów zostało anulowane.',
      )
    }

    const result = await getWarehouses(
      token,
      {
        page,
        pageSize,
        isActive: true,
      },
      signal,
    )

    for (const warehouse of result.items) {
      if (warehouse.isActive) {
        warehouses.set(warehouse.id, warehouse)
      }
    }

    if (page * pageSize >= result.totalCount) {
      return Array.from(warehouses.values())
        .sort((a, b) =>
          a.code.localeCompare(b.code),
        )
    }
  }

  throw new ApiError(
    'configuration',
    'Przekroczono limit pobierania magazynów.',
  )
}

// Pobieram magazyn.
export async function getWarehouse(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<Warehouse> {
  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator magazynu.',
    )
  }

  const warehouse = await apiRequest<Warehouse>(
    `/api/warehouses/${id}`,
    { token, signal },
  )

  if (warehouse?.id !== id) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane magazynu.',
    )
  }

  return warehouse
}
