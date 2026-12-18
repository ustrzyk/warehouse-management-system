import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

import type {
  AuthSession,
  ChangePasswordRequest,
  CurrentUser,
  LoginRequest,
  LoginResponse,
} from '../types/auth'

// Pobieram zalogowanego użytkownika i sprawdzam, czy odpowiedź ma oczekiwany kształt.
export async function getCurrentUser(
  token: string,
  signal?: AbortSignal,
): Promise<CurrentUser> {
  const user = await apiRequest<CurrentUser>(
    '/api/auth/me',
    {
      token,
      signal,
    },
  )

  if (
    !user ||
    typeof user.id !== 'string' ||
    typeof user.email !== 'string' ||
    typeof user.fullName !== 'string' ||
    !Array.isArray(user.roles) ||
    !user.roles.every(
      role => typeof role === 'string',
    ) ||
    typeof user.mustChangePassword !== 'boolean'
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłowe dane użytkownika.',
    )
  }

  return user
}

// Loguję się, weryfikuję token i od razu dociągam dane użytkownika do sesji.
export async function login(
  request: LoginRequest,
  signal?: AbortSignal,
): Promise<AuthSession> {
  const response = await apiRequest<LoginResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: {
        email: request.email.trim(),
        password: request.password,
      },
      signal,
    },
  )

  if (
    !response ||
    typeof response.accessToken !== 'string' ||
    !response.accessToken.trim() ||
    response.tokenType !== 'Bearer' ||
    typeof response.expiresAtUtc !== 'string' ||
    typeof response.mustChangePassword !== 'boolean'
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieprawidłową sesję.',
    )
  }

  // Nie przyjmuję sesji z nieczytelną albo już minioną datą wygaśnięcia.
  const expiresAt = Date.parse(
    response.expiresAtUtc,
  )

  if (
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer zwrócił nieważną sesję.',
    )
  }

  const user = await getCurrentUser(
    response.accessToken,
    signal,
  )

  // Wymuszam zmianę hasła, jeśli zgłosi ją login albo /me.
  return {
    accessToken: response.accessToken,
    expiresAtUtc: response.expiresAtUtc,
    user: {
      ...user,
      mustChangePassword:
        user.mustChangePassword ||
        response.mustChangePassword,
    },
  }
}

// Wysyłam zmianę hasła dla bieżącej sesji.
export async function changePassword(
  token: string,
  request: ChangePasswordRequest,
  signal?: AbortSignal,
): Promise<void> {
  await apiRequest<void>(
    '/api/auth/change-password',
    {
      method: 'POST',
      token,
      body: request,
      signal,
    },
  )
}
