import { ApiError } from '../api/apiError'

import {
  createPickingOperation,
  getAllPickingOperations,
} from '../api/pickingApi'

import {
  getApiBaseUrl,
} from '../config/apiConfig'

import {
  createPendingPicking,
  readPendingPicking,
  savePendingPicking,
  removePendingPicking,
  samePicking,
} from '../storage/pendingPickingStorage'

import type {
  PendingPicking,
} from '../storage/pendingPickingStorage'

import type {
  CreatePickingRequest,
  PickingOperation,
} from '../types/picking'

let queue: Promise<void> =
  Promise.resolve()

// Obsługuję proces kompletacji zamówień.
function exclusively<T>(
  action: () => Promise<T>,
): Promise<T> {
  const result = queue.then(action)

  queue = result.then(
    () => undefined,
    () => undefined,
  )

  return result
}

// Sprawdzam poprawność danych w procesie kompletacji zamówień.
function ensureNotCancelled(
  signal?: AbortSignal,
): void {
  if (signal?.aborted) {
    throw new ApiError(
      'cancelled',
      'Operacja została anulowana.',
    )
  }
}

// Sprawdzam poprawność danych w procesie kompletacji zamówień.
function ensureOwner(
  pending: PendingPicking,
  userId: string,
): void {
  if (
    pending.userId !== userId ||
    pending.apiBaseUrl !== getApiBaseUrl()
  ) {
    throw new ApiError(
      'configuration',
      'Operacja należy do innego użytkownika ' +
        'lub innego serwera.',
    )
  }
}

// Obsługuję proces kompletacji zamówień.
function matchesOperation(
  pending: PendingPicking,
  operation: PickingOperation,
): boolean {
  return (
    operation.requestId?.toLowerCase() ===
      pending.request.requestId.toLowerCase() &&
    operation.warehouseOrderId ===
      pending.orderId &&
    operation.warehouseOrderItemId ===
      pending.request.warehouseOrderItemId &&
    operation.logisticUnitItemId ===
      pending.request.logisticUnitItemId &&
    operation.quantity ===
      pending.request.quantity
  )
}

// Pobieram kompletację.
export function getPendingPicking():
  Promise<PendingPicking | null> {
  return exclusively(readPendingPicking)
}

// Obsługuję widok kompletacji zamówień.
export function submitDurablePicking(
  token: string,
  userId: string,
  orderId: number,
  request: CreatePickingRequest,
  signal?: AbortSignal,
): Promise<PickingOperation> {
  return exclusively(async () => {
    ensureNotCancelled(signal)

    const pending = createPendingPicking(
      userId,
      orderId,
      request,
    )

    await savePendingPicking(pending)

    ensureNotCancelled(signal)

    const result =
      await createPickingOperation(
        token,
        orderId,
        pending.request,
        signal,
      )

    await removePendingPicking(pending)

    return result
  })
}

// Obsługuję widok kompletacji zamówień.
export function verifyPendingPicking(
  token: string,
  userId: string,
  expected: PendingPicking,
  signal?: AbortSignal,
): Promise<PickingOperation | null> {
  return exclusively(async () => {
    ensureNotCancelled(signal)

    const pending =
      await readPendingPicking()

    if (
      !pending ||
      !samePicking(pending, expected)
    ) {
      throw new Error(
        'Oczekująca operacja uległa zmianie.',
      )
    }

    ensureOwner(pending, userId)

    const operations =
      await getAllPickingOperations(
        token,
        pending.orderId,
        signal,
      )

    ensureNotCancelled(signal)

    const existing = operations.find(
      operation =>
        operation.requestId?.toLowerCase() ===
          pending.request.requestId.toLowerCase(),
    )

    if (!existing) {
      return null
    }

    if (!matchesOperation(pending, existing)) {
      throw new Error(
        'Wykryto niezgodność zapisanej operacji.',
      )
    }

    await removePendingPicking(pending)

    return existing
  })
}

// Obsługuję widok kompletacji zamówień.
export function retryPendingPicking(
  token: string,
  userId: string,
  expected: PendingPicking,
  signal?: AbortSignal,
): Promise<PickingOperation> {
  return exclusively(async () => {
    ensureNotCancelled(signal)

    const pending =
      await readPendingPicking()

    if (
      !pending ||
      !samePicking(pending, expected)
    ) {
      throw new Error(
        'Oczekująca operacja uległa zmianie.',
      )
    }

    ensureOwner(pending, userId)

    const result =
      await createPickingOperation(
        token,
        pending.orderId,
        pending.request,
        signal,
      )

    await removePendingPicking(pending)

    return result
  })
}
