
export type { Product as BatchProduct } from '../shared/goodsReceiptsApi'

export type BatchSortBy =
  | 'batchNumber'
  | 'productionDate'
  | 'expirationDate'

export type ProductBatch = {
  id: number
  productId: number
  productCode: string
  productName: string
  batchNumber: string
  productionDate: string | null
  expirationDate: string | null
  isActive: boolean
}

// Zamieniam datę z API (RRRR-MM-DD) na polski zapis DD.MM.RRRR.
export function formatBatchDate(date: string | null): string {
  if (!date) return '—'

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)

  if (!match) return date

  return `${match[3]}.${match[2]}.${match[1]}`
}
