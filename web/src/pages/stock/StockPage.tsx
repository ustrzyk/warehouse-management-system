
import ScreenTabs from '../shared/ScreenTabs'
import { useScreenView } from '../shared/useScreenView'
import StockPositionsPage from './StockPositionsPage'
import StockAvailabilityPage from './StockAvailabilityPage'
import './StockAvailabilityPage.css'

type Props = {
  token: string
  onUnauthorized: () => void
}

// Ekran stanów z dwiema zakładkami: stany fizyczne i dostępność towaru.
export default function StockPage({
  token,
  onUnauthorized,
}: Props) {
  // Aktywną zakładkę odczytuję z widoku ekranu, domyślnie stany fizyczne.
  const [tab] = useScreenView('positions')

  return (
    <div className="stock-page">
      <ScreenTabs active={tab} tabs={[
        { id: 'positions', label: 'Stany fizyczne' },
        { id: 'availability', label: 'Dostępność towaru' },
      ]} />

      {tab === 'positions' ? (
        <StockPositionsPage
          token={token}
          onUnauthorized={onUnauthorized}
        />
      ) : (
        <StockAvailabilityPage
          token={token}
          onUnauthorized={onUnauthorized}
        />
      )}
    </div>
  )
}
