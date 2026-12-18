import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import {
  isValidQuantity,
} from '../utils/quantityValidation'

import type {
  PaginationQuery,
  PagedResult,
} from '../types/common'

import type {
  PickingOperation,
  CreatePickingRequest,
} from '../types/picking'

// Sprawdzam, czy id jest dodatnią liczbą całkowitą z zakresu int32.
function isValidId(id: number): boolean {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  )
}

// Pobieram stronę historii pobrań dla zamówienia.
export async function getPickingOperations(
  token: string,
  orderId: number,
  query: PaginationQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<PickingOperation>> {
  if (!isValidId(orderId)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator zamówienia.',
    )
  }

  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowe parametry stronicowania.',
    )
  }

  const result =
    await apiRequest<PagedResult<PickingOperation>>(
      `/api/warehouse-orders/${orderId}/picks` +
        `?Page=${page}&PageSize=${pageSize}`,
      {
        token,
        signal,
      },
    )

  // Odrzucam całą stronę, jeśli choć jedno pobranie ma błędne id albo ilość.
  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize ||
    result.items.some(item =>
      !item ||
      !isValidId(item.id) ||
      item.warehouseOrderId !== orderId ||
      !isValidId(item.warehouseOrderItemId) ||
      !isValidId(item.logisticUnitId) ||
      !isValidId(item.logisticUnitItemId) ||
      !Number.isFinite(item.quantity) ||
      item.quantity <= 0,
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową historię kompletacji.',
    )
  }

  return result
}

// Zbieram całą historię pobrań zamówienia ze wszystkich stron.
export async function getAllPickingOperations(
  token: string,
  orderId: number,
  signal?: AbortSignal,
): Promise<PickingOperation[]> {
  return collectPagedResults(
    (page, pageSize) =>
      getPickingOperations(
        token,
        orderId,
        {
          page,
          pageSize,
        },
        signal,
      ),

    operation =>
      operation.warehouseOrderId === orderId,

    signal,
  )
}

// Zapisuję pobranie z palety; requestId (UUID v4) chroni przed podwójnym zapisem.
export async function createPickingOperation(
  token: string,
  orderId: number,
  request: CreatePickingRequest,
  signal?: AbortSignal,
): Promise<PickingOperation> {
  const validUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

  if (
    !isValidId(orderId) ||
    !isValidId(request.warehouseOrderItemId) ||
    !isValidId(request.logisticUnitItemId)
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowe identyfikatory kompletacji.',
    )
  }

  if (!validUuid.test(request.requestId)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator operacji.',
    )
  }

  if (!isValidQuantity(request.quantity)) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa ilość pobrania.',
    )
  }

  const result =
    await apiRequest<PickingOperation>(
      `/api/warehouse-orders/${orderId}/picks`,
      {
        method: 'POST',
        token,
        signal,
        body: request,
      },
    )

  // Porównuję odpowiedź z żądaniem, requestId bez względu na wielkość liter.
  if (
    !result ||
    !isValidId(result.id) ||
    typeof result.requestId !== 'string' ||
    result.requestId.toLowerCase() !==
      request.requestId.toLowerCase() ||
    result.warehouseOrderId !== orderId ||
    result.warehouseOrderItemId !==
      request.warehouseOrderItemId ||
    result.logisticUnitItemId !==
      request.logisticUnitItemId ||
    result.quantity !== request.quantity
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić zapisu pobrania.',
    )
  }

  return result
}
