import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import {
  collectPagedResults,
} from '../utils/collectPagedResults'

import {
  normalizeBarcode,
  validateBarcode,
} from '../utils/barcodeValidation'

import type { PagedResult } from '../types/common'

import type {
  LogisticUnit,
  LogisticUnitItem,
  LogisticUnitDetails,
  LogisticUnitListQuery,
  StoreLogisticUnitRequest,
} from '../types/logisticUnits'

import type {
  MoveLogisticUnitRequest,
  LogisticUnitMovement,
} from '../types/logisticUnitMovements'

// Pobieram stronę palet, opcjonalnie filtrując po wpisanym tekście.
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

// Pobieram jedną paletę po id.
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

// Pobieram zawartość palety, czyli produkty i ilości na niej.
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

// Równolegle pobieram dane palety i jej pozycje do ekranu szczegółów.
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

// Szukam palet po zeskanowanym kodzie; zostawiam tylko dokładne dopasowania.
export async function findLogisticUnitsByCode(
  token: string,
  value: string,
  signal?: AbortSignal,
): Promise<LogisticUnit[]> {
  const code = normalizeBarcode(value)
  const error = validateBarcode(code)

  if (error || code.length > 100) {
    throw new ApiError(
      'configuration',
      error ?? 'Kod może mieć maksymalnie 100 znaków.',
    )
  }

  // Przeglądam wszystkie strony, bo wyszukiwarka zwraca też trafienia częściowe.
  return collectPagedResults(
    (page, pageSize) =>
      getLogisticUnits(
        token,
        {
          search: code,
          page,
          pageSize,
        },
        signal,
      ),

    unit =>
      typeof unit.code === 'string' &&
      unit.code.toUpperCase() ===
        code.toUpperCase(),

    signal,
  )
}

// Odkładam paletę na lokalizację i sprawdzam, czy dostała status Stored.
export async function storeLogisticUnit(
  token: string,
  unitId: number,
  request: StoreLogisticUnitRequest,
  signal?: AbortSignal,
): Promise<LogisticUnit> {
  if (
    !Number.isInteger(unitId) ||
    unitId <= 0 ||
    unitId > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator palety.',
    )
  }

  if (
    !Number.isInteger(request.storageLocationId) ||
    request.storageLocationId <= 0 ||
    request.storageLocationId > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator lokalizacji.',
    )
  }

  const unit = await apiRequest<LogisticUnit>(
    `/api/logistic-units/${unitId}/store`,
    {
      method: 'POST',
      token,
      signal,
      body: {
        storageLocationId:
          request.storageLocationId,
      },
    },
  )

  if (
    !unit ||
    unit.id !== unitId ||
    unit.status !== 'Stored' ||
    unit.storageLocationId !==
      request.storageLocationId ||
    typeof unit.storageLocationCode !== 'string'
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić odłożenia palety.',
    )
  }

  return unit
}

// Przenoszę paletę na inną lokalizację, opcjonalnie z krótką notatką.
export async function moveLogisticUnit(
  token: string,
  unitId: number,
  request: MoveLogisticUnitRequest,
  signal?: AbortSignal,
): Promise<LogisticUnitMovement> {
  if (
    !Number.isInteger(unitId) ||
    unitId <= 0 ||
    unitId > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowy identyfikator palety.',
    )
  }

  if (
    !Number.isInteger(
      request.toStorageLocationId,
    ) ||
    request.toStorageLocationId <= 0 ||
    request.toStorageLocationId > 2147483647
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa lokalizacja docelowa.',
    )
  }

  const note = request.note?.trim() || null

  if (note !== null && note.length > 250) {
    throw new ApiError(
      'configuration',
      'Notatka może mieć maksymalnie 250 znaków.',
    )
  }

  const movement =
    await apiRequest<LogisticUnitMovement>(
      `/api/logistic-units/${unitId}/move`,
      {
        method: 'POST',
        token,
        signal,
        body: {
          toStorageLocationId:
            request.toStorageLocationId,
          note,
        },
      },
    )

  // Sprawdzam, czy ruch dotyczy tej palety i celu, a źródło różni się od celu.
  if (
    !movement ||
    !Number.isInteger(movement.id) ||
    movement.id <= 0 ||
    movement.logisticUnitId !== unitId ||
    movement.toStorageLocationId !==
      request.toStorageLocationId ||
    !Number.isInteger(
      movement.fromStorageLocationId,
    ) ||
    movement.fromStorageLocationId <= 0 ||
    movement.fromStorageLocationId ===
      movement.toStorageLocationId ||
    typeof movement.fromLocationCode !== 'string' ||
    typeof movement.toLocationCode !== 'string' ||
    typeof movement.logisticUnitCode !== 'string' ||
    typeof movement.movedAtUtc !== 'string' ||
    !Number.isFinite(
      Date.parse(movement.movedAtUtc),
    )
  ) {
    throw new ApiError(
      'invalid-response',
      'Nie udało się potwierdzić przemieszczenia palety.',
    )
  }

  return movement
}
