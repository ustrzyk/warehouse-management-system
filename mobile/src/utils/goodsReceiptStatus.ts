import { colors } from '../theme/colors'

import type {
  GoodsReceiptStatus,
} from '../types/goodsReceipts'

// Obsługuję część aplikacji odpowiedzialną za przyjęć towaru.
type StatusPresentation = {
  label: string
  color: string
  backgroundColor: string
}

const statuses: Record<GoodsReceiptStatus, StatusPresentation> = {
  Draft: {
    label: 'Szkic',
    color: '#b45309',
    backgroundColor: '#fef3c7',
  },

  Received: {
    label: 'Przyjęte',
    color: '#15803d',
    backgroundColor: '#dcfce7',
  },
}

// Pobieram przyjęcie towaru.
export function getGoodsReceiptStatus(
  status: GoodsReceiptStatus,
): StatusPresentation {
  return statuses[status] ?? {
    label: status,
    color: colors.textSecondary,
    backgroundColor: colors.background,
  }
}
