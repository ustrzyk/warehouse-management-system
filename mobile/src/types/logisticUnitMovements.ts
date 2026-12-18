// Opisuję dane używane w procesie obsługi palet.
export type MoveLogisticUnitRequest = {
  toStorageLocationId: number
  note: string | null
}

// Opisuję dane i operacje dotyczące obsługi palet.
export type LogisticUnitMovement = {
  id: number
  logisticUnitId: number
  logisticUnitCode: string

  fromStorageLocationId: number
  fromLocationCode: string

  toStorageLocationId: number
  toLocationCode: string

  movedAtUtc: string
  note: string | null
}
