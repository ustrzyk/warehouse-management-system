export type MoveLogisticUnitRequest = {
  toStorageLocationId: number
  note: string | null
}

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
