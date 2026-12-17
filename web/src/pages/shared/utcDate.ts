export function withUtcOffset(value: string): string {
  // SQL Server can return UTC timestamps without a time zone.
  return /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
}

export function parseUtc(value: string): number {
  return Date.parse(withUtcOffset(value))
}

export function formatDate(value: string | null): string {
  if (!value) return '—'

  const timestamp = parseUtc(value)
  return Number.isFinite(timestamp)
    ? new Date(timestamp).toLocaleString('pl-PL')
    : '—'
}
