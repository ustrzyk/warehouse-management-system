import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import type {
  PaginationQuery,
  PagedResult,
} from '../types/common'

import type {
  PickingOperation,
} from '../types/picking'

function isValidId(id: number): boolean {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  )
}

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
