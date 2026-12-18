import { colors } from '../theme/colors'

// Obsługuję część aplikacji odpowiedzialną za magazynów.
type StatusPresentation = {
  label: string
  color: string
  backgroundColor: string
}

// Pobieram zamówienie magazynowe.
export function getWarehouseOrderStatus(
  status: string,
): StatusPresentation {
  switch (status) {
    case 'Draft':
      return {
        label: 'Robocze',
        color: colors.textSecondary,
        backgroundColor: '#f1f5f9',
      }

    case 'Released':
      return {
        label: 'Do kompletacji',
        color: '#b45309',
        backgroundColor: '#fef3c7',
      }

    case 'Completed':
      return {
        label: 'Skompletowane',
        color: '#15803d',
        backgroundColor: '#dcfce7',
      }

    case 'Shipped':
      return {
        label: 'Wysłane',
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
      }

    default:
      return {
        label: status,
        color: colors.textSecondary,
        backgroundColor: colors.background,
      }
  }
}
