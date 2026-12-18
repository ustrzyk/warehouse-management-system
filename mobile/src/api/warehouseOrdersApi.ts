import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import {
  getAllPickingOperations,
} from './pickingApi'

import type { PagedResult } from '../types/common'

import type {
  WarehouseOrder,
  WarehouseOrderItem,
  WarehouseOrderStatus,
  WarehouseOrderListQuery,
  WarehouseOrderDetails,
} from '../types/warehouseOrders'

const statusValues:
  Record<WarehouseOrderStatus, number> = {
    Draft: 0,
    Released: 1,
    Completed: 2,
    Shipped: 3,
  }

// Sprawdzam wymagane warunki w procesie magazynów.
function isValidId(id: number): boolean {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  )
}

// Obsługuję zamówienie.
function orderPath(id: number): string {
  if (!isValidId(id)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator zamówienia.',
    )
  }

  return `/api/warehouse-orders/${id}`
}

// Pobieram zamówienie magazynowe.
export async function getWarehouseOrders(
  token: string,
  query: WarehouseOrderListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<WarehouseOrder>> {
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
      'Nieprawidłowe parametry wyszukiwania zamówień.',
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

  if (query.status !== undefined) {
    const status = statusValues[query.status]

    if (!Number.isInteger(status)) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy status zamówienia.',
      )
    }

    parameters.push(`Status=${status}`)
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

  const result =
    await apiRequest<PagedResult<WarehouseOrder>>(
      `/api/warehouse-orders?${parameters.join('&')}`,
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
    result.pageSize !== pageSize
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową listę zamówień.',
    )
  }

  return result
}

// Pobieram zamówienie magazynowe.
export async function getWarehouseOrder(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<WarehouseOrder> {
  const order =
    await apiRequest<WarehouseOrder>(
      orderPath(id),
      {
        token,
        signal,
      },
    )

  if (order?.id !== id) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane zamówienia.',
    )
  }

  return order
}

// Pobieram zamówienie magazynowe.
export async function getWarehouseOrderItems(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<WarehouseOrderItem[]> {
  const items =
    await apiRequest<WarehouseOrderItem[]>(
      `${orderPath(id)}/items`,
      {
        token,
        signal,
      },
    )

  if (
    !Array.isArray(items) ||
    items.some(item =>
      !item ||
      !isValidId(item.id) ||
      item.warehouseOrderId !== id ||
      !isValidId(item.productId) ||
      !Number.isFinite(
        item.quantityRequested,
      ) ||
      item.quantityRequested <= 0,
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe pozycje zamówienia.',
    )
  }

  return items
}

// Pobieram zamówienie magazynowe.
export async function getWarehouseOrderDetails(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<WarehouseOrderDetails> {
  const [order, items, picks] =
    await Promise.all([
      getWarehouseOrder(
        token,
        id,
        signal,
      ),

      getWarehouseOrderItems(
        token,
        id,
        signal,
      ),

      getAllPickingOperations(
        token,
        id,
        signal,
      ),
    ])

  return {
    order,
    items,
    picks,
  }
}
