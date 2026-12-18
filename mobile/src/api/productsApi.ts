import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type {
  PagedResult,
} from '../types/common'

import type {
  Product,
  ProductListQuery,
} from '../types/products'

// Pobieram stronę produktów z wyszukiwaniem, sortowaniem i filtrami.
export async function getProducts(
  token: string,
  query: ProductListQuery = {},
  signal?: AbortSignal,
): Promise<PagedResult<Product>> {
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 20
  const search = query.search?.trim() ?? ''
  const sortBy = query.sortBy ?? 'name'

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
      'Nieprawidłowe parametry wyszukiwania produktów.',
    )
  }

  // Filtry po kategorii i jednostce przepuszczam tylko jako poprawne id.
  if (
    query.productCategoryId !== undefined &&
    (
      !Number.isInteger(
        query.productCategoryId,
      ) ||
      query.productCategoryId <= 0 ||
      query.productCategoryId > 2147483647
    )
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa kategoria produktu.',
    )
  }

  if (
    query.unitOfMeasureId !== undefined &&
    (
      !Number.isInteger(
        query.unitOfMeasureId,
      ) ||
      query.unitOfMeasureId <= 0 ||
      query.unitOfMeasureId > 2147483647
    )
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa jednostka miary.',
    )
  }

  const parameters = [
    `Page=${page}`,
    `PageSize=${pageSize}`,
    `SortBy=${encodeURIComponent(sortBy)}`,
    `Descending=${query.descending ?? false}`,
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

  if (query.productCategoryId !== undefined) {
    parameters.push(
      `ProductCategoryId=${query.productCategoryId}`,
    )
  }

  if (query.unitOfMeasureId !== undefined) {
    parameters.push(
      `UnitOfMeasureId=${query.unitOfMeasureId}`,
    )
  }

  return apiRequest<PagedResult<Product>>(
    `/api/products?${parameters.join('&')}`,
    {
      token,
      signal,
    },
  )
}

// Pobieram jeden produkt po id.
export async function getProduct(
  token: string,
  id: number,
  signal?: AbortSignal,
): Promise<Product> {
  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator produktu.',
    )
  }

  return apiRequest<Product>(
    `/api/products/${id}`,
    {
      token,
      signal,
    },
  )
}
