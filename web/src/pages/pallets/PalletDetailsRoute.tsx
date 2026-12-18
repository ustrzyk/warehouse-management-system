import { useParams } from 'react-router'
import PalletsPage from './PalletsPage'

type Props = {
  token: string
  canCreatePallets: boolean
  canViewPalletAudit: boolean
  onUnauthorized: () => void
}

// Trasa szczegółów palety; klucz z id wymusza świeży stan przy przejściu na inną paletę.
export default function PalletDetailsRoute(props: Props) {
  const { id } = useParams()

  return (
    <PalletsPage
      key={id ?? 'invalid'}
      {...props}
      view="details"
    />
  )
}