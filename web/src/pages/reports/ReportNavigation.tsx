import { Link } from 'react-router'
import ScreenTabs from '../shared/ScreenTabs'

// Wspólny pasek raportu: powrót do listy i zakładki, a "Wykres" tylko gdy raport go ma.
export default function ReportNavigation({
  active,
  chart = false,
}: { active: string; chart?: boolean }) {
  return (
    <div className="report-navigation">
      <Link className="report-back" to="/reports">← Wszystkie raporty</Link>
      <ScreenTabs active={active} tabs={[
        { id: 'filters', label: 'Filtry' },
        { id: 'results', label: 'Wyniki i eksport' },
        ...(chart ? [{ id: 'chart', label: 'Wykres' }] : []),
      ]} />
    </div>
  )
}
