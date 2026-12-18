import type {
  ChangePasswordRequest,
} from '../types/auth'

// Obsługuję część aplikacji odpowiedzialną za użytkowników i dostępu.
export type PasswordRequirement = {
  id: string
  label: string
  satisfied: boolean
}

// Pobieram hasło.
export function getPasswordRequirements(
  password: string,
): PasswordRequirement[] {
  return [
    {
      id: 'length',
      label: 'Od 12 do 128 znaków',
      satisfied:
        password.length >= 12 &&
        password.length <= 128,
    },
    {
      id: 'uppercase',
      label: 'Przynajmniej jedna wielka litera',
      satisfied: /[A-Z]/.test(password),
    },
    {
      id: 'lowercase',
      label: 'Przynajmniej jedna mała litera',
      satisfied: /[a-z]/.test(password),
    },
    {
      id: 'digit',
      label: 'Przynajmniej jedna cyfra',
      satisfied: /[0-9]/.test(password),
    },
    {
      id: 'special',
      label: 'Przynajmniej jeden znak specjalny',
      satisfied: /[^a-zA-Z0-9]/.test(password),
    },
  ]
}

// Sprawdzam poprawność danych dla: hasło.
export function validatePasswordChange(
  request: ChangePasswordRequest,
): string | null {
  if (
    !request.currentPassword ||
    request.currentPassword.length > 128
  ) {
    return 'Wprowadź aktualne hasło.'
  }

  if (
    !getPasswordRequirements(
      request.newPassword,
    ).every(requirement => requirement.satisfied)
  ) {
    return 'Nowe hasło nie spełnia wszystkich wymagań.'
  }

  if (
    request.currentPassword ===
    request.newPassword
  ) {
    return 'Nowe hasło musi różnić się od aktualnego.'
  }

  if (
    request.newPassword !==
    request.confirmPassword
  ) {
    return 'Nowe hasła nie są identyczne.'
  }

  return null
}
