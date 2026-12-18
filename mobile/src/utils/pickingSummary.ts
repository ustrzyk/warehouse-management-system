import type {
  WarehouseOrderDetails,
} from '../types/warehouseOrders'

import {
  calculatePickingProgress,
} from './pickingProgress'

import { parseUtcDate } from './utcDate'

// Obsługuję część aplikacji odpowiedzialną za kompletacji zamówień.
export type PickingSummary = {
  totalItems: number
  completedItems: number
  operationCount: number
  sourcePalletCount: number
  durationSeconds: number | null
  percentage: number
  isFullyPicked: boolean
}

// Obliczam kompletację.
export function calculatePickingSummary(
  details: WarehouseOrderDetails,
): PickingSummary {
  const { order, items, picks } = details

  const progress =
    calculatePickingProgress(items, picks)

  const uniqueOperations = new Map(
    picks.map(pick => [pick.id, pick]),
  )

  const sourcePallets = new Set(
    Array.from(uniqueOperations.values())
      .map(pick => pick.logisticUnitId),
  )

  let durationSeconds: number | null = null

  if (
    order.releasedAtUtc &&
    order.completedAtUtc
  ) {
    const start = parseUtcDate(
      order.releasedAtUtc,
    ).getTime()

    const end = parseUtcDate(
      order.completedAtUtc,
    ).getTime()

    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end >= start
    ) {
      durationSeconds = Math.floor(
        (end - start) / 1000,
      )
    }
  }

  return {
    totalItems: progress.totalItems,

    completedItems:
      progress.completedItems,

    operationCount:
      uniqueOperations.size,

    sourcePalletCount:
      sourcePallets.size,

    durationSeconds,

    percentage:
      progress.percentage,

    isFullyPicked:
      progress.isCompleted,
  }
}

// Formatuję kompletację.
export function formatPickingDuration(
  seconds: number | null,
): string {
  if (
    seconds === null ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return 'Brak danych'
  }

  const total = Math.floor(seconds)

  const days = Math.floor(total / 86400)

  const hours = Math.floor(
    (total % 86400) / 3600,
  )

  const minutes = Math.floor(
    (total % 3600) / 60,
  )

  const remainingSeconds = total % 60

  const parts: string[] = []

  if (days > 0) {
    parts.push(`${days} d`)
  }

  if (hours > 0) {
    parts.push(`${hours} h`)
  }

  if (minutes > 0) {
    parts.push(`${minutes} min`)
  }

  if (remainingSeconds > 0 || parts.length === 0) {
    parts.push(`${remainingSeconds} s`)
  }

  return parts.join(' ')
}
