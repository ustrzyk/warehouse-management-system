import { Link, useSearchParams } from 'react-router'

type Props = {
  tabs: { id: string; label: string }[]
  active: string
  disabled?: boolean
}

// Renderuję zakładki jako linki z parametrem ?view, zachowując resztę query stringa.
export default function ScreenTabs({ tabs, active, disabled = false }: Props) {
  const [params] = useSearchParams()

  return (
    <>
      <nav className="screen-tabs" aria-label="Sekcje widoku">
        {tabs.map(tab => {
          const next = new URLSearchParams(params)
          next.set('view', tab.id)
          return (
            <Link
              key={tab.id}
              to={`?${next}`}
              aria-current={active === tab.id ? 'page' : undefined}
              aria-disabled={disabled || undefined}
              onClick={event => { if (disabled) event.preventDefault() }}
            >
              {tab.label}
            </Link>
          )
        })}
      </nav>
      {!tabs.some(tab => tab.id === active) && (
        <p className="error-message" role="alert">
          Ta sekcja nie jest dostępna. Wybierz jedną z zakładek powyżej.
        </p>
      )}
    </>
  )
}
