import { useEffect, useState } from 'react'

type Props = {
  expiresAtUtc: string
}

// Zamieniam liczbę sekund na zapis GG:MM:SS.
function formatDuration(seconds: number): string {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds % 3600 / 60),
    seconds % 60,
  ].map(value => String(value).padStart(2, '0')).join(':')
}

// Pokazuję w stopce bieżącą datę, zegar i odliczanie do końca sesji.
export default function AppFooter({ expiresAtUtc }: Props) {
  const [now, setNow] = useState(() => Date.now())

  // Odświeżam czas co sekundę i sprzątam interwał przy odmontowaniu.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const date = new Date(now)
  const expiresAt = Date.parse(expiresAtUtc)
  // Liczę pozostałe sekundy; przy niepoprawnej dacie zostawiam null.
  const remaining = Number.isFinite(expiresAt)
    ? Math.max(0, Math.ceil((expiresAt - now) / 1000))
    : null
  // Ostrzegam, gdy do wygaśnięcia sesji zostało 5 minut lub mniej.
  const expiring = remaining !== null && remaining <= 300
  const sessionLabel = remaining === null
    ? 'Nie można odczytać czasu sesji.'
    : remaining === 0
      ? 'Sesja wygasła:'
      : expiring
        ? 'Sesja wkrótce wygaśnie:'
        : 'Do końca sesji:'

  return (
    <footer className="app-footer" aria-label="Data, godzina i sesja">
      <div className="app-footer-clock">
        <time dateTime={date.toISOString()} title="Czas lokalny">
          {date.toLocaleTimeString('pl-PL', { hour12: false })}
        </time>
        <span>
          {date.toLocaleDateString('pl-PL', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </span>
      </div>
      <div className={`app-footer-session${expiring ? ' app-footer-session-warning' : ''}`}>
        <span aria-live="polite">{sessionLabel}</span>
        {remaining !== null && <strong>{formatDuration(remaining)}</strong>}
      </div>
    </footer>
  )
}
