import * as SecureStore from 'expo-secure-store'

import { getApiBaseUrl } from '../config/apiConfig'

import {
  isValidQuantity,
} from '../utils/quantityValidation'

import type {
  CreatePickingRequest,
} from '../types/picking'

const STORAGE_KEY =
  'warehouse.picking.pending.v1'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Opisuję dane dotyczące kompletacji zamówień.
export type PendingPicking = {
  version: 1
  userId: string
  apiBaseUrl: string
  orderId: number
  createdAtUtc: string
  request: CreatePickingRequest
}

// Sprawdzam wymagane warunki w procesie kompletacji zamówień.
function isValidId(id: number): boolean {
  return (
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647
  )
}

// Obsługuję widok kompletacji zamówień.
export function samePicking(
  first: PendingPicking,
  second: PendingPicking,
): boolean {
  return (
    first.userId === second.userId &&
    first.apiBaseUrl === second.apiBaseUrl &&
    first.orderId === second.orderId &&
    first.request.requestId ===
      second.request.requestId &&
    first.request.warehouseOrderItemId ===
      second.request.warehouseOrderItemId &&
    first.request.logisticUnitItemId ===
      second.request.logisticUnitItemId &&
    first.request.quantity ===
      second.request.quantity
  )
}

// Sprawdzam poprawność danych w procesie kompletacji zamówień.
function validatePending(
  value: PendingPicking,
): void {
  if (
    !value ||
    value.version !== 1 ||
    typeof value.userId !== 'string' ||
    !value.userId.trim() ||
    typeof value.apiBaseUrl !== 'string' ||
    !value.apiBaseUrl ||
    !isValidId(value.orderId) ||
    typeof value.createdAtUtc !== 'string' ||
    !Number.isFinite(
      Date.parse(value.createdAtUtc),
    ) ||
    !value.request ||
    typeof value.request.requestId !==
      'string' ||
    !UUID_PATTERN.test(
      value.request.requestId,
    ) ||
    !isValidId(
      value.request.warehouseOrderItemId,
    ) ||
    !isValidId(
      value.request.logisticUnitItemId,
    ) ||
    !isValidQuantity(
      value.request.quantity,
    )
  ) {
    throw new Error(
      'Nieprawidłowe dane zapisanej operacji. ' +
        'Wymagana jest weryfikacja administratora.',
    )
  }
}

// Tworzę kompletację.
export function createPendingPicking(
  userId: string,
  orderId: number,
  request: CreatePickingRequest,
): PendingPicking {
  const operation: PendingPicking = {
    version: 1,
    userId,
    apiBaseUrl: getApiBaseUrl(),
    orderId,
    createdAtUtc: new Date().toISOString(),
    request: { ...request },
  }

  validatePending(operation)

  return operation
}

// Obsługuję widok kompletacji zamówień.
export async function readPendingPicking():
  Promise<PendingPicking | null> {
  const raw = await SecureStore.getItemAsync(
    STORAGE_KEY,
  )

  if (raw === null) {
    return null
  }

  let pending: PendingPicking

  try {
    pending = JSON.parse(raw) as PendingPicking
  } catch {
    throw new Error(
      'Nie można odczytać oczekującej operacji. ' +
        'Nie usuwaj danych aplikacji.',
    )
  }

  validatePending(pending)

  return pending
}

// Zapisuję kompletację.
export async function savePendingPicking(
  operation: PendingPicking,
): Promise<void> {
  validatePending(operation)

  const existing =
    await readPendingPicking()

  if (existing) {
    if (!samePicking(existing, operation)) {
      throw new Error(
        'Istnieje nierozstrzygnięta operacja ' +
          'kompletacji. Najpierw ją odzyskaj.',
      )
    }

    return
  }

  await SecureStore.setItemAsync(
    STORAGE_KEY,
    JSON.stringify(operation),
    {
      keychainAccessible:
        SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    },
  )
}

// Usuwam kompletację.
export async function removePendingPicking(
  expected: PendingPicking,
): Promise<void> {
  const existing =
    await readPendingPicking()

  if (!existing) {
    return
  }

  if (!samePicking(existing, expected)) {
    throw new Error(
      'Nie można usunąć innej operacji.',
    )
  }

  await SecureStore.deleteItemAsync(
    STORAGE_KEY,
  )
}
