// Rodzaje błędów, po których w UI dobieram odpowiedni komunikat.
export type ApiErrorKind =
  | 'http'
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'invalid-response'
  | 'configuration'

// Jeden typ błędu dla całego API, z opcjonalnym statusem HTTP i kodem z backendu.
export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
