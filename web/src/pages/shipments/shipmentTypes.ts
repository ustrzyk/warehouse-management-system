
// Obsługuję część aplikacji odpowiedzialną za wysyłek.
export type Shipment = {
  id: number
  number: string
  warehouseOrderId: number
  warehouseOrderNumber: string
  carrierName: string
  trackingNumber: string | null
  status: string
  createdAtUtc: string
  shippedAtUtc: string | null
  revision: number
}

// Obsługuję wysyłkę.
export function validShipmentId(value: string | undefined): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return 0

  const result = Number(value)
  return Number.isSafeInteger(result) ? result : 0
}

// Obsługuję wysyłkę.
export function shipmentStatus(status: string): string {
  switch (status) {
    case 'Prepared': return 'Przygotowana'
    case 'Shipped': return 'Wysłana'
    default: return status
  }
}
