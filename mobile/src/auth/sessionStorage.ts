import * as SecureStore from 'expo-secure-store'

import { getApiBaseUrl } from '../config/apiConfig'

import type { AuthSession } from '../types/auth'

const SESSION_KEY = 'warehouse.auth.session.v1'

// Obsługuję część aplikacji odpowiedzialną za użytkowników i dostępu.
type StoredSession = {
  accessToken: string
  expiresAtUtc: string
  apiBaseUrl: string
}

// Sprawdzam warunki dla: sesję.
export function isSessionExpired(
  expiresAtUtc: string,
): boolean {
  const expiresAt = Date.parse(expiresAtUtc)

  return (
    !Number.isFinite(expiresAt) ||
    expiresAt <= Date.now()
  )
}

// Zapisuję sesję.
export async function saveSession(
  session: AuthSession,
): Promise<void> {
  if (isSessionExpired(session.expiresAtUtc)) {
    throw new Error(
      'Nie można zapisać wygasłej sesji.',
    )
  }

  const storedSession: StoredSession = {
    accessToken: session.accessToken,
    expiresAtUtc: session.expiresAtUtc,
    apiBaseUrl: getApiBaseUrl(),
  }

  await SecureStore.setItemAsync(
    SESSION_KEY,
    JSON.stringify(storedSession),
    {
      keychainAccessible:
        SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    },
  )
}

// Usuwam sesję.
export async function removeSession(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY)
}

// Obsługuję sesję.
export async function readSession():
  Promise<StoredSession | null> {
  const value = await SecureStore.getItemAsync(
    SESSION_KEY,
  )

  if (!value) {
    return null
  }

  let stored: StoredSession

  try {
    stored = JSON.parse(value) as StoredSession
  } catch {
    await removeSession()
    return null
  }

  if (
    !stored ||
    typeof stored.accessToken !== 'string' ||
    !stored.accessToken.trim() ||
    typeof stored.expiresAtUtc !== 'string' ||
    typeof stored.apiBaseUrl !== 'string' ||
    isSessionExpired(stored.expiresAtUtc)
  ) {
    await removeSession()
    return null
  }

  if (stored.apiBaseUrl !== getApiBaseUrl()) {
    await removeSession()
    return null
  }

  return stored
}
