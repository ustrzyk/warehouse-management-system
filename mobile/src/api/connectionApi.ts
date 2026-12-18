import { apiRequest } from './apiClient'
import { ApiError } from './apiError'

type OpenApiDocument = {
  openapi?: string
  info?: {
    title?: string
    version?: string
  }
}

export type ConnectionResult = {
  title: string
  version: string
  durationMs: number
}

// Sprawdzam połączenie z API, pobierając dokument OpenAPI i mierząc czas odpowiedzi.
export async function checkApiConnection(
  signal?: AbortSignal,
): Promise<ConnectionResult> {
  const startedAt = Date.now()

  const document = await apiRequest<OpenApiDocument>(
    '/openapi/v1.json',
    {
      signal,
    },
  )

  if (
    !document ||
    typeof document.openapi !== 'string' ||
    typeof document.info?.title !== 'string'
  ) {
    throw new ApiError(
      'invalid-response',
      'Serwer nie zwrócił dokumentu OpenAPI.',
    )
  }

  return {
    title: document.info.title,
    version: document.info.version ?? 'Nieznana',
    durationMs: Date.now() - startedAt,
  }
}
