import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type { PagedResult } from '../types/common'

import type {
  LogisticUnit,
  LogisticUnitItem,
  LogisticUnitDetails,
  LogisticUnitListQuery,
} from '../types/logisticUnits'

export async function getLogisticUnits(
  token: string,
  query: LogisticUnitListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<LogisticUnit>> {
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
      'Nieprawidłowe parametry wyszukiwania palet.',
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

  return apiRequest<PagedResult<LogisticUnit>>(
    `/api/logistic-units?${parameters.join('&')}`,
    {
      token,
      signal,
    },
  )
}

export async function getLogisticUnit(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<LogisticUnit> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator palety.',
    )
  }

  return apiRequest<LogisticUnit>(
    `/api/logistic-units/${id}`,
    {
      token,
      signal,
    },
  )
}

export async function getLogisticUnitItems(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<LogisticUnitItem[]> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator palety.',
    )
  }

  return apiRequest<LogisticUnitItem[]>(
    `/api/logistic-units/${id}/items`,
    {
      token,
      signal,
    },
  )
}

export async function getLogisticUnitDetails(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<LogisticUnitDetails> {
  const [unit, items] = await Promise.all([
    getLogisticUnit(token, id, signal),
    getLogisticUnitItems(token, id, signal),
  ])

  return {
    unit,
    items,
  }
}
