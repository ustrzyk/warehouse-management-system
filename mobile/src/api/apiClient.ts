import {
  apiConfig,
  getApiBaseUrl,
} from '../config/apiConfig'

import { ApiError } from './apiError'

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  token?: string
  body?: unknown
  signal?: AbortSignal
}

type ApiProblem = {
  title?: string
  detail?: string
  message?: string
  code?: string
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  let baseUrl: string

  try {
    baseUrl = getApiBaseUrl()
  } catch {
    throw new ApiError(
      'configuration',
      'Nie skonfigurowano adresu HTTPS API.',
    )
  }

  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\') ||
    /[\r\n]/.test(path)
  ) {
    throw new ApiError(
      'configuration',
      'Nieprawidłowa ścieżka API.',
    )
  }

  if (options.signal?.aborted) {
    throw new ApiError(
      'cancelled',
      'Żądanie zostało anulowane.',
    )
  }

  const controller = new AbortController()

  let timedOut = false

  const cancel = () => controller.abort()

  options.signal?.addEventListener('abort', cancel)

  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, apiConfig.timeoutMs)

  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`
  }

  try {
    const response = await fetch(
      `${baseUrl}${path}`,
      {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
        signal: controller.signal,
      },
    )

    if (!response.ok) {
      let problem: ApiProblem = {}

      try {
        problem = await response.json() as ApiProblem
      } catch {
        // Nie każda odpowiedź zawiera JSON.
      }

      const message = [
        problem?.detail,
        problem?.message,
        problem?.title,
      ].find(
        value =>
          typeof value === 'string' &&
          value.trim().length > 0,
      )

      throw new ApiError(
        'http',
        message || `Błąd HTTP ${response.status}`,
        response.status,
        typeof problem?.code === 'string'
          ? problem.code
          : undefined,
      )
    }

    if (response.status === 204) {
      return undefined as T
    }

    try {
      return await response.json() as T
    } catch (error) {
      if (controller.signal.aborted) {
        throw error
      }

      throw new ApiError(
        'invalid-response',
        'Serwer zwrócił nieprawidłową odpowiedź.',
      )
    }
  } catch (error) {
    if (timedOut) {
      throw new ApiError(
        'timeout',
        'Przekroczono czas oczekiwania na serwer.',
      )
    }

    if (controller.signal.aborted) {
      throw new ApiError(
        'cancelled',
        'Żądanie zostało anulowane.',
      )
    }

    if (error instanceof ApiError) {
      throw error
    }

    throw new ApiError(
      'network',
      'Nie udało się połączyć z serwerem. ' +
        'Sprawdź sieć i certyfikat HTTPS.',
    )
  } finally {
    clearTimeout(timeout)

    options.signal?.removeEventListener(
      'abort',
      cancel,
    )
  }
}
