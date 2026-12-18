import { colors } from '../theme/colors'

// Obsługuję część aplikacji odpowiedzialną za obsługi palet.
type StatusPresentation = {
  label: string
  color: string
  backgroundColor: string
}

const statuses:
  Record<string, StatusPresentation> = {
  Created: {
    label: 'Utworzona',
    color: colors.primary,
    backgroundColor: '#dbeafe',
  },

  Stored: {
    label: 'Odłożona',
    color: '#15803d',
    backgroundColor: '#dcfce7',
  },

  Picking: {
    label: 'W kompletacji',
    color: '#b45309',
    backgroundColor: '#fef3c7',
  },

  Shipped: {
    label: 'Wysłana',
    color: '#475569',
    backgroundColor: '#e2e8f0',
  },
}

// Pobieram paletę.
export function getLogisticUnitStatus(
  status: string,
): StatusPresentation {
  return statuses[status] ?? {
    label: status,
    color: colors.textSecondary,
    backgroundColor: colors.background,
  }
}
