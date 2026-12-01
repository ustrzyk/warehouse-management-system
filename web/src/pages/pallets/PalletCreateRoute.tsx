import PalletsPage from './PalletsPage'

type Props = {
  token: string
  canCreatePallets: boolean
  onUnauthorized: () => void
}

export default function PalletCreateRoute(props: Props) {
  return <PalletsPage {...props} view="create" />
}
