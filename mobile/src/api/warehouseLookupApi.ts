import { getLogisticUnits } from './logisticUnitsApi'
import { getProducts } from './productsApi'
import { ApiError } from './apiError'

import {
  normalizeBarcode,
  validateBarcode,
  isSameEan,
} from '../utils/barcodeValidation'

import type { PagedResult } from '../types/common'

import type {
  WarehouseLookupResult,
} from '../types/warehouseLookup'

const PAGE_SIZE = 100
const MAX_PAGES = 20

// Obsługuję proces magazynów.
async function collectMatches<T extends {
  id: number
}>(
  fetchPage: (
    page: number,
  ) => Promise<PagedResult<T>>,
  matches: (item: T) => boolean,
  signal?: AbortSignal,
): Promise<T[]> {
  const found = new Map<number, T>()

  for (
    let page = 1;
    page <= MAX_PAGES;
    page += 1
  ) {
    if (signal?.aborted) {
      throw new ApiError(
        'cancelled',
        'Wyszukiwanie zostało anulowane.',
      )
    }

    const response = await fetchPage(page)

    if (
      !response ||
      !Array.isArray(response.items) ||
      !Number.isInteger(response.totalCount) ||
      response.totalCount < 0 ||
      !Number.isInteger(response.pageSize) ||
      response.pageSize <= 0 ||
      response.page !== page
    ) {
      throw new ApiError(
        'invalid-response',
        'Serwer zwrócił nieprawidłową listę.',
      )
    }

    for (const item of response.items) {
      if (matches(item)) {
        found.set(item.id, item)
      }
    }

    if (
      page * response.pageSize >=
      response.totalCount
    ) {
      return Array.from(found.values())
    }
  }

  throw new ApiError(
    'configuration',
    'Zbyt wiele wyników wyszukiwania. ' +
      'Wprowadź pełny kod magazynowy.',
  )
}

// Obsługuję magazyn.
export async function lookupWarehouseCode(
  token: string,
  value: string,
  signal?: AbortSignal,
): Promise<WarehouseLookupResult> {
  const code = normalizeBarcode(value)

  const validationError = validateBarcode(code)

  if (validationError || code.length > 100) {
    throw new ApiError(
      'configuration',
      validationError ??
        'Kod może mieć maksymalnie 100 znaków.',
    )
  }

  const normalizedCode = code.toUpperCase()

  const [logisticUnits, products] =
    await Promise.all([
      collectMatches(
        page =>
          getLogisticUnits(
            token,
            {
              search: code,
              page,
              pageSize: PAGE_SIZE,
            },
            signal,
          ),

        unit =>
          unit.code.toUpperCase() ===
          normalizedCode,

        signal,
      ),

      collectMatches(
        page =>
          getProducts(
            token,
            {
              search: code,
              page,
              pageSize: PAGE_SIZE,
              sortBy: 'code',
            },
            signal,
          ),

        product =>
          product.code.toUpperCase() ===
            normalizedCode ||
          isSameEan(product.ean, code),

        signal,
      ),
    ])

  return {
    code,
    logisticUnits,
    products,
  }
}
