import { ApiError } from '../api/apiError'

import type {
  WarehouseOrderItem,
} from '../types/warehouseOrders'

import type {
  PickingOperation,
  PickingProgress,
  PickingItemProgress,
} from '../types/picking'

// Przekształcam dane dotyczące: jednostkę miary.
function toMilliunits(
  quantity: number,
): number {
  const result = Math.round(quantity * 1000)

  if (
    !Number.isFinite(quantity) ||
    quantity < 0 ||
    !Number.isSafeInteger(result)
  ) {
    throw new ApiError(
      'invalid-response',
      'Ilość przekracza zakres bezpiecznych obliczeń.',
    )
  }

  return result
}

// Obliczam kompletację.
export function calculatePickingProgress(
  items: WarehouseOrderItem[],
  picks: PickingOperation[],
): PickingProgress {
  const pickedQuantities =
    new Map<number, number>()

  const orderItemIds =
    new Set(items.map(item => item.id))

  const seenOperations = new Set<number>()

  for (const pick of picks) {
    if (seenOperations.has(pick.id)) {
      continue
    }

    if (
      !orderItemIds.has(
        pick.warehouseOrderItemId,
      )
    ) {
      throw new ApiError(
        'invalid-response',
        'Pobranie nie należy do pozycji zamówienia.',
      )
    }

    seenOperations.add(pick.id)

    const current =
      pickedQuantities.get(
        pick.warehouseOrderItemId,
      ) ?? 0

    const total =
      current + toMilliunits(pick.quantity)

    if (!Number.isSafeInteger(total)) {
      throw new ApiError(
        'invalid-response',
        'Przekroczono zakres obliczeń ilości.',
      )
    }

    pickedQuantities.set(
      pick.warehouseOrderItemId,
      total,
    )
  }

  const progressItems:
    PickingItemProgress[] = items.map(item => {
      const requested =
        toMilliunits(item.quantityRequested)

      const picked =
        pickedQuantities.get(item.id) ?? 0

      if (
        requested <= 0 ||
        picked > requested
      ) {
        throw new ApiError(
          'invalid-response',
          'Wykryto niezgodność ilości kompletacji.',
        )
      }

      const remaining =
        requested - picked

      return {
        item,

        quantityRequested:
          requested / 1000,

        quantityPicked:
          picked / 1000,

        quantityRemaining:
          remaining / 1000,

        percentage:
          Math.floor(
            picked / requested * 100,
          ),

        isCompleted:
          remaining === 0,
      }
    })

  const totalItems =
    progressItems.length

  const completedItems =
    progressItems.filter(
      item => item.isCompleted,
    ).length

  return {
    items: progressItems,

    totalItems,
    completedItems,

    remainingItems:
      totalItems - completedItems,

    percentage:
      totalItems === 0
        ? 0
        : Math.floor(
            completedItems /
              totalItems * 100,
          ),

    isCompleted:
      totalItems > 0 &&
      completedItems === totalItems,
  }
}
