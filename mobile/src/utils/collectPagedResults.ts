import { ApiError } from '../api/apiError'

import type { PagedResult } from '../types/common'

const PAGE_SIZE = 100
const MAX_PAGES = 20

// Obsługuję proces systemu magazynowego.
export async function collectPagedResults<
  T extends { id: number },
>(
  fetchPage: (
    page: number,
    pageSize: number,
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
        'Pobieranie danych zostało anulowane.',
      )
    }

    const response = await fetchPage(
      page,
      PAGE_SIZE,
    )

    if (
      !response ||
      !Array.isArray(response.items) ||
      !Number.isInteger(response.totalCount) ||
      response.totalCount < 0 ||
      response.page !== page ||
      response.pageSize !== PAGE_SIZE
    ) {
      throw new ApiError(
        'invalid-response',
        'Serwer zwrócił nieprawidłową listę.',
      )
    }

    for (const item of response.items) {
      if (
        item &&
        Number.isInteger(item.id) &&
        item.id > 0 &&
        matches(item)
      ) {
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
    'Zbyt wiele wyników. ' +
      'Wprowadź dokładniejszy kod.',
  )
}
