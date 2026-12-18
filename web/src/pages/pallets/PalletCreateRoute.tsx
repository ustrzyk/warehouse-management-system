import PalletsPage from './PalletsPage'

type Props = {
  token: string
  canCreatePallets: boolean
  onUnauthorized: () => void
}

// Trasa tworzenia palety: otwieram stronę palet od razu w widoku formularza.
export default function PalletCreateRoute(props: Props) {
  return <PalletsPage {...props} view="create" />
}
