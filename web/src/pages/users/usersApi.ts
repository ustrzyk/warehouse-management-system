
// Konto użytkownika w postaci, w jakiej zwraca je API administracji.
export type UserAccount = {
  id: string
  email: string
  fullName: string
  isActive: boolean
  roles: string[]
  mustChangePassword: boolean
}

// Trzymam tu jedyną listę ról z polskimi etykietami do formularzy i tabel.
export const USER_ROLES = [
  { value: 'WarehouseWorker', label: 'Pracownik magazynu' },
  { value: 'Manager', label: 'Kierownik' },
  { value: 'Administrator', label: 'Administrator' },
] as const

export type UserRole = (typeof USER_ROLES)[number]['value']

// Sprawdzam, czy tekst z API jest jedną ze znanych ról.
export function isUserRole(value: string): value is UserRole {
  return USER_ROLES.some(role => role.value === value)
}

// Zwracam polską nazwę roli, a dla nieznanej po prostu jej kod.
export function roleLabel(value: string): string {
  return USER_ROLES.find(role => role.value === value)?.label ?? value
}

// Wyciągam komunikat błędu z odpowiedzi API: tekst, ProblemDetails lub błędy walidacji.
export async function readUserApiError(
  response: Response,
  fallback: string,
): Promise<string> {
  if (response.status === 401) {
    return 'Sesja wygasła. Zaloguj się ponownie.'
  }

  if (response.status === 403) {
    return 'Brak uprawnień Administratora.'
  }

  const raw = await response.text().catch(() => '')

  let payload: unknown = raw

  try {
    payload = JSON.parse(raw) as unknown
  } catch {
    // Odpowiedź może być zwykłym tekstem.
  }

  if (typeof payload === 'string' && payload.trim()) {
    return payload.slice(0, 1000)
  }

  if (payload && typeof payload === 'object') {
    const data = payload as Record<string, unknown>

    if (typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail
    }

    const errors = data.errors

    // Błędy walidacji mogą przyjść jako tablica albo słownik pól - spłaszczam oba warianty.
    let messages: unknown[] = []

    if (Array.isArray(errors)) {
      messages = errors
    } else if (errors && typeof errors === 'object') {
      messages = Object.values(errors).flatMap(value =>
        Array.isArray(value) ? value : [value],
      )
    }

    const validMessages = messages.filter(
      (value): value is string =>
        typeof value === 'string' && value.trim().length > 0,
    )

    if (validMessages.length > 0) {
      return validMessages.slice(0, 4).join(' ')
    }

    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message
    }
  }

  return `${fallback} (HTTP ${response.status}).`
}
