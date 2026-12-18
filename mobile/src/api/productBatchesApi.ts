import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type { PagedResult } from '../types/common'

import type {
  ProductBatch,
  ProductBatchListQuery,
} from '../types/productBatches'

// Pobieram stronę partii z filtrami po produkcie, aktywności i tekście.
export async function getProductBatches(
  token: string,
  query: ProductBatchListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<ProductBatch>> {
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
      'Nieprawidłowe parametry wyszukiwania partii.',
    )
  }

  const parameters = [
    `Page=${page}`,
    `PageSize=${pageSize}`,
    `SortBy=${query.sortBy ?? 'batchNumber'}`,
    `Descending=${query.descending ?? false}`,
  ]

  if (search) {
    parameters.push(
      `Search=${encodeURIComponent(search)}`,
    )
  }

  if (query.productId !== undefined) {
    if (
      !Number.isInteger(query.productId) ||
      query.productId <= 0 ||
      query.productId > 2147483647
    ) {
      throw new ApiError(
        'configuration',
        'Nieprawidłowy identyfikator produktu.',
      )
    }

    parameters.push(
      `ProductId=${query.productId}`,
    )
  }

  if (query.isActive !== undefined) {
    parameters.push(
      `IsActive=${query.isActive}`,
    )
  }

  const result =
    await apiRequest<PagedResult<ProductBatch>>(
      `/api/product-batches?${parameters.join('&')}`,
      { token, signal },
    )

  // Sprawdzam, czy serwer oddał poprawną listę dla żądanej strony.
  if (
    !Array.isArray(result?.items) ||
    !Number.isInteger(result.totalCount) ||
    result.totalCount < 0 ||
    result.page !== page ||
    result.pageSize !== pageSize
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową listę partii.',
    )
  }

  return result
}

// Zbieram wszystkie aktywne partie produktu, maksymalnie 20 stron po 100 sztuk.
export async function getActiveProductBatches(
  token: string,
  productId: number,
  signal?: AbortSignal,
): Promise<ProductBatch[]> {
  const batches =
    new Map<number, ProductBatch>()

  const pageSize = 100

  for (let page = 1; page <= 20; page += 1) {
    if (signal?.aborted) {
      throw new ApiError(
        'cancelled',
        'Pobieranie partii zostało anulowane.',
      )
    }

    const result = await getProductBatches(
      token,
      {
        productId,
        isActive: true,
        page,
        pageSize,
      },
      signal,
    )

    // Zbieram partie w mapie po id, żeby nie dublować ich między stronami.
    for (const batch of result.items) {
      if (
        batch.productId === productId &&
        batch.isActive
      ) {
        batches.set(batch.id, batch)
      }
    }

    if (page * pageSize >= result.totalCount) {
      return Array.from(batches.values())
    }
  }

  throw new ApiError(
    'configuration',
    'Przekroczono limit pobierania partii.',
  )
}
